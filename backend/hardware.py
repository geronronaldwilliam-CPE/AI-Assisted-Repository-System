import json
import logging
import os
import shutil
import subprocess
import tempfile
import time
from typing import Optional

from fastapi import HTTPException

from config import ARDUINO_CLI_PATH


logger = logging.getLogger("cpehub.hardware")


def get_arduino_cli_bin() -> Optional[str]:
    if os.path.isfile(ARDUINO_CLI_PATH):
        return ARDUINO_CLI_PATH
    return shutil.which("arduino-cli")


def resolve_fqbn(device: str) -> str:
    d = (device or "").strip().lower()
    if "mega" in d:
        return "arduino:avr:mega"
    if "nano" in d:
        return "arduino:avr:nano"
    if "arduino" in d or "uno" in d:
        return "arduino:avr:uno"
    return "esp32:esp32:esp32"


def detect_serial_ports() -> list[dict]:
    cli_bin = get_arduino_cli_bin()
    if not cli_bin:
        return []
    try:
        proc = subprocess.run(
            [cli_bin, "board", "list", "--format", "json"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=15,
        )
        if proc.returncode != 0 or not proc.stdout.strip():
            return []

        raw = json.loads(proc.stdout)
        entries = raw.get("detected_ports", []) if isinstance(raw, dict) else raw
        ports = []
        for item in entries:
            port_info = item.get("port", {})
            address = port_info.get("address")
            if not address:
                continue
            boards = item.get("matching_boards", [])
            board_name = (
                boards[0].get("name")
                if boards
                else port_info.get("protocol_label", "Serial Port (USB)")
            )
            fqbn = boards[0].get("fqbn", "") if boards else ""
            ports.append(
                {
                    "port": address,
                    "protocol": port_info.get("protocol", "serial"),
                    "boardName": board_name,
                    "fqbn": fqbn,
                }
            )
        return ports
    except Exception as e:
        logger.warning(
            "arduino_port_scan_failed error_type=%s",
            type(e).__name__,
        )
        return []


def run_arduino_cli(
    code: str,
    device: str,
    port: Optional[str] = None,
    upload: bool = False,
) -> dict:
    started_at = time.perf_counter()
    cli_bin = get_arduino_cli_bin()
    if not cli_bin:
        raise HTTPException(
            status_code=500,
            detail=f"arduino-cli.exe not found at {ARDUINO_CLI_PATH}. Please verify installation.",
        )

    fqbn = resolve_fqbn(device)

    if upload and not port:
        detected = detect_serial_ports()
        if not detected:
            return {
                "success": False,
                "status": "error",
                "errorCode": "serial_port_not_found",
                "fqbn": fqbn,
                "port": None,
                "durationMs": round((time.perf_counter() - started_at) * 1000),
                "logs": "[ERROR] No USB COM port detected. Plug in your ESP32/Arduino board and check Device Manager.",
            }
        port = detected[0]["port"]

    with tempfile.TemporaryDirectory(prefix="cpehub_build_") as tmp_dir:
        sketch_dir = os.path.join(tmp_dir, "cpehub_sketch")
        os.makedirs(sketch_dir, exist_ok=True)
        sketch_file = os.path.join(sketch_dir, "cpehub_sketch.ino")

        with open(sketch_file, "w", encoding="utf-8") as f:
            f.write(code)

        cmd = [cli_bin, "compile", "--fqbn", fqbn]
        if upload and port:
            cmd.extend(["--upload", "-p", port])
        cmd.append(sketch_dir)

        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=120,
            )
            combined_output = "\n".join(
                part.strip()
                for part in [proc.stdout, proc.stderr]
                if part and part.strip()
            )
            action_label = (
                f"Compile & Flash ({port})" if upload else "Verify & Compile"
            )
            header = (
                f"[CPE-HUB HARDWARE] {action_label} | Target FQBN: {fqbn}\n"
            )
            logger.info(
                "arduino_operation_complete operation=%s fqbn=%s return_code=%s duration_ms=%s",
                "upload" if upload else "compile",
                fqbn,
                proc.returncode,
                round((time.perf_counter() - started_at) * 1000),
            )
            return {
                "success": proc.returncode == 0,
                "status": "success" if proc.returncode == 0 else "error",
                "errorCode": None if proc.returncode == 0 else "arduino_cli_failed",
                "fqbn": fqbn,
                "port": port,
                "durationMs": round((time.perf_counter() - started_at) * 1000),
                "logs": header + (combined_output or "Completed with no output."),
            }
        except subprocess.TimeoutExpired:
            logger.warning(
                "arduino_operation_timeout operation=%s fqbn=%s duration_ms=%s",
                "upload" if upload else "compile",
                fqbn,
                round((time.perf_counter() - started_at) * 1000),
            )
            return {
                "success": False,
                "status": "timeout",
                "errorCode": "arduino_cli_timeout",
                "fqbn": fqbn,
                "port": port,
                "durationMs": round((time.perf_counter() - started_at) * 1000),
                "logs": "[TIMEOUT] Compilation/Upload exceeded 120 seconds. Hold the BOOT button on ESP32 if flashing hangs.",
            }
