# Research Agent

An AI-powered research agent — give it a topic, it searches the web and returns a structured report with citations.

Built with **LangGraph**, **FastAPI**, and **Next.js**.

## Stack

| Layer | Tech |
|---|---|
| Agent framework | LangGraph |
| LLM | Claude (Anthropic) |
| Web search | Tavily |
| Backend API | FastAPI (Python) |
| Frontend | Next.js 16 (App Router) |
| Database | PostgreSQL |
| Infra | Docker Compose |

## Quick Start

```bash
cp .env.example .env
# fill in ANTHROPIC_API_KEY and TAVILY_API_KEY
docker compose up
```

Frontend: http://localhost:3000  
API docs: http://localhost:8000/docs

## Project Structure

```
research-agent/
├── backend/          # FastAPI + LangGraph
│   └── app/
│       ├── agent/    # LangGraph state machine
│       ├── api/      # FastAPI routes
│       └── core/     # Config
├── frontend/         # Next.js (App Router)
├── scripts/          # Reusable scaffold CLI
└── docker-compose.yml
```
