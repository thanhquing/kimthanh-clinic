import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from backend.routers import (
    patients, doctors, appointments, billing, auth, dashboard,
    public_booking, queue, medical_records
)
from backend.core.config import settings, _is_dev_key
from backend.core.rate_limiter import RateLimitMiddleware

logger = logging.getLogger(__name__)




@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager."""
    # Startup
    logger.info("🏥 Kimthanh Clinic starting up...")
    logger.info(f"Version: {settings.APP_VERSION}")
    logger.info(f"Database: {settings.DATABASE_URL}")

    # Defense-in-depth: warn at startup if secret keys look like dev defaults.
    # The validator in config.py should already block this in non-debug mode,
    # but this catch covers edge cases (e.g. keys set via env vars after init).
    for key_name in ("TOKEN_SECRET_KEY", "REFRESH_TOKEN_SECRET_KEY"):
        key_value = getattr(settings, key_name)
        if _is_dev_key(key_value):
            if not settings.DEBUG:
                logger.critical(
                    "🚨 %s is using a dev-default value in non-debug mode! "
                    "Set a strong, unique secret key for production.",
                    key_name,
                )
            else:
                logger.warning(
                    "⚠️ %s is using a dev-default key — acceptable in debug mode only",
                    key_name,
                )

    # Schema is managed by Alembic — run `alembic upgrade head` on the host or
    # via the container entrypoint (see docker-compose.dev.yml). We intentionally
    # do NOT call Base.metadata.create_all() because it bypasses migration history
    # and would mask drift between models and the live schema.

    yield

    # Shutdown
    logger.info("🏥 Kimthanh Clinic shutting down...")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Rate limiting middleware (applied before security headers so it runs first)
app.add_middleware(
    RateLimitMiddleware,
    requests_per_minute=settings.RATE_LIMIT_PER_MINUTE,
    burst=settings.RATE_LIMIT_BURST,
)

# Security headers middleware
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Add security headers to all responses."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    if not settings.DEBUG:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "https://kimthanh-clinic.vercel.app",
    ],
    allow_origin_regex=(
        r"https?://(localhost|127\.0\.0\.1):(3000|3001|5173|8080)$"
    ),
    allow_credentials=True,
    allow_methods=[
        "GET",
        "POST",
        "PUT",
        "DELETE",
        "OPTIONS",
        "PATCH",
    ],
    allow_headers=[
        "Content-Type",
        "Authorization",
        "X-Requested-With",
        "Accept",
    ],
    expose_headers=[
        "X-RateLimit-Remaining",
        "Retry-After",
    ],
)


# Global exception handler
# @app.exception_handler(KimthanhClinicException)
# async def kimthanh_clinic_exception_handler(request: Request, exc: KimthanhClinicException):
#     """Handle custom KimthanhClinic exceptions."""
#     print(f"KimthanhClinicException: {exc.message} - {exc.error_code}")
#     return create_http_exception(exc)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Handle all other exceptions."""
    logger.error(f"Unhandled exception: {str(exc)}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "message": "Internal server error",
            "error_code": "INTERNAL_ERROR",
            "detail": (
                str(exc) if settings.DEBUG else "An unexpected error occurred"
            ),
        },
    )


# Health check endpoint
@app.get("/health")
async def health_check():
    """Health check endpoint."""
    if settings.DEBUG:
        return {"status": "healthy", "version": settings.APP_VERSION}
    return {"status": "healthy"}


# ──────────────────────────────────────────────────────────────
# Development-only endpoints — only registered when DEV_MODE and DEBUG are True.
# In production these routes do not exist (automatic 404).
# ──────────────────────────────────────────────────────────────
if settings.DEV_MODE and settings.DEBUG:
    from backend.routers import dev
    app.include_router(dev.router)


from fastapi import WebSocket, WebSocketDisconnect
from backend.core.websocket import manager

@app.websocket("/ws/queue/{doctor_id}")
async def websocket_queue_endpoint(websocket: WebSocket, doctor_id: int):
    await manager.connect(websocket, doctor_id)
    try:
        while True:
            # We don't expect the client to send anything, but we must keep the connection open
            # and handle client disconnects.
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, doctor_id)

# Include routers
app.include_router(auth.router)
app.include_router(patients.router)
app.include_router(doctors.router)
app.include_router(appointments.router)
app.include_router(billing.router)
app.include_router(dashboard.router)
app.include_router(public_booking.router)
app.include_router(queue.router)
app.include_router(medical_records.router)


