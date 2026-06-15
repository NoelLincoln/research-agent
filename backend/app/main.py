from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import research
from app.core.config import settings

app = FastAPI(
    title="Research Agent API",
    description="AI-powered research agent using LangGraph + Claude + Tavily",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(research.router, prefix="/api/v1", tags=["research"])


@app.get("/health")
async def health():
    return {"status": "ok"}
