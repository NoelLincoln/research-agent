from langgraph.graph import END, StateGraph

from app.agent.nodes import compile_report, generate_queries, search_web
from app.agent.state import ResearchState


def build_graph() -> StateGraph:
    graph = StateGraph(ResearchState)

    graph.add_node("generate_queries", generate_queries)
    graph.add_node("search_web", search_web)
    graph.add_node("compile_report", compile_report)

    graph.set_entry_point("generate_queries")
    graph.add_edge("generate_queries", "search_web")
    graph.add_edge("search_web", "compile_report")
    graph.add_edge("compile_report", END)

    return graph.compile()


research_graph = build_graph()
