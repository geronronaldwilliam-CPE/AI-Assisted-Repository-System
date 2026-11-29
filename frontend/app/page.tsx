"use client";

import React, { useState } from "react";
import {
  Cpu,
  Terminal,
  Plus,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Play,
  FileCode,
  Edit3,
  Trash2,
  CheckCircle2,
  Clock,
  AlertCircle,
  ShieldCheck,
  Upload,
  GitCommit,
  Search,
  X,
  Sparkles,
  Send,
  PanelLeftClose,
  PanelLeftOpen,
  Bot,
  ExternalLink,
  Copy,
  GitBranch,
  RefreshCw,
  Wrench,
  RotateCcw,
} from "lucide-react";

interface User {
  name: string;
  email: string;
  role: "Student" | "Admin";
  studentId: string;
}

interface CommitLog {
  version: string;
  message: string;
  date: string;
}

interface Project {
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

interface ActivityItem {
  email: string;
  date: string;
  count: number;
}

interface ChatMessage {
  sender: "user" | "ai";
  text: string;
}

interface SerialPortInfo {
  port: string;
  protocol: string;
  boardName: string;
  fqbn?: string;
}

const API_BASE = "http://127.0.0.1:8000";

export default function CPEHubV2() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("2320553@ub.edu.ph");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterPlatform, setFilterPlatform] = useState("ALL");

  // Navigation & Active Repository
  const [view, setView] = useState<"dashboard" | "enroll" | "repo-detail">("dashboard");
  const [activeRepo, setActiveRepo] = useState<Project | null>(null);
  const [repoSubTab, setRepoSubTab] = useState<"code" | "commits" | "deploy" | "settings">("code");

  // Collapsible Left AI Assistant Sidebar (AlignIQ-style)
  const [aiSidebarOpen, setAiSidebarOpen] = useState(false);
  const [aiInput, setAiInput] = useState("");
  const [aiTyping, setAiTyping] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      sender: "ai",
      text: "Hi! I am your CPE-Hub assistant. Ask me to check your microcontroller pins, review your Dockerfile, or summarize a student repository.",
    },
  ]);

  // 3-Step Enroll Wizard State
  const [enrollStep, setEnrollStep] = useState(1);
  const [projName, setProjName] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [projDevice, setProjDevice] = useState("ESP32");
  const [projFile, setProjFile] = useState("main.ino");
  const [projCode, setProjCode] = useState(
    "// Write or upload your source code here...\nvoid setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  delay(1000);\n}"
  );

  // Edit Project State
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editDevice, setEditDevice] = useState("");
  const [editFile, setEditFile] = useState("");
  const [editCode, setEditCode] = useState("");
  const [commitMsg, setCommitMsg] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  // Admin Review State
  const [reviewStatus, setReviewStatus] = useState("Approved");
  const [reviewRemarks, setReviewRemarks] = useState("");

  // Hardware Compiler & Deploy Console State
  const [deployLogs, setDeployLogs] = useState<string[]>([]);
  const [availablePorts, setAvailablePorts] = useState<SerialPortInfo[]>([]);
  const [selectedPort, setSelectedPort] = useState<string>("");
  const [loadingPorts, setLoadingPorts] = useState<boolean>(false);
  const [hardwareBusy, setHardwareBusy] = useState<"compile" | "upload" | null>(null);
  const [deployStatus, setDeployStatus] = useState<"idle" | "success" | "error">("idle");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // ==================== AUTH & DATA FETCHING ====================
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    try {
      const res = await fetch(`${API_BASE}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        setAuthError("Invalid UB email or password.");
        return;
      }
      const data = await res.json();
      setUser(data.user);
      await refreshAllData(data.user.email);
      showToast(`Signed in as ${data.user.name} (${data.user.role})`);
    } catch {
      setAuthError("Cannot connect to Python FastAPI backend on port 8000.");
    }
  };

  const refreshAllData = async (userEmail: string) => {
    const [projRes, actRes] = await Promise.all([
      fetch(`${API_BASE}/api/projects`),
      fetch(`${API_BASE}/api/activity/${encodeURIComponent(userEmail)}`),
    ]);
    const projData: Project[] = await projRes.json();
    const actData: ActivityItem[] = await actRes.json();
    setProjects(projData);
    setActivity(actData);
    if (activeRepo) {
      const updated = projData.find((p) => p.id === activeRepo.id) || null;
      setActiveRepo(updated);
    }
  };

  // ==================== REAL ARDUINO-CLI HARDWARE ACTIONS ====================
  const fetchHardwarePorts = async (silent = false) => {
    setLoadingPorts(true);
    try {
      const res = await fetch(`${API_BASE}/api/hardware/ports`);
      if (!res.ok) throw new Error("Failed to scan COM ports");
      const data = await res.json();
      const ports: SerialPortInfo[] = Array.isArray(data.ports) ? data.ports : [];
      setAvailablePorts(ports);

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
    } catch {
      if (!silent) {
        showToast("Unable to scan COM ports from FastAPI backend.");
      }
    } finally {
      setLoadingPorts(false);
    }
  };

  const handleHardwareAction = async (mode: "compile" | "upload") => {
    if (!activeRepo || hardwareBusy) return;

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
      const res = await fetch(`${API_BASE}/api/hardware/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: activeRepo.code,
          device: activeRepo.device,
          port: mode === "upload" ? selectedPort || null : null,
          file: activeRepo.file,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const detail = errData.detail || `HTTP ${res.status} error from hardware endpoint.`;
        setDeployStatus("error");
        setDeployLogs((prev) => [...prev, `[ERROR] ${detail}`]);
        showToast("Hardware operation failed.");
        return;
      }

      const data = await res.json();
      const outputLines = String(data.logs || "")
        .split("\n")
        .filter((line) => line.trim().length > 0);

      if (data.success) {
        setDeployStatus("success");
        const doneLine =
          mode === "upload"
            ? `[SUCCESS] Firmware flashed to ${data.port || selectedPort || "board"}! Check onboard LED.`
            : `[SUCCESS] Sketch compiled cleanly with 0 errors (${data.fqbn}).`;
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
    } catch {
      setDeployStatus("error");
      setDeployLogs((prev) => [
        ...prev,
        `[ERROR] Cannot reach FastAPI backend at ${API_BASE}/api/hardware/${mode}.`,
      ]);
      showToast("Backend connection error.");
    } finally {
      setHardwareBusy(null);
    }
  };

  // ==================== SIMULATED HUMANIZED AI ASSISTANT ====================
  const handleSendAiMessage = (customPrompt?: string) => {
    const promptText = (customPrompt ?? aiInput).trim();
    if (!promptText) return;

    setChatHistory((prev) => [...prev, { sender: "user", text: promptText }]);
    if (!customPrompt) setAiInput("");
    setAiTyping(true);

    setTimeout(() => {
      const q = promptText.toLowerCase();
      let reply = "";

      if (activeRepo) {
        if (q.includes("review") || q.includes("check") || q.includes("code") || q.includes("bug")) {
          const lineCount = activeRepo.code.split("\n").length;
          reply = `I checked ${activeRepo.file} (${lineCount} lines) under ${activeRepo.name}. `;
          if (activeRepo.device === "ESP32") {
            reply +=
              "Serial baud rate is set properly. Make sure any analog input pins use ADC1 (GPIO 32-39) if WiFi is active, since ADC2 conflicts with WiFi.";
          } else if (activeRepo.device === "ARDUINO") {
            reply +=
              "Pin initialization looks clean. Avoid long blocking delay() calls inside loop() if you plan to read serial commands at the same time.";
          } else if (activeRepo.device === "DOCKER-WEB") {
            reply +=
              "The container exposes port 8080 cleanly. Double-check that requirements.txt is present in the root folder before building.";
          } else {
            reply += "Structure is readable and ready for deployment testing.";
          }
        } else if (q.includes("remark") || q.includes("grade") || q.includes("feedback")) {
          reply = `Suggested remark for ${activeRepo.ownerName}: "Code structure in ${activeRepo.file} is clear and compiles cleanly for ${activeRepo.device}. Approved for lab demonstration."`;
        } else {
          reply = `You are viewing ${activeRepo.name} (${activeRepo.device}). Ask me to check ${activeRepo.file} for pin conflicts or draft evaluation remarks.`;
        }
      } else {
        if (q.includes("pending") || q.includes("status")) {
          const pendingCount = projects.filter((p) => p.status === "Pending Review").length;
          reply = `There are currently ${pendingCount} repository(s) marked as Pending Review out of ${projects.length} total repositories.`;
        } else if (q.includes("esp32") || q.includes("pin")) {
          reply =
            "For ESP32 projects, use GPIO 21 (SDA) and GPIO 22 (SCL) for I2C sensors, and stick to GPIO 32-39 for analog readings when WiFi is enabled.";
        } else {
          reply =
            "Open any repository first if you want me to inspect its source code, or ask about ESP32/Arduino pinouts and Docker deployment.";
        }
      }

      setChatHistory((prev) => [...prev, { sender: "ai", text: reply }]);
      setAiTyping(false);
    }, 600);
  };

  // ==================== FILE UPLOAD HANDLER ====================
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || "");
      if (isEdit) {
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

  // ==================== CREATE / UPDATE / DELETE / REVIEW ====================
  const handleCreateProject = async () => {
    if (!user) return;
    const res = await fetch(`${API_BASE}/api/projects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: projName.trim() || "untitled-repo",
        desc: projDesc.trim() || "CPE Laboratory Repository",
        device: projDevice,
        file: projFile.trim() || "main.ino",
        code: projCode,
        ownerEmail: user.email,
        ownerName: user.name,
        ownerId: user.studentId,
      }),
    });
    const created: Project = await res.json();
    await refreshAllData(user.email);
    setProjName("");
    setProjDesc("");
    setEnrollStep(1);
    openRepository(created, "code");
    showToast("Repository enrolled & initial commit pushed!");
  };

  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRepo || !user) return;
    await fetch(`${API_BASE}/api/projects/${activeRepo.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editName,
        desc: editDesc,
        device: editDevice,
        file: editFile,
        code: editCode,
        commitMessage: commitMsg.trim() || "Pushed code updates",
      }),
    });
    setCommitMsg("");
    await refreshAllData(user.email);
    setRepoSubTab("code");
    showToast("Changes pushed & contribution graph updated!");
  };

  const handleDeleteProject = async () => {
    if (!activeRepo || !user || deleteConfirmText !== activeRepo.name) return;
    await fetch(`${API_BASE}/api/projects/${activeRepo.id}`, { method: "DELETE" });
    setDeleteConfirmText("");
    setActiveRepo(null);
    setView("dashboard");
    await refreshAllData(user.email);
    showToast("Repository permanently deleted.");
  };

  const handleAdminReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRepo || !user) return;
    await fetch(`${API_BASE}/api/projects/${activeRepo.id}/review`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: reviewStatus, profRemarks: reviewRemarks }),
    });
    await refreshAllData(user.email);
    showToast(`Repository marked as ${reviewStatus}`);
  };

  const openRepository = (
    repo: Project,
    defaultTab: "code" | "commits" | "deploy" | "settings" = "code"
  ) => {
    setActiveRepo(repo);
    setEditName(repo.name);
    setEditDesc(repo.desc);
    setEditDevice(repo.device);
    setEditFile(repo.file);
    setEditCode(repo.code);
    setReviewStatus(repo.status);
    setReviewRemarks(repo.profRemarks);
    setDeleteConfirmText("");
    setDeployStatus("idle");
    setDeployLogs([`[READY] Repository '${repo.name}' loaded (${repo.device} • ${repo.file})`]);
    setRepoSubTab(defaultTab);
    setView("repo-detail");
    if (repo.device !== "DOCKER-WEB") {
      fetchHardwarePorts(true);
    }
  };

  // ==================== GITHUB-STYLE CONTRIBUTION HEATMAP GENERATOR ====================
  const generateHeatmapDays = () => {
    const days = [];
    for (let i = 111; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const found = activity.find((a) => a.date === dateStr);
      days.push({ date: dateStr, count: found ? found.count : 0 });
    }
    return days;
  };

  const getHeatColor = (count: number) => {
    if (count === 0) return "bg-slate-800/80 border-slate-800";
    if (count === 1) return "bg-emerald-900 border-emerald-700";
    if (count === 2) return "bg-emerald-700 border-emerald-500";
    if (count === 3) return "bg-emerald-500 border-emerald-400";
    return "bg-emerald-400 border-emerald-200 shadow-[0_0_8px_rgba(52,211,153,0.6)]";
  };

  const StatusBadge = ({ status }: { status: string }) => {
    if (status === "Approved")
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-3 h-3" /> Approved
        </span>
      );
    if (status === "Needs Revision")
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-400 border border-rose-500/20">
          <AlertCircle className="w-3 h-3" /> Needs Revision
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
        <Clock className="w-3 h-3" /> Pending Review
      </span>
    );
  };

  // ==================== 1. SIGN IN VIEW ====================
  if (!user) {
    return (
      <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#111623] border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white text-lg mb-3">
              UB
            </div>
            <h1 className="text-xl font-bold text-white">CPE-Hub V2</h1>
            <p className="text-xs text-slate-400 mt-1">
              University of Batangas Lipa Campus • Engineering Repository
            </p>
          </div>

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">UB Institutional Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0f19] border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0f19] border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition"
            >
              Sign In
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800/80">
            <p className="text-[11px] text-slate-400 text-center mb-2.5">Quick Fill Demo Accounts:</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail("2320553@ub.edu.ph");
                  setPassword("admin");
                }}
                className="py-2 px-3 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-xs text-slate-200 border border-slate-700"
              >
                Student Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail("prof@ub.edu.ph");
                  setPassword("admin");
                }}
                className="py-2 px-3 rounded-lg bg-indigo-950/60 hover:bg-indigo-900/60 text-xs text-indigo-300 border border-indigo-800/60"
              >
                Admin / Prof Account
              </button>
            </div>
          </div>
        </div>
      </div>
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

  const heatmapDays = generateHeatmapDays();
  const totalPushes = activity.reduce((acc, item) => acc + item.count, 0);

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex flex-col">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-indigo-600 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800 bg-[#0d121f] px-4 sm:px-6 h-16 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          {/* Left AI Sidebar Toggle Button */}
          <button
            onClick={() => setAiSidebarOpen(!aiSidebarOpen)}
            title="Toggle CPE-Hub AI Assistant"
            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition ${
              aiSidebarOpen
                ? "bg-indigo-600 border-indigo-500 text-white shadow-[0_0_15px_rgba(79,70,229,0.4)]"
                : "bg-[#111623] border-slate-700 text-indigo-300 hover:border-indigo-500"
            }`}
          >
            {aiSidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden md:inline">AI Assistant</span>
          </button>

          <div className="h-6 w-[1px] bg-slate-800 mx-1 hidden sm:block" />

          <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white text-sm">
            UB
          </div>
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              CPE-Hub V2
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                  user.role === "Admin"
                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    : "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                }`}
              >
                {user.role === "Admin" ? "INSTRUCTOR / ADMIN" : "STUDENT WORKSPACE"}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 hidden sm:block">
              UB Lipa Campus Repository System
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-2">
          <button
            onClick={() => {
              setActiveRepo(null);
              setView("dashboard");
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
              view === "dashboard" ? "bg-white text-slate-950" : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            {user.role === "Admin" ? "All Student Repos" : "My Dashboard"}
          </button>

          {user.role === "Student" && (
            <button
              onClick={() => {
                setEnrollStep(1);
                setView("enroll");
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                view === "enroll" ? "bg-white text-slate-950" : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              <Plus className="w-3.5 h-3.5" /> Enroll Project
            </button>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <div className="text-right hidden lg:block">
            <div className="text-xs font-semibold text-white">{user.name}</div>
            <div className="text-[10px] text-slate-400">{user.email}</div>
          </div>
          <button
            onClick={() => {
              setUser(null);
              setPassword("");
              setActiveRepo(null);
              setView("dashboard");
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-500/20 text-xs text-slate-300 hover:text-rose-300 flex items-center gap-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </header>

      {/* ==================== SPLIT WORKSPACE (LEFT AI SIDEBAR + MAIN CONTENT) ==================== */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT COLLAPSIBLE AI SIDEBAR (AlignIQ-style) */}
        {aiSidebarOpen && (
          <aside className="w-80 sm:w-96 shrink-0 bg-gradient-to-b from-[#13192b] via-[#101524] to-[#0d121f] border-r border-slate-800 flex flex-col justify-between h-[calc(100vh-4rem)] sticky top-16">
            {/* Sidebar Header */}
            <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">CPE-Hub AI Assistant</div>
                  <div className="text-[10px] text-slate-400">
                    {activeRepo ? `Context: ${activeRepo.name}` : "Workspace Ready"}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setAiSidebarOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Chat Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {/* AlignIQ Center Orb Intro */}
              <div className="text-center py-4 px-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center shadow-[0_0_25px_rgba(99,102,241,0.45)] mb-2.5">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <div className="text-sm font-bold text-white">CPE-Hub AI Assistant</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  What would you like to inspect or debug today?
                </div>
              </div>

              {chatHistory.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === "user"
                        ? "bg-indigo-600 text-white rounded-br-sm"
                        : "bg-[#161d31] border border-slate-800 text-slate-200 rounded-bl-sm"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {aiTyping && (
                <div className="text-[11px] text-indigo-400 animate-pulse px-2">
                  Assistant is analyzing...
                </div>
              )}
            </div>

            {/* Quick Prompt Chips + Input Box */}
            <div className="p-3.5 border-t border-slate-800/80 bg-[#0b0f19]/60 space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {activeRepo ? (
                  <>
                    <button
                      onClick={() => handleSendAiMessage("Review this repository code")}
                      className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-indigo-600/30 border border-slate-700 text-[10px] text-slate-300"
                    >
                      Check {activeRepo.file}
                    </button>
                    {user.role === "Admin" && (
                      <button
                        onClick={() => handleSendAiMessage("Draft professor remarks")}
                        className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-indigo-600/30 border border-slate-700 text-[10px] text-slate-300"
                      >
                        Draft Remarks
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => handleSendAiMessage("Check pending review status")}
                      className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-indigo-600/30 border border-slate-700 text-[10px] text-slate-300"
                    >
                      Pending Repos
                    </button>
                    <button
                      onClick={() => handleSendAiMessage("ESP32 analog pin rules")}
                      className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-indigo-600/30 border border-slate-700 text-[10px] text-slate-300"
                    >
                      ESP32 Pinout Help
                    </button>
                  </>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendAiMessage();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="Ask anything about your code..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#111623] border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </aside>
        )}

        {/* RIGHT / MAIN CONTENT WORKSPACE */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-6xl mx-auto">
            {/* ==================== DASHBOARD VIEW ==================== */}
            {view === "dashboard" && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold text-white">
                      {user.role === "Admin"
                        ? "Faculty Repository Oversight"
                        : `Welcome back, ${user.name}!`}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {user.role === "Admin"
                        ? "Inspect student source code, review hardware projects, and post evaluation remarks."
                        : `Student ID: ${user.studentId} • Manage your enrolled hardware & container repositories`}
                    </p>
                  </div>
                  {user.role === "Student" && (
                    <button
                      onClick={() => setView("enroll")}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 self-start"
                    >
                      <Plus className="w-4 h-4" /> New Repository
                    </button>
                  )}
                </div>

                {/* Summary Metrics */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#111623] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400">
                      {user.role === "Admin" ? "Total Student Repos" : "My Repositories"}
                    </div>
                    <div className="text-2xl font-bold text-white mt-1.5">{visibleProjects.length}</div>
                  </div>
                  <div className="bg-[#111623] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400">Approved Projects</div>
                    <div className="text-2xl font-bold text-emerald-400 mt-1.5">
                      {visibleProjects.filter((p) => p.status === "Approved").length}
                    </div>
                  </div>
                  <div className="bg-[#111623] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400">Pending Review</div>
                    <div className="text-2xl font-bold text-amber-400 mt-1.5">
                      {visibleProjects.filter((p) => p.status === "Pending Review").length}
                    </div>
                  </div>
                  <div className="bg-[#111623] border border-slate-800 rounded-xl p-4">
                    <div className="text-xs text-slate-400">Hardware Targets</div>
                    <div className="text-2xl font-bold text-indigo-400 mt-1.5">
                      {visibleProjects.filter((p) => p.device !== "DOCKER-WEB").length}
                    </div>
                  </div>
                </div>

                {/* REPOSITORY LIST + SEARCH & PLATFORM FILTER (Primary Focus) */}
                <div className="bg-[#111623] border border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search repository, description, or student..."
                        className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {["ALL", "ESP32", "ARDUINO", "RASPBERRY-PI", "DOCKER-WEB"].map((plat) => (
                        <button
                          key={plat}
                          onClick={() => setFilterPlatform(plat)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                            filterPlatform === plat
                              ? "bg-indigo-600 text-white"
                              : "bg-[#0b0f19] text-slate-400 hover:text-white border border-slate-800"
                          }`}
                        >
                          {plat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {visibleProjects.length === 0 ? (
                      <div className="text-center py-10 text-xs text-slate-500">
                        No matching repositories found.
                      </div>
                    ) : (
                      visibleProjects.map((repo) => (
                        <div
                          key={repo.id}
                          onClick={() => openRepository(repo, "code")}
                          className="cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#0b0f19] border border-slate-800/90 hover:border-indigo-500/50 transition"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <FolderOpen className="w-4 h-4 text-indigo-400" />
                              <span className="text-sm font-bold text-white hover:text-indigo-300">
                                {repo.name}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
                                {repo.device}
                              </span>
                              <StatusBadge status={repo.status} />
                            </div>
                            <p className="text-xs text-slate-400">{repo.desc}</p>
                            <div className="text-[11px] text-slate-500 flex items-center gap-3 pt-0.5">
                              <span>
                                Author: {repo.ownerName} ({repo.ownerId})
                              </span>
                              <span>•</span>
                              <span className="font-mono">{repo.file}</span>
                              <span>•</span>
                              <span>Updated {repo.updatedAt}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openRepository(repo, "code");
                              }}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-xs text-white transition"
                            >
                              {user.role === "Admin" ? "Inspect & Grade" : "Open Repo"}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* GITHUB-STYLE CONTRIBUTION HEATMAP MOVED TO BOTTOM PART */}
                {user.role === "Student" && (
                  <div className="bg-[#111623] border border-slate-800 rounded-xl p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <div>
                        <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                          <GitCommit className="w-4 h-4 text-emerald-400" />
                          Code Push & Commit Activity (Last 16 Weeks)
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {totalPushes} total code contributions recorded across your repositories
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                        <span>Less</span>
                        <span className="w-3 h-3 rounded-sm bg-slate-800 border border-slate-700" />
                        <span className="w-3 h-3 rounded-sm bg-emerald-900 border border-emerald-700" />
                        <span className="w-3 h-3 rounded-sm bg-emerald-700 border border-emerald-500" />
                        <span className="w-3 h-3 rounded-sm bg-emerald-500 border-emerald-400" />
                        <span className="w-3 h-3 rounded-sm bg-emerald-400" />
                        <span>More</span>
                      </div>
                    </div>

                    <div className="overflow-x-auto pb-1">
                      <div className="grid grid-rows-7 grid-flow-col gap-1.5 w-max">
                        {heatmapDays.map((day) => (
                          <div
                            key={day.date}
                            title={`${day.date}: ${day.count} push(es)`}
                            className={`w-3.5 h-3.5 rounded-[3px] border transition ${getHeatColor(day.count)}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== 3-STEP ENROLL WIZARD (STUDENT) ==================== */}
            {view === "enroll" && user.role === "Student" && (
              <div className="max-w-2xl mx-auto bg-[#111623] border border-slate-800 rounded-2xl p-6 space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-white">Enroll New Repository</h2>
                    <p className="text-xs text-slate-400">Step {enrollStep} of 3</p>
                  </div>
                  <button
                    onClick={() => setView("dashboard")}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {["1. Project Details", "2. Source Code Upload", "3. Review & Push"].map(
                    (label, idx) => (
                      <div
                        key={label}
                        className={`py-2 px-3 rounded-lg text-center text-xs font-medium border ${
                          enrollStep === idx + 1
                            ? "bg-indigo-600/20 border-indigo-500 text-indigo-300"
                            : "bg-[#0b0f19] border-slate-800 text-slate-500"
                        }`}
                      >
                        {label}
                      </div>
                    )
                  )}
                </div>

                {enrollStep === 1 && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Repository Name *</label>
                      <input
                        type="text"
                        value={projName}
                        onChange={(e) => setProjName(e.target.value)}
                        placeholder="e.g., esp32-weather-station"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0f19] border border-slate-800 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Description *</label>
                      <textarea
                        rows={3}
                        value={projDesc}
                        onChange={(e) => setProjDesc(e.target.value)}
                        placeholder="Describe hardware sensors, architecture, or web service..."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0f19] border border-slate-800 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Target Hardware / Container
                      </label>
                      <select
                        value={projDevice}
                        onChange={(e) => {
                          setProjDevice(e.target.value);
                          setProjFile(e.target.value === "DOCKER-WEB" ? "Dockerfile" : "main.ino");
                        }}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0f19] border border-slate-800 text-sm text-white"
                      >
                        <option value="ESP32">ESP32 Microcontroller</option>
                        <option value="ARDUINO">Arduino Uno / Mega</option>
                        <option value="RASPBERRY-PI">Raspberry Pi</option>
                        <option value="DOCKER-WEB">Web App (Docker Container)</option>
                      </select>
                    </div>
                    <div className="flex justify-end">
                      <button
                        onClick={() => setEnrollStep(2)}
                        className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                      >
                        Next: Attach Source Code →
                      </button>
                    </div>
                  </div>
                )}

                {enrollStep === 2 && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#0b0f19] p-3.5 rounded-xl border border-slate-800">
                      <div>
                        <div className="text-xs font-semibold text-white">
                          Upload Local Source File
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Supports .ino, .py, .cpp, .js, Dockerfile
                        </div>
                      </div>
                      <label className="cursor-pointer px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white flex items-center gap-1.5 self-start">
                        <Upload className="w-3.5 h-3.5" /> Choose File
                        <input
                          type="file"
                          accept=".ino,.py,.cpp,.c,.h,.txt,.js,.ts,.json,.md"
                          onChange={(e) => handleFileUpload(e, false)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Entry Filename</label>
                      <input
                        type="text"
                        value={projFile}
                        onChange={(e) => setProjFile(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs font-mono text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Source Code Editor</label>
                      <textarea
                        rows={10}
                        value={projCode}
                        onChange={(e) => setProjCode(e.target.value)}
                        className="w-full p-3.5 rounded-lg bg-[#070a12] border border-slate-800 text-xs font-mono text-emerald-300 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="flex justify-between">
                      <button
                        onClick={() => setEnrollStep(1)}
                        className="px-4 py-2 rounded-lg bg-slate-800 text-xs text-slate-300"
                      >
                        ← Back
                      </button>
                      <button
                        onClick={() => setEnrollStep(3)}
                        className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                      >
                        Next: Review →
                      </button>
                    </div>
                  </div>
                )}

                {enrollStep === 3 && (
                  <div className="space-y-4">
                    <div className="bg-[#0b0f19] border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Repository Name:</span>
                        <span className="font-bold text-white">{projName || "untitled-repo"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Target Platform:</span>
                        <span className="text-indigo-400 font-mono">{projDevice}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Entry File:</span>
                        <span className="text-emerald-400 font-mono">{projFile}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Author:</span>
                        <span className="text-white">
                          {user.name} ({user.studentId})
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-between">
                      <button
                        onClick={() => setEnrollStep(2)}
                        className="px-4 py-2 rounded-lg bg-slate-800 text-xs text-slate-300"
                      >
                        ← Back
                      </button>
                      <button
                        onClick={handleCreateProject}
                        className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                      >
                        Create & Push Initial Commit
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== REPOSITORY DETAIL VIEW ==================== */}
            {view === "repo-detail" && activeRepo && (
              <div className="space-y-5">
                <button
                  onClick={() => {
                    setActiveRepo(null);
                    setView("dashboard");
                  }}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  ← Back to Repositories
                </button>

                <div className="bg-[#111623] border border-slate-800 rounded-2xl p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-xl font-bold text-white">{activeRepo.name}</h2>
                        <span className="px-2.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-xs font-mono">
                          {activeRepo.device}
                        </span>
                        <StatusBadge status={activeRepo.status} />
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5">{activeRepo.desc}</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Created by {activeRepo.ownerName} ({activeRepo.ownerId}) • Last push:{" "}
                        {activeRepo.updatedAt}
                      </p>
                      {/* Gitea Server Button */}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <a
                          href={
                            activeRepo.giteaUrl ||
                            `http://localhost:3001/cpehub_admin/${activeRepo.name.toLowerCase()}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-medium text-emerald-300 transition"
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          Open in Gitea Server
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {activeRepo.profRemarks && (
                    <div className="mt-4 p-3.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] font-semibold text-indigo-300">
                          Instructor Evaluation Remarks
                        </div>
                        <div className="text-xs text-slate-200 mt-0.5">{activeRepo.profRemarks}</div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-slate-800">
                    <button
                      onClick={() => setRepoSubTab("code")}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                        repoSubTab === "code"
                          ? "bg-white text-slate-950"
                          : "text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      <FileCode className="w-3.5 h-3.5" /> Source Code
                    </button>
                    <button
                      onClick={() => setRepoSubTab("commits")}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                        repoSubTab === "commits"
                          ? "bg-white text-slate-950"
                          : "text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      <GitCommit className="w-3.5 h-3.5" /> Commits ({activeRepo.commits.length})
                    </button>
                    <button
                      onClick={() => {
                        setRepoSubTab("deploy");
                        if (activeRepo.device !== "DOCKER-WEB") {
                          fetchHardwarePorts(true);
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                        repoSubTab === "deploy"
                          ? "bg-white text-slate-950"
                          : "text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      <Terminal className="w-3.5 h-3.5" /> Deploy & Serial
                    </button>
                    <button
                      onClick={() => setRepoSubTab("settings")}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                        repoSubTab === "settings"
                          ? "bg-white text-slate-950"
                          : "text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {user.role === "Admin" ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" /> Instructor Evaluation
                        </>
                      ) : (
                        <>
                          <Edit3 className="w-3.5 h-3.5" /> Edit / Delete Repo
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {repoSubTab === "code" && (
                  <div className="bg-[#111623] border border-slate-800 rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 bg-[#0d121f] border-b border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-mono text-white flex items-center gap-2">
                        <FileCode className="w-4 h-4 text-indigo-400" /> {activeRepo.file}
                      </span>
                      {user.role === "Student" && (
                        <button
                          onClick={() => setRepoSubTab("settings")}
                          className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs text-white flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" /> Edit / Push Update
                        </button>
                      )}
                    </div>
                    <pre className="p-5 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed bg-[#070a12]">
                      {activeRepo.code}
                    </pre>
                  </div>
                )}

                {repoSubTab === "commits" && (
                  <div className="bg-[#111623] border border-slate-800 rounded-2xl p-6 space-y-3">
                    <h3 className="text-sm font-bold text-white">Revision & Push History</h3>
                    {activeRepo.commits.map((c, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-[#0b0f19] border border-slate-800"
                      >
                        <div className="flex items-center gap-3">
                          <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono text-xs">
                            {c.version}
                          </span>
                          <span className="text-xs text-white">{c.message}</span>
                        </div>
                        <span className="text-[11px] text-slate-400">{c.date}</span>
                      </div>
                    ))}
                  </div>
                )}

                {repoSubTab === "deploy" && (
                  <div className="bg-[#111623] border border-slate-800 rounded-2xl p-6 space-y-4">
                    {/* Gitea Remote & Clone Box */}
                    <div className="p-4 rounded-xl bg-[#0b0f19] border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                          <GitBranch className="w-3.5 h-3.5 text-emerald-400" />
                          Gitea Git Remote (Port 3001)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const cmd = `git clone ${
                              activeRepo.cloneUrl ||
                              `http://localhost:3001/cpehub_admin/${activeRepo.name.toLowerCase()}.git`
                            }`;
                            navigator.clipboard.writeText(cmd);
                            showToast("Copied git clone command to clipboard!");
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-indigo-600 text-[11px] font-medium text-white flex items-center gap-1.5 transition"
                        >
                          <Copy className="w-3 h-3" /> Copy git clone
                        </button>
                      </div>
                      <code className="block p-2.5 rounded-lg bg-[#070a12] border border-slate-800/80 text-xs font-mono text-emerald-300 overflow-x-auto">
                        git clone{" "}
                        {activeRepo.cloneUrl ||
                          `http://localhost:3001/cpehub_admin/${activeRepo.name.toLowerCase()}.git`}
                      </code>
                    </div>

                    {/* Hardware / Container Target Controls */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                      <div>
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-indigo-400" /> Deployment Target:{" "}
                          {activeRepo.device}
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {activeRepo.device === "DOCKER-WEB"
                            ? "Containerized web service target (Dockerfile)"
                            : `Connected to C:\\arduino-cli\\arduino-cli.exe • Entry: ${activeRepo.file}`}
                        </p>
                      </div>

                      {activeRepo.device !== "DOCKER-WEB" && (
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Serial COM Port Selector */}
                          <select
                            value={selectedPort}
                            onChange={(e) => setSelectedPort(e.target.value)}
                            disabled={hardwareBusy !== null}
                            aria-label="Select Serial COM Port"
                            className="px-3 py-2 rounded-lg bg-[#0b0f19] border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500"
                          >
                            {availablePorts.length === 0 ? (
                              <option value="">Auto-detect COM Port</option>
                            ) : (
                              availablePorts.map((p) => (
                                <option key={p.port} value={p.port}>
                                  {p.port} — {p.boardName}
                                </option>
                              ))
                            )}
                          </select>

                          {/* Refresh COM Ports Button */}
                          <button
                            type="button"
                            onClick={() => fetchHardwarePorts(false)}
                            disabled={loadingPorts || hardwareBusy !== null}
                            title="Rescan USB COM Ports"
                            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs text-slate-200 flex items-center gap-1.5 transition"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${loadingPorts ? "animate-spin" : ""}`}
                            />
                            <span className="hidden sm:inline">Scan Ports</span>
                          </button>

                          {/* Verify / Compile Only Button */}
                          <button
                            type="button"
                            onClick={() => handleHardwareAction("compile")}
                            disabled={hardwareBusy !== null}
                            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 transition"
                          >
                            <Wrench className="w-3.5 h-3.5 text-amber-400" />
                            {hardwareBusy === "compile" ? "Compiling..." : "Verify Compile"}
                          </button>

                          {/* Real Compile & Flash Button */}
                          <button
                            type="button"
                            onClick={() => handleHardwareAction("upload")}
                            disabled={hardwareBusy !== null}
                            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 transition"
                          >
                            <Play className="w-3.5 h-3.5" />
                            {hardwareBusy === "upload" ? "Flashing Board..." : "Compile & Flash"}
                          </button>

                          {/* Clear Console Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setDeployStatus("idle");
                              setDeployLogs([
                                `[READY] Repository '${activeRepo.name}' loaded (${activeRepo.device} • ${activeRepo.file})`,
                              ]);
                            }}
                            disabled={hardwareBusy !== null}
                            title="Clear Terminal Output"
                            className="p-2 rounded-lg bg-[#0b0f19] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Compiler & Flashing Terminal Console */}
                    <div
                      className={`bg-[#070a12] border rounded-xl p-4 font-mono text-xs space-y-1.5 min-h-[180px] max-h-[340px] overflow-y-auto ${
                        deployStatus === "error"
                          ? "border-rose-500/40 text-rose-300"
                          : deployStatus === "success"
                          ? "border-emerald-500/40 text-emerald-300"
                          : "border-slate-800 text-emerald-400"
                      }`}
                    >
                      {deployLogs.map((l, idx) => (
                        <div key={idx} className="whitespace-pre-wrap break-words leading-relaxed">
                          {l}
                        </div>
                      ))}
                    </div>

                    {activeRepo.device === "ESP32" && (
                      <p className="text-[11px] text-slate-400">
                        Tip: If flashing pauses on <span className="font-mono text-slate-300">Connecting........_____</span>, press and hold the{" "}
                        <strong className="text-slate-200">BOOT</strong> button on your ESP32 board for 2 seconds until{" "}
                        <span className="font-mono text-slate-300">Writing at 0x00010000...</span> appears.
                      </p>
                    )}
                  </div>
                )}

                {repoSubTab === "settings" && (
                  <div className="space-y-6">
                    {user.role === "Admin" ? (
                      <form
                        onSubmit={handleAdminReview}
                        className="bg-[#111623] border border-slate-800 rounded-2xl p-6 space-y-4"
                      >
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-amber-400" /> Faculty Repository
                          Grading & Status
                        </h3>
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">
                            Approval Status
                          </label>
                          <select
                            value={reviewStatus}
                            onChange={(e) => setReviewStatus(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs text-white"
                          >
                            <option value="Approved">Approved</option>
                            <option value="Pending Review">Pending Review</option>
                            <option value="Needs Revision">Needs Revision</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">
                            Professor Feedback / Remarks
                          </label>
                          <textarea
                            rows={4}
                            value={reviewRemarks}
                            onChange={(e) => setReviewRemarks(e.target.value)}
                            placeholder="Write feedback on the student's code structure, wiring, or container setup..."
                            className="w-full p-3.5 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs text-white"
                          />
                        </div>
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                        >
                          Save Evaluation
                        </button>
                      </form>
                    ) : (
                      <>
                        <form
                          onSubmit={handleUpdateProject}
                          className="bg-[#111623] border border-slate-800 rounded-2xl p-6 space-y-4"
                        >
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-white">
                              Edit Repository & Push New Code
                            </h3>
                            <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white flex items-center gap-1.5">
                              <Upload className="w-3.5 h-3.5" /> Replace File
                              <input
                                type="file"
                                accept=".ino,.py,.cpp,.c,.h,.txt,.js,.ts,.json,.md"
                                onChange={(e) => handleFileUpload(e, true)}
                                className="hidden"
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs text-slate-300 mb-1">
                                Repository Name
                              </label>
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-xs text-slate-300 mb-1">
                                Entry Filename
                              </label>
                              <input
                                type="text"
                                value={editFile}
                                onChange={(e) => setEditFile(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs font-mono text-white"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs text-slate-300 mb-1">Description</label>
                            <input
                              type="text"
                              value={editDesc}
                              onChange={(e) => setEditDesc(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-xs text-slate-300 mb-1">Source Code</label>
                            <textarea
                              rows={10}
                              value={editCode}
                              onChange={(e) => setEditCode(e.target.value)}
                              className="w-full p-3.5 rounded-lg bg-[#070a12] border border-slate-800 text-xs font-mono text-emerald-300"
                            />
                          </div>

                          <div>
                            <label className="block text-xs text-slate-300 mb-1">
                              Commit Message *
                            </label>
                            <input
                              type="text"
                              value={commitMsg}
                              onChange={(e) => setCommitMsg(e.target.value)}
                              placeholder="e.g., Fixed sensor delay and calibrated threshold"
                              required
                              className="w-full px-3 py-2 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs text-white"
                            />
                          </div>

                          <button
                            type="submit"
                            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                          >
                            Push Code Update
                          </button>
                        </form>

                        <div className="bg-rose-950/20 border border-rose-500/30 rounded-2xl p-6 space-y-3">
                          <h3 className="text-sm font-bold text-rose-400 flex items-center gap-2">
                            <Trash2 className="w-4 h-4" /> Danger Zone: Delete Repository
                          </h3>
                          <p className="text-xs text-slate-400">
                            This action cannot be undone. Type{" "}
                            <strong className="text-white">{activeRepo.name}</strong> to confirm
                            deletion.
                          </p>
                          <div className="flex flex-col sm:flex-row gap-3">
                            <input
                              type="text"
                              value={deleteConfirmText}
                              onChange={(e) => setDeleteConfirmText(e.target.value)}
                              placeholder={activeRepo.name}
                              className="px-3.5 py-2 rounded-lg bg-[#0b0f19] border border-rose-500/30 text-xs text-white"
                            />
                            <button
                              type="button"
                              disabled={deleteConfirmText !== activeRepo.name}
                              onClick={handleDeleteProject}
                              className="px-4 py-2 rounded-lg bg-rose-600 disabled:bg-slate-800 disabled:text-slate-500 hover:bg-rose-500 text-xs font-semibold text-white transition"
                            >
                              Delete This Repository
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}