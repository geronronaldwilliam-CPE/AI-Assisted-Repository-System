import type {
  ChangeEvent,
  Dispatch,
  FormEvent,
  KeyboardEvent,
  SetStateAction,
} from "react";
import {
  Box,
  Copy,
  Cpu,
  Edit3,
  ExternalLink,
  FileCode,
  GitBranch,
  GitCommit,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
  Terminal,
  Trash2,
  Upload,
  Wrench,
} from "lucide-react";
import type { Project, SerialPortInfo, User } from "../api";
import StatusBadge from "./status-badge";
import UiIcon from "./ui-icon";

type RepositoryTab = "code" | "commits" | "deploy" | "settings";
type DeployStatus = "idle" | "success" | "error";
type HardwareAction = "compile" | "upload";
type DockerAction = "build" | "run" | "stop";

interface RepositoryDetailViewProps {
  activeRepo: Project;
  user: User;
  repoSubTab: RepositoryTab;
  hasCurrentRepositoryEdits: boolean;
  reviewStatus: string | null;
  reviewRemarks: string | null;
  editName: string | null;
  editFile: string | null;
  editDesc: string | null;
  editCode: string | null;
  commitMsg: string;
  deleteConfirmText: string;
  mutationBusy: string | null;
  selectedPort: string;
  availablePorts: SerialPortInfo[];
  loadingPorts: boolean;
  hardwareBusy: HardwareAction | null;
  dockerBusy: DockerAction | null;
  dockerPort: number;
  dockerLiveUrl: string | null;
  dockerEngineReady: boolean | null;
  deployStatus: DeployStatus;
  deployLogs: string[];
  onNavigateToDashboard: () => void;
  onTabKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onTabSelect: (tab: RepositoryTab) => void;
  onFetchHardwarePorts: (silent?: boolean) => void;
  onHardwareAction: (action: HardwareAction) => void;
  onFetchDockerStatus: (silent?: boolean) => void;
  onDockerPortChange: (port: number) => void;
  onDockerAction: (action: DockerAction) => void;
  onShowToast: (message: string) => void;
  onSelectedPortChange: Dispatch<SetStateAction<string>>;
  onDeployStatusChange: Dispatch<SetStateAction<DeployStatus>>;
  onDeployLogsChange: Dispatch<SetStateAction<string[]>>;
  onAdminReview: (event: FormEvent<HTMLFormElement>) => void;
  onReviewStatusChange: (repositoryId: number, status: string) => void;
  onReviewRemarksChange: (repositoryId: number, remarks: string) => void;
  onEditFileUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onEditNameChange: (repositoryId: number, value: string) => void;
  onEditFileChange: (repositoryId: number, value: string) => void;
  onEditDescriptionChange: (repositoryId: number, value: string) => void;
  onEditCodeChange: (repositoryId: number, value: string) => void;
  onCommitMessageChange: (value: string) => void;
  onUpdateProject: (event: FormEvent<HTMLFormElement>) => void;
  onDeleteConfirmChange: (value: string) => void;
  onDeleteProject: () => void;
}

export default function RepositoryDetailView(props: RepositoryDetailViewProps) {
  const {
    activeRepo,
    user,
    repoSubTab,
    hasCurrentRepositoryEdits,
    reviewStatus,
    reviewRemarks,
    editName,
    editFile,
    editDesc,
    editCode,
    commitMsg,
    deleteConfirmText,
    mutationBusy,
    selectedPort,
    availablePorts,
    loadingPorts,
    hardwareBusy,
    dockerBusy,
    dockerPort,
    dockerLiveUrl,
    dockerEngineReady,
    deployStatus,
    deployLogs,
    onNavigateToDashboard,
    onTabKeyDown,
    onTabSelect,
    onFetchHardwarePorts,
    onHardwareAction,
    onFetchDockerStatus,
    onDockerPortChange,
    onDockerAction,
    onShowToast,
    onSelectedPortChange,
    onDeployStatusChange,
    onDeployLogsChange,
    onAdminReview,
    onReviewStatusChange,
    onReviewRemarksChange,
    onEditFileUpload,
    onEditNameChange,
    onEditFileChange,
    onEditDescriptionChange,
    onEditCodeChange,
    onCommitMessageChange,
    onUpdateProject,
    onDeleteConfirmChange,
    onDeleteProject,
  } = props;

  const handleRepoTabKeyDown = onTabKeyDown;
  const selectRepositoryTab = onTabSelect;
  const fetchHardwarePorts = onFetchHardwarePorts;
  const handleHardwareAction = onHardwareAction;
  const showToast = onShowToast;
  const setSelectedPort = onSelectedPortChange;
  const setDeployStatus = onDeployStatusChange;
  const setDeployLogs = onDeployLogsChange;
  const handleAdminReview = onAdminReview;
  const setReviewStatus = (status: string) =>
    onReviewStatusChange(activeRepo.id, status);
  const setReviewRemarks = (remarks: string) =>
    onReviewRemarksChange(activeRepo.id, remarks);
  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) =>
    onEditFileUpload(event);
  const setEditName = (value: string) => onEditNameChange(activeRepo.id, value);
  const setEditFile = (value: string) => onEditFileChange(activeRepo.id, value);
  const setEditDesc = (value: string) =>
    onEditDescriptionChange(activeRepo.id, value);
  const setEditCode = (value: string) => onEditCodeChange(activeRepo.id, value);
  const setCommitMsg = onCommitMessageChange;
  const handleUpdateProject = onUpdateProject;
  const setDeleteConfirmText = onDeleteConfirmChange;
  const handleDeleteProject = onDeleteProject;

  return (
    <div className="space-y-5">
                <button
                  onClick={onNavigateToDashboard}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  ← Back to Repositories
                </button>

                <div className="bg-[#111623] border border-slate-800 rounded-2xl p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-xl font-bold text-[var(--text-primary)]">{activeRepo.name}</h2>
                        <span className="px-2.5 py-0.5 rounded bg-indigo-500/15 text-[var(--accent-text)] text-xs font-mono">
                          {activeRepo.device}
                        </span>
                        <StatusBadge status={activeRepo.status} />
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1.5">{activeRepo.desc}</p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1">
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-medium text-[var(--success-text)] transition"
                        >
                          <UiIcon icon={GitBranch} size="sm" />
                          Open in Gitea Server
                          <UiIcon icon={ExternalLink} size="xs" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {activeRepo.profRemarks && (
                    <div className="mt-4 p-3.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 flex items-start gap-2.5">
                      <UiIcon
                        icon={ShieldCheck}
                        size="md"
                        className="text-indigo-400 mt-0.5"
                      />
                      <div>
                        <div className="text-[11px] font-semibold text-indigo-300">
                          Instructor Evaluation Remarks
                        </div>
                        <div className="text-xs text-slate-200 mt-0.5">{activeRepo.profRemarks}</div>
                      </div>
                    </div>
                  )}

                  <div
                    className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-slate-800"
                    role="tablist"
                    aria-label="Repository sections"
                    onKeyDown={handleRepoTabKeyDown}
                  >
                    <button
                      type="button"
                      role="tab"
                      id="repo-tab-code"
                      aria-selected={repoSubTab === "code"}
                      aria-controls="repo-panel-code"
                      tabIndex={repoSubTab === "code" ? 0 : -1}
                      onClick={() => selectRepositoryTab("code")}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                        repoSubTab === "code"
                          ? "bg-[var(--tab-active-bg)] text-[var(--tab-active-text)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--surface-control)]"
                      }`}
                    >
                      <UiIcon icon={FileCode} size="sm" /> Source Code
                    </button>
                    <button
                      type="button"
                      role="tab"
                      id="repo-tab-commits"
                      aria-selected={repoSubTab === "commits"}
                      aria-controls="repo-panel-commits"
                      tabIndex={repoSubTab === "commits" ? 0 : -1}
                      onClick={() => selectRepositoryTab("commits")}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                        repoSubTab === "commits"
                          ? "bg-[var(--tab-active-bg)] text-[var(--tab-active-text)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--surface-control)]"
                      }`}
                    >
                      <UiIcon icon={GitCommit} size="sm" /> Commits ({activeRepo.commits.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      id="repo-tab-deploy"
                      aria-selected={repoSubTab === "deploy"}
                      aria-controls="repo-panel-deploy"
                      tabIndex={repoSubTab === "deploy" ? 0 : -1}
                      onClick={() => {
                        selectRepositoryTab("deploy");
                        if (activeRepo.device === "DOCKER-WEB") {
                          onFetchDockerStatus(true);
                        } else {
                          fetchHardwarePorts(true);
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                        repoSubTab === "deploy"
                          ? "bg-[var(--tab-active-bg)] text-[var(--tab-active-text)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--surface-control)]"
                      }`}
                    >
                      <UiIcon icon={Terminal} size="sm" /> Deploy & Serial
                    </button>
                    <button
                      type="button"
                      role="tab"
                      id="repo-tab-settings"
                      aria-selected={repoSubTab === "settings"}
                      aria-controls="repo-panel-settings"
                      tabIndex={repoSubTab === "settings" ? 0 : -1}
                      onClick={() => selectRepositoryTab("settings")}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                        repoSubTab === "settings"
                          ? "bg-[var(--tab-active-bg)] text-[var(--tab-active-text)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--surface-control)]"
                      }`}
                    >
                      {user.role === "Admin" ? (
                        <>
                          <UiIcon icon={ShieldCheck} size="sm" /> Instructor Evaluation
                        </>
                      ) : (
                        <>
                          <UiIcon icon={Edit3} size="sm" /> Edit / Delete Repo
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {repoSubTab === "code" && (
                  <div
                    id="repo-panel-code"
                    role="tabpanel"
                    aria-labelledby="repo-tab-code"
                    tabIndex={0}
                    className="bg-[#111623] border border-slate-800 rounded-2xl overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-[#0d121f] border-b border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-mono text-white flex items-center gap-2">
                        <UiIcon icon={FileCode} size="md" className="text-indigo-400" /> {activeRepo.file}
                      </span>
                      {user.role === "Student" && (
                        <button
                          onClick={() => selectRepositoryTab("settings")}
                          className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs text-white flex items-center gap-1"
                        >
                          <UiIcon icon={Edit3} size="xs" /> Edit / Push Update
                        </button>
                      )}
                    </div>
                    <pre className="p-5 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed bg-[#070a12]">
                      {activeRepo.code}
                    </pre>
                  </div>
                )}

                {repoSubTab === "commits" && (
                  <div
                    id="repo-panel-commits"
                    role="tabpanel"
                    aria-labelledby="repo-tab-commits"
                    tabIndex={0}
                    className="bg-[#111623] border border-slate-800 rounded-2xl p-6 space-y-3"
                  >
                    <h3 className="text-sm font-bold text-white">Revision & Push History</h3>
                    {activeRepo.commits.length === 0 ? (
                      <p className="py-8 text-center text-sm text-slate-400">
                        No commits have been recorded for this repository yet.
                      </p>
                    ) : activeRepo.commits.map((c, i) => (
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
                  <div
                    id="repo-panel-deploy"
                    role="tabpanel"
                    aria-labelledby="repo-tab-deploy"
                    tabIndex={0}
                    className="bg-[#111623] border border-slate-800 rounded-2xl p-6 space-y-4"
                  >
                    {/* Gitea Remote & Clone Box */}
                    <div className="p-4 rounded-xl bg-[var(--surface-3)] border border-[var(--border-subtle)] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                          <UiIcon icon={GitBranch} size="sm" className="text-emerald-500" />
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
                          className="px-2.5 py-1 rounded-lg bg-[var(--surface-control)] hover:bg-indigo-600 text-[11px] font-medium text-[var(--text-primary)] hover:text-white flex items-center gap-1.5 transition"
                        >
                          <UiIcon icon={Copy} size="xs" /> Copy git clone
                        </button>
                      </div>
                      <code className="block p-2.5 rounded-lg bg-[#070a12] border border-[var(--border-subtle)] text-xs font-mono text-emerald-300 overflow-x-auto">
                        git clone{" "}
                        {activeRepo.cloneUrl ||
                          `http://localhost:3001/cpehub_admin/${activeRepo.name.toLowerCase()}.git`}
                      </code>
                    </div>

                    {/* Hardware OR Docker Container Controls */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                      <div>
                        <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                          {activeRepo.device === "DOCKER-WEB" ? (
                            <UiIcon icon={Box} size="md" className="text-sky-500" />
                          ) : (
                            <UiIcon icon={Cpu} size="md" className="text-indigo-500" />
                          )}{" "}
                          Deployment Target: {activeRepo.device}
                        </h3>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {activeRepo.device === "DOCKER-WEB"
                            ? `Docker Engine (${
                                dockerEngineReady === false
                                  ? "Offline — Launch Docker Desktop"
                                  : "Ready"
                              }) • Entry: ${activeRepo.file}`
                            : `Connected to C:\\arduino-cli\\arduino-cli.exe • Entry: ${activeRepo.file}`}
                        </p>
                      </div>

                      {activeRepo.device === "DOCKER-WEB" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Host Port Selector for Running Multiple Containers */}
                          <select
                            value={dockerPort}
                            onChange={(e) => onDockerPortChange(Number(e.target.value))}
                            disabled={dockerBusy !== null}
                            aria-label="Select Host Port"
                            className="px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                          >
                            {[8080, 8081, 8082, 8083, 8084, 8085].map((port) => (
                              <option key={port} value={port}>
                                Port {port}
                              </option>
                            ))}
                          </select>

                          {/* Check Docker Daemon Status */}
                          <button
                            type="button"
                            onClick={() => onFetchDockerStatus(false)}
                            disabled={dockerBusy !== null}
                            title="Check Docker Desktop Engine"
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] disabled:opacity-50 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] transition"
                          >
                            <UiIcon icon={RefreshCw} size="sm" />
                            <span className="hidden sm:inline">Docker Status</span>
                          </button>

                          {/* Build Docker Image Only */}
                          <button
                            type="button"
                            onClick={() => onDockerAction("build")}
                            disabled={dockerBusy !== null}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] disabled:opacity-50 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] transition"
                          >
                            <UiIcon icon={Wrench} size="sm" className="text-sky-500" />
                            {dockerBusy === "build" ? "Building Image..." : "Build Image"}
                          </button>

                          {/* Build & Run Container on Selected Port */}
                          <button
                            type="button"
                            onClick={() => onDockerAction("run")}
                            disabled={dockerBusy !== null}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white transition"
                          >
                            <UiIcon icon={Play} size="sm" />
                            {dockerBusy === "run" ? "Deploying..." : `Build & Run (${dockerPort})`}
                          </button>

                          {/* Stop Container */}
                          <button
                            type="button"
                            onClick={() => onDockerAction("stop")}
                            disabled={dockerBusy !== null}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 disabled:opacity-50 border border-rose-500/40 text-xs font-semibold text-[var(--danger-text)] transition"
                          >
                            <UiIcon icon={Square} size="sm" />
                            {dockerBusy === "stop" ? "Stopping..." : "Stop"}
                          </button>

                          {/* Clear Console */}
                          <button
                            type="button"
                            onClick={() => {
                              setDeployStatus("idle");
                              setDeployLogs([
                                `[READY] Repository '${activeRepo.name}' loaded (${activeRepo.device} • ${activeRepo.file})`,
                              ]);
                            }}
                            disabled={dockerBusy !== null}
                            title="Clear Terminal Output"
                            className="p-2 rounded-lg bg-[var(--surface-3)] hover:bg-[var(--surface-control)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
                          >
                            <UiIcon icon={RotateCcw} size="sm" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Serial COM Port Selector */}
                          <select
                            value={selectedPort}
                            onChange={(e) => setSelectedPort(e.target.value)}
                            disabled={hardwareBusy !== null}
                            aria-label="Select Serial COM Port"
                            className="px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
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
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] disabled:opacity-50 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] transition"
                          >
                            <UiIcon
                              icon={RefreshCw}
                              size="sm"
                              className={loadingPorts ? "animate-spin" : ""}
                            />
                            <span className="hidden sm:inline">Scan Ports</span>
                          </button>

                          {/* Verify / Compile Only Button */}
                          <button
                            type="button"
                            onClick={() => handleHardwareAction("compile")}
                            disabled={hardwareBusy !== null}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] disabled:opacity-50 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] transition"
                          >
                            <UiIcon icon={Wrench} size="sm" className="text-amber-500" />
                            {hardwareBusy === "compile" ? "Compiling..." : "Verify Compile"}
                          </button>

                          {/* Real Compile & Flash Button */}
                          <button
                            type="button"
                            onClick={() => handleHardwareAction("upload")}
                            disabled={hardwareBusy !== null}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white transition"
                          >
                            <UiIcon icon={Play} size="sm" />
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
                            className="p-2 rounded-lg bg-[var(--surface-3)] hover:bg-[var(--surface-control)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
                          >
                            <UiIcon icon={RotateCcw} size="sm" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Live Container Link Banner when DOCKER-WEB is active */}
                    {activeRepo.device === "DOCKER-WEB" && dockerLiveUrl && (
                      <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3">
                        <div className="text-xs text-[var(--success-text)]">
                          Container is running and serving HTTP traffic at{" "}
                          <span className="font-mono font-bold text-[var(--text-primary)]">{dockerLiveUrl}</span>
                        </div>
                        <a
                          href={dockerLiveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 transition"
                        >
                          Open Live App <UiIcon icon={ExternalLink} size="sm" />
                        </a>
                      </div>
                    )}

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
                  <div
                    id="repo-panel-settings"
                    role="tabpanel"
                    aria-labelledby="repo-tab-settings"
                    tabIndex={0}
                    className="space-y-6"
                  >
                    {user.role === "Admin" ? (
                      <form
                        onSubmit={handleAdminReview}
                        className="bg-[#111623] border border-slate-800 rounded-2xl p-6 space-y-4"
                      >
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <UiIcon icon={ShieldCheck} size="md" className="text-amber-400" /> Faculty Repository
                          Grading & Status
                        </h3>
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">
                            Approval Status
                          </label>
                          <select
                            value={
                              hasCurrentRepositoryEdits
                                ? reviewStatus ?? activeRepo.status
                                : activeRepo.status
                            }
                            onChange={(e) => {
                              setReviewStatus(e.target.value);
                            }}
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
                            value={
                              hasCurrentRepositoryEdits
                                ? reviewRemarks ?? activeRepo.profRemarks
                                : activeRepo.profRemarks
                            }
                            onChange={(e) => {
                              setReviewRemarks(e.target.value);
                            }}
                            placeholder="Write feedback on the student's code structure, wiring, or container setup..."
                            className="w-full p-3.5 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs text-white"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={mutationBusy !== null}
                          className="cpe-button cpe-button-primary"
                        >
                          {mutationBusy === "review" ? "Saving Evaluation..." : "Save Evaluation"}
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
                              <UiIcon icon={Upload} size="sm" /> Replace File
                              <input
                                type="file"
                                accept=".ino,.py,.cpp,.c,.h,.txt,.js,.ts,.json,.md"
                                onChange={handleFileUpload}
                                className="hidden"
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label htmlFor="edit-repo-name" className="block text-xs text-slate-300 mb-1">
                                Repository Name
                              </label>
                              <input
                                id="edit-repo-name"
                                type="text"
                                value={
                                  hasCurrentRepositoryEdits
                                    ? editName ?? activeRepo.name
                                    : activeRepo.name
                                }
                                onChange={(e) => {
                                  setEditName(e.target.value);
                                }}
                                required
                                maxLength={150}
                                pattern="[A-Za-z0-9][A-Za-z0-9 ._-]*"
                                className="w-full px-3 py-2 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label htmlFor="edit-entry-file" className="block text-xs text-slate-300 mb-1">
                                Entry Filename
                              </label>
                              <input
                                id="edit-entry-file"
                                type="text"
                                value={
                                  hasCurrentRepositoryEdits
                                    ? editFile ?? activeRepo.file
                                    : activeRepo.file
                                }
                                onChange={(e) => {
                                  setEditFile(e.target.value);
                                }}
                                required
                                className="w-full px-3 py-2 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs font-mono text-white"
                              />
                            </div>
                          </div>

                          <div>
                            <label htmlFor="edit-description" className="block text-xs text-slate-300 mb-1">Description</label>
                            <input
                              id="edit-description"
                              type="text"
                              value={
                                hasCurrentRepositoryEdits
                                  ? editDesc ?? activeRepo.desc
                                  : activeRepo.desc
                              }
                              onChange={(e) => {
                                setEditDesc(e.target.value);
                              }}
                              required
                              maxLength={2000}
                              className="w-full px-3 py-2 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs text-white"
                            />
                          </div>

                          <div>
                            <label htmlFor="edit-source-code" className="block text-xs text-slate-300 mb-1">Source Code</label>
                            <textarea
                              id="edit-source-code"
                              rows={10}
                              value={
                                hasCurrentRepositoryEdits
                                  ? editCode ?? activeRepo.code
                                  : activeRepo.code
                              }
                              onChange={(e) => {
                                setEditCode(e.target.value);
                              }}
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
                            disabled={mutationBusy !== null}
                            className="cpe-button bg-emerald-600 text-white hover:bg-emerald-500"
                          >
                            {mutationBusy === "update" ? "Pushing Update..." : "Push Code Update"}
                          </button>
                        </form>

                        <div className="bg-rose-950/20 border border-rose-500/30 rounded-2xl p-6 space-y-3">
                          <h3 className="text-sm font-bold text-rose-400 flex items-center gap-2">
                            <UiIcon icon={Trash2} size="md" /> Danger Zone: Delete Repository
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
                              disabled={deleteConfirmText !== activeRepo.name || mutationBusy !== null}
                              onClick={handleDeleteProject}
                              className="px-4 py-2 rounded-lg bg-rose-600 disabled:bg-slate-800 disabled:text-slate-500 hover:bg-rose-500 text-xs font-semibold text-white transition"
                            >
                              {mutationBusy === "delete" ? "Deleting Repository..." : "Delete This Repository"}
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
  );
}
