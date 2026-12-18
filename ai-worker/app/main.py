import uvicorn
from fastapi import FastAPI

from app.config import Settings
from app.schemas.health import WorkerHealth
from app.routes import job_routes
from app.services.transcribe import TranscriptionService

settings = Settings()
app = FastAPI(title="Andaaz Se · AI worker", version="0.1.0")
if settings.app_mode == "aws":
    app.include_router(job_routes(settings, TranscriptionService.from_settings(settings)))


@app.get("/health")
def health() -> WorkerHealth:
    """Report local liveness without invoking AWS or starting a job."""
    return WorkerHealth(mode=settings.app_mode,
                        aws="configured" if settings.app_mode == "aws" else "disabled")


if __name__ == "__main__":
    uvicorn.run(app, host=settings.host, port=settings.port)
