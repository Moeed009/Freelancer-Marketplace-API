import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError, ValidationAppError
from app.db.database import get_db
from app.dependencies.auth import get_current_user, require_client, require_freelancer
from app.models.engagement import JobInvitation, SavedJob
from app.models.enums import InvitationStatus, JobStatus, UserRole
from app.models.job import Job
from app.models.user import User
from app.schemas.extensions import (
    InvitationCreate,
    InvitationOut,
    InvitationUpdate,
    SavedJobOut,
)

router = APIRouter(tags=["Saved Jobs & Invitations"])


@router.get("/api/saved-jobs", response_model=list[SavedJobOut], summary="List jobs bookmarked by the current user")
def list_saved_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list(
        db.execute(
            select(SavedJob)
            .where(SavedJob.user_id == current_user.id)
            .order_by(SavedJob.created_at.desc())
        )
        .scalars()
        .all()
    )


@router.post("/api/saved-jobs/{job_id}", response_model=SavedJobOut, status_code=status.HTTP_201_CREATED, summary="Bookmark a job")
def save_job(
    job_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if job is None:
        raise NotFoundError("Job not found.")

    existing = (
        db.execute(
            select(SavedJob).where(
                SavedJob.user_id == current_user.id,
                SavedJob.job_id == job_id,
            )
        )
        .scalars()
        .first()
    )
    if existing:
        return existing

    saved = SavedJob(user_id=current_user.id, job_id=job_id)
    db.add(saved)
    db.commit()
    db.refresh(saved)
    return saved


@router.delete("/api/saved-jobs/{job_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Remove a bookmarked job")
def unsave_job(
    job_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = (
        db.execute(
            select(SavedJob).where(
                SavedJob.user_id == current_user.id,
                SavedJob.job_id == job_id,
            )
        )
        .scalars()
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()


@router.post("/api/invitations", response_model=InvitationOut, status_code=status.HTTP_201_CREATED, summary="Invite a freelancer to a published job (CLIENT only)")
def send_invitation(
    payload: InvitationCreate,
    client: User = Depends(require_client),
    db: Session = Depends(get_db),
):
    job = db.get(Job, payload.job_id)
    if job is None:
        raise NotFoundError("Job not found.")
    if job.client_id != client.id:
        raise ForbiddenError("You can only invite freelancers to your own jobs.")
    if job.status != JobStatus.PUBLISHED:
        raise ValidationAppError("Job must be PUBLISHED to send invitations.")

    freelancer = db.get(User, payload.freelancer_id)
    if freelancer is None or freelancer.role != UserRole.FREELANCER:
        raise NotFoundError("Freelancer not found.")

    existing = (
        db.execute(
            select(JobInvitation).where(
                JobInvitation.job_id == payload.job_id,
                JobInvitation.freelancer_id == payload.freelancer_id,
            )
        )
        .scalars()
        .first()
    )
    if existing:
        raise ConflictError("Freelancer has already been invited to this job.")

    invitation = JobInvitation(
        job_id=payload.job_id,
        client_id=client.id,
        freelancer_id=payload.freelancer_id,
        message=payload.message,
        status=InvitationStatus.PENDING,
    )
    db.add(invitation)
    db.commit()
    db.refresh(invitation)
    return invitation


@router.get("/api/invitations", response_model=list[InvitationOut], summary="List sent (CLIENT) or received (FREELANCER) job invitations")
def list_invitations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == UserRole.CLIENT:
        stmt = select(JobInvitation).where(JobInvitation.client_id == current_user.id)
    else:
        stmt = select(JobInvitation).where(JobInvitation.freelancer_id == current_user.id)
    return list(db.execute(stmt.order_by(JobInvitation.created_at.desc())).scalars().all())


@router.patch("/api/invitations/{invitation_id}", response_model=InvitationOut, summary="Accept or decline a job invitation (FREELANCER only)")
def respond_to_invitation(
    invitation_id: uuid.UUID,
    payload: InvitationUpdate,
    freelancer: User = Depends(require_freelancer),
    db: Session = Depends(get_db),
):
    invitation = db.get(JobInvitation, invitation_id)
    if invitation is None:
        raise NotFoundError("Invitation not found.")
    if invitation.freelancer_id != freelancer.id:
        raise ForbiddenError("You can only respond to your own invitations.")
    if invitation.status != InvitationStatus.PENDING:
        raise ValidationAppError("Invitation has already been responded to.")
    if payload.status not in {InvitationStatus.ACCEPTED, InvitationStatus.DECLINED}:
        raise ValidationAppError("Status must be ACCEPTED or DECLINED.")

    invitation.status = payload.status
    db.commit()
    db.refresh(invitation)
    return invitation
