from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import FRONTEND_ORIGINS
from app.model_loader import ModelService
from app.routes.model import router as model_router
from app.routes.pricing import router as pricing_router
from app.schemas import StatusResponse

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(application: FastAPI):
    application.state.model_service = ModelService()
    yield


app = FastAPI(
    title="Dynamic Pricing AI",
    description="Observed-sales forecasting and explicitly hypothetical pricing simulations.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.include_router(model_router)
app.include_router(pricing_router)


@app.get("/", response_model=StatusResponse)
def root():
    return {"status": "ok", "message": "Dynamic Pricing AI API is ready."}


@app.get("/health", response_model=StatusResponse)
def health(request: Request):
    loaded = hasattr(request.app.state, "model_service")
    return {
        "status": "ok" if loaded else "unavailable",
        "message": "Model and data assets are loaded." if loaded else "Model assets are not loaded.",
    }


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, exc: Exception):
    logger.exception("Unhandled API error for %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error. Check API logs."})
