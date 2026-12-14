from decimal import Decimal
from types import SimpleNamespace
import asyncio

import pytest
from jose import jwt

from app.core.exceptions import UnauthorizedError, ValidationAppError
from app.core.security import decode_supabase_access_token
from app.dependencies.auth import get_current_user
from app.models.contract import Contract
from app.models.enums import (
    ContractStatus,
    JobStatus,
    MilestoneStatus,
    PaymentStatus,
    ProposalStatus,
    RateType,
)
from app.models.job import Job
from app.models.milestone import Milestone
from app.models.proposal import Proposal
from app.schemas.milestone import MilestoneUpdateRequest
from app.services import auth_service, milestone_service, payment_service, stripe_service


def _seed_contract_and_milestone(db, client_user, freelancer_user, contract_status=ContractStatus.ACTIVE):
    job = Job(
        client_id=client_user.id,
        title="Build API",
        description="Build a FastAPI backend",
        rate_type=RateType.FIXED,
        budget_min=Decimal("100.00"),
        budget_max=Decimal("500.00"),
        status=JobStatus.PUBLISHED,
    )
    db.add(job)
    db.flush()

    proposal = Proposal(
        job_id=job.id,
        freelancer_id=freelancer_user.id,
        cover_letter="I can build this.",
        bid_amount=Decimal("250.00"),
        estimated_duration_days=7,
        status=ProposalStatus.ACCEPTED,
    )
    db.add(proposal)
    db.flush()

    contract = Contract(
        job_id=job.id,
        proposal_id=proposal.id,
        client_id=client_user.id,
        freelancer_id=freelancer_user.id,
        agreed_amount=Decimal("250.00"),
        status=contract_status,
    )
    db.add(contract)
    db.flush()

    milestone = Milestone(
        contract_id=contract.id,
        title="Milestone 1",
        amount=Decimal("250.00"),
        status=MilestoneStatus.PENDING,
    )
    db.add(milestone)
    db.commit()
    db.refresh(contract)
    db.refresh(milestone)
    return contract, milestone


def test_jwt_rejects_disallowed_algorithm():
    hs256_token = jwt.encode(
        {"sub": "123", "aud": "authenticated", "exp": 9999999999},
        "secret",
        algorithm="HS256",
    )
    with pytest.raises(UnauthorizedError, match="Unsupported token signing algorithm"):
        decode_supabase_access_token(hs256_token)


def test_logout_revokes_token_and_blocks_get_current_user(db, monkeypatch):
    async def _noop_sign_out(_token: str) -> None:
        return None

    monkeypatch.setattr("app.core.supabase_client.sign_out", _noop_sign_out)

    token = "fake.jwt.token"
    assert not auth_service.is_token_revoked(token)
    asyncio.run(auth_service.logout(token))
    assert auth_service.is_token_revoked(token)

    creds = SimpleNamespace(credentials=token)
    with pytest.raises(UnauthorizedError, match="revoked"):
        get_current_user(credentials=creds, db=db)


def test_milestone_mutations_blocked_on_cancelled_contract(db, client_user, freelancer_user):
    contract, milestone = _seed_contract_and_milestone(
        db, client_user, freelancer_user, contract_status=ContractStatus.CANCELLED
    )

    # Listing still works for participants
    items = milestone_service.list_milestones(db, client_user, contract.id)
    assert len(items) == 1

    # Submitting, editing, deleting are all blocked on CANCELLED contract
    with pytest.raises(ValidationAppError):
        milestone_service.update_milestone_status(
            db, freelancer_user, milestone.id, MilestoneStatus.SUBMITTED
        )

    with pytest.raises(ValidationAppError):
        milestone_service.update_milestone(
            db, client_user, milestone.id, MilestoneUpdateRequest(title="New Title")
        )

    with pytest.raises(ValidationAppError):
        milestone_service.delete_milestone(db, client_user, milestone.id)


def test_payment_intent_webhook_resolves_via_metadata_and_allows_retry(db, client_user, freelancer_user, monkeypatch):
    _, milestone = _seed_contract_and_milestone(db, client_user, freelancer_user)

    call_count = 0

    def _fake_create_checkout_session(**kwargs):
        nonlocal call_count
        call_count += 1
        return SimpleNamespace(id=f"cs_test_{call_count}", url=f"https://checkout.test/{call_count}")

    monkeypatch.setattr(stripe_service, "create_checkout_session", _fake_create_checkout_session)

    payment, url = payment_service.create_checkout_for_milestone(
        db, milestone_id=milestone.id, client=client_user
    )
    assert payment.status == PaymentStatus.PENDING
    assert url == "https://checkout.test/1"

    # payment_intent.payment_failed arrives BEFORE checkout.session.completed
    failed = payment_service.handle_payment_intent_failed(
        db,
        {
            "id": "pi_test_1",
            "metadata": {"payment_id": str(payment.id)},
            "last_payment_error": {"code": "card_declined", "message": "Card declined"},
        },
    )
    assert failed is not None
    assert failed.status == PaymentStatus.FAILED
    assert failed.stripe_payment_intent_id == "pi_test_1"

    # Client can retry checkout after failure
    retried_payment, retry_url = payment_service.create_checkout_for_milestone(
        db, milestone_id=milestone.id, client=client_user
    )
    assert retried_payment.id != payment.id
    assert retried_payment.status == PaymentStatus.PENDING
    assert retry_url == "https://checkout.test/2"


def test_payment_blocked_on_cancelled_contract(db, client_user, freelancer_user):
    _, milestone = _seed_contract_and_milestone(
        db, client_user, freelancer_user, contract_status=ContractStatus.CANCELLED
    )
    with pytest.raises(ValueError, match="cancelled contract"):
        payment_service.create_checkout_for_milestone(
            db, milestone_id=milestone.id, client=client_user
        )
