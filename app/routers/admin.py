from decimal import Decimal
import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError, ValidationAppError
from app.db.database import get_db
from app.dependencies.auth import require_admin
from app.models.contract import Contract
from app.models.dispute import Dispute
from app.models.enums import ContractStatus, DisputeStatus, JobStatus, PaymentStatus, UserRole
from app.models.job import Job
from app.models.payment import Payment
from app.models.user import User
from app.schemas.extensions import AdminOverview, AdminUserOut, SuspendUserRequest

router = APIRouter(prefix="/api/admin", tags=["Admin"])


@router.get("/overview", response_model=AdminOverview, summary="Platform-wide admin statistics")
def admin_overview(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total_users = db.execute(select(func.count(User.id))).scalar_one()
    total_clients = db.execute(select(func.count(User.id)).where(User.role == UserRole.CLIENT)).scalar_one()
    total_freelancers = db.execute(select(func.count(User.id)).where(User.role == UserRole.FREELANCER)).scalar_one()
    suspended_users = db.execute(select(func.count(User.id)).where(User.is_suspended.is_(True))).scalar_one()

    total_jobs = db.execute(select(func.count(Job.id))).scalar_one()
    published_jobs = db.execute(select(func.count(Job.id)).where(Job.status == JobStatus.PUBLISHED)).scalar_one()

    total_contracts = db.execute(select(func.count(Contract.id))).scalar_one()
    active_contracts = db.execute(select(func.count(Contract.id)).where(Contract.status == ContractStatus.ACTIVE)).scalar_one()
    completed_contracts = db.execute(select(func.count(Contract.id)).where(Contract.status == ContractStatus.COMPLETED)).scalar_one()

    open_disputes = db.execute(
        select(func.count(Dispute.id)).where(Dispute.status.in_([DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW]))
    ).scalar_one()

    total_volume = db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(Payment.status == PaymentStatus.PAID)
    ).scalar_one()
    total_fees = db.execute(
        select(func.coalesce(func.sum(Payment.platform_fee_amount), 0)).where(Payment.status == PaymentStatus.PAID)
    ).scalar_one()

    return AdminOverview(
        total_users=int(total_users),
        total_clients=int(total_clients),
        total_freelancers=int(total_freelancers),
        suspended_users=int(suspended_users),
        total_jobs=int(total_jobs),
        published_jobs=int(published_jobs),
        total_contracts=int(total_contracts),
        active_contracts=int(active_contracts),
        completed_contracts=int(completed_contracts),
        open_disputes=int(open_disputes),
        total_payment_volume=Decimal(str(total_volume)),
        total_platform_fees=Decimal(str(total_fees)),
    )


@router.get("/users", response_model=list[AdminUserOut], summary="List all platform users (ADMIN only)")
def list_users(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return list(db.execute(select(User).order_by(User.created_at.desc())).scalars().all())


@router.patch("/users/{user_id}/suspend", response_model=AdminUserOut, summary="Suspend or reinstate a user (ADMIN only)")
def suspend_user(
    user_id: uuid.UUID,
    payload: SuspendUserRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if user is None:
        raise NotFoundError("User not found.")
    if user.id == admin.id:
        raise ValidationAppError("You cannot suspend your own admin account.")
    user.is_suspended = payload.is_suspended
    db.commit()
    db.refresh(user)
    return user
