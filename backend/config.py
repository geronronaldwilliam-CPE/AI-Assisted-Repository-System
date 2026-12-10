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
