import os

from fastapi.testclient import TestClient

os.environ.setdefault("STUDENT_EMAIL", "2320553@ub.edu.ph")
os.environ.setdefault("STUDENT_PASSWORD", "admin")
os.environ.setdefault("STUDENT_NAME", "William")
os.environ.setdefault("STUDENT_ID", "2320553")
os.environ.setdefault("ADMIN_EMAIL", "prof@ub.edu.ph")
os.environ.setdefault("ADMIN_PASSWORD", "admin")
os.environ.setdefault("ADMIN_NAME", "Engr. Dela Cruz")

from app import app


client = TestClient(app)


def test_liveness_endpoint():
    response = client.get("/health/live")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_projects_require_authentication():
    response = client.get("/api/projects")
    assert response.status_code == 401


def test_student_login_and_session():
    response = client.post(
        "/api/login",
        json={"email": "2320553@ub.edu.ph", "password": "admin"},
        headers={"Origin": "http://localhost:3000"},
    )
    assert response.status_code == 200
    assert response.json()["user"]["role"] == "Student"

    session = client.get("/api/me")
    assert session.status_code == 200
    assert session.json()["user"]["email"] == "2320553@ub.edu.ph"

    logout = client.post(
        "/api/logout",
        headers={"Origin": "http://localhost:3000"},
    )
    assert logout.status_code == 200
    assert client.get("/api/me").status_code == 401


def test_admin_login_and_review_authorization():
    login = client.post(
        "/api/login",
        json={"email": "prof@ub.edu.ph", "password": "admin"},
        headers={"Origin": "http://localhost:3000"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["role"] == "Admin"
