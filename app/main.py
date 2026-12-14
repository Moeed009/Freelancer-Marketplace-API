from contextlib import asynccontextmanager
import asyncio
import logging
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)

from app.core.config import settings
from app.core.exceptions import AppError
from app.core.rate_limit import RateLimitMiddleware
from app.routers import (
    auth,
    users,
    freelancer_profiles,
    skills,
    jobs,
    proposals,
    contracts,
    milestones,
    reviews,
    files,
    payments,
    chat,
    disputes,
    engagement,
    admin,
)
from app.routers.notifications import router as notifications_router
from app.services import notification_dispatcher
from app.routers.analytics import router as analytics_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    stop_event = asyncio.Event()
    worker_task = None

    if settings.NOTIFICATION_WORKER_ENABLED:
        worker_task = asyncio.create_task(
            notification_dispatcher.worker_loop(stop_event)
        )

    yield

    if worker_task is not None:
        stop_event.set()
        await worker_task


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "Upwork-style Freelancer Marketplace backend. "
        "Two roles: CLIENT and FREELANCER. "
        "Full workflow: jobs -> proposals -> contracts -> milestones -> reviews."
    ),
    version="0.1.0",
    lifespan=lifespan,
)

_cors_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials="*" not in _cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RateLimitMiddleware)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.perf_counter()
    response = await call_next(request)
    process_time = time.perf_counter() - start_time
    logger.info(
        "%s %s -> %s (%.4fs)",
        request.method,
        request.url.path,
        response.status_code,
        process_time,
    )
    return response


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message, "code": exc.code},
    )


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s: %r", request.method, request.url.path, exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "code": "internal_error"},
    )


@app.get("/health", tags=["health"])
def health_check() -> dict:
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "environment": settings.ENVIRONMENT,
    }


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(skills.router)
app.include_router(freelancer_profiles.router)
app.include_router(jobs.router)
app.include_router(proposals.router)
app.include_router(contracts.router)
app.include_router(milestones.router)
app.include_router(reviews.router)
app.include_router(notifications_router)
app.include_router(files.router)
app.include_router(analytics_router)
app.include_router(payments.router)
app.include_router(chat.router)
app.include_router(disputes.router)
app.include_router(engagement.router)
app.include_router(admin.router)