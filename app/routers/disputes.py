from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ForbiddenError, NotFoundError, ValidationAppError
from app.db.database import get_db
from app.dependencies.auth import get_current_user, require_admin
from app.models.contract import Contract
from app.models.dispute import Dispute
from app.models.enums import DisputeStatus, UserRole
from app.models.milestone import Milestone
from app.models.user import User
from app.schemas.extensions import DisputeCreate, DisputeOut, DisputeResolve

router = APIRouter(prefix="/api/disputes", tags=["Disputes"])


@router.post("", response_model=DisputeOut, status_code=status.HTTP_201_CREATED, summary="Raise a contract/milestone dispute")
def create_dispute(
    payload: DisputeCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contract = db.get(Contract, payload.contract_id)
    if contract is None:
        raise NotFoundError("Contract not found.")
    if current_user.id not in (contract.client_id, contract.freelancer_id):
        raise ForbiddenError("Only contract participants can raise a dispute.")

    if payload.milestone_id is not None:
        milestone = db.get(Milestone, payload.milestone_id)
        if milestone is None or milestone.contract_id != contract.id:
            raise ValidationAppError("Milestone does not belong to this contract.")

    dispute = Dispute(
        contract_id=contract.id,
        milestone_id=payload.milestone_id,
        raised_by_id=current_user.id,
        reason=payload.reason,
        evidence_url=payload.evidence_url,
        status=DisputeStatus.OPEN,
    )
    db.add(dispute)
    db.commit()
    db.refresh(dispute)
    return dispute


@router.get("", response_model=list[DisputeOut], summary="List disputes (own contracts, or all for ADMIN)")
def list_disputes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == UserRole.ADMIN:
        return list(
            db.execute(select(Dispute).order_by(Dispute.created_at.desc())).scalars().all()
        )

    my_contract_ids = (
        db.execute(
            select(Contract.id).where(
                (Contract.client_id == current_user.id)
                | (Contract.freelancer_id == current_user.id)
            )
        )
        .scalars()
        .all()
    )
    if not my_contract_ids:
        return []

    return list(
        db.execute(
            select(Dispute)
            .where(Dispute.contract_id.in_(my_contract_ids))
            .order_by(Dispute.created_at.desc())
        )
        .scalars()
        .all()
    )


@router.patch("/{dispute_id}/resolve", response_model=DisputeOut, summary="Resolve a dispute (ADMIN only)")
def resolve_dispute(
    dispute_id: uuid.UUID,
    payload: DisputeResolve,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    dispute = db.get(Dispute, dispute_id)
    if dispute is None:
        raise NotFoundError("Dispute not found.")
    if payload.status == DisputeStatus.OPEN:
        raise ValidationAppError("Resolution status cannot be OPEN.")

    dispute.status = payload.status
    dispute.resolution_note = payload.resolution_note
    dispute.resolved_by_id = admin.id
    if payload.status in {
        DisputeStatus.RESOLVED_CLIENT,
        DisputeStatus.RESOLVED_FREELANCER,
        DisputeStatus.DISMISSED,
    }:
        dispute.resolved_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(dispute)
    return dispute
