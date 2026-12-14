from datetime import datetime
from decimal import Decimal
import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import DisputeStatus, InvitationStatus, PaymentStatus, UserRole


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    contract_id: uuid.UUID
    sender_id: uuid.UUID
    content: str
    is_read: bool
    created_at: datetime


class UnreadCountOut(BaseModel):
    unread_count: int


class DisputeCreate(BaseModel):
    contract_id: uuid.UUID
    milestone_id: uuid.UUID | None = None
    reason: str = Field(min_length=10, max_length=3000)
    evidence_url: str | None = Field(default=None, max_length=500)


class DisputeResolve(BaseModel):
    status: DisputeStatus
    resolution_note: str = Field(min_length=5, max_length=2000)


class DisputeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    contract_id: uuid.UUID
    milestone_id: uuid.UUID | None
    raised_by_id: uuid.UUID
    reason: str
    evidence_url: str | None
    status: DisputeStatus
    resolution_note: str | None
    resolved_by_id: uuid.UUID | None
    created_at: datetime
    resolved_at: datetime | None


class SavedJobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    job_id: uuid.UUID
    created_at: datetime


class InvitationCreate(BaseModel):
    job_id: uuid.UUID
    freelancer_id: uuid.UUID
    message: str | None = Field(default=None, max_length=1500)


class InvitationUpdate(BaseModel):
    status: InvitationStatus


class InvitationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    job_id: uuid.UUID
    client_id: uuid.UUID
    freelancer_id: uuid.UUID
    message: str | None
    status: InvitationStatus
    created_at: datetime


class AdminOverview(BaseModel):
    total_users: int
    total_clients: int
    total_freelancers: int
    suspended_users: int
    total_jobs: int
    published_jobs: int
    total_contracts: int
    active_contracts: int
    completed_contracts: int
    open_disputes: int
    total_payment_volume: Decimal
    total_platform_fees: Decimal


class AdminUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    role: UserRole
    full_name: str | None
    is_suspended: bool
    created_at: datetime


class SuspendUserRequest(BaseModel):
    is_suspended: bool


class InvoiceOut(BaseModel):
    invoice_number: str
    payment_id: uuid.UUID
    milestone_id: uuid.UUID
    milestone_title: str
    client_email: str
    freelancer_email: str
    gross_amount: Decimal
    platform_fee_amount: Decimal
    freelancer_payout_amount: Decimal
    currency: str
    status: PaymentStatus
    issued_at: datetime
