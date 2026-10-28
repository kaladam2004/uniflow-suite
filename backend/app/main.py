from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.core.config import settings
from app.core.logging import setup_logging, get_logger
from app.core.exceptions import AppException
from app.core.db import engine, AsyncSessionLocal
from app.core.cache import cache_client
from app.auth.router import router as auth_router

setup_logging()
logger = get_logger("app.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("smart_ums_startup", env=settings.ENVIRONMENT)
    # Ping Redis
    try:
        await cache_client.get("startup_ping")
        logger.info("redis_connected", host=settings.REDIS_HOST, port=settings.REDIS_PORT)
    except Exception as e:
        logger.warning("redis_connection_warning", error=str(e))

    yield

    logger.info("smart_ums_shutdown")
    await engine.dispose()
    await cache_client.close()


app = FastAPI(
    title="Smart UMS Backend API",
    description="Asynchronous Backend API for Tajikistan University Management System (Smart UMS)",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# CORS Middleware
origins = settings.ALLOWED_ORIGINS.split(",") if hasattr(settings, "ALLOWED_ORIGINS") else ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if origins != ["*"] else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from app.core.exceptions import (
    APIException,
    AppException,
    api_exception_handler,
    http_exception_handler,
    validation_exception_handler,
)

# Exception Handlers
app.add_exception_handler(APIException, api_exception_handler)
app.add_exception_handler(StarletteHTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)



@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.error("unhandled_server_error", error=str(exc), path=request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "Хатои дохилии сервер рух дод",
                "details": str(exc) if settings.ENVIRONMENT == "development" else None,
            }
        },
    )


# Health Checks
@app.get("/health", tags=["System"])
async def health_check():
    return {"status": "ok", "app": "Smart UMS Backend", "version": "1.0.0"}


@app.get("/ready", tags=["System"])
async def readiness_check():
    checks = {"database": "unknown", "redis": "unknown"}
    # Check DB
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        checks["database"] = "healthy"
    except Exception as e:
        checks["database"] = f"unhealthy: {str(e)}"

    # Check Redis
    try:
        await cache_client.get("ready_ping")
        checks["redis"] = "healthy"
    except Exception as e:
        checks["redis"] = f"unhealthy: {str(e)}"

    is_ready = checks["database"] == "healthy" and checks["redis"] == "healthy"
    status_code = 200 if is_ready else 503
    return JSONResponse(status_code=status_code, content={"ready": is_ready, "checks": checks})


from app.users.router import router as users_router
from app.academic.router import router as academic_router
from app.registrar.router import router as registrar_router
from app.ratings.router import router as ratings_router
from app.schedule.router import router as schedule_router
from app.journal.router import router as journal_router
from app.exams.router import router as exams_router
from app.dormitory.router import router as dormitory_router
from app.library.router import router as library_router
from app.contracts.router import router as contracts_router
from app.announcements.router import router as announcements_router
from app.ai.router import router as ai_router
from app.notifications.router import router as notifications_router
from app.parent_portal.router import router as parent_portal_router
from app.student_intake.router import router as student_intake_router
from app.reports_exports.router import router as reports_exports_router

# Include API Routers
app.include_router(auth_router, prefix="/api/v1")
app.include_router(users_router, prefix="/api/v1")
app.include_router(academic_router, prefix="/api/v1")
app.include_router(registrar_router, prefix="/api/v1")
app.include_router(ratings_router, prefix="/api/v1")
app.include_router(schedule_router, prefix="/api/v1")
app.include_router(journal_router, prefix="/api/v1")
app.include_router(exams_router, prefix="/api/v1")
app.include_router(dormitory_router, prefix="/api/v1")
app.include_router(library_router, prefix="/api/v1")
app.include_router(contracts_router, prefix="/api/v1")
app.include_router(announcements_router, prefix="/api/v1")
app.include_router(ai_router, prefix="/api/v1")
app.include_router(notifications_router, prefix="/api/v1")
app.include_router(parent_portal_router, prefix="/api/v1")
app.include_router(student_intake_router, prefix="/api/v1")
app.include_router(reports_exports_router, prefix="/api/v1")

