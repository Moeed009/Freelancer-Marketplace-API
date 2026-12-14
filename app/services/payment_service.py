from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.enums import ContractStatus, PaymentStatus, UserRole
from app.models.payment import Payment
from app.models.user import User
from app.repositories import milestone_repository
from app.repositories import payment_repository
from app.services import stripe_service


def create_checkout_for_milestone(
    db: Session,
    *,
    milestone_id: uuid.UUID,
    client: User,
) -> tuple[Payment, str]:
    milestone = milestone_repository.get_by_id(
        db,
        milestone_id,
    )

    if not milestone:
        raise ValueError("Milestone not found")

    contract = milestone.contract

    if contract.client_id != client.id:
        raise ValueError(
            "You are not authorized to pay this milestone"
        )

    if contract.status == ContractStatus.CANCELLED:
        raise ValueError(
            "Cannot pay a milestone on a cancelled contract"
        )

    existing_payment = payment_repository.get_by_milestone(
        db,
        milestone.id,
    )

    if existing_payment:
        if existing_payment.status in {
            PaymentStatus.FAILED,
            PaymentStatus.CANCELLED,
        }:
            payment_repository.delete(db, existing_payment)
        else:
            raise ValueError(
                "Payment already exists for this milestone"
            )

    amount = Decimal(str(milestone.amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    fee_pct = Decimal(str(settings.PLATFORM_FEE_PERCENT)) / Decimal("100")
    platform_fee = (amount * fee_pct).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    freelancer_payout = amount - platform_fee
    amount_in_cents = int(amount * 100)

    payment = payment_repository.create(
        db,
        milestone_id=milestone.id,
        client_id=contract.client_id,
        freelancer_id=contract.freelancer_id,
        amount=amount,
        platform_fee_amount=platform_fee,
        freelancer_payout_amount=freelancer_payout,
        currency="USD",
        status=PaymentStatus.PENDING,
    )

    try:
        session = stripe_service.create_checkout_session(
            amount=amount_in_cents,
            currency="USD",
            success_url=settings.PAYMENT_SUCCESS_URL,
            cancel_url=settings.PAYMENT_CANCEL_URL,
            metadata={
                "payment_id": str(payment.id),
                "milestone_id": str(milestone.id),
                "client_id": str(client.id),
            },
        )
    except Exception:
        payment_repository.delete(
            db,
            payment,
        )
        raise

    payment = payment_repository.update(
        db,
        payment,
        stripe_checkout_session_id=session.id,
    )

    return payment, session.url


def handle_checkout_completed(
    db: Session,
    checkout_session,
) -> Payment | None:
    metadata = checkout_session.get("metadata") or {}

    payment_id = metadata.get("payment_id")

    if not payment_id:
        return None

    try:
        payment_uuid = uuid.UUID(payment_id)
    except ValueError:
        return None

    payment = payment_repository.get_by_id(
        db,
        payment_uuid,
    )

    if not payment:
        return None

    if payment.status == PaymentStatus.PAID:
        return payment

    payment_status = checkout_session.get(
        "payment_status"
    )

    if payment_status != "paid":
        return payment

    payment_intent_id = checkout_session.get(
        "payment_intent"
    )

    return payment_repository.update(
        db,
        payment,
        status=PaymentStatus.PAID,
        stripe_payment_intent_id=payment_intent_id,
    )

def _resolve_payment_for_intent(
    db: Session,
    payment_intent: dict,
) -> Payment | None:
    payment_intent_id = payment_intent.get("id")
    if payment_intent_id:
        payment = payment_repository.get_by_stripe_payment_intent_id(
            db,
            payment_intent_id,
        )
        if payment:
            return payment

    metadata = payment_intent.get("metadata") or {}
    payment_id = metadata.get("payment_id")
    if not payment_id:
        return None

    try:
        payment_uuid = uuid.UUID(payment_id)
    except ValueError:
        return None

    return payment_repository.get_by_id(db, payment_uuid)


def handle_payment_intent_succeeded(
    db: Session,
    payment_intent,
) -> Payment | None:
    payment_intent_id = payment_intent.get("id")
    payment = _resolve_payment_for_intent(db, payment_intent)

    if not payment:
        return None

    return payment_repository.update(
        db,
        payment,
        status=PaymentStatus.PAID,
        stripe_payment_intent_id=payment_intent_id,
    )


def handle_payment_intent_failed(
    db: Session,
    payment_intent,
) -> Payment | None:
    payment_intent_id = payment_intent.get("id")
    payment = _resolve_payment_for_intent(db, payment_intent)

    if not payment:
        return None

    last_payment_error = (
        payment_intent.get("last_payment_error") or {}
    )

    return payment_repository.update(
        db,
        payment,
        status=PaymentStatus.FAILED,
        stripe_payment_intent_id=payment_intent_id,
        stripe_payment_error_code=last_payment_error.get(
            "code"
        ),
        stripe_payment_error_message=last_payment_error.get(
            "message"
        ),
    )


def handle_payment_intent_processing(
    db: Session,
    payment_intent,
) -> Payment | None:
    payment_intent_id = payment_intent.get("id")
    payment = _resolve_payment_for_intent(db, payment_intent)

    if not payment:
        return None

    return payment_repository.update(
        db,
        payment,
        status=PaymentStatus.PROCESSING,
        stripe_payment_intent_id=payment_intent_id,
    )


def handle_payment_intent_canceled(
    db: Session,
    payment_intent,
) -> Payment | None:
    payment_intent_id = payment_intent.get("id")
    payment = _resolve_payment_for_intent(db, payment_intent)

    if not payment:
        return None

    return payment_repository.update(
        db,
        payment,
        status=PaymentStatus.CANCELLED,
        stripe_payment_intent_id=payment_intent_id,
    )
def cancel_payment(
    db: Session,
    payment: Payment,
):
    if payment.status in {
        PaymentStatus.PAID,
        PaymentStatus.REFUNDED,
    }:
        raise ValueError(
            "Paid payment cannot be cancelled. Use refund."
        )

    if not payment.stripe_payment_intent_id:
        raise ValueError(
            "Stripe PaymentIntent not found"
        )

    payment_intent = stripe_service.cancel_payment_intent(
        payment.stripe_payment_intent_id,
    )

    return payment_intent


def list_payments_for_user(db: Session, user: User) -> list[Payment]:
    if user.role == UserRole.ADMIN:
        stmt = select(Payment)
    else:
        stmt = select(Payment).where(
            (Payment.client_id == user.id) | (Payment.freelancer_id == user.id)
        )
    return list(db.execute(stmt.order_by(Payment.created_at.desc())).scalars().all())


def refund_payment(db: Session, payment_id: uuid.UUID, actor: User) -> Payment:
    payment = payment_repository.get_by_id(db, payment_id)
    if payment is None:
        raise ValueError("Payment not found")
    if actor.role != UserRole.ADMIN and payment.client_id != actor.id:
        raise ValueError("Not authorized to refund this payment")
    if payment.status != PaymentStatus.PAID:
        raise ValueError("Only PAID payments can be refunded")

    refund_id = f"re_local_{payment.id.hex[:12]}"
    if payment.stripe_payment_intent_id:
        refund = stripe_service.create_refund(payment.stripe_payment_intent_id)
        refund_id = getattr(refund, "id", None) or refund.get("id", refund_id)

    return payment_repository.update(
        db,
        payment,
        status=PaymentStatus.REFUNDED,
        stripe_refund_id=refund_id,
        refunded_at=datetime.now(timezone.utc),
    )


def get_invoice(db: Session, payment_id: uuid.UUID, actor: User) -> dict:
    payment = payment_repository.get_by_id(db, payment_id)
    if payment is None:
        raise ValueError("Payment not found")
    if actor.role != UserRole.ADMIN and actor.id not in (payment.client_id, payment.freelancer_id):
        raise ValueError("Not authorized to view this invoice")

    return {
        "invoice_number": f"INV-{payment.created_at.strftime('%Y%m')}-{payment.id.hex[:8].upper()}",
        "payment_id": payment.id,
        "milestone_id": payment.milestone_id,
        "milestone_title": payment.milestone.title if payment.milestone else "Milestone",
        "client_email": payment.client.email if payment.client else "",
        "freelancer_email": payment.freelancer.email if payment.freelancer else "",
        "gross_amount": payment.amount,
        "platform_fee_amount": payment.platform_fee_amount,
        "freelancer_payout_amount": payment.freelancer_payout_amount,
        "currency": payment.currency,
        "status": payment.status,
        "issued_at": payment.created_at,
    }