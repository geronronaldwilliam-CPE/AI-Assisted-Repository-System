import base64
import hashlib
import hmac
import json
import os
import time
from threading import Lock
from collections import defaultdict
from typing import Optional

from fastapi import Depends, HTTPException, Request

from config import SESSION_COOKIE_NAME, SESSION_MAX_AGE, SESSION_SECRET


LOGIN_ATTEMPT_LIMIT = int(os.getenv("LOGIN_ATTEMPT_LIMIT", "5"))
LOGIN_LOCKOUT_SECONDS = int(os.getenv("LOGIN_LOCKOUT_SECONDS", "300"))
_login_attempts = defaultdict(list)
_login_attempts_lock = Lock()


def hash_password(password: str) -> str:
    iterations = 600_000
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        iterations,
    )
    return (
        f"pbkdf2_sha256${iterations}${base64.urlsafe_b64encode(salt).decode('ascii')}"
        f"${base64.urlsafe_b64encode(digest).decode('ascii')}"
    )


def verify_password(password_hash: str, password: str) -> bool:
    try:
        algorithm, iterations_text, salt_text, digest_text = password_hash.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        iterations = int(iterations_text)
        salt = base64.urlsafe_b64decode(salt_text)
        expected = base64.urlsafe_b64decode(digest_text)
        actual = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt,
            iterations,
        )
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def check_login_attempt(email: str) -> bool:
    now = time.time()
    key = email.strip().lower()
    with _login_attempts_lock:
        recent = [
            timestamp
            for timestamp in _login_attempts[key]
            if timestamp > now - LOGIN_LOCKOUT_SECONDS
        ]
        _login_attempts[key] = recent
        return len(recent) >= LOGIN_ATTEMPT_LIMIT


def record_failed_login(email: str) -> None:
    key = email.strip().lower()
    with _login_attempts_lock:
        _login_attempts[key].append(time.time())


def clear_login_attempts(email: str) -> None:
    key = email.strip().lower()
    with _login_attempts_lock:
        _login_attempts.pop(key, None)


def encode_session(user: dict) -> str:
    payload = {
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "studentId": user["studentId"],
        "exp": int(time.time()) + SESSION_MAX_AGE,
    }
    payload_bytes = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    payload_encoded = base64.urlsafe_b64encode(payload_bytes).rstrip(b"=").decode("ascii")
    signature = hmac.new(
        SESSION_SECRET.encode("utf-8"),
        payload_encoded.encode("ascii"),
        hashlib.sha256,
    ).digest()
    signature_encoded = base64.urlsafe_b64encode(signature).rstrip(b"=").decode("ascii")
    return f"{payload_encoded}.{signature_encoded}"


def decode_session(cookie_value: str) -> Optional[dict]:
    try:
        payload_encoded, signature_encoded = cookie_value.split(".", 1)
        signature = base64.urlsafe_b64decode(
            signature_encoded + "=" * (-len(signature_encoded) % 4)
        )
        expected = hmac.new(
            SESSION_SECRET.encode("utf-8"),
            payload_encoded.encode("ascii"),
            hashlib.sha256,
        ).digest()
        if not hmac.compare_digest(signature, expected):
            return None
        payload_bytes = base64.urlsafe_b64decode(
            payload_encoded + "=" * (-len(payload_encoded) % 4)
        )
        payload = json.loads(payload_bytes.decode("utf-8"))
        if int(payload.get("exp", 0)) <= int(time.time()):
            return None
        if payload.get("role") not in {"Student", "Admin"}:
            return None
        return payload
    except Exception:
        return None


def get_current_user(request: Request) -> dict:
    cookie_value = request.cookies.get(SESSION_COOKIE_NAME)
    if not cookie_value:
        raise HTTPException(status_code=401, detail="Authentication required.")
    user = decode_session(cookie_value)
    if not user:
        raise HTTPException(status_code=401, detail="Session expired or invalid.")
    return user


def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user["role"] != "Admin":
        raise HTTPException(status_code=403, detail="Administrator access required.")
    return current_user
