import os
from dotenv import load_dotenv


load_dotenv()


DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not configured.")

GITEA_URL = os.getenv("GITEA_URL")
GITEA_OWNER = os.getenv("GITEA_OWNER")
GITEA_TOKEN = os.getenv("GITEA_TOKEN")
ARDUINO_CLI_PATH = os.getenv("ARDUINO_CLI_PATH", r"C:\arduino-cli\arduino-cli.exe")

SESSION_SECRET = os.getenv("SESSION_SECRET")
if not SESSION_SECRET:
    raise RuntimeError("SESSION_SECRET is not configured.")

if len(SESSION_SECRET) < 32:
    raise RuntimeError("SESSION_SECRET must contain at least 32 characters.")
SESSION_COOKIE_NAME = "cpehub_session"
SESSION_MAX_AGE = int(os.getenv("SESSION_MAX_AGE", "43200"))

ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

AI_PROVIDER = os.getenv("AI_PROVIDER", "gemini").strip().lower()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
LOCAL_LLM_URL = os.getenv(
    "LOCAL_LLM_URL", "http://localhost:11434/v1/chat/completions"
).strip()
LOCAL_MAIN_MODEL = os.getenv("LOCAL_MAIN_MODEL", "gemma3").strip()
LOCAL_SUB_MODEL = os.getenv("LOCAL_SUB_MODEL", "qwen2.5-coder").strip()
