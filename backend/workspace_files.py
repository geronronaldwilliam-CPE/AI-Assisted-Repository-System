import os
from pathlib import PurePosixPath
from typing import Optional


def write_safe_extra_files(
    base_dir: str,
    extra_files: Optional[list[dict]],
) -> set[str]:
    """Write validated relative files under base_dir and return lowercased relative paths."""
    written: set[str] = set()
    if not extra_files:
        return written

    base_abs = os.path.abspath(base_dir)
    for item in extra_files:
        raw_path = str(item.get("path", "")).strip().replace("\\", "/")
        posix = PurePosixPath(raw_path)
        if not raw_path or posix.is_absolute() or ".." in posix.parts:
            continue
        target_abs = os.path.abspath(os.path.join(base_abs, *posix.parts))
        if os.path.commonpath([base_abs, target_abs]) != base_abs:
            continue
        os.makedirs(os.path.dirname(target_abs), exist_ok=True)
        with open(target_abs, "w", encoding="utf-8") as file_handle:
            file_handle.write(str(item.get("content", "")))
        written.add(raw_path.lower())
    return written
