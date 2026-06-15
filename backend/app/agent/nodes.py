from langchain_anthropic import ChatAnthropic
from tavily import TavilyClient

from app.agent.state import ResearchState
from app.core.config import settings

llm = ChatAnthropic(model="claude-sonnet-4-6", api_key=settings.anthropic_api_key)
tavily = TavilyClient(api_key=settings.tavily_api_key)


async def generate_queries(state: ResearchState) -> dict:
    """Ask the LLM to break the topic into focused search queries."""
    response = await llm.ainvoke(
        f"Generate 3 focused search queries for researching: {state['topic']}. "
        "Return only the queries, one per line, no numbering or bullets."
    )
    queries = [q.strip() for q in response.content.split("\n") if q.strip()][:3]
    return {"search_queries": queries}


async def search_web(state: ResearchState) -> dict:
    """Run each query through Tavily and collect the top results."""
    results: list[dict] = []
    for query in state["search_queries"]:
        response = tavily.search(query=query, max_results=3)
        results.extend(response.get("results", []))
    return {"search_results": results}


async def compile_report(state: ResearchState) -> dict:
    """Synthesise search results into a structured markdown report."""
    sources = "\n\n".join(
        f"Source: {r['url']}\n{r.get('content', '')}" for r in state["search_results"]
    )
    response = await llm.ainvoke(
        f"Write a structured research report on '{state['topic']}' using these sources:\n\n"
        f"{sources}\n\n"
        "Format as markdown with: ## Title, ## Summary, ## Key Findings (subsections), "
        "## Citations (numbered list of URLs)."
    )
    return {"report": response.content}
