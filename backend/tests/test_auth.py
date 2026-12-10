from auth import (
    decode_session,
    encode_session,
    hash_password,
    verify_password,
)


def test_password_hash_round_trip():
    password_hash = hash_password("thesis-password")
    assert verify_password(password_hash, "thesis-password")
    assert not verify_password(password_hash, "incorrect-password")


def test_session_round_trip():
    user = {
        "name": "William",
        "email": "2320553@ub.edu.ph",
        "role": "Student",
        "studentId": "2320553",
    }
    decoded = decode_session(encode_session(user))
    assert decoded is not None
    assert decoded["email"] == user["email"]
    assert decoded["role"] == "Student"
