from typing import Annotated, TypedDict
from langgraph.graph.message import add_messages


class ResearchState(TypedDict):
    topic: str
    search_queries: list[str]
    search_results: list[dict]
    report: str
    messages: Annotated[list, add_messages]
