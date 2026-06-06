import json
import ollama

from app.core.config import settings

# ─────────────────────────────────────────────────────────────────────────────
# Shared helpers
# ─────────────────────────────────────────────────────────────────────────────

def _clean_json(raw: str) -> str:
    """Strip accidental markdown fences the model sometimes adds."""
    return raw.strip().lstrip("```json").lstrip("```").rstrip("```").strip()


def _chat(messages: list[dict], temperature: float = 0.2) -> str:
    response = ollama.chat(
        model=settings.OLLAMA_MODEL,
        messages=messages,
        options={"temperature": temperature},
    )
    return response["message"]["content"]


# ─────────────────────────────────────────────────────────────────────────────
# RCA Generation
# ─────────────────────────────────────────────────────────────────────────────

RCA_SYSTEM = """You are a senior Site Reliability Engineer (SRE) specializing in root cause analysis.

Analyze the logs and historical incident context, then produce a structured RCA.

Always respond in valid JSON with exactly these keys:
- root_cause: string
- impact: string
- resolution: string
- preventive_actions: list of strings
"""


def generate_rca(
    current_logs: list[str],
    relevant_chunks: list[str],
    similar_incidents: list[dict],
) -> dict:
    """
    Phase 3.10 — Send RAG context to Ollama, return structured RCA dict.

    Args:
        current_logs:       Raw log lines for the incident
        relevant_chunks:    Semantically similar log chunks (pgvector search)
        similar_incidents:  Historical incidents with similar embeddings

    Returns:
        dict with: root_cause, impact, resolution, preventive_actions
    """
    prompt = f"""Analyze the following incident data and generate a Root Cause Analysis.

## Current Logs
{chr(10).join(current_logs) or 'No logs available.'}

## Semantically Relevant Log Chunks
{chr(10).join(f'- {c}' for c in relevant_chunks) or 'None found.'}

## Similar Historical Incidents
{chr(10).join(f"- Incident #{i.get('incident_id')}: {i.get('chunk_text')}" for i in similar_incidents) or 'None found.'}

Respond ONLY with a JSON object. No markdown fences, no explanation outside JSON."""

    raw = _chat([
        {"role": "system", "content": RCA_SYSTEM},
        {"role": "user",   "content": prompt},
    ])
    return json.loads(_clean_json(raw))


# ─────────────────────────────────────────────────────────────────────────────
# Postmortem Generation
# ─────────────────────────────────────────────────────────────────────────────

POSTMORTEM_SYSTEM = """You are a senior SRE writing a formal incident postmortem.

Given incident data, produce a comprehensive postmortem document in JSON format with exactly these keys:
- summary: string (2-3 sentence executive summary)
- timeline: list of strings (chronological events inferred from logs)
- root_cause: string
- impact: string
- resolution: string
- preventive_actions: list of strings
- lessons_learned: string
"""


def generate_postmortem(
    incident_title: str,
    incident_description: str,
    current_logs: list[str],
    relevant_chunks: list[str],
    similar_incidents: list[dict],
) -> dict:
    """
    Generates a structured postmortem report from incident context.
    More comprehensive than RCA — includes timeline and lessons learned.
    """
    prompt = f"""Write a postmortem for the following incident.

## Incident
Title: {incident_title}
Description: {incident_description}

## Raw Logs
{chr(10).join(current_logs) or 'No logs available.'}

## Key Log Patterns (Semantic Search)
{chr(10).join(f'- {c}' for c in relevant_chunks) or 'None found.'}

## Similar Past Incidents
{chr(10).join(f"- Incident #{i.get('incident_id')}: {i.get('chunk_text')}" for i in similar_incidents) or 'None found.'}

Respond ONLY with a JSON object. No markdown fences."""

    raw = _chat([
        {"role": "system", "content": POSTMORTEM_SYSTEM},
        {"role": "user",   "content": prompt},
    ], temperature=0.3)

    return json.loads(_clean_json(raw))


# ─────────────────────────────────────────────────────────────────────────────
# Chat / Q&A
# ─────────────────────────────────────────────────────────────────────────────

CHAT_SYSTEM = """You are an AI assistant helping engineers investigate incidents.

You are given relevant log excerpts from an incident. Use them to answer questions accurately.
If the answer isn't in the logs, say so — do not guess.

Respond in valid JSON with exactly these keys:
- answer: string
- sources: list of strings (the exact log lines you used to answer)
"""


def answer_question(
    question: str,
    relevant_chunks: list[str],
) -> dict:
    """
    Phase — Chat with Incidents

    Uses semantic search results as grounding context to answer
    a natural language question about the incident.

    Example:
        question: "When did the database start failing?"
        → scans log timestamps in relevant_chunks and answers
    """
    context = "\n".join(f"- {c}" for c in relevant_chunks) or "No relevant logs found."

    prompt = f"""Relevant log excerpts:
{context}

Question: {question}

Respond ONLY with a JSON object."""

    raw = _chat([
        {"role": "system", "content": CHAT_SYSTEM},
        {"role": "user",   "content": prompt},
    ], temperature=0.1)   # Very low temp for factual Q&A

    return json.loads(_clean_json(raw))
