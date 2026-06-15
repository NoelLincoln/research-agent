#!/usr/bin/env tsx
/**
 * scaffold.ts — Reusable project scaffolding CLI
 *
 * Usage:
 *   npx tsx scripts/scaffold.ts <project-name> --template=<template>
 *
 * Templates:
 *   fastapi-nextjs   FastAPI + LangGraph backend + Next.js frontend (monorepo)
 *   django-nextjs    Django + DRF backend + Next.js frontend (monorepo)
 *   fastapi          FastAPI backend only
 *   django           Django + DRF backend only
 *   nextjs           Next.js frontend only
 *
 * Examples:
 *   npx tsx scripts/scaffold.ts my-agent --template=fastapi-nextjs
 *   npx tsx scripts/scaffold.ts my-blog --template=django-nextjs --out=/home/noel/noel
 */

import * as fs from "node:fs";
import * as path from "node:path";

// ---------------------------------------------------------------------------
// CLI arg parsing
// ---------------------------------------------------------------------------

const TEMPLATES = [
  "fastapi-nextjs",
  "django-nextjs",
  "fastapi",
  "django",
  "nextjs",
] as const;
type Template = (typeof TEMPLATES)[number];

const args = process.argv.slice(2);
const projectName = args[0];
const templateArg =
  args.find((a) => a.startsWith("--template="))?.split("=")[1] ??
  "fastapi-nextjs";
const outDirArg = args.find((a) => a.startsWith("--out="))?.split("=")[1];

if (!projectName || !TEMPLATES.includes(templateArg as Template)) {
  console.error(
    `Usage: npx tsx scaffold.ts <project-name> --template=<${TEMPLATES.join("|")}>`,
  );
  process.exit(1);
}

const template = templateArg as Template;
const outputDir = outDirArg
  ? path.join(outDirArg, projectName)
  : path.join(process.cwd(), projectName);

// ---------------------------------------------------------------------------
// File system helpers
// ---------------------------------------------------------------------------

function write(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content.trimStart());
}

function mkdir(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

// ---------------------------------------------------------------------------
// Shared file generators
// ---------------------------------------------------------------------------

function gitignore(extras: string[] = []): string {
  return [
    "# Python",
    "backend/venv/",
    "backend/__pycache__/",
    "backend/**/__pycache__/",
    "backend/*.pyc",
    "backend/.pytest_cache/",
    "backend/db.sqlite3",
    "",
    "# Environment",
    ".env",
    "backend/.env",
    "frontend/.env.local",
    "",
    "# Node",
    "node_modules/",
    "frontend/node_modules/",
    "frontend/.next/",
    "frontend/coverage/",
    "",
    "# Docs (local only)",
    "docs/",
    "",
    "# Misc",
    ".DS_Store",
    ...extras,
  ].join("\n");
}

function rootEnvExample(name: string): string {
  return `DB_PASSWORD=changeme
SECRET_KEY=changeme-${name}
ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:3000
`;
}

function rootReadme(name: string, stack: string, nextSteps: string[]): string {
  return `# ${name}

## Stack
${stack}

## Quick Start

\`\`\`bash
cp .env.example .env
# fill in required values
docker compose up
\`\`\`

## Next Steps
${nextSteps.map((s) => `- ${s}`).join("\n")}
`;
}

// ---------------------------------------------------------------------------
// FastAPI backend template
// ---------------------------------------------------------------------------

function scaffoldFastapiBackend(root: string, name: string): void {
  const b = path.join(root, "backend");

  write(
    path.join(b, "requirements.txt"),
    `fastapi>=0.115.0,<1.0.0
uvicorn[standard]>=0.32.0,<1.0.0
pydantic>=2.10.0,<3.0.0
pydantic-settings>=2.5.0
python-dotenv>=1.0.0
psycopg2-binary>=2.9.0
httpx>=0.28.0
ruff>=0.9.0
pytest>=8.3.0
pytest-asyncio>=0.25.0
`,
  );

  write(
    path.join(b, "Dockerfile"),
    `FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN chmod +x entrypoint.sh
EXPOSE 8000
ENTRYPOINT ["./entrypoint.sh"]
`,
  );

  write(
    path.join(b, "entrypoint.sh"),
    `#!/bin/sh
set -e
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2
`,
  );

  write(
    path.join(b, ".env.example"),
    `DATABASE_URL=postgresql://user:password@localhost:5432/${name.replace(/-/g, "_")}_db
DEBUG=true
CORS_ORIGINS=http://localhost:3000
`,
  );

  write(
    path.join(b, "pyproject.toml"),
    `[tool.ruff]
line-length = 88

[tool.ruff.lint]
select = ["E", "F", "I"]

[tool.pytest.ini_options]
asyncio_mode = "auto"
python_files = ["test_*.py"]
`,
  );

  write(path.join(b, "app", "__init__.py"), "");
  write(path.join(b, "app", "core", "__init__.py"), "");
  write(path.join(b, "app", "api", "__init__.py"), "");
  write(path.join(b, "app", "api", "routes", "__init__.py"), "");

  write(
    path.join(b, "app", "core", "config.py"),
    `from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://user:password@localhost:5432/db"
    cors_origins: list[str] = ["http://localhost:3000"]
    debug: bool = False

    model_config = {"env_file": ".env"}


settings = Settings()
`,
  );

  write(
    path.join(b, "app", "api", "routes", "health.py"),
    `from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health():
    return {"status": "ok"}
`,
  );

  write(
    path.join(b, "app", "main.py"),
    `from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import health
from app.core.config import settings

app = FastAPI(title="${name} API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api/v1")
`,
  );

  mkdir(path.join(b, "tests"));
  write(
    path.join(b, "tests", "__init__.py"),
    "",
  );
  write(
    path.join(b, "tests", "test_health.py"),
    `from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
`,
  );
}

// ---------------------------------------------------------------------------
// Django backend template
// ---------------------------------------------------------------------------

function scaffoldDjangoBackend(root: string, name: string): void {
  const b = path.join(root, "backend");
  const dbName = name.replace(/-/g, "_");

  write(
    path.join(b, "requirements.txt"),
    `Django>=5.0,<6.0
djangorestframework>=3.15.0
djangorestframework-simplejwt>=5.3.0
django-cors-headers>=4.3.0
django-environ>=0.11.0
psycopg2-binary>=2.9.0
gunicorn>=22.0.0
ruff>=0.9.0
pytest>=8.3.0
pytest-django>=4.8.0
`,
  );

  write(
    path.join(b, "Dockerfile"),
    `FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN chmod +x entrypoint.sh
EXPOSE 8000
ENTRYPOINT ["./entrypoint.sh"]
`,
  );

  write(
    path.join(b, "entrypoint.sh"),
    `#!/bin/sh
set -e
python manage.py migrate --noinput
exec gunicorn core.wsgi:application --bind 0.0.0.0:8000 --workers 2 --access-logfile - --error-logfile -
`,
  );

  write(
    path.join(b, ".env.example"),
    `SECRET_KEY=change-me-in-production
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
DATABASE_URL=postgresql://user:password@localhost:5432/${dbName}_db
CORS_ALLOWED_ORIGINS=http://localhost:3000
`,
  );

  write(
    path.join(b, "pyproject.toml"),
    `[tool.ruff]
line-length = 88

[tool.ruff.lint]
select = ["E", "F", "I"]

[tool.pytest.ini_options]
DJANGO_SETTINGS_MODULE = "core.settings"
python_files = ["tests.py", "test_*.py"]
`,
  );

  write(
    path.join(b, "core", "settings.py"),
    `import environ

env = environ.Env(DEBUG=(bool, False))
environ.Env.read_env()

SECRET_KEY = env("SECRET_KEY")
DEBUG = env("DEBUG")
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=["localhost"])

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "core.urls"
WSGI_APPLICATION = "core.wsgi.application"
ASGI_APPLICATION = "core.asgi.application"

DATABASES = {"default": env.db("DATABASE_URL")}

CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=["http://localhost:3000"])

STATIC_URL = "/static/"
STATIC_ROOT = "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
`,
  );

  write(
    path.join(b, "core", "urls.py"),
    `from django.contrib import admin
from django.urls import path

urlpatterns = [
    path("admin/", admin.site.urls),
]
`,
  );

  write(
    path.join(b, "core", "wsgi.py"),
    `import os
from django.core.wsgi import get_wsgi_application
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
application = get_wsgi_application()
`,
  );

  write(
    path.join(b, "core", "asgi.py"),
    `import os
from django.core.asgi import get_asgi_application
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
application = get_asgi_application()
`,
  );

  write(
    path.join(b, "core", "__init__.py"),
    "",
  );

  write(
    path.join(b, "manage.py"),
    `#!/usr/bin/env python
import os
import sys

if __name__ == "__main__":
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
    from django.core.management import execute_from_command_line
    execute_from_command_line(sys.argv)
`,
  );
}

// ---------------------------------------------------------------------------
// Next.js frontend template
// ---------------------------------------------------------------------------

function scaffoldNextjsFrontend(root: string, name: string): void {
  const f = path.join(root, "frontend");

  write(
    path.join(f, "package.json"),
    `{
  "name": "frontend",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "test": "vitest run --coverage",
    "test:watch": "vitest"
  },
  "dependencies": {
    "next": "^16.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "next-themes": "^0.4.0",
    "lucide-react": "^0.400.0",
    "tailwind-merge": "^3.0.0",
    "clsx": "^2.0.0",
    "sonner": "^2.0.0"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4.0.0",
    "@types/node": "^20.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "eslint": "^9.0.0",
    "eslint-config-next": "^16.0.0",
    "tailwindcss": "^4.0.0",
    "typescript": "^5.0.0",
    "vitest": "^4.0.0"
  }
}
`,
  );

  write(
    path.join(f, "tsconfig.json"),
    `{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
`,
  );

  write(
    path.join(f, "next.config.ts"),
    `import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
`,
  );

  write(
    path.join(f, "src", "app", "layout.tsx"),
    `import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "${name}",
  description: "Built with Next.js",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
`,
  );

  write(
    path.join(f, "src", "app", "globals.css"),
    `@import "tailwindcss";
`,
  );

  write(
    path.join(f, "src", "app", "page.tsx"),
    `export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-bold">${name}</h1>
    </main>
  );
}
`,
  );
}

// ---------------------------------------------------------------------------
// Docker Compose generators
// ---------------------------------------------------------------------------

function dockerCompose(name: string, hasBackend: boolean): string {
  const dbName = name.replace(/-/g, "_");
  const backendService = hasBackend
    ? `
  backend:
    build: ./backend
    environment:
      DATABASE_URL: postgresql://${dbName}_user:\${DB_PASSWORD}@db:5432/${dbName}_db
      DEBUG: "false"
      CORS_ORIGINS: \${CORS_ORIGINS:-http://localhost:3000}
    ports:
      - "8000:8000"
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped
`
    : "";

  return `services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ${dbName}_db
      POSTGRES_USER: ${dbName}_user
      POSTGRES_PASSWORD: \${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${dbName}_user -d ${dbName}_db"]
      interval: 10s
      timeout: 5s
      retries: 5
${backendService}
volumes:
  postgres_data:
`;
}

// ---------------------------------------------------------------------------
// Root package.json
// ---------------------------------------------------------------------------

function rootPackageJson(name: string, backendCmd: string): string {
  return `{
  "name": "${name}",
  "private": true,
  "workspaces": ["frontend"],
  "scripts": {
    "dev": "concurrently \\"npm run dev:backend\\" \\"npm run dev:frontend\\"",
    "dev:backend": "${backendCmd}",
    "dev:frontend": "npm run dev --workspace=frontend",
    "scaffold": "npx tsx scripts/scaffold.ts"
  },
  "devDependencies": {
    "concurrently": "^9",
    "tsx": "^4"
  }
}
`;
}

// ---------------------------------------------------------------------------
// Docs scaffold
// ---------------------------------------------------------------------------

function scaffoldDocs(root: string, name: string, stack: string): void {
  mkdir(path.join(root, "docs", "blogs"));
  write(
    path.join(root, "docs", "build-log.md"),
    `# Build Log — ${name}

A running record of decisions, lessons, and progress. Not committed to git — local only.

---

## Stack
${stack}

---

## Session 1 — Project Initialization

**Branch:** \`feat/initial-scaffold\`

**What was set up:**
- Scaffolded via scripts/scaffold.ts
- Docker Compose with Postgres
- Backend + Frontend boilerplate

---

## Up Next

- [ ] Define and build core feature

---

## Blog Posts to Write

`,
  );

  write(
    path.join(root, "docs", "blogs", "01-getting-started.md"),
    `# Blog 01 — Getting Started: ${name}

*Draft — not yet published*

## What We're Building

...

## The Stack

${stack}

## Setting Up the Project

...
`,
  );
}

// ---------------------------------------------------------------------------
// Template orchestrators
// ---------------------------------------------------------------------------

function scaffoldFastapiNextjs(root: string, name: string): void {
  scaffoldFastapiBackend(root, name);
  scaffoldNextjsFrontend(root, name);
  scaffoldDocs(
    root,
    name,
    "- Backend: FastAPI + Python\n- Frontend: Next.js (App Router) + TypeScript + Tailwind\n- Infra: Docker + PostgreSQL",
  );
  write(path.join(root, "docker-compose.yml"), dockerCompose(name, true));
  write(path.join(root, ".gitignore"), gitignore());
  write(path.join(root, ".env.example"), rootEnvExample(name));
  write(
    path.join(root, "package.json"),
    rootPackageJson(
      name,
      "cd backend && ./venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000",
    ),
  );
  write(
    path.join(root, "README.md"),
    rootReadme(
      name,
      "- FastAPI + Python backend\n- Next.js 16 frontend\n- PostgreSQL\n- Docker Compose",
      [
        "cd backend && python -m venv venv && ./venv/bin/pip install -r requirements.txt",
        "cd frontend && npm install",
        "cp .env.example .env && fill in values",
        "npm run dev",
      ],
    ),
  );
  console.log("\nNext steps:");
  console.log(
    "  cd backend && python -m venv venv && ./venv/bin/pip install -r requirements.txt",
  );
  console.log("  cd frontend && npm install");
  console.log("  cp .env.example .env  # then fill in API keys");
  console.log("  npm run dev");
}

function scaffoldDjangoNextjs(root: string, name: string): void {
  scaffoldDjangoBackend(root, name);
  scaffoldNextjsFrontend(root, name);
  scaffoldDocs(
    root,
    name,
    "- Backend: Django + DRF\n- Frontend: Next.js (App Router) + TypeScript + Tailwind\n- Infra: Docker + PostgreSQL",
  );
  write(path.join(root, "docker-compose.yml"), dockerCompose(name, true));
  write(path.join(root, ".gitignore"), gitignore());
  write(path.join(root, ".env.example"), rootEnvExample(name));
  write(
    path.join(root, "package.json"),
    rootPackageJson(
      name,
      "cd backend && ./venv/bin/python manage.py runserver",
    ),
  );
  write(
    path.join(root, "README.md"),
    rootReadme(
      name,
      "- Django + DRF backend\n- Next.js 16 frontend\n- PostgreSQL\n- Docker Compose",
      [
        "cd backend && python -m venv venv && ./venv/bin/pip install -r requirements.txt",
        "cd frontend && npm install",
        "cp .env.example .env && fill in values",
        "npm run dev",
      ],
    ),
  );
  console.log("\nNext steps:");
  console.log(
    "  cd backend && python -m venv venv && ./venv/bin/pip install -r requirements.txt",
  );
  console.log("  cd frontend && npm install");
  console.log("  cp .env.example .env  # then fill in values");
  console.log("  npm run dev");
}

function scaffoldFastapi(root: string, name: string): void {
  scaffoldFastapiBackend(root, name);
  scaffoldDocs(root, name, "- Backend: FastAPI + Python\n- Infra: Docker + PostgreSQL");
  write(path.join(root, "docker-compose.yml"), dockerCompose(name, true));
  write(path.join(root, ".gitignore"), gitignore());
  write(path.join(root, ".env.example"), rootEnvExample(name));
  write(
    path.join(root, "README.md"),
    rootReadme(
      name,
      "- FastAPI + Python\n- PostgreSQL\n- Docker Compose",
      [
        "python -m venv venv && ./venv/bin/pip install -r backend/requirements.txt",
        "cp .env.example .env",
        "cd backend && ../venv/bin/uvicorn app.main:app --reload",
      ],
    ),
  );
}

function scaffoldDjango(root: string, name: string): void {
  scaffoldDjangoBackend(root, name);
  scaffoldDocs(root, name, "- Backend: Django + DRF\n- Infra: Docker + PostgreSQL");
  write(path.join(root, "docker-compose.yml"), dockerCompose(name, true));
  write(path.join(root, ".gitignore"), gitignore());
  write(path.join(root, ".env.example"), rootEnvExample(name));
  write(
    path.join(root, "README.md"),
    rootReadme(
      name,
      "- Django + DRF\n- PostgreSQL\n- Docker Compose",
      [
        "python -m venv venv && ./venv/bin/pip install -r backend/requirements.txt",
        "cp .env.example .env",
        "cd backend && ../venv/bin/python manage.py runserver",
      ],
    ),
  );
}

function scaffoldNextjs(root: string, name: string): void {
  scaffoldNextjsFrontend(root, name);
  scaffoldDocs(root, name, "- Frontend: Next.js (App Router) + TypeScript + Tailwind");
  write(path.join(root, ".gitignore"), gitignore());
  write(
    path.join(root, "README.md"),
    rootReadme(
      name,
      "- Next.js 16 (App Router)\n- TypeScript + Tailwind v4",
      ["cd frontend && npm install", "npm run dev"],
    ),
  );
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  console.log(`\nScaffolding [${template}] project: ${projectName}`);
  console.log(`Output: ${outputDir}\n`);

  if (fs.existsSync(outputDir)) {
    console.error(`Error: ${outputDir} already exists`);
    process.exit(1);
  }

  mkdir(outputDir);

  switch (template) {
    case "fastapi-nextjs":
      scaffoldFastapiNextjs(outputDir, projectName);
      break;
    case "django-nextjs":
      scaffoldDjangoNextjs(outputDir, projectName);
      break;
    case "fastapi":
      scaffoldFastapi(outputDir, projectName);
      break;
    case "django":
      scaffoldDjango(outputDir, projectName);
      break;
    case "nextjs":
      scaffoldNextjs(outputDir, projectName);
      break;
  }

  console.log(`\n✓ Done — ${projectName} scaffolded at ${outputDir}`);
}

main();
