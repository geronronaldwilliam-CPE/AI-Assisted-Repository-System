import type { ChangeEventHandler } from "react";
import { FileText, FolderUp, Upload, X } from "lucide-react";
import type { RepoFileItem, User } from "../api";
import UiIcon from "./ui-icon";

interface EnrollmentViewProps {
  user: User;
  step: number;
  projectName: string;
  description: string;
  device: string;
  filename: string;
  code: string;
  readme: string;
  extraFiles: RepoFileItem[];
  mutationBusy: string | null;
  onStepChange: (step: number) => void;
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onDeviceChange: (value: string) => void;
  onFilenameChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onReadmeChange: (value: string) => void;
  onRemoveExtraFile: (path: string) => void;
  onFileChange: ChangeEventHandler<HTMLInputElement>;
  onFolderChange: ChangeEventHandler<HTMLInputElement>;
  onContinue: () => void;
  onBackToDashboard: () => void;
  onCreateProject: () => void;
}

export default function EnrollmentView({
  user,
  step,
  projectName,
  description,
  device,
  filename,
  code,
  readme,
  extraFiles,
  mutationBusy,
  onStepChange,
  onNameChange,
  onDescriptionChange,
  onDeviceChange,
  onFilenameChange,
  onCodeChange,
  onReadmeChange,
  onRemoveExtraFile,
  onFileChange,
  onFolderChange,
  onContinue,
  onBackToDashboard,
  onCreateProject,
}: EnrollmentViewProps) {
  const folderInputProps = {
    webkitdirectory: "",
    directory: "",
  } as Record<string, string>;

  return (
    <div className="cpe-card max-w-2xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Enroll New Repository</h2>
          <p className="text-xs text-slate-400">Step {step} of 3</p>
        </div>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="text-slate-400 hover:text-white"
          aria-label="Close enrollment"
        >
          <UiIcon icon={X} size="xl" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2" aria-label="Enrollment progress">
        {["1. Project Details", "2. Source Code & Folder", "3. Review & Push"].map(
          (label, index) => (
            <div
              key={label}
              aria-current={step === index + 1 ? "step" : undefined}
              className={`py-2 px-3 rounded-lg text-center text-xs font-medium border ${
                step === index + 1
                  ? "bg-[var(--accent-subtle)] border-[var(--accent)] text-[var(--accent-text)]"
                  : "bg-[var(--surface-3)] border-[var(--border-subtle)] text-[var(--text-muted)]"
              }`}
            >
              {label}
            </div>
          )
        )}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <label htmlFor="enroll-name" className="block text-xs text-slate-300 mb-1">
              Repository Name *
            </label>
            <input
              id="enroll-name"
              type="text"
              value={projectName}
              onChange={(event) => onNameChange(event.target.value)}
              required
              maxLength={150}
              pattern="[A-Za-z0-9][A-Za-z0-9 ._-]*"
              placeholder="e.g., esp32-weather-station"
              className="cpe-field w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="enroll-description" className="block text-xs text-slate-300 mb-1">
              Description *
            </label>
            <textarea
              id="enroll-description"
              rows={3}
              value={description}
              onChange={(event) => onDescriptionChange(event.target.value)}
              required
              maxLength={2000}
              placeholder="Describe hardware sensors, architecture, or web service..."
              className="cpe-field w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="enroll-device" className="block text-xs text-slate-300 mb-1">
              Target Hardware / Container
            </label>
            <select
              id="enroll-device"
              value={device}
              onChange={(event) => onDeviceChange(event.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)]"
            >
              <option value="ESP32">ESP32 Microcontroller</option>
              <option value="ARDUINO">Arduino Uno / Mega</option>
              <option value="RASPBERRY-PI">Raspberry Pi</option>
              <option value="DOCKER-WEB">Web App (Docker Container / HTML &amp; CSS)</option>
            </select>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onContinue}
              className="cpe-button cpe-button-primary"
            >
              Next: Attach Source Code →
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[var(--surface-3)] p-3.5 rounded-lg border border-[var(--border-subtle)]">
            <div>
              <div className="text-xs font-semibold text-white">Upload File or Project Folder</div>
              <div className="text-[11px] text-slate-400">
                Supports single files (.ino, .py, Dockerfile) or full HTML/CSS/JS folders
              </div>
            </div>
            <div className="flex flex-wrap gap-2 self-start">
              <label className="cursor-pointer px-3 py-2 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition">
                <UiIcon icon={Upload} size="sm" /> Choose File
                <input
                  type="file"
                  accept=".ino,.py,.cpp,.c,.h,.txt,.js,.ts,.json,.md,.html,.css,.svg"
                  onChange={onFileChange}
                  className="hidden"
                />
              </label>
              <label className="cursor-pointer px-3 py-2 rounded-lg bg-[var(--accent-subtle)] hover:bg-[var(--accent-subtle)] border border-[var(--accent)] text-xs font-medium text-[var(--accent-text)] inline-flex items-center gap-1.5 transition">
                <UiIcon icon={FolderUp} size="sm" /> Upload Folder
                <input
                  type="file"
                  multiple
                  {...folderInputProps}
                  onChange={onFolderChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {extraFiles.length > 0 && (
            <div className="rounded-lg bg-[var(--surface-3)] border border-[var(--border-subtle)] p-3 space-y-2">
              <div className="text-[11px] font-semibold text-slate-300 flex items-center justify-between">
                <span>Attached Folder Files ({extraFiles.length})</span>
                <span className="text-slate-400">Synced to Gitea &amp; Docker build</span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {extraFiles.map((file) => (
                  <span
                    key={file.path}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--surface-control)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-secondary)]"
                  >
                    <UiIcon icon={FileText} size="xs" />
                    {file.path}
                    <button
                      type="button"
                      onClick={() => onRemoveExtraFile(file.path)}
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

          <div>
            <label htmlFor="enroll-filename" className="block text-xs text-slate-300 mb-1">
              Entry Filename
            </label>
            <input
              id="enroll-filename"
              type="text"
              value={filename}
              onChange={(event) => onFilenameChange(event.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="enroll-code" className="block text-xs text-slate-300 mb-1">
              Entry Source Code Editor
            </label>
            <textarea
              id="enroll-code"
              rows={9}
              value={code}
              onChange={(event) => onCodeChange(event.target.value)}
              className="w-full p-3.5 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--success-text)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label htmlFor="enroll-readme" className="block text-xs text-slate-300 mb-1">
              README.md (Optional — Wiring Diagram, Pinout, Materials List)
            </label>
            <textarea
              id="enroll-readme"
              rows={4}
              value={readme}
              onChange={(event) => onReadmeChange(event.target.value)}
              placeholder="# Project Title&#10;- ESP32 GPIO 34 -> Soil Moisture Sensor&#10;- GPIO 26 -> Relay Module"
              className="w-full p-3 rounded-lg bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => onStepChange(1)}
              className="px-4 py-2 rounded-lg bg-[var(--surface-control)] text-xs text-[var(--text-secondary)]"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => onStepChange(3)}
              className="cpe-button cpe-button-primary"
            >
              Next: Review →
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="bg-[var(--surface-3)] border border-[var(--border-subtle)] rounded-lg p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Repository Name:</span>
              <span className="font-bold text-white">{projectName || "untitled-repo"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Target Platform:</span>
              <span className="text-[var(--accent-text)] font-mono">{device}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Entry File:</span>
              <span className="text-emerald-400 font-mono">{filename}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Additional Folder Files:</span>
              <span className="text-white">{extraFiles.length} file(s)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">README.md Included:</span>
              <span className="text-white">{readme.trim() ? "Yes" : "No"}</span>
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
              type="button"
              onClick={() => onStepChange(2)}
              className="px-4 py-2 rounded-lg bg-[var(--surface-control)] text-xs text-[var(--text-secondary)]"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={onCreateProject}
              disabled={mutationBusy !== null}
              className="cpe-button cpe-button-primary"
            >
              {mutationBusy === "create"
                ? "Creating Repository..."
                : "Create & Push Initial Commit"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
