import logging
import time
import uuid

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text

from config import ALLOWED_ORIGINS, GITEA_TOKEN, GITEA_URL
from database import engine
from hardware import get_arduino_cli_bin
from routes import router, seed_initial_data, seed_provisioned_users


logger = logging.getLogger("cpehub.api")


def create_app() -> FastAPI:
    app = FastAPI(title="Repository System V2 PostgreSQL + Gitea + Hardware API")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID"],
    )

    @app.middleware("http")
    async def reject_cross_origin_mutations(request, call_next):
        request_id = uuid.uuid4().hex
        started_at = time.perf_counter()
        if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
            origin = request.headers.get("origin")
            if origin and origin not in ALLOWED_ORIGINS:
                response = JSONResponse(
                    status_code=403,
                    content={"detail": "Cross-origin request rejected."},
                )
                response.headers["X-Request-ID"] = request_id
                return response
        try:
            response = await call_next(request)
        except Exception as exc:
            logger.exception(
                "request failed request_id=%s method=%s path=%s",
                request_id,
                request.method,
                request.url.path,
            )
            response = JSONResponse(
                status_code=500,
                content={"detail": f"Internal server error ({type(exc).__name__})."},
            )
            response.headers["X-Request-ID"] = request_id
            return response
        response.headers["X-Request-ID"] = request_id
        logger.info(
            "request complete request_id=%s method=%s path=%s status=%s duration_ms=%d",
            request_id,
            request.method,
            request.url.path,
            response.status_code,
            round((time.perf_counter() - started_at) * 1000),
        )
        return response

    @app.get("/health/live")
    def liveness():
        return {"status": "ok"}

    @app.get("/health/ready")
    def readiness():
        database_status = "ready"
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except Exception:
            raise HTTPException(
                status_code=503,
                detail={"status": "degraded", "database": "unavailable"},
            )
        return {
            "status": "ok",
            "database": database_status,
            "gitea": "configured" if GITEA_URL and GITEA_TOKEN else "not_configured",
            "arduinoCli": "available" if get_arduino_cli_bin() else "unavailable",
        }

    app.include_router(router)
    return app


existing_tables = set(inspect(engine).get_table_names())
required_tables = {"projects", "commit_logs", "activity_logs", "users"}
missing_tables = required_tables - existing_tables
if missing_tables:
    missing = ", ".join(sorted(missing_tables))
    raise RuntimeError(
        f"Database schema is missing tables: {missing}. Run `python -m alembic -c alembic.ini upgrade head`."
    )

seed_initial_data()
seed_provisioned_users()
app = create_app()
