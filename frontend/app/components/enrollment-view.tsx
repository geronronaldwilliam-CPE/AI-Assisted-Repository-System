import type { ChangeEventHandler } from "react";
import { Upload, X } from "lucide-react";
import type { User } from "../api";
import UiIcon from "./ui-icon";

interface EnrollmentViewProps {
  user: User;
  step: number;
  projectName: string;
  description: string;
  device: string;
  filename: string;
  code: string;
  mutationBusy: string | null;
  onStepChange: (step: number) => void;
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onDeviceChange: (value: string) => void;
  onFilenameChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onFileChange: ChangeEventHandler<HTMLInputElement>;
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
  mutationBusy,
  onStepChange,
  onNameChange,
  onDescriptionChange,
  onDeviceChange,
  onFilenameChange,
  onCodeChange,
  onFileChange,
  onContinue,
  onBackToDashboard,
  onCreateProject,
}: EnrollmentViewProps) {
  return (
    <div className="max-w-2xl mx-auto bg-[#111623] border border-slate-800 rounded-2xl p-6 space-y-6">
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
        {["1. Project Details", "2. Source Code Upload", "3. Review & Push"].map(
          (label, index) => (
            <div
              key={label}
              aria-current={step === index + 1 ? "step" : undefined}
              className={`py-2 px-3 rounded-lg text-center text-xs font-medium border ${
                step === index + 1
                  ? "bg-indigo-600/20 border-indigo-500 text-indigo-300"
                  : "bg-[#0b0f19] border-slate-800 text-slate-500"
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
              type="button"
              onClick={onContinue}
              className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
            >
              Next: Attach Source Code →
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#0b0f19] p-3.5 rounded-xl border border-slate-800">
            <div>
              <div className="text-xs font-semibold text-white">Upload Local Source File</div>
              <div className="text-[11px] text-slate-400">
                Supports .ino, .py, .cpp, .js, Dockerfile
              </div>
            </div>
            <label className="cursor-pointer px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white flex items-center gap-1.5 self-start">
              <UiIcon icon={Upload} size="sm" /> Choose File
              <input
                type="file"
                accept=".ino,.py,.cpp,.c,.h,.txt,.js,.ts,.json,.md"
                onChange={onFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label htmlFor="enroll-filename" className="block text-xs text-slate-300 mb-1">
              Entry Filename
            </label>
            <input
              id="enroll-filename"
              type="text"
              value={filename}
              onChange={(event) => onFilenameChange(event.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0b0f19] border border-slate-800 text-xs font-mono text-white"
            />
          </div>

          <div>
            <label htmlFor="enroll-code" className="block text-xs text-slate-300 mb-1">
              Source Code Editor
            </label>
            <textarea
              id="enroll-code"
              rows={10}
              value={code}
              onChange={(event) => onCodeChange(event.target.value)}
              className="w-full p-3.5 rounded-lg bg-[#070a12] border border-slate-800 text-xs font-mono text-emerald-300 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => onStepChange(1)}
              className="px-4 py-2 rounded-lg bg-slate-800 text-xs text-slate-300"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => onStepChange(3)}
              className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
            >
              Next: Review →
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="bg-[#0b0f19] border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Repository Name:</span>
              <span className="font-bold text-white">{projectName || "untitled-repo"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Target Platform:</span>
              <span className="text-indigo-400 font-mono">{device}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Entry File:</span>
              <span className="text-emerald-400 font-mono">{filename}</span>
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
              className="px-4 py-2 rounded-lg bg-slate-800 text-xs text-slate-300"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={onCreateProject}
              disabled={mutationBusy !== null}
              className="cpe-button bg-emerald-600 text-white hover:bg-emerald-500"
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
