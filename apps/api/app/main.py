try:
    import truststore

    truststore.inject_into_ssl()
except Exception:
    pass

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import STORAGE_DIR, settings
from app.routers.analyze import router as analyze_router

app = FastAPI(
    title="OffsideVerdict API",
    description="Backend VAR + Árbitro IA basado en Reglas Oficiales IFAB.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/media", StaticFiles(directory=str(STORAGE_DIR)), name="media")
app.include_router(analyze_router)
