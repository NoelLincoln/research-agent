from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.agent.graph import research_graph

router = APIRouter()


class ResearchRequest(BaseModel):
    topic: str


class ResearchResponse(BaseModel):
    topic: str
    report: str


@router.post("/research", response_model=ResearchResponse)
async def run_research(request: ResearchRequest):
    if not request.topic.strip():
        raise HTTPException(status_code=422, detail="Topic cannot be empty")

    result = await research_graph.ainvoke(
        {
            "topic": request.topic,
            "search_queries": [],
            "search_results": [],
            "report": "",
            "messages": [],
        }
    )
    return ResearchResponse(topic=request.topic, report=result["report"])
