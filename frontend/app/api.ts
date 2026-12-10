export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export interface User {
  name: string;
  email: string;
  role: "Student" | "Admin";
  studentId: string;
}

export interface CommitLog {
  version: string;
  message: string;
  date: string;
}

export interface Project {
  id: number;
  name: string;
  desc: string;
  device: string;
  file: string;
  code: string;
  ownerEmail: string;
  ownerName: string;
  ownerId: string;
  status: string;
  profRemarks: string;
  updatedAt: string;
  giteaUrl?: string;
  cloneUrl?: string;
  commits: CommitLog[];
}

export interface ActivityItem {
  email: string;
  date: string;
  count: number;
}

export interface ProjectCreatePayload {
  name: string;
  desc: string;
  device: string;
  file: string;
  code: string;
  ownerEmail: string;
  ownerName: string;
  ownerId: string;
}

export interface ProjectUpdatePayload {
  name: string;
  desc: string;
  device: string;
  file: string;
  code: string;
  commitMessage: string;
}

export interface ReviewPayload {
  status: string;
  profRemarks: string;
}

async function request<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    let detail = `Request failed with HTTP ${response.status}.`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") detail = body.detail;
      else if (Array.isArray(body.detail)) {
        detail = body.detail
          .map((item: { loc?: Array<string | number>; msg?: string }) => {
            const field = item.loc?.at(-1);
            return field ? `${field}: ${item.msg ?? "Invalid value."}` : item.msg;
          })
          .filter(Boolean)
          .join(" ");
      }
    } catch {
      // Keep the status-based fallback.
    }
    throw new ApiError(response.status, detail);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ status: string; user: User }>("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () =>
    request<{ status: string; user: User }>("/api/me"),
  logout: () =>
    request<{ status: string }>("/api/logout", { method: "POST" }),
  projects: () =>
    request<Project[]>("/api/projects"),
  activity: (email: string) =>
    request<ActivityItem[]>(`/api/activity/${encodeURIComponent(email)}`),
  createProject: (body: ProjectCreatePayload) =>
    request<Project>("/api/projects", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateProject: (id: number, body: ProjectUpdatePayload) =>
    request<Project>(`/api/projects/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteProject: (id: number) =>
    request<{ status: string }>(`/api/projects/${id}`, {
      method: "DELETE",
    }),
  reviewProject: (id: number, body: ReviewPayload) =>
    request<Project>(`/api/projects/${id}/review`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  hardwarePorts: () =>
    request<{
      status: "ready" | "unavailable";
      cliInstalled: boolean;
      cliPath: string | null;
      ports: SerialPortInfo[];
    }>("/api/hardware/ports"),
  hardwareAction: (
    mode: "compile" | "upload",
    body: {
      code: string;
      device: string;
      port: string | null;
      file: string;
    }
  ) =>
    request<{
      success: boolean;
      status: "success" | "error" | "timeout";
      errorCode: string | null;
      fqbn: string;
      port: string | null;
      durationMs: number;
      logs: string;
    }>(`/api/hardware/${mode}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  dockerStatus: () =>
    request<{
      dockerRunning: boolean;
      message: string;
      containers: Array<{ name: string; status: string; ports: string }>;
    }>("/api/docker/status"),
  dockerAction: (
    mode: "build" | "run" | "stop",
    body: {
      repoName: string;
      code: string;
      hostPort: number;
    }
  ) =>
    request<{
      success: boolean;
      imageName?: string | null;
      containerName?: string | null;
      url?: string | null;
      logs: string;
    }>(`/api/docker/${mode}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
};

export interface SerialPortInfo {
  port: string;
  protocol: string;
  boardName: string;
  fqbn?: string;
}
