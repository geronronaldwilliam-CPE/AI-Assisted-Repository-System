import {
  useEffect,
  useState,
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type KeyboardEvent,
  type SetStateAction,
} from "react";
import {
  Box,
  Copy,
  Cpu,
  Edit3,
  ExternalLink,
  FileCode,
  FileText,
  FolderUp,
  GitBranch,
  GitCommit,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
  Terminal,
  Trash2,
  Upload,
  Wrench,
} from "lucide-react";
import {
  api,
  type Project,
  type RepoFileEntry,
  type RepoFileItem,
  type SerialPortInfo,
  type User,
} from "../api";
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
  editReadme: string | null;
  editExtraFiles: RepoFileItem[] | null;
  commitMsg: string;
  deleteConfirmText: string;
  mutationBusy: string | null;
  selectedPort: string;
  availablePorts: SerialPortInfo[];
  loadingPorts: boolean;
  hardwareBusy: HardwareAction | null;
  serialConnected: boolean;
  serialBaud: number;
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
  onToggleSerialMonitor: () => void;
  onSerialBaudChange: (baud: number) => void;
  onSendSerialInput: (text: string) => void;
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
  onEditFolderUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onEditNameChange: (repositoryId: number, value: string) => void;
  onEditFileChange: (repositoryId: number, value: string) => void;
  onEditDescriptionChange: (repositoryId: number, value: string) => void;
  onEditCodeChange: (repositoryId: number, value: string) => void;
  onEditReadmeChange: (repositoryId: number, value: string) => void;
  onRemoveEditExtraFile: (repositoryId: number, path: string) => void;
  onCommitMessageChange: (value: string) => void;
  onUpdateProject: (event: FormEvent<HTMLFormElement>) => void;
  onDeleteConfirmChange: (value: string) => void;
  onDeleteProject: () => void;
}

function extractCommitSha(version: string): string | null {
  const match = version.match(/\(([0-9a-fA-F]{6,40})\)/);
  return match ? match[1] : null;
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
    editReadme,
    editExtraFiles,
    commitMsg,
    deleteConfirmText,
    mutationBusy,
    selectedPort,
    availablePorts,
    loadingPorts,
    hardwareBusy,
    serialConnected,
    serialBaud,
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
    onToggleSerialMonitor,
    onSerialBaudChange,
    onSendSerialInput,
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
    onEditFolderUpload,
    onEditNameChange,
    onEditFileChange,
    onEditDescriptionChange,
    onEditCodeChange,
    onEditReadmeChange,
    onRemoveEditExtraFile,
    onCommitMessageChange,
    onUpdateProject,
    onDeleteConfirmChange,
    onDeleteProject,
  } = props;

  const [serialInputText, setSerialInputText] = useState("");
  const [fetchedFiles, setFetchedFiles] = useState<{
    repoId: number;
    files: RepoFileEntry[];
  } | null>(null);
  const [selectedFile, setSelectedFile] = useState<{
    repoId: number;
    path: string;
    content: string;
    encoding?: "utf8" | "base64";
  } | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

  const [diffState, setDiffState] = useState<{
    repoId: number;
    sha: string;
    text: string;
  } | null>(null);
  const [loadingDiff, setLoadingDiff] = useState(false);

  const folderInputProps = {
    webkitdirectory: "",
    directory: "",
  } as Record<string, string>;

  const fallbackFileEntries: RepoFileEntry[] = [
    { path: activeRepo.file, source: "entry" },
    ...(activeRepo.readme?.trim() ? [{ path: "README.md", source: "readme" }] : []),
    ...(activeRepo.files ?? [])
      .filter(
        (extra) =>
          extra.path.toLowerCase() !== activeRepo.file.toLowerCase() &&
          extra.path.toLowerCase() !== "readme.md"
      )
      .map((extra) => ({ path: extra.path, source: "folder" })),
  ];

  const repoFileList =
    fetchedFiles?.repoId === activeRepo.id ? fetchedFiles.files : fallbackFileEntries;
  const selectedFilePath =
    selectedFile?.repoId === activeRepo.id ? selectedFile.path : activeRepo.file;
  const selectedFileContent =
    selectedFile?.repoId === activeRepo.id ? selectedFile.content : activeRepo.code;
  const selectedFileEncoding =
    selectedFile?.repoId === activeRepo.id ? selectedFile.encoding : "utf8";
  const imageExtensions: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".svg": "image/svg+xml",
    ".bmp": "image/bmp",
  };
  const selectedFileExtension = selectedFilePath
    .slice(selectedFilePath.lastIndexOf("."))
    .toLowerCase();
  const selectedImageMime = imageExtensions[selectedFileExtension];
  const isSelectedImage =
    selectedFileEncoding === "base64" || Boolean(selectedImageMime);
  const expandedDiffSha = diffState?.repoId === activeRepo.id ? diffState.sha : null;
  const diffText = diffState?.repoId === activeRepo.id ? diffState.text : "";

  useEffect(() => {
    let cancelled = false;

    const loadFiles = async () => {
      try {
        const res = await api.projectFiles(activeRepo.id);
        if (!cancelled && res.files.length > 0) {
          setFetchedFiles({ repoId: activeRepo.id, files: res.files });
        }
      } catch {
        // Keep local fallback file list when Gitea is offline.
      }
    };

    loadFiles();
    return () => {
      cancelled = true;
    };
  }, [activeRepo.id, activeRepo.file, activeRepo.readme, activeRepo.files]);

  const handleSelectRepoFile = async (filePath: string) => {
    if (filePath.toLowerCase() === activeRepo.file.toLowerCase()) {
      setSelectedFile({
        repoId: activeRepo.id,
        path: filePath,
        content: activeRepo.code,
      });
      return;
    }
    if (filePath.toLowerCase() === "readme.md" && activeRepo.readme?.trim()) {
      setSelectedFile({
        repoId: activeRepo.id,
        path: filePath,
        content: activeRepo.readme,
      });
      return;
    }
    const localMatch = (activeRepo.files ?? []).find(
      (f) => f.path.toLowerCase() === filePath.toLowerCase()
    );
    if (localMatch) {
      setSelectedFile({
        repoId: activeRepo.id,
        path: filePath,
        content: localMatch.content,
        encoding: localMatch.encoding ?? "utf8",
      });
      return;
    }

    setSelectedFile({ repoId: activeRepo.id, path: filePath, content: "" });
    setLoadingFile(true);
    try {
      const data = await api.projectFileContent(activeRepo.id, filePath);
      setSelectedFile({
        repoId: activeRepo.id,
        path: filePath,
        content: data.content,
        encoding: data.encoding,
      });
    } catch {
      setSelectedFile({
        repoId: activeRepo.id,
        path: filePath,
        content: "// Unable to load file content from repository.",
      });
    } finally {
      setLoadingFile(false);
    }
  };

  const handleToggleCommitDiff = async (sha: string) => {
    if (expandedDiffSha === sha) {
      setDiffState(null);
      return;
    }
    setDiffState({ repoId: activeRepo.id, sha, text: "" });
    setLoadingDiff(true);
    try {
      const res = await api.commitDiff(activeRepo.id, sha);
      setDiffState({
        repoId: activeRepo.id,
        sha,
        text:
          res.available && res.diff.trim()
            ? res.diff
            : "Diff preview is unavailable (Gitea server may be offline or commit predates Gitea sync).",
      });
    } catch {
      setDiffState({
        repoId: activeRepo.id,
        sha,
        text: "Unable to fetch commit diff from backend.",
      });
    } finally {
      setLoadingDiff(false);
    }
  };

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
  const handleFolderUpload = (event: ChangeEvent<HTMLInputElement>) =>
    onEditFolderUpload(event);
  const setEditName = (value: string) => onEditNameChange(activeRepo.id, value);
  const setEditFile = (value: string) => onEditFileChange(activeRepo.id, value);
  const setEditDesc = (value: string) =>
    onEditDescriptionChange(activeRepo.id, value);
  const setEditCode = (value: string) => onEditCodeChange(activeRepo.id, value);
  const setEditReadme = (value: string) => onEditReadmeChange(activeRepo.id, value);
  const setCommitMsg = onCommitMessageChange;
  const handleUpdateProject = onUpdateProject;
  const setDeleteConfirmText = onDeleteConfirmChange;
  const handleDeleteProject = onDeleteProject;

  const activeExtraFiles = hasCurrentRepositoryEdits
    ? editExtraFiles ?? activeRepo.files ?? []
    : activeRepo.files ?? [];

  return (
    <div className="space-y-5">
      <button
        onClick={onNavigateToDashboard}
        className="text-xs text-slate-400 hover:text-white"
      >
        ← Back to Repositories
      </button>

      <div className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold text-[var(--text-primary)]">{activeRepo.name}</h2>
              <span className="px-2.5 py-0.5 rounded bg-[var(--accent-subtle)] text-[var(--accent-text)] text-xs font-mono">
                {activeRepo.device}
              </span>
              <StatusBadge status={activeRepo.status} />
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1.5">{activeRepo.desc}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Created by {activeRepo.ownerName} ({activeRepo.ownerId}) • Last push:{" "}
              {activeRepo.updatedAt}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-[var(--success-text)]">
                <UiIcon icon={GitBranch} size="sm" />
                Integrated Gitea Storage ({repoFileList.length || 1} file
                {(repoFileList.length || 1) === 1 ? "" : "s"})
              </span>
            </div>
          </div>
        </div>

        {activeRepo.profRemarks && (
          <div className="mt-4 p-3.5 rounded-lg bg-[var(--accent-subtle)] border border-[var(--accent)] flex items-start gap-2.5">
            <UiIcon icon={ShieldCheck} size="md" className="text-[var(--accent-text)] mt-0.5" />
            <div>
              <div className="text-[11px] font-semibold text-[var(--accent-text)]">
                Instructor Evaluation Remarks
              </div>
              <div className="text-xs text-slate-200 mt-0.5">{activeRepo.profRemarks}</div>
            </div>
          </div>
        )}

        <div
          className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-[var(--border-subtle)]"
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
            <UiIcon icon={Terminal} size="sm" /> Deploy &amp; Serial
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
          className="grid grid-cols-1 lg:grid-cols-4 gap-4"
        >
          {/* In-App Gitea File Tree */}
          <div className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg p-4 space-y-2 lg:col-span-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Repository Files
            </div>
            <div className="space-y-1 max-h-[360px] overflow-y-auto">
              {repoFileList.map((item) => {
                const isActive = item.path.toLowerCase() === selectedFilePath.toLowerCase();
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleSelectRepoFile(item.path)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-mono flex items-center gap-2 transition ${
                      isActive
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-control)]"
                    }`}
                  >
                    <UiIcon
                      icon={item.path.toLowerCase() === "readme.md" ? FileText : FileCode}
                      size="xs"
                    />
                    <span className="truncate">{item.path}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Code / README Viewer */}
          <div className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg overflow-hidden lg:col-span-3">
            <div className="px-4 py-3 bg-[var(--surface-1)] border-b border-[var(--border-subtle)] flex items-center justify-between">
              <span className="text-xs font-mono text-white flex items-center gap-2">
                <UiIcon icon={FileCode} size="md" className="text-[var(--accent-text)]" />{" "}
                {selectedFilePath}
              </span>
              {user.role === "Student" && (
                <button
                  onClick={() => selectRepositoryTab("settings")}
                  className="px-3 py-1 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs text-white flex items-center gap-1"
                >
                  <UiIcon icon={Edit3} size="xs" /> Edit / Push Update
                </button>
              )}
            </div>
            {isSelectedImage && !loadingFile ? (
              <div className="p-5 bg-[var(--surface-3)] min-h-[240px] flex items-start justify-center">
                <img
                  src={`data:${selectedImageMime ?? "image/png"};base64,${selectedFileContent}`}
                  alt={selectedFilePath}
                  className="max-w-full max-h-[600px] object-contain"
                />
              </div>
            ) : (
              <pre className="p-5 text-xs font-mono text-[var(--text-secondary)] overflow-x-auto leading-relaxed bg-[var(--surface-3)] min-h-[240px]">
                {loadingFile ? "Loading file from Gitea..." : selectedFileContent}
              </pre>
            )}
          </div>
        </div>
      )}

      {repoSubTab === "commits" && (
        <div
          id="repo-panel-commits"
          role="tabpanel"
          aria-labelledby="repo-tab-commits"
          tabIndex={0}
          className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg p-6 space-y-3"
        >
          <h3 className="text-sm font-bold text-white">Revision &amp; Push History</h3>
          {activeRepo.commits.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No commits have been recorded for this repository yet.
            </p>
          ) : (
            activeRepo.commits.map((c, i) => {
              const sha = extractCommitSha(c.version);
              const isExpanded = sha !== null && expandedDiffSha === sha;
              return (
                <div
                  key={i}
                  className="rounded-lg bg-[var(--surface-3)] border border-[var(--border-subtle)] overflow-hidden"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-0.5 rounded bg-[var(--accent-subtle)] text-[var(--accent-text)] font-mono text-xs">
                        {c.version}
                      </span>
                      <span className="text-xs text-white">{c.message}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-slate-400">{c.date}</span>
                      {sha && (
                        <button
                          type="button"
                          onClick={() => handleToggleCommitDiff(sha)}
                          className="px-2.5 py-1 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] transition"
                        >
                          {isExpanded ? "Hide Diff" : "View Diff"}
                        </button>
                      )}
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-3)] p-4 font-mono text-[11px] overflow-x-auto max-h-72 overflow-y-auto">
                      {loadingDiff ? (
                        <div className="text-slate-400">Loading git diff from Gitea...</div>
                      ) : (
                        diffText.split("\n").map((line, lineIdx) => (
                          <div
                            key={lineIdx}
                            className={`whitespace-pre ${
                              line.startsWith("+") && !line.startsWith("+++")
                                ? "text-emerald-400"
                                : line.startsWith("-") && !line.startsWith("---")
                                ? "text-rose-400"
                                : line.startsWith("@@")
                                ? "text-sky-400"
                                : "text-slate-400"
                            }`}
                          >
                            {line || " "}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {repoSubTab === "deploy" && (
        <div
          id="repo-panel-deploy"
          role="tabpanel"
          aria-labelledby="repo-tab-deploy"
          tabIndex={0}
          className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg p-6 space-y-4"
        >
          {/* Gitea Remote & Clone Box */}
          <div className="p-4 rounded-xl bg-[var(--surface-3)] border border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                <UiIcon icon={GitBranch} size="sm" className="text-emerald-500" />
                Integrated Gitea Git Remote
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
                className="px-2.5 py-1 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--accent)] text-[11px] font-medium text-[var(--text-primary)] hover:text-white flex items-center gap-1.5 transition"
              >
                <UiIcon icon={Copy} size="xs" /> Copy git clone
              </button>
            </div>
            <code className="block p-2.5 rounded-lg bg-[var(--surface-3)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-secondary)] overflow-x-auto">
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
                  <UiIcon icon={Cpu} size="md" className="text-[var(--accent-text)]" />
                )}{" "}
                Deployment Target: {activeRepo.device}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {activeRepo.device === "DOCKER-WEB"
                  ? `Docker Engine (${
                      dockerEngineReady === false
                        ? "Offline — Launch Docker Desktop"
                        : "Ready"
                    }) • Entry: ${activeRepo.file}${
                      activeRepo.files?.length
                        ? ` + ${activeRepo.files.length} folder file(s)`
                        : ""
                    }`
                  : `Connected to C:\\arduino-cli\\arduino-cli.exe • Entry: ${activeRepo.file}`}
              </p>
            </div>

            {activeRepo.device === "DOCKER-WEB" ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={dockerPort}
                  onChange={(e) => onDockerPortChange(Number(e.target.value))}
                  disabled={dockerBusy !== null}
                  aria-label="Select Host Port"
                  className="px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  {[8080, 8081, 8082, 8083, 8084, 8085].map((port) => (
                    <option key={port} value={port}>
                      Port {port}
                    </option>
                  ))}
                </select>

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

                <button
                  type="button"
                  onClick={() => onDockerAction("build")}
                  disabled={dockerBusy !== null}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] disabled:opacity-50 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] transition"
                >
                  <UiIcon icon={Wrench} size="sm" className="text-sky-500" />
                  {dockerBusy === "build" ? "Building Image..." : "Build Image"}
                </button>

                <button
                  type="button"
                  onClick={() => onDockerAction("run")}
                  disabled={dockerBusy !== null}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-xs font-semibold text-white transition"
                >
                  <UiIcon icon={Play} size="sm" />
                  {dockerBusy === "run" ? "Deploying..." : `Build & Run (${dockerPort})`}
                </button>

                <button
                  type="button"
                  onClick={() => onDockerAction("stop")}
                  disabled={dockerBusy !== null}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] disabled:opacity-50 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] transition"
                >
                  <UiIcon icon={Square} size="sm" />
                  {dockerBusy === "stop" ? "Stopping..." : "Stop"}
                </button>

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
                <select
                  value={selectedPort}
                  onChange={(e) => setSelectedPort(e.target.value)}
                  disabled={hardwareBusy !== null || serialConnected}
                  aria-label="Select Serial COM Port"
                  className="px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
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

                <select
                  value={serialBaud}
                  onChange={(e) => onSerialBaudChange(Number(e.target.value))}
                  disabled={serialConnected}
                  aria-label="Select Serial Baud Rate"
                  className="px-2.5 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  {[9600, 38400, 57600, 115200].map((rate) => (
                    <option key={rate} value={rate}>
                      {rate} baud
                    </option>
                  ))}
                </select>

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

                <button
                  type="button"
                  onClick={onToggleSerialMonitor}
                  disabled={hardwareBusy !== null}
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition ${
                    serialConnected
                      ? "bg-emerald-600/20 border-emerald-500/50 text-[var(--success-text)]"
                      : "bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] border-[var(--border-subtle)] text-[var(--text-primary)]"
                  }`}
                >
                  <UiIcon
                    icon={Radio}
                    size="sm"
                    className={serialConnected ? "animate-pulse text-emerald-400" : ""}
                  />
                  {serialConnected ? "Stop Monitor" : "Serial Monitor"}
                </button>

                <button
                  type="button"
                  onClick={() => handleHardwareAction("compile")}
                  disabled={hardwareBusy !== null}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] disabled:opacity-50 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] transition"
                >
                  <UiIcon icon={Wrench} size="sm" className="text-amber-500" />
                  {hardwareBusy === "compile" ? "Compiling..." : "Verify Compile"}
                </button>

                <button
                  type="button"
                  onClick={() => handleHardwareAction("upload")}
                  disabled={hardwareBusy !== null}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-xs font-semibold text-white transition"
                >
                  <UiIcon icon={Play} size="sm" />
                  {hardwareBusy === "upload" ? "Flashing Board..." : "Compile & Flash"}
                </button>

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

          {activeRepo.device === "DOCKER-WEB" && dockerLiveUrl && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3">
              <div className="text-xs text-[var(--success-text)]">
                Container is running and serving HTTP traffic at{" "}
                <span className="font-mono font-bold text-[var(--text-primary)]">
                  {dockerLiveUrl}
                </span>
              </div>
              <a
                href={dockerLiveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 transition"
              >
                Open Live App <UiIcon icon={ExternalLink} size="sm" />
              </a>
            </div>
          )}

          {/* Compiler / Serial Monitor Terminal Console */}
          <div
            className={`bg-[var(--surface-3)] border rounded-lg p-4 font-mono text-xs space-y-1.5 min-h-[200px] max-h-[360px] overflow-y-auto ${
              deployStatus === "error"
                ? "border-rose-500/40 text-rose-300"
                : deployStatus === "success"
                ? "border-emerald-500/40 text-emerald-300"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            {deployLogs.map((l, idx) => (
              <div key={idx} className="whitespace-pre-wrap break-words leading-relaxed">
                {l}
              </div>
            ))}
          </div>

          {activeRepo.device !== "DOCKER-WEB" && serialConnected && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!serialInputText.trim()) return;
                onSendSerialInput(serialInputText);
                setSerialInputText("");
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={serialInputText}
                onChange={(event) => setSerialInputText(event.target.value)}
                placeholder="Send command to Serial Monitor (e.g., LED_ON)..."
                className="flex-1 px-3.5 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-semibold text-white transition"
              >
                <UiIcon icon={Send} size="xs" /> Send
              </button>
            </form>
          )}

          {activeRepo.device === "ESP32" && (
            <p className="text-[11px] text-slate-400">
              Tip: If flashing pauses on{" "}
              <span className="font-mono text-slate-300">Connecting........_____</span>, press and
              hold the <strong className="text-slate-200">BOOT</strong> button on your ESP32 board
              for 2 seconds until{" "}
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
              className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg p-6 space-y-4"
            >
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <UiIcon icon={ShieldCheck} size="md" className="text-amber-400" /> Faculty
                Repository Grading &amp; Status
              </h3>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Approval Status</label>
                <select
                  value={
                    hasCurrentRepositoryEdits
                      ? reviewStatus ?? activeRepo.status
                      : activeRepo.status
                  }
                  onChange={(e) => setReviewStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)]"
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
                  onChange={(e) => setReviewRemarks(e.target.value)}
                  placeholder="Write feedback on the student's code structure, wiring, or container setup..."
                  className="w-full p-3.5 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)]"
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
                className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-lg p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Edit Repository &amp; Push New Code
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] inline-flex items-center gap-1.5">
                      <UiIcon icon={Upload} size="sm" /> Replace File
                      <input
                        type="file"
                        accept=".ino,.py,.cpp,.c,.h,.txt,.js,.ts,.json,.md,.html,.css,.svg"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                    <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[var(--accent-subtle)] hover:bg-[var(--accent-subtle)] border border-[var(--accent)] text-xs text-[var(--accent-text)] inline-flex items-center gap-1.5">
                      <UiIcon icon={FolderUp} size="sm" /> Upload Folder
                      <input
                        type="file"
                        multiple
                        {...folderInputProps}
                        onChange={handleFolderUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {activeExtraFiles.length > 0 && (
                  <div className="rounded-lg bg-[var(--surface-3)] border border-[var(--border-subtle)] p-3 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-300">
                      Additional Folder Files ({activeExtraFiles.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                      {activeExtraFiles.map((file) => (
                        <span
                          key={file.path}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--surface-control)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-secondary)]"
                        >
                          <UiIcon icon={FileText} size="xs" />
                          {file.path}
                          <button
                            type="button"
                            onClick={() => onRemoveEditExtraFile(activeRepo.id, file.path)}
                            aria-label={`Remove ${file.path}`}
                            className="text-slate-400 hover:text-rose-400 ml-0.5"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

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
                      onChange={(e) => setEditName(e.target.value)}
                      required
                      maxLength={150}
                      pattern="[A-Za-z0-9][A-Za-z0-9 ._-]*"
                      className="w-full px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)]"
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
                      onChange={(e) => setEditFile(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-description" className="block text-xs text-slate-300 mb-1">
                    Description
                  </label>
                  <input
                    id="edit-description"
                    type="text"
                    value={
                      hasCurrentRepositoryEdits
                        ? editDesc ?? activeRepo.desc
                        : activeRepo.desc
                    }
                    onChange={(e) => setEditDesc(e.target.value)}
                    required
                    maxLength={2000}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label htmlFor="edit-source-code" className="block text-xs text-slate-300 mb-1">
                    Entry Source Code
                  </label>
                  <textarea
                    id="edit-source-code"
                    rows={9}
                    value={
                      hasCurrentRepositoryEdits
                        ? editCode ?? activeRepo.code
                        : activeRepo.code
                    }
                    onChange={(e) => setEditCode(e.target.value)}
                    className="w-full p-3.5 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-secondary)]"
                  />
                </div>

                <div>
                  <label htmlFor="edit-readme" className="block text-xs text-slate-300 mb-1">
                    README.md (Optional — Wiring Notes &amp; Documentation)
                  </label>
                  <textarea
                    id="edit-readme"
                    rows={4}
                    value={
                      hasCurrentRepositoryEdits
                        ? editReadme ?? activeRepo.readme ?? ""
                        : activeRepo.readme ?? ""
                    }
                    onChange={(e) => setEditReadme(e.target.value)}
                    placeholder="# Project Documentation..."
                    className="w-full p-3 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Commit Message *</label>
                  <input
                    type="text"
                    value={commitMsg}
                    onChange={(e) => setCommitMsg(e.target.value)}
                    placeholder="e.g., Fixed sensor delay and calibrated threshold"
                    required
                    className="w-full px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={mutationBusy !== null}
                  className="cpe-button cpe-button-primary"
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
                  <strong className="text-white">{activeRepo.name}</strong> to confirm deletion.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder={activeRepo.name}
                    className="px-3.5 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--danger-border)] text-xs text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    disabled={deleteConfirmText !== activeRepo.name || mutationBusy !== null}
                    onClick={handleDeleteProject}
                    className="px-4 py-2 rounded-lg bg-rose-600 disabled:bg-slate-800 disabled:text-slate-500 hover:bg-rose-500 text-xs font-semibold text-white transition"
                  >
                    {mutationBusy === "delete"
                      ? "Deleting Repository..."
                      : "Delete This Repository"}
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
