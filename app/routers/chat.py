from collections import defaultdict
import uuid

from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import ForbiddenError, NotFoundError, UnauthorizedError
from app.core.security import decode_supabase_access_token
from app.db.database import get_db
from app.dependencies.auth import get_current_user
from app.models.contract import Contract
from app.models.message import Message
from app.models.user import User
from app.schemas.extensions import MessageCreate, MessageOut, UnreadCountOut
from app.services import auth_service

router = APIRouter(tags=["Chat"])


class ChatConnectionManager:
    def __init__(self) -> None:
        self.rooms: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, contract_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.rooms[contract_id].add(websocket)

    def disconnect(self, contract_id: str, websocket: WebSocket) -> None:
        self.rooms[contract_id].discard(websocket)
        if not self.rooms[contract_id]:
            self.rooms.pop(contract_id, None)

    async def broadcast(self, contract_id: str, payload: dict) -> None:
        dead: list[WebSocket] = []
        for ws in list(self.rooms.get(contract_id, ())):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(contract_id, ws)


manager = ChatConnectionManager()


def _assert_contract_participant(db: Session, contract_id: uuid.UUID, user: User) -> Contract:
    contract = db.get(Contract, contract_id)
    if contract is None:
        raise NotFoundError("Contract not found.")
    if user.id not in (contract.client_id, contract.freelancer_id):
        raise ForbiddenError("You are not a participant of this contract.")
    return contract


@router.get(
    "/api/chat/contracts/{contract_id}/messages",
    response_model=list[MessageOut],
    summary="List messages for a contract and mark incoming messages as read",
)
def list_contract_messages(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _assert_contract_participant(db, contract_id, current_user)
    messages = (
        db.execute(
            select(Message)
            .where(Message.contract_id == contract_id)
            .order_by(Message.created_at.asc())
        )
        .scalars()
        .all()
    )

    changed = False
    for msg in messages:
        if msg.sender_id != current_user.id and not msg.is_read:
            msg.is_read = True
            changed = True
    if changed:
        db.commit()

    return list(messages)


@router.post(
    "/api/chat/contracts/{contract_id}/messages",
    response_model=MessageOut,
    status_code=status.HTTP_201_CREATED,
    summary="Send a message in a contract chat room",
)
async def send_contract_message(
    contract_id: uuid.UUID,
    payload: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _assert_contract_participant(db, contract_id, current_user)
    msg = Message(
        contract_id=contract_id,
        sender_id=current_user.id,
        content=payload.content.strip(),
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    await manager.broadcast(
        str(contract_id),
        {
            "type": "message",
            "data": MessageOut.model_validate(msg).model_dump(mode="json"),
        },
    )
    return msg


@router.get(
    "/api/chat/unread-count",
    response_model=UnreadCountOut,
    summary="Count unread chat messages across all contracts",
)
def get_unread_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contract_ids = (
        db.execute(
            select(Contract.id).where(
                (Contract.client_id == current_user.id)
                | (Contract.freelancer_id == current_user.id)
            )
        )
        .scalars()
        .all()
    )
    if not contract_ids:
        return UnreadCountOut(unread_count=0)

    count = db.execute(
        select(func.count(Message.id)).where(
            Message.contract_id.in_(contract_ids),
            Message.sender_id != current_user.id,
            Message.is_read.is_(False),
        )
    ).scalar_one()
    return UnreadCountOut(unread_count=int(count))


@router.websocket("/ws/chat/{contract_id}")
async def contract_chat_ws(
    websocket: WebSocket,
    contract_id: uuid.UUID,
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    try:
        if auth_service.is_token_revoked(token):
            raise UnauthorizedError("Revoked token")
        decoded = decode_supabase_access_token(token)
        user = db.get(User, uuid.UUID(decoded.sub))
        if user is None or user.is_suspended:
            raise UnauthorizedError("Invalid user")
        _assert_contract_participant(db, contract_id, user)
    except Exception:
        await websocket.close(code=4401)
        return

    room = str(contract_id)
    await manager.connect(room, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type", "message")
            if msg_type == "typing":
                await manager.broadcast(
                    room,
                    {"type": "typing", "sender_id": str(user.id), "is_typing": bool(data.get("is_typing", True))},
                )
            elif msg_type == "message":
                content = str(data.get("content", "")).strip()
                if not content:
                    continue
                msg = Message(contract_id=contract_id, sender_id=user.id, content=content[:4000])
                db.add(msg)
                db.commit()
                db.refresh(msg)
                await manager.broadcast(
                    room,
                    {
                        "type": "message",
                        "data": MessageOut.model_validate(msg).model_dump(mode="json"),
                    },
                )
    except WebSocketDisconnect:
        manager.disconnect(room, websocket)
