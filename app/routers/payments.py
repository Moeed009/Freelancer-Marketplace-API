import uuid
import stripe
from fastapi import (
    APIRouter,
    Depends,
    Header,
    HTTPException,
    Request,
    status,
)
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user, require_client
from app.models.user import User
from app.schemas.extensions import InvoiceOut
from app.schemas.payment import CheckoutResponse, PaymentCreate, PaymentResponse
from app.services import payment_service
from app.services import stripe_service


router = APIRouter(
    tags=["Payments"],
)


@router.post(
    "/payments/checkout",
    response_model=CheckoutResponse,
    status_code=status.HTTP_201_CREATED,
    summary=(
        "Create a Stripe Checkout session "
        "for a milestone (CLIENT only)"
    ),
)
def create_checkout(
    payload: PaymentCreate,
    client: User = Depends(require_client),
    db: Session = Depends(get_db),
):
    try:
        payment, checkout_url = (
            payment_service.create_checkout_for_milestone(
                db,
                milestone_id=payload.milestone_id,
                client=client,
            )
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return CheckoutResponse(
        payment_id=payment.id,
        checkout_url=checkout_url,
        status=payment.status,
    )


@router.get(
    "/payments/history",
    response_model=list[PaymentResponse],
    summary="List payment history for the authenticated user (or all for ADMIN)",
)
def payment_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return payment_service.list_payments_for_user(db, current_user)


@router.post(
    "/payments/{payment_id}/refund",
    response_model=PaymentResponse,
    summary="Refund a PAID milestone payment (CLIENT owner or ADMIN)",
)
def refund_payment(
    payment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return payment_service.refund_payment(db, payment_id, current_user)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get(
    "/payments/{payment_id}/invoice",
    response_model=InvoiceOut,
    summary="Get invoice breakdown for a payment",
)
def get_payment_invoice(
    payment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return payment_service.get_invoice(db, payment_id, current_user)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post(
    "/payments/webhook",
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
async def stripe_webhook(
    request: Request,
    stripe_signature: str | None = Header(
        default=None,
        alias="Stripe-Signature",
    ),
    db: Session = Depends(get_db),
):
    if not stripe_signature:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing Stripe-Signature header",
        )

    payload = await request.body()

    try:
        event = stripe_service.construct_webhook_event(
            payload,
            stripe_signature,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    except stripe.SignatureVerificationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Stripe webhook signature",
        ) from exc

    if event["type"] in {
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
    }:
        payment_service.handle_checkout_completed(
            db,
            event["data"]["object"],
        )

    elif event["type"] == "payment_intent.succeeded":
        payment_service.handle_payment_intent_succeeded(
            db,
            event["data"]["object"],
        )

    elif event["type"] == "payment_intent.processing":
        payment_service.handle_payment_intent_processing(
            db,
            event["data"]["object"],
        )

    elif event["type"] == "payment_intent.payment_failed":
        payment_service.handle_payment_intent_failed(
            db,
            event["data"]["object"],
        )

    elif event["type"] == "payment_intent.canceled":
        payment_service.handle_payment_intent_canceled(
            db,
            event["data"]["object"],
        )

    return {"received": True}