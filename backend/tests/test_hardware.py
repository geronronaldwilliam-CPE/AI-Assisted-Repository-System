from types import SimpleNamespace

import hardware


def test_compile_returns_structured_status(monkeypatch):
    monkeypatch.setattr(hardware, "get_arduino_cli_bin", lambda: "arduino-cli")
    monkeypatch.setattr(
        hardware.subprocess,
        "run",
        lambda *args, **kwargs: SimpleNamespace(
            returncode=0,
            stdout="Compiled.",
            stderr="",
        ),
    )

    result = hardware.run_arduino_cli(
        code="void setup() {}",
        device="ESP32",
    )

    assert result["success"] is True
    assert result["status"] == "success"
    assert result["errorCode"] is None
    assert result["fqbn"] == "esp32:esp32:esp32"
    assert result["durationMs"] >= 0
    assert "Compiled." in result["logs"]
