import base64
import binascii
import json
import logging
import re
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, replace
from typing import Optional

from config import GITEA_OWNER, GITEA_TOKEN, GITEA_URL


logger = logging.getLogger("cpehub.gitea")


class GiteaRequestError(RuntimeError):
    pass


@dataclass(frozen=True)
class GiteaSyncResult:
    commit_sha: Optional[str]
    repo_name: str
    file_path: str
    repository_created: bool
    previous_file_exists: bool
    previous_file_content: Optional[str]


def slugify_repo_name(name: str) -> str:
    clean = re.sub(r"[^a-zA-Z0-9._-]+", "-", name.strip()).strip("-")
    return clean.lower() or "cpehub-project"


def gitea_request(
    method: str,
    endpoint: str,
    payload: Optional[dict] = None,
    *,
    allow_not_found: bool = False,
):
    if not GITEA_TOKEN:
        return None
    url = f"{GITEA_URL}/api/v1{endpoint}"
    headers = {
        "Authorization": f"token {GITEA_TOKEN}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    data_bytes = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data_bytes, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as error:
        error.close()
        if error.code == 404 and allow_not_found:
            return None
        logger.warning(
            "gitea_request_failed method=%s endpoint=%s status=%s",
            method,
            endpoint,
            error.code,
        )
        raise GiteaRequestError(
            f"Gitea returned HTTP {error.code} for {method} {endpoint}."
        ) from error
    except (
        urllib.error.URLError,
        TimeoutError,
        OSError,
        json.JSONDecodeError,
    ) as error:
        logger.warning(
            "gitea_request_error method=%s endpoint=%s error_type=%s",
            method,
            endpoint,
            type(error).__name__,
        )
        raise GiteaRequestError(
            f"Gitea request failed for {method} {endpoint}."
        ) from error


def _file_endpoint(repo_name: str, file_path: str) -> str:
    return (
        f"/repos/{GITEA_OWNER}/{slugify_repo_name(repo_name)}/contents/"
        f"{urllib.parse.quote(file_path, safe='/')}"
    )


def _previous_file_content(file_info: Optional[dict]) -> Optional[str]:
    if not file_info:
        return None
    content = file_info.get("content")
    if not isinstance(content, str):
        raise GiteaRequestError("Gitea file response did not include file content.")
    if file_info.get("encoding") == "base64":
        try:
            return base64.b64decode(content).decode("utf-8")
        except (ValueError, UnicodeDecodeError) as error:
            raise GiteaRequestError(
                "The existing Gitea file could not be decoded for rollback."
            ) from error
    return content


def sync_project_to_gitea_result(
    repo_name: str,
    desc: str,
    file_path: str,
    code: str,
    commit_msg: str,
    owner_name: str,
    owner_email: str,
) -> GiteaSyncResult:
    result = GiteaSyncResult(
        commit_sha=None,
        repo_name=repo_name,
        file_path=file_path,
        repository_created=False,
        previous_file_exists=False,
        previous_file_content=None,
    )
    if not GITEA_TOKEN:
        return result

    slug = slugify_repo_name(repo_name)
    remote_mutation_started = False
    try:
        repo_info = gitea_request(
            "GET", f"/repos/{GITEA_OWNER}/{slug}", allow_not_found=True
        )
        if repo_info is None:
            created = gitea_request(
                "POST",
                "/user/repos",
                {
                    "name": slug,
                    "description": desc,
                    "private": False,
                    "auto_init": True,
                    "default_branch": "main",
                },
            )
            if not created:
                raise GiteaRequestError("Gitea did not create the repository.")
            result = replace(result, repository_created=True)

        file_endpoint = _file_endpoint(repo_name, file_path)
        existing_file = gitea_request(
            "GET", file_endpoint, allow_not_found=True
        )
        result = GiteaSyncResult(
            commit_sha=result.commit_sha,
            repo_name=result.repo_name,
            file_path=result.file_path,
            repository_created=result.repository_created,
            previous_file_exists=existing_file is not None,
            previous_file_content=_previous_file_content(existing_file),
        )
        file_payload = {
            "content": base64.b64encode(code.encode("utf-8")).decode("utf-8"),
            "message": commit_msg,
            "branch": "main",
            "author": {"name": owner_name, "email": owner_email},
            "committer": {"name": owner_name, "email": owner_email},
        }
        if existing_file and isinstance(existing_file, dict) and existing_file.get("sha"):
            file_payload["sha"] = existing_file["sha"]
            remote_mutation_started = True
            response = gitea_request("PUT", file_endpoint, file_payload)
        else:
            remote_mutation_started = True
            response = gitea_request("POST", file_endpoint, file_payload)

        commit_sha = ""
        if isinstance(response, dict):
            commit_sha = response.get("commit", {}).get("sha", "")
        return GiteaSyncResult(
            commit_sha=commit_sha[:7] if commit_sha else None,
            repo_name=result.repo_name,
            file_path=result.file_path,
            repository_created=result.repository_created,
            previous_file_exists=result.previous_file_exists,
            previous_file_content=result.previous_file_content,
        )
    except GiteaRequestError as error:
        if result.repository_created:
            try:
                if not delete_gitea_repo(repo_name):
                    raise GiteaRequestError("Gitea repository cleanup was rejected.")
            except GiteaRequestError as cleanup_error:
                logger.exception(
                    "gitea_create_cleanup_failed repository=%s", slug
                )
                raise GiteaRequestError(
                    "Gitea synchronization failed and the new repository could not be removed."
                ) from cleanup_error
        elif remote_mutation_started:
            try:
                compensate_project_sync(
                    result,
                    owner_name,
                    owner_email,
                    "Restore repository after an interrupted synchronization",
                )
            except GiteaRequestError as compensation_error:
                logger.exception(
                    "gitea_sync_compensation_failed repository=%s", slug
                )
                raise GiteaRequestError(
                    "Gitea synchronization failed and automatic compensation also failed."
                ) from compensation_error
        raise error


def compensate_project_sync(
    result: GiteaSyncResult,
    owner_name: str,
    owner_email: str,
    commit_msg: str,
) -> None:
    if not GITEA_TOKEN:
        return
    if result.repository_created:
        if not delete_gitea_repo(result.repo_name):
            raise GiteaRequestError("Gitea rejected cleanup of the new repository.")
        return

    file_endpoint = _file_endpoint(result.repo_name, result.file_path)
    current_file = gitea_request("GET", file_endpoint, allow_not_found=True)
    if not current_file:
        if result.previous_file_exists:
            raise GiteaRequestError(
                "The updated Gitea file is missing, so its prior content could not be restored."
            )
        return

    current_sha = current_file.get("sha") if isinstance(current_file, dict) else None
    if not current_sha:
        raise GiteaRequestError("Gitea did not return the current file revision.")
    if result.previous_file_exists:
        if result.previous_file_content is None:
            raise GiteaRequestError("The previous Gitea file content was not captured.")
        gitea_request(
            "PUT",
            file_endpoint,
            {
                "sha": current_sha,
                "content": base64.b64encode(
                    result.previous_file_content.encode("utf-8")
                ).decode("utf-8"),
                "message": commit_msg,
                "branch": "main",
                "author": {"name": owner_name, "email": owner_email},
                "committer": {"name": owner_name, "email": owner_email},
            },
        )
    else:
        gitea_request(
            "DELETE",
            file_endpoint,
            {
                "sha": current_sha,
                "message": commit_msg,
                "branch": "main",
                "author": {"name": owner_name, "email": owner_email},
                "committer": {"name": owner_name, "email": owner_email},
            },
        )


def sync_project_to_gitea(
    repo_name: str,
    desc: str,
    file_path: str,
    code: str,
    commit_msg: str,
    owner_name: str,
    owner_email: str,
) -> Optional[str]:
    result = sync_project_to_gitea_result(
        repo_name=repo_name,
        desc=desc,
        file_path=file_path,
        code=code,
        commit_msg=commit_msg,
        owner_name=owner_name,
        owner_email=owner_email,
    )
    return result.commit_sha


def delete_gitea_repo(repo_name: str) -> bool:
    if not GITEA_TOKEN:
        return True
    slug = slugify_repo_name(repo_name)
    result = gitea_request("DELETE", f"/repos/{GITEA_OWNER}/{slug}")
    return result is not None


def sync_additional_files_to_gitea(
    repo_name: str,
    files: list[dict],
    commit_msg: str,
    owner_name: str,
    owner_email: str,
) -> None:
    """Push README.md and extra folder files to an existing Gitea repository."""
    if not GITEA_TOKEN or not files:
        return
    for item in files:
        file_path = str(item.get("path", "")).strip()
        content = str(item.get("content", ""))
        if not file_path:
            continue
        if item.get("encoding") == "base64":
            try:
                base64.b64decode(content, validate=True)
            except (ValueError, binascii.Error) as error:
                raise GiteaRequestError(
                    f"Base64 content is invalid for {file_path}."
                ) from error
            encoded_content = content
        else:
            encoded_content = base64.b64encode(content.encode("utf-8")).decode("utf-8")
        endpoint = _file_endpoint(repo_name, file_path)
        existing = gitea_request("GET", endpoint, allow_not_found=True)
        payload = {
            "content": encoded_content,
            "message": f"{commit_msg} ({file_path})",
            "branch": "main",
            "author": {"name": owner_name, "email": owner_email},
            "committer": {"name": owner_name, "email": owner_email},
        }
        if existing and isinstance(existing, dict) and existing.get("sha"):
            payload["sha"] = existing["sha"]
            gitea_request("PUT", endpoint, payload)
        else:
            gitea_request("POST", endpoint, payload)


def list_repo_tree(repo_name: str, ref: str = "main") -> list[dict]:
    """List repository files from Gitea git trees API."""
    if not GITEA_TOKEN:
        return []
    slug = slugify_repo_name(repo_name)
    data = gitea_request(
        "GET",
        f"/repos/{GITEA_OWNER}/{slug}/git/trees/{urllib.parse.quote(ref, safe='')}?recursive=1",
        allow_not_found=True,
    )
    if not isinstance(data, dict):
        return []
    tree = data.get("tree", [])
    if not isinstance(tree, list):
        return []
    return [
        {
            "path": entry.get("path", ""),
            "type": entry.get("type", "blob"),
            "size": entry.get("size", 0),
        }
        for entry in tree
        if entry.get("type") == "blob" and entry.get("path")
    ]


def get_repo_file_content(
    repo_name: str,
    file_path: str,
    ref: str = "main",
) -> Optional[dict[str, str]]:
    """Fetch a single file from Gitea while preserving its text or binary encoding."""
    if not GITEA_TOKEN:
        return None
    endpoint = f"{_file_endpoint(repo_name, file_path)}?ref={urllib.parse.quote(ref, safe='')}"
    data = gitea_request("GET", endpoint, allow_not_found=True)
    if not isinstance(data, dict):
        return None
    content = data.get("content")
    if not isinstance(content, str):
        return None
    if data.get("encoding") == "base64":
        try:
            raw_content = base64.b64decode(content)
        except (ValueError, binascii.Error):
            return None
        return {
            "content": base64.b64encode(raw_content).decode("ascii"),
            "encoding": "base64",
        }
    return {"content": content, "encoding": "utf8"}


def get_repo_commit_diff(repo_name: str, sha: str) -> Optional[str]:
    """Fetch unified git diff for a specific commit SHA from Gitea."""
    if not GITEA_TOKEN or not sha:
        return None
    slug = slugify_repo_name(repo_name)
    clean_sha = urllib.parse.quote(sha.strip(), safe="")
    url = f"{GITEA_URL}/api/v1/repos/{GITEA_OWNER}/{slug}/git/commits/{clean_sha}.diff"
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"token {GITEA_TOKEN}",
            "Accept": "text/plain",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:
            return resp.read().decode("utf-8", errors="replace")
    except Exception as exc:
        logger.warning(
            "gitea_commit_diff_failed repository=%s error_type=%s",
            slug,
            type(exc).__name__,
        )
        return None
