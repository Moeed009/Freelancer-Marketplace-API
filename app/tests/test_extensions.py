from decimal import Decimal
from types import SimpleNamespace
import uuid

from app.core.rate_limit import SlidingWindowLimiter
from app.models.contract import Contract
from app.models.enums import (
    ContractStatus,
    JobStatus,
    MilestoneStatus,
    PaymentStatus,
    ProposalStatus,
    RateType,
    UserRole,
)
from app.models.job import Job
from app.models.milestone import Milestone
from app.models.proposal import Proposal
from app.models.user import User
from app.services import stripe_service


def _seed(db, client_user, freelancer_user):
    job = Job(
        client_id=client_user.id,
        title="Fullstack Project",
        description="Build a complete marketplace web app",
        rate_type=RateType.FIXED,
        budget_min=Decimal("500.00"),
        budget_max=Decimal("1000.00"),
        status=JobStatus.PUBLISHED,
    )
    db.add(job)
    db.flush()

    proposal = Proposal(
        job_id=job.id,
        freelancer_id=freelancer_user.id,
        cover_letter="Experienced engineer ready to start.",
        bid_amount=Decimal("800.00"),
        estimated_duration_days=14,
        status=ProposalStatus.ACCEPTED,
    )
    db.add(proposal)
    db.flush()

    contract = Contract(
        job_id=job.id,
        proposal_id=proposal.id,
        client_id=client_user.id,
        freelancer_id=freelancer_user.id,
        agreed_amount=Decimal("800.00"),
        status=ContractStatus.ACTIVE,
    )
    db.add(contract)
    db.flush()

    milestone = Milestone(
        contract_id=contract.id,
        title="MVP Delivery",
        amount=Decimal("500.00"),
        status=MilestoneStatus.PENDING,
    )
    db.add(milestone)
    db.commit()
    db.refresh(job)
    db.refresh(contract)
    db.refresh(milestone)
    return job, contract, milestone


def _make_admin(db):
    admin = User(
        id=uuid.uuid4(),
        email="admin@test.com",
        role=UserRole.ADMIN,
        full_name="Platform Admin",
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return admin


def test_chat_messages_and_unread_count(db, as_user, client_user, freelancer_user):
    _, contract, _ = _seed(db, client_user, freelancer_user)

    c_http = as_user(client_user)
    f_http = as_user(freelancer_user)

    res = c_http.post(
        f"/api/chat/contracts/{contract.id}/messages",
        json={"content": "Hi, ready to kick off?"},
    )
    assert res.status_code == 201
    assert res.json()["content"] == "Hi, ready to kick off?"

    # Freelancer sees 1 unread message
    unread = f_http.get("/api/chat/unread-count")
    assert unread.status_code == 200
    assert unread.json()["unread_count"] == 1

    # Listing messages marks them read for freelancer
    msgs = f_http.get(f"/api/chat/contracts/{contract.id}/messages")
    assert msgs.status_code == 200
    assert len(msgs.json()) == 1

    unread_after = f_http.get("/api/chat/unread-count")
    assert unread_after.json()["unread_count"] == 0


def test_dispute_lifecycle_and_admin_resolution(db, as_user, client_user, freelancer_user):
    _, contract, milestone = _seed(db, client_user, freelancer_user)
    admin = _make_admin(db)

    c_http = as_user(client_user)
    a_http = as_user(admin)

    created = c_http.post(
        "/api/disputes",
        json={
            "contract_id": str(contract.id),
            "milestone_id": str(milestone.id),
            "reason": "Deliverable did not match agreed requirements.",
        },
    )
    assert created.status_code == 201
    dispute_id = created.json()["id"]
    assert created.json()["status"] == "OPEN"

    # Non-admin cannot resolve
    forbidden = c_http.patch(
        f"/api/disputes/{dispute_id}/resolve",
        json={"status": "RESOLVED_CLIENT", "resolution_note": "Trying as client"},
    )
    assert forbidden.status_code == 403

    # Admin resolves
    resolved = a_http.patch(
        f"/api/disputes/{dispute_id}/resolve",
        json={"status": "RESOLVED_CLIENT", "resolution_note": "Reviewed evidence; refunding client."},
    )
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "RESOLVED_CLIENT"
    assert resolved.json()["resolved_at"] is not None


def test_saved_jobs_and_invitations(db, as_user, client_user, freelancer_user):
    job, _, _ = _seed(db, client_user, freelancer_user)
    c_http = as_user(client_user)
    f_http = as_user(freelancer_user)

    # Bookmark job
    saved = f_http.post(f"/api/saved-jobs/{job.id}")
    assert saved.status_code == 201
    listed = f_http.get("/api/saved-jobs")
    assert len(listed.json()) == 1

    # Unbookmark
    removed = f_http.delete(f"/api/saved-jobs/{job.id}")
    assert removed.status_code == 204
    assert f_http.get("/api/saved-jobs").json() == []

    # Client invites freelancer
    inv = c_http.post(
        "/api/invitations",
        json={"job_id": str(job.id), "freelancer_id": str(freelancer_user.id), "message": "Join us!"},
    )
    assert inv.status_code == 201
    inv_id = inv.json()["id"]

    # Freelancer accepts invitation
    resp = f_http.patch(f"/api/invitations/{inv_id}", json={"status": "ACCEPTED"})
    assert resp.status_code == 200
    assert resp.json()["status"] == "ACCEPTED"


def test_payments_fee_history_invoice_and_refund(db, as_user, client_user, freelancer_user, monkeypatch):
    _, _, milestone = _seed(db, client_user, freelancer_user)
    c_http = as_user(client_user)

    monkeypatch.setattr(
        stripe_service,
        "create_checkout_session",
        lambda **kw: SimpleNamespace(id="cs_ext_1", url="https://checkout.test/ext"),
    )
    monkeypatch.setattr(
        stripe_service,
        "create_refund",
        lambda pi: SimpleNamespace(id="re_test_1"),
    )

    checkout = c_http.post("/payments/checkout", json={"milestone_id": str(milestone.id)})
    assert checkout.status_code == 201
    payment_id = checkout.json()["payment_id"]

    history = c_http.get("/payments/history")
    assert history.status_code == 200
    record = history.json()[0]
    assert Decimal(str(record["amount"])) == Decimal("500.00")
    assert Decimal(str(record["platform_fee_amount"])) == Decimal("50.00")
    assert Decimal(str(record["freelancer_payout_amount"])) == Decimal("450.00")

    # Invoice breakdown
    inv = c_http.get(f"/payments/{payment_id}/invoice")
    assert inv.status_code == 200
    assert inv.json()["invoice_number"].startswith("INV-")
    assert Decimal(str(inv.json()["freelancer_payout_amount"])) == Decimal("450.00")

    # Mark PAID in DB and test refund
    from app.models.payment import Payment

    p = db.get(Payment, uuid.UUID(payment_id))
    p.status = PaymentStatus.PAID
    p.stripe_payment_intent_id = "pi_ext_1"
    db.commit()

    refund = c_http.post(f"/payments/{payment_id}/refund")
    assert refund.status_code == 200
    assert refund.json()["status"] == "REFUNDED"
    assert refund.json()["stripe_refund_id"] == "re_test_1"


def test_admin_overview_and_suspend_user(db, as_user, client_user, freelancer_user):
    _seed(db, client_user, freelancer_user)
    admin = _make_admin(db)
    a_http = as_user(admin)

    ov = a_http.get("/api/admin/overview")
    assert ov.status_code == 200
    data = ov.json()
    assert data["total_users"] == 3
    assert data["total_jobs"] == 1
    assert data["active_contracts"] == 1

    susp = a_http.patch(
        f"/api/admin/users/{freelancer_user.id}/suspend",
        json={"is_suspended": True},
    )
    assert susp.status_code == 200
    assert susp.json()["is_suspended"] is True


def test_sliding_window_rate_limiter():
    limiter = SlidingWindowLimiter(max_requests=2, window_seconds=60)
    assert limiter.check("ip:/Login")[0] is True
    assert limiter.check("ip:/Login")[0] is True
    allowed, retry_after = limiter.check("ip:/Login")
    assert allowed is False
    assert retry_after >= 1
