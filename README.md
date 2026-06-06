# IncidentIQ — AI-Powered SRE Incident Response Platform

IncidentIQ is an advanced Site Reliability Engineering (SRE) telemetry center and incident responder. It features dynamic multiline log parsing, a vector database layer with **pgvector HNSW indexes** for sub-millisecond similarity lookups, and local LLM-orchestrated **Retrieval-Augmented Generation (RAG)** for automated Root Cause Analysis (RCA), postmortem generation, and real-time interactive SRE assistance.

---

## 🏗️ Architecture Overview

```mermaid
graph TD
    A[React Dashboard] -- Proxied API calls --> B[FastAPI Backend]
    B -- Ingestion / Embeddings --> C[(pgvector PostgreSQL)]
    B -- Cosine Similarity Search --> C
    B -- Context-Grounded Prompts --> D[Ollama Local LLM]
```

### Key Technical Highlights
* **HNSW (Hierarchical Navigable Small World) Indexing**: Configured with `vector_cosine_ops` to enable rapid ANN semantic log retrieval.
* **Granular Status Lifecycles**: Automatic tracking of states (`OPEN` ➔ `INVESTIGATING` ➔ `RESOLVED`) with timestamp triggers.
* **Context-Aware RAG Engine**: Combines similar log patterns, historical incident metadata, and current logs to ground LLM inference, preventing hallucinations.

---

## 📂 Folder Structure

```
incidentiq/
├── backend/                  # FastAPI & SQLAlchemy Database Layer
│   ├── app/                  # Main server routes, models, schemas, and AI services
│   ├── alembic/              # Database migration schemas
│   ├── tests/                # Unit & Integration tests
│   ├── docker/               # PostgreSQL & Pgvector Docker configuration
│   ├── .env.example          # Template for backend settings
│   └── requirements.txt      # Python dependencies
│
└── frontend/                 # Vite, React, & TypeScript UI Layer
    ├── src/                  # React components, routing layouts, and pages
    ├── public/               # Static assets
    ├── .env.example          # Template for frontend proxy config
    └── package.json          # Node dependencies
```

---

## 🚀 Getting Started

### 1. Database Setup
Start the PostgreSQL container with `pgvector` pre-installed:
```bash
cd backend
docker-compose up -d
```

### 2. Backend Installation & Migration
Activate the virtual environment, install requirements, and run alembic migrations:
```bash
cd backend
source venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
```

Start the FastAPI development server:
```bash
uvicorn app.main:app --port 8003 --reload
```

### 3. Local LLM Service (Ollama)
Ensure [Ollama](https://ollama.com/) is installed and running locally on port `11434`.

Pull the default language model:
```bash
ollama pull qwen2.5:1.5b
```

*(Optional)* Create the default model tag configured in the `.env` mapping:
```bash
ollama create qwen3:8b --from qwen2.5:1.5b
```

### 4. Frontend Dashboard Setup
Install packages and launch the Vite development server:
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173/` in your browser.

---

## 🛠️ REST API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/incidents` | `GET` | List all incidents (sorted newest first) |
| `/incidents` | `POST` | Create a new system incident |
| `/incidents/{id}/status` | `PATCH` | Transition incident state (OPEN/INVESTIGATING/RESOLVED) |
| `/incidents/{id}/logs/bulk` | `POST` | Bulk parse, chunk, and index log files into pgvector |
| `/incidents/{id}/search` | `POST` | Semantic similarity search using cosine distance |
| `/incidents/{id}/analyze` | `POST` | Run RAG pipeline to generate AI Root Cause Analysis |
| `/incidents/{id}/postmortem` | `POST` | Compile complete Markdown incident postmortems & timelines |
| `/incidents/{id}/chat` | `POST` | Live interactive chat grounded in vector search results |
