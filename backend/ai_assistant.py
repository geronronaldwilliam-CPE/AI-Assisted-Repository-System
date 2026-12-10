import logging
from typing import Optional

import httpx

from config import (
    AI_PROVIDER,
    GEMINI_API_KEY,
    GEMINI_MODEL,
    LOCAL_LLM_URL,
    LOCAL_MAIN_MODEL,
    LOCAL_SUB_MODEL,
)


logger = logging.getLogger("cpehub.ai")


def _select_local_model(user_message: str) -> str:
    """Route code/debugging requests to Qwen and general/grading tasks to Gemma."""
    q = user_message.lower()
    code_keywords = (
        "bug",
        "error",
        "fix",
        "code",
        "pin",
        "gpio",
        "dockerfile",
        "compile",
        "flash",
        "serial",
        "css",
        "html",
        "script",
    )
    if any(word in q for word in code_keywords):
        return LOCAL_SUB_MODEL
    return LOCAL_MAIN_MODEL


def _build_system_prompt(
    user: dict,
    active_repo: Optional[dict],
    projects_summary: list[dict],
    deploy_logs: list[str],
) -> str:
    base_instructions = (
        "You are CPE-Hub AI Assistant for Computer Engineering students and faculty at "
        "the University of Batangas Lipa Campus. Be concise, practical, and accurate. "
        "Focus on embedded systems (ESP32, Arduino, Raspberry Pi), Docker web containers, "
        "HTML/CSS/JS, and faculty code review feedback."
    )
    user_line = f"Current user: {user.get('name')} (Role: {user.get('role')})."

    if active_repo:
        extra_paths = [f.get("path", "") for f in active_repo.get("files", [])]
        code_excerpt = str(active_repo.get("code", ""))[:6000]
        readme_excerpt = str(active_repo.get("readme", ""))[:2000]
        logs_excerpt = "\n".join(deploy_logs[-20:]) if deploy_logs else "None"
        return (
            f"{base_instructions}\n{user_line}\n\n"
            f"Active Repository:\n"
            f"- Name: {active_repo.get('name')}\n"
            f"- Platform: {active_repo.get('device')}\n"
            f"- Status: {active_repo.get('status')}\n"
            f"- Description: {active_repo.get('desc')}\n"
            f"- Entry File: {active_repo.get('file')}\n"
            f"- Additional Files: {', '.join(extra_paths) if extra_paths else 'None'}\n"
            f"- Instructor Remarks: {active_repo.get('profRemarks') or 'None'}\n\n"
            f"Entry File Source Code:\n```\n{code_excerpt}\n```\n\n"
            f"README.md:\n{readme_excerpt or 'No README provided.'}\n\n"
            f"Recent Deploy / Console Logs:\n```\n{logs_excerpt}\n```"
        )

    summary_lines = [
        f"- {p.get('name')} ({p.get('device')}, {p.get('status')}, author: {p.get('ownerName')})"
        for p in projects_summary[:25]
    ]
    return (
        f"{base_instructions}\n{user_line}\n\n"
        f"Workspace Repositories ({len(projects_summary)} visible):\n"
        + ("\n".join(summary_lines) if summary_lines else "No repositories yet.")
    )


def _call_gemini(
    system_prompt: str,
    history: list[dict],
    message: str,
) -> dict:
    if not GEMINI_API_KEY:
        return {
            "reply": "GEMINI_API_KEY is not configured in backend/.env.",
            "provider": "gemini",
            "model": GEMINI_MODEL,
            "configured": False,
        }

    contents = []
    for item in history[-10:]:
        role = "model" if item.get("sender") == "ai" else "user"
        text = str(item.get("text", "")).strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})
    contents.append({"role": "user", "parts": [{"text": message}]})

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{GEMINI_MODEL}:generateContent"
    )
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.4, "maxOutputTokens": 900},
    }

    try:
        response = httpx.post(
            url,
            headers={"x-goog-api-key": GEMINI_API_KEY},
            json=payload,
            timeout=30.0,
        )
        if response.status_code != 200:
            logger.warning("gemini_api_failed status=%s", response.status_code)
            return {
                "reply": f"Gemini API returned HTTP {response.status_code}. Check GEMINI_API_KEY or quota.",
                "provider": "gemini",
                "model": GEMINI_MODEL,
                "configured": True,
            }
        data = response.json()
        parts = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [])
        )
        reply_text = "\n".join(
            p.get("text", "") for p in parts if isinstance(p, dict) and p.get("text")
        ).strip()
        return {
            "reply": reply_text or "No response generated.",
            "provider": "gemini",
            "model": GEMINI_MODEL,
            "configured": True,
        }
    except Exception as exc:
        logger.warning("gemini_api_error error_type=%s", type(exc).__name__)
        return {
            "reply": "Unable to reach Gemini API right now. Please try again.",
            "provider": "gemini",
            "model": GEMINI_MODEL,
            "configured": True,
        }


def _call_local_llm(
    system_prompt: str,
    history: list[dict],
    message: str,
) -> dict:
    model_name = _select_local_model(message)
    messages = [{"role": "system", "content": system_prompt}]
    for item in history[-10:]:
        role = "assistant" if item.get("sender") == "ai" else "user"
        text = str(item.get("text", "")).strip()
        if text:
            messages.append({"role": role, "content": text})
    messages.append({"role": "user", "content": message})

    try:
        response = httpx.post(
            LOCAL_LLM_URL,
            json={
                "model": model_name,
                "messages": messages,
                "temperature": 0.4,
            },
            timeout=60.0,
        )
        if response.status_code != 200:
            logger.warning("local_llm_failed status=%s model=%s", response.status_code, model_name)
            return {
                "reply": f"Local LLM ({model_name}) returned HTTP {response.status_code}.",
                "provider": "local",
                "model": model_name,
                "configured": True,
            }
        data = response.json()
        reply_text = (
            data.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
            .strip()
        )
        return {
            "reply": reply_text or "No response generated.",
            "provider": "local",
            "model": model_name,
            "configured": True,
        }
    except Exception as exc:
        logger.warning("local_llm_error error_type=%s", type(exc).__name__)
        return {
            "reply": f"Cannot connect to local LLM server at {LOCAL_LLM_URL}.",
            "provider": "local",
            "model": model_name,
            "configured": False,
        }


def generate_ai_reply(
    user: dict,
    message: str,
    active_repo: Optional[dict],
    projects_summary: list[dict],
    deploy_logs: list[str],
    history: list[dict],
) -> dict:
    """Generate an AI assistant reply via the configured provider (gemini or local)."""
    system_prompt = _build_system_prompt(user, active_repo, projects_summary, deploy_logs)
    if AI_PROVIDER == "local":
        return _call_local_llm(system_prompt, history, message)
    return _call_gemini(system_prompt, history, message)
