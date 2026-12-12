"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  api,
  ApiError,
  getSerialWsUrl,
  type ActivityItem,
  type Project,
  type RepoFileItem,
  type SerialPortInfo,
  type User,
} from "./api";
import { CheckCircle2, X } from "lucide-react";
import LoginView from "./components/login-view";
import DashboardView from "./components/dashboard-view";
import EnrollmentView from "./components/enrollment-view";
import RepositoryDetailView from "./components/repository-detail-view";
import AiAssistantSidebar from "./components/ai-assistant-sidebar";
import WorkspaceHeader from "./components/workspace-header";
import UiIcon from "./components/ui-icon";
import { useAiAssistant } from "./hooks/use-ai-assistant";

const subscribeTheme = (callback: () => void) => {
  window.addEventListener("storage", callback);
  window.addEventListener("cpehub-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("cpehub-theme-change", callback);
  };
};

const getThemeSnapshot = (): "dark" | "light" =>
  window.localStorage.getItem("cpehub_theme") === "light" ? "light" : "dark";

const getThemeServerSnapshot = (): "dark" | "light" => "dark";

const IMAGE_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".svg",
  ".bmp",
]);

export default function CPEHubV2() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [mutationBusy, setMutationBusy] = useState<string | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(false);

  const [projects, setProjects] = useState<Project[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const repositoryPath = pathname.match(
    /^\/repositories\/(\d+)(?:\/(code|commits|deploy|settings))?$/
  );
  const isRepositoryPath = /^\/repositories\/\d+(?:\/(?:code|commits|deploy|settings))?$/.test(
    pathname
  );
  const routeRepoId = repositoryPath ? Number(repositoryPath[1]) : null;
  const activeRepo = routeRepoId
    ? projects.find((project) => project.id === routeRepoId) ?? null
    : null;
  const repoSubTab =
    (repositoryPath?.[2] as "code" | "commits" | "deploy" | "settings" | undefined) ??
    "code";
  const view =
    pathname === "/enroll"
      ? "enroll"
      : routeRepoId !== null
        ? "repo-detail"
        : "dashboard";
  const [searchQuery, setSearchQuery] = useState("");
  const [filterPlatform, setFilterPlatform] = useState("ALL");

  // Navigation & Active Repository

  // Hardware Compiler & Docker Deploy Console State
  const [deployLogs, setDeployLogs] = useState<string[]>([]);
  const [availablePorts, setAvailablePorts] = useState<SerialPortInfo[]>([]);
  const [selectedPort, setSelectedPort] = useState<string>("");
  const [loadingPorts, setLoadingPorts] = useState<boolean>(false);
  const [hardwareBusy, setHardwareBusy] = useState<"compile" | "upload" | null>(null);
  const [serialConnected, setSerialConnected] = useState<boolean>(false);
  const [serialBaud, setSerialBaud] = useState<number>(115200);
  const serialWsRef = useRef<WebSocket | null>(null);
  const [dockerBusy, setDockerBusy] = useState<"build" | "run" | "stop" | null>(null);
  const [dockerPort, setDockerPort] = useState<number>(8080);
  const [dockerLiveUrl, setDockerLiveUrl] = useState<string | null>(null);
  const [dockerEngineReady, setDockerEngineReady] = useState<boolean | null>(null);
  const [deployStatus, setDeployStatus] = useState<"idle" | "success" | "error">("idle");

  // Collapsible Left AI Assistant Sidebar (AlignIQ-style)
  const [aiSidebarOpen, setAiSidebarOpen] = useState(false);
  const {
    input: aiInput,
    setInput: setAiInput,
    isTyping: aiTyping,
    activeModel: aiActiveModel,
    messages: chatHistory,
    sendMessage: handleSendAiMessage,
  } = useAiAssistant(activeRepo, deployLogs);

  // 3-Step Enroll Wizard State
  const [enrollStep, setEnrollStep] = useState(1);
  const [projName, setProjName] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projDevice, setProjDevice] = useState("ESP32");
  const [projFile, setProjFile] = useState("main.ino");
  const [projCode, setProjCode] = useState(
    "// Write or upload your source code here...\nvoid setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  delay(1000);\n}"
  );
  const [projReadme, setProjReadme] = useState("");
  const [projExtraFiles, setProjExtraFiles] = useState<RepoFileItem[]>([]);

  // Edit Project State
  const [editName, setEditName] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState<string | null>(null);
  const [editDevice, setEditDevice] = useState<string | null>(null);
  const [editFile, setEditFile] = useState<string | null>(null);
  const [editCode, setEditCode] = useState<string | null>(null);
  const [editReadme, setEditReadme] = useState<string | null>(null);
  const [editExtraFiles, setEditExtraFiles] = useState<RepoFileItem[] | null>(null);
  const [editRepoId, setEditRepoId] = useState<number | null>(null);
  const hasCurrentRepositoryEdits =
    activeRepo !== null && editRepoId === activeRepo.id;
  const [commitMsg, setCommitMsg] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  // Admin Review State
  const [reviewStatus, setReviewStatus] = useState<string | null>(null);
  const [reviewRemarks, setReviewRemarks] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // ==================== AUTH & DATA FETCHING ====================
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    try {
      const data = await api.login(email, password);
      await refreshAllData(data.user.email);
      setUser(data.user);
      showToast(`Signed in as ${data.user.name} (${data.user.role})`);
    } catch (error) {
      if (error instanceof ApiError) {
        setAuthError(error.detail);
      } else {
        setAuthError("Cannot connect to the CPE-Hub backend.");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (body: {
    name: string;
    email: string;
    studentId: string;
    password: string;
  }) => {
    setAuthError("");
    setAuthBusy(true);
    try {
      const data = await api.register(body);
      await refreshAllData(data.user.email);
      setUser(data.user);
      showToast(`Welcome, ${data.user.name}! Student account created.`);
    } catch (error) {
      if (error instanceof ApiError) {
        setAuthError(error.detail);
      } else {
        setAuthError("Cannot connect to the CPE-Hub backend.");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const refreshAllData = async (userEmail: string) => {
    setLoadingProjects(true);
    try {
      const [projData, actData] = await Promise.all([
        api.projects(),
        api.activity(userEmail),
      ]);
      setProjects(projData);
      setActivity(actData);
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      try {
        const data = await api.me();
        if (cancelled) return;
        setLoadingProjects(true);
        const [projData, actData] = await Promise.all([
          api.projects(),
          api.activity(data.user.email),
        ]);
        if (cancelled) return;
        setUser(data.user);
        setProjects(projData);
        setActivity(actData);
      } catch (error) {
        if (!cancelled && error instanceof ApiError && error.status !== 401) {
          setAuthError(error.detail);
        }
      } finally {
        setLoadingProjects(false);
      }
    };

    restoreSession().finally(() => {
      if (!cancelled) setAuthChecking(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    window.localStorage.setItem("cpehub_theme", next);
    window.dispatchEvent(new Event("cpehub-theme-change"));
  };

  useEffect(() => {
    const validPath =
      pathname === "/" ||
      pathname === "/enroll" ||
      isRepositoryPath;
    if (!validPath || (pathname === "/enroll" && user?.role === "Admin")) {
      router.replace("/");
    }
  }, [pathname, isRepositoryPath, user, router]);

  const navigateToView = (nextView: "dashboard" | "enroll") => {
    closeSerialMonitor(true);
    router.push(nextView === "dashboard" ? "/" : "/enroll");
  };

  const selectRepositoryTab = (
    tab: "code" | "commits" | "deploy" | "settings"
  ) => {
    if (activeRepo) router.push(`/repositories/${activeRepo.id}/${tab}`);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setPassword("");
      navigateToView("dashboard");
    }
  };

  // ==================== REAL ARDUINO-CLI HARDWARE ACTIONS ====================
  const fetchHardwarePorts = async (silent = false) => {
    setLoadingPorts(true);
    try {
      const data = await api.hardwarePorts();
      const ports: SerialPortInfo[] = Array.isArray(data.ports) ? data.ports : [];
      setAvailablePorts(ports);

      if (!data.cliInstalled) {
        setSelectedPort("");
        if (!silent) showToast("Arduino CLI is unavailable. Check its installation path.");
        return;
      }

      if (ports.length > 0) {
        setSelectedPort((prev) =>
          prev && ports.some((p) => p.port === prev) ? prev : ports[0].port
        );
        if (!silent) {
          showToast(`Detected port(s): ${ports.map((p) => p.port).join(", ")}`);
        }
      } else {
        setSelectedPort("");
        if (!silent) {
          showToast("No USB COM ports detected. Check USB cable.");
        }
      }
    } catch (error) {
      if (!silent) {
        showToast(
          error instanceof ApiError
            ? error.detail
            : "Unable to scan COM ports from the CPE-Hub backend."
        );
      }
    } finally {
      setLoadingPorts(false);
    }
  };

  const closeSerialMonitor = (quiet = false) => {
    const ws = serialWsRef.current;
    if (ws) {
      serialWsRef.current = null;
      ws.close();
      setSerialConnected(false);
      if (!quiet) {
        setDeployLogs((prev) => [...prev, "[SERIAL] Monitor stopped."]);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (serialWsRef.current) {
        serialWsRef.current.close();
        serialWsRef.current = null;
      }
    };
  }, []);

  const handleToggleSerialMonitor = () => {
    if (serialConnected) {
      closeSerialMonitor(false);
      return;
    }
    const targetPort = selectedPort || availablePorts[0]?.port || "";
    const wsUrl = getSerialWsUrl(targetPort, serialBaud);
    try {
      const ws = new WebSocket(wsUrl);
      serialWsRef.current = ws;
      ws.onopen = () => {
        setSerialConnected(true);
      };
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data));
          if (payload.type === "data" && payload.text) {
            const chunks = String(payload.text)
              .replace(/\r/g, "")
              .split("\n")
              .filter((line) => line.length > 0);
            if (chunks.length > 0) {
              setDeployLogs((prev) => [...prev.slice(-250), ...chunks]);
            }
          } else if (payload.message) {
            setDeployLogs((prev) => [...prev.slice(-250), String(payload.message)]);
          }
        } catch {
          setDeployLogs((prev) => [...prev.slice(-250), String(event.data)]);
        }
      };
      ws.onerror = () => {
        setDeployLogs((prev) => [
          ...prev,
          "[SERIAL ERROR] WebSocket connection failed. Verify backend and COM port.",
        ]);
      };
      ws.onclose = () => {
        if (serialWsRef.current === ws) {
          serialWsRef.current = null;
        }
        setSerialConnected(false);
      };
    } catch {
      showToast("Unable to open Serial Monitor WebSocket.");
    }
  };

  const handleSendSerialInput = (text: string) => {
    const ws = serialWsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      showToast("Serial Monitor is not connected.");
      return;
    }
    ws.send(JSON.stringify({ type: "write", data: text }));
    setDeployLogs((prev) => [...prev, `[TX] ${text}`]);
  };

  const handleHardwareAction = async (mode: "compile" | "upload") => {
    if (!activeRepo || hardwareBusy) return;

    if (mode === "upload" && serialConnected) {
      closeSerialMonitor(true);
      setDeployLogs((prev) => [
        ...prev,
        "[SERIAL] Paused live monitor so flashing can access COM port...",
      ]);
    }

    setHardwareBusy(mode);
    setDeployStatus("idle");

    const startLine =
      mode === "upload"
        ? `[BUILD & FLASH] Compiling & flashing ${activeRepo.file} (${activeRepo.device}) to ${
            selectedPort || "auto-detected COM port"
          }...`
        : `[VERIFY] Compiling ${activeRepo.file} for ${activeRepo.device} via arduino-cli...`;

    setDeployLogs((prev) => [...prev, startLine]);

    try {
      const data = await api.hardwareAction(mode, {
        code: activeRepo.code,
        device: activeRepo.device,
        port: mode === "upload" ? selectedPort || null : null,
        file: activeRepo.file,
        files: activeRepo.files ?? [],
      });
      const outputLines = String(data.logs || "")
        .split("\n")
        .filter((line) => line.trim().length > 0);

      if (data.success) {
        setDeployStatus("success");
        const doneLine =
          mode === "upload"
            ? `[SUCCESS] Firmware flashed to ${data.port || selectedPort || "board"}! Check onboard LED.`
            : `[SUCCESS] Sketch compiled cleanly with 0 errors (${data.fqbn}) in ${data.durationMs} ms.`;
        setDeployLogs((prev) => [...prev, ...outputLines, doneLine]);
        showToast(
          mode === "upload"
            ? `Flashed to ${data.port || selectedPort || "ESP32/Arduino"}!`
            : "Compilation verified!"
        );
      } else {
        setDeployStatus("error");
        const failLine =
          mode === "upload"
            ? "[FAILED] Upload or compilation failed. Review logs above (hold BOOT button on ESP32 if stuck connecting)."
            : "[FAILED] Compilation failed. Review syntax errors above.";
        setDeployLogs((prev) => [...prev, ...outputLines, failLine]);
        showToast("Build failed. Check console output.");
      }
    } catch (error) {
      setDeployStatus("error");
      const detail =
        error instanceof ApiError
          ? error.detail
          : "Cannot reach the CPE-Hub backend.";
      setDeployLogs((prev) => [
        ...prev,
        `[ERROR] ${detail}`,
      ]);
      showToast("Backend connection error.");
    } finally {
      setHardwareBusy(null);
    }
  };

  // ==================== REAL DOCKER-WEB CONTAINER ACTIONS ====================
  const fetchDockerStatus = async (silent = false) => {
    try {
      const data = await api.dockerStatus();
      setDockerEngineReady(Boolean(data.dockerRunning));

      if (activeRepo && Array.isArray(data.containers)) {
        const expectedSlug = activeRepo.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9._-]+/g, "-")
          .replace(/^-+|-+$/g, "");
        const runningContainer = data.containers.find(
          (c) => c.name === `cpehub-${expectedSlug}`
        );
        if (runningContainer) {
          const portMatch = runningContainer.ports.match(/:(\d+)->/);
          const activePort = portMatch ? Number(portMatch[1]) : dockerPort;
          setDockerPort(activePort);
          setDockerLiveUrl(`http://localhost:${activePort}`);
        }
      }

      if (!silent) {
        showToast(
          data.dockerRunning
            ? "Docker Desktop Engine is running!"
            : "Docker Desktop is not running."
        );
      }
    } catch (error) {
      setDockerEngineReady(false);
      if (!silent) {
        showToast(
          error instanceof ApiError
            ? error.detail
            : "Unable to reach Docker status endpoint."
        );
      }
    }
  };

  const handleDockerAction = async (mode: "build" | "run" | "stop") => {
    if (!activeRepo || dockerBusy) return;

    setDockerBusy(mode);
    setDeployStatus("idle");

    const startMsg =
      mode === "build"
        ? `[DOCKER BUILD] Building container image from ${activeRepo.file} for '${activeRepo.name}'...`
        : mode === "run"
        ? `[DOCKER DEPLOY] Building & starting container for '${activeRepo.name}' on port ${dockerPort}...`
        : `[DOCKER STOP] Stopping container for '${activeRepo.name}'...`;

    setDeployLogs((prev) => [...prev, startMsg]);

    try {
      const data = await api.dockerAction(mode, {
        repoName: activeRepo.name,
        code: activeRepo.code,
        hostPort: dockerPort,
        files: activeRepo.files ?? [],
      });

      const outputLines = String(data.logs || "")
        .split("\n")
        .filter((line) => line.trim().length > 0);

      if (data.success) {
        setDeployStatus("success");
        setDockerEngineReady(true);
        if (mode === "run" && data.url) {
          setDockerLiveUrl(data.url);
        } else if (mode === "stop") {
          setDockerLiveUrl(null);
        }
        setDeployLogs((prev) => [...prev, ...outputLines]);
        showToast(
          mode === "build"
            ? `Image built: ${data.imageName}`
            : mode === "run"
            ? `Container live at ${data.url || "http://localhost:8080"}`
            : "Container stopped!"
        );
      } else {
        setDeployStatus("error");
        setDeployLogs((prev) => [...prev, ...outputLines]);
        showToast("Docker command failed. Check logs.");
      }
    } catch (error) {
      setDeployStatus("error");
      const detail =
        error instanceof ApiError
          ? error.detail
          : "Cannot reach the CPE-Hub backend.";
      setDeployLogs((prev) => [...prev, `[ERROR] ${detail}`]);
      showToast("Backend connection error.");
    } finally {
      setDockerBusy(null);
    }
  };

  // ==================== FILE & FOLDER UPLOAD HANDLERS ====================
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || "");
      if (isEdit) {
        if (activeRepo) setEditRepoId(activeRepo.id);
        setEditFile(file.name);
        setEditCode(content);
      } else {
        setProjFile(file.name);
        setProjCode(content);
      }
      showToast(`Loaded file: ${file.name}`);
    };
    reader.readAsText(file);
  };

  const readFileAsBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? "");
        const separator = result.indexOf("base64,");
        if (separator < 0) {
          reject(new Error(`Unable to read ${file.name} as Base64.`));
          return;
        }
        resolve(result.slice(separator + "base64,".length));
      };
      reader.onerror = () => reject(reader.error ?? new Error(`Unable to read ${file.name}.`));
      reader.readAsDataURL(file);
    });
  const readFileAsText = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(reader.error ?? new Error(`Unable to read ${file.name}.`));
      reader.readAsText(file);
    });

  const handleFolderUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    isEdit = false
  ) => {
    const rawFiles = Array.from(e.target.files ?? []);
    if (rawFiles.length === 0) return;

    const ignoredDirs = new Set([
      ".git",
      ".vscode",
      "node_modules",
      "__pycache__",
      ".next",
      "venv",
      "dist",
      "build",
    ]);
    const binaryExts = new Set([".png", ".jpg", ".jpeg", ".gif", ".ico", ".woff", ".woff2", ".pdf", ".zip", ".exe"]);

    const filtered = rawFiles
      .filter((file) => {
        const rel = (file.webkitRelativePath || file.name).replace(/\\/g, "/");
        const parts = rel.split("/");
        if (parts.some((p) => ignoredDirs.has(p.toLowerCase()))) return false;
        const lower = file.name.toLowerCase();
        const ext = lower.includes(".") ? lower.slice(lower.lastIndexOf(".")) : "";
        if (binaryExts.has(ext) && !IMAGE_EXTENSIONS.has(ext)) return false;
        return file.size <= 5 * 1024 * 1024;
      })
      .slice(0, 50);

    if (filtered.length === 0) {
      showToast("No supported files under 5 MB found in that folder.");
      return;
    }

    let loaded: RepoFileItem[];
    try {
      loaded = await Promise.all(
        filtered.map(async (file): Promise<RepoFileItem> => {
          const rawRel = (file.webkitRelativePath || file.name).replace(/\\/g, "/");
          const slashIdx = rawRel.indexOf("/");
          const cleanPath = slashIdx >= 0 ? rawRel.slice(slashIdx + 1) : rawRel;
          const extIndex = file.name.lastIndexOf(".");
          const ext = extIndex >= 0 ? file.name.slice(extIndex).toLowerCase() : "";
          const isImage = IMAGE_EXTENSIONS.has(ext);
          return {
            path: cleanPath || file.name,
            content: isImage ? await readFileAsBase64(file) : await readFileAsText(file),
            encoding: isImage ? "base64" : "utf8",
          };
        })
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Unable to read one or more uploaded files."
      );
      return;
    }

    const readmeEntry = loaded.find((item) => item.path.toLowerCase() === "readme.md");
    const targetDevice = isEdit
      ? (hasCurrentRepositoryEdits ? editDevice ?? activeRepo?.device : activeRepo?.device) ?? "ESP32"
      : projDevice;

    let entryFile = "";
    let entryCode = "";
    let extraFiles: RepoFileItem[] = [];

    if (targetDevice === "DOCKER-WEB") {
      const dockerfileEntry = loaded.find((item) => item.path.toLowerCase() === "dockerfile");
      if (dockerfileEntry) {
        entryFile = dockerfileEntry.path;
        entryCode = dockerfileEntry.content;
        extraFiles = loaded.filter(
          (item) =>
            item.path.toLowerCase() !== "dockerfile" &&
            item.path.toLowerCase() !== "readme.md"
        );
      } else {
        entryFile = "Dockerfile";
        entryCode =
          'FROM python:3.11-slim\n\nWORKDIR /app\n\nCOPY . .\n\nEXPOSE 8080\n\nCMD ["python", "-m", "http.server", "8080"]';
        extraFiles = loaded.filter((item) => item.path.toLowerCase() !== "readme.md");
      }
    } else {
      const preferred =
        loaded.find((item) => item.encoding !== "base64" && item.path.toLowerCase().endsWith(".ino")) ||
        loaded.find((item) => item.encoding !== "base64" && item.path.toLowerCase() === "main.py") ||
        loaded.find((item) => item.encoding !== "base64" && item.path.toLowerCase() !== "readme.md");
      if (preferred) {
        entryFile = preferred.path;
        entryCode = preferred.content;
      } else {
        entryFile = isEdit ? editFile ?? activeRepo?.file ?? "main.ino" : projFile;
        entryCode = isEdit ? editCode ?? activeRepo?.code ?? "" : projCode;
      }
      extraFiles = loaded.filter(
        (item) =>
          item.path.toLowerCase() !== entryFile.toLowerCase() &&
          item.path.toLowerCase() !== "readme.md"
      );
    }

    if (isEdit) {
      if (activeRepo) setEditRepoId(activeRepo.id);
      setEditFile(entryFile);
      setEditCode(entryCode);
      setEditExtraFiles(extraFiles);
      if (readmeEntry) setEditReadme(readmeEntry.content);
    } else {
      setProjFile(entryFile);
      setProjCode(entryCode);
      setProjExtraFiles(extraFiles);
      if (readmeEntry) setProjReadme(readmeEntry.content);
    }

    showToast(`Loaded folder (${loaded.length} file${loaded.length === 1 ? "" : "s"})!`);
  };

  // ==================== CREATE / UPDATE / DELETE / REVIEW ====================
  const handleCreateProject = async () => {
    if (!user) return;
    setMutationBusy("create");
    setActionError(null);
    try {
      const created = await api.createProject({
        name: projName.trim() || "untitled-repo",
        desc: projDesc.trim() || "CPE Laboratory Repository",
        device: projDevice,
        file: projFile.trim() || "main.ino",
        code: projCode,
        readme: projReadme,
        files: projExtraFiles,
        ownerEmail: user.email,
        ownerName: user.name,
        ownerId: user.studentId,
      });
      await refreshAllData(user.email);
      setProjName("");
      setProjDesc("");
      setProjReadme("");
      setProjExtraFiles([]);
      setEnrollStep(1);
      openRepository(created, "code");
      showToast("Repository enrolled & initial commit pushed!");
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.detail : "Unable to enroll the repository."
      );
    } finally {
      setMutationBusy(null);
    }
  };

  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRepo || !user) return;
    setMutationBusy("update");
    setActionError(null);
    try {
      await api.updateProject(activeRepo.id, {
        name: hasCurrentRepositoryEdits ? editName ?? activeRepo.name : activeRepo.name,
        desc: hasCurrentRepositoryEdits ? editDesc ?? activeRepo.desc : activeRepo.desc,
        device: hasCurrentRepositoryEdits ? editDevice ?? activeRepo.device : activeRepo.device,
        file: hasCurrentRepositoryEdits ? editFile ?? activeRepo.file : activeRepo.file,
        code: hasCurrentRepositoryEdits ? editCode ?? activeRepo.code : activeRepo.code,
        readme: hasCurrentRepositoryEdits ? editReadme ?? activeRepo.readme ?? "" : activeRepo.readme ?? "",
        files: hasCurrentRepositoryEdits ? editExtraFiles ?? activeRepo.files ?? [] : activeRepo.files ?? [],
        commitMessage: commitMsg.trim() || "Pushed code updates",
      });
      setCommitMsg("");
      await refreshAllData(user.email);
      selectRepositoryTab("code");
      showToast("Changes pushed & contribution graph updated!");
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.detail : "Unable to save repository changes."
      );
    } finally {
      setMutationBusy(null);
    }
  };

  const handleDeleteProject = async () => {
    if (!activeRepo || !user || deleteConfirmText !== activeRepo.name) return;
    setMutationBusy("delete");
    setActionError(null);
    try {
      await api.deleteProject(activeRepo.id);
      setDeleteConfirmText("");
      navigateToView("dashboard");
      await refreshAllData(user.email);
      showToast("Repository permanently deleted.");
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.detail : "Unable to delete the repository."
      );
    } finally {
      setMutationBusy(null);
    }
  };

  const handleAdminReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRepo || !user) return;
    const nextReviewStatus = hasCurrentRepositoryEdits
      ? reviewStatus ?? activeRepo.status
      : activeRepo.status;
    const nextReviewRemarks = hasCurrentRepositoryEdits
      ? reviewRemarks ?? activeRepo.profRemarks
      : activeRepo.profRemarks;
    setMutationBusy("review");
    setActionError(null);
    try {
      await api.reviewProject(activeRepo.id, {
        status: nextReviewStatus,
        profRemarks: nextReviewRemarks,
      });
      await refreshAllData(user.email);
      showToast(`Repository marked as ${nextReviewStatus}`);
    } catch (error) {
      setActionError(
        error instanceof ApiError ? error.detail : "Unable to save the evaluation."
      );
    } finally {
      setMutationBusy(null);
    }
  };

  const handleRepoTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = Array.from(
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
        '[role="tab"]'
      ) ?? []
    );
    if (tabs.length === 0) return;
    const activeTab = document.activeElement as HTMLButtonElement;
    const currentIndex = tabs.indexOf(activeTab);
    const nextIndex =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (currentIndex + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) %
            tabs.length;
    tabs[nextIndex].focus();
    tabs[nextIndex].click();
  };

  const openRepository = (
    repo: Project,
    defaultTab: "code" | "commits" | "deploy" | "settings" = "code"
  ) => {
    closeSerialMonitor(true);
    setEditRepoId(repo.id);
    setEditName(repo.name);
    setEditDesc(repo.desc);
    setEditDevice(repo.device);
    setEditFile(repo.file);
    setEditCode(repo.code);
    setEditReadme(repo.readme ?? "");
    setEditExtraFiles(repo.files ?? []);
    setReviewStatus(repo.status);
    setReviewRemarks(repo.profRemarks);
    setDeleteConfirmText("");
    setDeployStatus("idle");
    setDockerLiveUrl(null);
    setDeployLogs([`[READY] Repository '${repo.name}' loaded (${repo.device} • ${repo.file})`]);
    router.push(`/repositories/${repo.id}/${defaultTab}`);
    if (repo.device === "DOCKER-WEB") {
      fetchDockerStatus(true);
    } else {
      fetchHardwarePorts(true);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div
          className="w-full max-w-5xl space-y-6"
          role="status"
          aria-label="Restoring workspace session"
        >
          <div className="h-14 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-24 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] animate-pulse"
              />
            ))}
          </div>
          <div className="h-64 rounded-xl bg-[var(--surface-2)] border border-[var(--border-subtle)] animate-pulse" />
        </div>
      </div>
    );
  }

  // ==================== 1. SIGN IN VIEW ====================
  if (!user) {
    return (
      <LoginView
        authError={authError}
        authBusy={authBusy}
        email={email}
        password={password}
        showDemoQuickFill={
          process.env.NODE_ENV !== "production" &&
          process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true"
        }
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onSubmit={handleLogin}
        onRegister={handleRegister}
        onQuickFill={(role) => {
          setEmail(role === "student" ? "2320553@ub.edu.ph" : "prof@ub.edu.ph");
          setPassword("admin");
        }}
      />
    );
  }

  const visibleProjects = projects.filter((p) => {
    const roleMatch = user.role === "Admin" ? true : p.ownerEmail === user.email;
    const platformMatch = filterPlatform === "ALL" ? true : p.device === filterPlatform;
    const searchMatch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.desc.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.ownerName.toLowerCase().includes(searchQuery.toLowerCase());
    return roleMatch && platformMatch && searchMatch;
  });

  return (
    <div className="h-dvh overflow-hidden bg-[var(--canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Toast Notification */}
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-50 bg-[var(--accent)] text-white px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium flex items-center gap-2">
          <UiIcon icon={CheckCircle2} size="md" /> {toast}
        </div>
      )}
      {actionError && (
        <div
          role="alert"
          className="fixed top-20 right-5 z-40 max-w-md rounded-lg border border-rose-500/40 bg-rose-950 px-4 py-3 text-sm text-rose-100 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <span className="flex-1">{actionError}</span>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setActionError(null)}
              className="rounded p-1 hover:bg-rose-900"
            >
              <UiIcon icon={X} size="md" />
            </button>
          </div>
        </div>
      )}

      <WorkspaceHeader
        user={user}
        view={view}
        assistantOpen={aiSidebarOpen}
        theme={theme}
        onToggleTheme={toggleTheme}
        onToggleAssistant={() => setAiSidebarOpen((open) => !open)}
        onDashboard={() => navigateToView("dashboard")}
        onEnroll={() => {
          setEnrollStep(1);
          navigateToView("enroll");
        }}
        onLogout={handleLogout}
      />

      {/* ==================== SPLIT WORKSPACE (LEFT AI SIDEBAR + MAIN CONTENT) ==================== */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* LEFT COLLAPSIBLE AI SIDEBAR (AlignIQ-style) */}
        <AiAssistantSidebar
          open={aiSidebarOpen}
          activeRepo={activeRepo}
          user={user}
          messages={chatHistory}
          isTyping={aiTyping}
          activeModel={aiActiveModel}
          input={aiInput}
          onClose={() => setAiSidebarOpen(false)}
          onSendMessage={handleSendAiMessage}
          onInputChange={setAiInput}
        />

        {/* RIGHT / MAIN CONTENT WORKSPACE */}
        <main className="min-w-0 min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-6xl mx-auto">
            {view === "dashboard" && (
              <DashboardView
                user={user}
                projects={projects}
                visibleProjects={visibleProjects}
                loadingProjects={loadingProjects}
                searchQuery={searchQuery}
                filterPlatform={filterPlatform}
                activity={activity}
                onSearchChange={setSearchQuery}
                onFilterPlatformChange={setFilterPlatform}
                onEnroll={() => navigateToView("enroll")}
                onOpenRepository={(repo) => openRepository(repo, "code")}
              />
            )}

            {view === "enroll" && user.role === "Student" && (
              <EnrollmentView
                user={user}
                step={enrollStep}
                projectName={projName}
                description={projDesc}
                device={projDevice}
                filename={projFile}
                code={projCode}
                readme={projReadme}
                extraFiles={projExtraFiles}
                mutationBusy={mutationBusy}
                onStepChange={setEnrollStep}
                onNameChange={setProjName}
                onDescriptionChange={setProjDesc}
                onDeviceChange={(device) => {
                  setProjDevice(device);
                  if (device === "DOCKER-WEB") {
                    setProjFile("Dockerfile");
                    setProjCode(
                      'FROM python:3.11-slim\n\nWORKDIR /app\n\nRUN echo "<h1>CPE-Hub V2 Docker App</h1>" > index.html\n\nEXPOSE 8080\n\nCMD ["python", "-m", "http.server", "8080"]'
                    );
                  } else {
                    setProjFile("main.ino");
                  }
                }}
                onFilenameChange={setProjFile}
                onCodeChange={setProjCode}
                onReadmeChange={setProjReadme}
                onRemoveExtraFile={(targetPath) =>
                  setProjExtraFiles((prev) =>
                    prev.filter((item) => item.path !== targetPath)
                  )
                }
                onFileChange={(event) => handleFileUpload(event, false)}
                onFolderChange={(event) => handleFolderUpload(event, false)}
                onContinue={() => {
                  if (!projName.trim() || !projDesc.trim()) {
                    setActionError("Enter a repository name and description before continuing.");
                    return;
                  }
                  setActionError(null);
                  setEnrollStep(2);
                }}
                onBackToDashboard={() => navigateToView("dashboard")}
                onCreateProject={handleCreateProject}
              />
            )}

            {/* ==================== REPOSITORY DETAIL VIEW ==================== */}
            {view === "repo-detail" && activeRepo && (
              <RepositoryDetailView
                activeRepo={activeRepo}
                user={user}
                repoSubTab={repoSubTab}
                hasCurrentRepositoryEdits={hasCurrentRepositoryEdits}
                reviewStatus={reviewStatus}
                reviewRemarks={reviewRemarks}
                editName={editName}
                editFile={editFile}
                editDesc={editDesc}
                editCode={editCode}
                editReadme={editReadme}
                editExtraFiles={editExtraFiles}
                commitMsg={commitMsg}
                deleteConfirmText={deleteConfirmText}
                mutationBusy={mutationBusy}
                selectedPort={selectedPort}
                availablePorts={availablePorts}
                loadingPorts={loadingPorts}
                hardwareBusy={hardwareBusy}
                serialConnected={serialConnected}
                serialBaud={serialBaud}
                dockerBusy={dockerBusy}
                dockerPort={dockerPort}
                dockerLiveUrl={dockerLiveUrl}
                dockerEngineReady={dockerEngineReady}
                deployStatus={deployStatus}
                deployLogs={deployLogs}
                onNavigateToDashboard={() => navigateToView("dashboard")}
                onTabKeyDown={handleRepoTabKeyDown}
                onTabSelect={selectRepositoryTab}
                onFetchHardwarePorts={fetchHardwarePorts}
                onHardwareAction={handleHardwareAction}
                onToggleSerialMonitor={handleToggleSerialMonitor}
                onSerialBaudChange={setSerialBaud}
                onSendSerialInput={handleSendSerialInput}
                onFetchDockerStatus={fetchDockerStatus}
                onDockerPortChange={setDockerPort}
                onDockerAction={handleDockerAction}
                onShowToast={showToast}
                onSelectedPortChange={setSelectedPort}
                onDeployStatusChange={setDeployStatus}
                onDeployLogsChange={setDeployLogs}
                onAdminReview={handleAdminReview}
                onReviewStatusChange={(id, value) => {
                  setEditRepoId(id);
                  setReviewStatus(value);
                }}
                onReviewRemarksChange={(id, value) => {
                  setEditRepoId(id);
                  setReviewRemarks(value);
                }}
                onEditFileUpload={(event) => handleFileUpload(event, true)}
                onEditFolderUpload={(event) => handleFolderUpload(event, true)}
                onEditNameChange={(id, value) => {
                  setEditRepoId(id);
                  setEditName(value);
                }}
                onEditFileChange={(id, value) => {
                  setEditRepoId(id);
                  setEditFile(value);
                }}
                onEditDescriptionChange={(id, value) => {
                  setEditRepoId(id);
                  setEditDesc(value);
                }}
                onEditCodeChange={(id, value) => {
                  setEditRepoId(id);
                  setEditCode(value);
                }}
                onEditReadmeChange={(id, value) => {
                  setEditRepoId(id);
                  setEditReadme(value);
                }}
                onRemoveEditExtraFile={(id, targetPath) => {
                  setEditRepoId(id);
                  setEditExtraFiles((prev) =>
                    (prev ?? activeRepo.files ?? []).filter(
                      (item) => item.path !== targetPath
                    )
                  );
                }}
                onCommitMessageChange={setCommitMsg}
                onUpdateProject={handleUpdateProject}
                onDeleteConfirmChange={setDeleteConfirmText}
                onDeleteProject={handleDeleteProject}
              />
            )}
            {view === "repo-detail" && !activeRepo && !loadingProjects && (
              <div role="status" className="cpe-card mx-auto max-w-xl p-8 text-center">
                <h2 className="text-lg font-semibold text-white">Repository not found</h2>
                <p className="mt-2 text-sm text-slate-400">
                  It may have been removed or you may not have access to it.
                </p>
                <button
                  type="button"
                  onClick={() => navigateToView("dashboard")}
                  className="cpe-button cpe-button-primary mt-5"
                >
                  Back to repositories
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}