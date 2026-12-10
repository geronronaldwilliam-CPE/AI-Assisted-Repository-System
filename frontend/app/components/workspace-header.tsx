import {
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sparkles,
} from "lucide-react";
import type { User } from "../api";
import UiIcon from "./ui-icon";

type WorkspaceView = "dashboard" | "enroll" | "repo-detail";

interface WorkspaceHeaderProps {
  user: User;
  view: WorkspaceView;
  assistantOpen: boolean;
  onToggleAssistant: () => void;
  onDashboard: () => void;
  onEnroll: () => void;
  onLogout: () => void;
}

export default function WorkspaceHeader({
  user,
  view,
  assistantOpen,
  onToggleAssistant,
  onDashboard,
  onEnroll,
  onLogout,
}: WorkspaceHeaderProps) {
  return (
    <header className="border-b border-slate-800 bg-[var(--surface-1)] px-2 sm:px-6 min-h-16 flex items-center justify-between gap-1 sm:gap-2 sticky top-0 z-30">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onToggleAssistant}
          aria-expanded={assistantOpen}
          aria-controls="cpehub-ai-assistant"
          aria-label="Toggle CPE-Hub AI Assistant"
          title="Toggle CPE-Hub AI Assistant"
          className={`px-2 sm:px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 sm:gap-2 border transition ${
            assistantOpen
              ? "bg-indigo-600 border-indigo-500 text-white shadow-[0_0_15px_rgba(79,70,229,0.4)]"
              : "bg-[#111623] border-slate-700 text-indigo-300 hover:border-indigo-500"
          }`}
        >
          {assistantOpen ? (
            <UiIcon icon={PanelLeftClose} size="md" />
          ) : (
            <UiIcon icon={PanelLeftOpen} size="md" />
          )}
          <UiIcon icon={Sparkles} size="sm" />
          <span className="hidden lg:inline">AI Assistant</span>
        </button>

        <div className="h-6 w-[1px] bg-slate-800 mx-1 hidden sm:block" />

        <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white text-sm">
          UB
        </div>
        <div>
          <div className="text-sm font-bold text-white flex items-center gap-2">
            Repository System V2
            <span
              className={`hidden md:inline-flex text-[10px] px-2 py-0.5 rounded-full font-semibold ${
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

      <nav className="flex shrink-0 items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={onDashboard}
          aria-label={user.role === "Admin" ? "All Student Repositories" : "My Dashboard"}
          aria-current={view === "dashboard" ? "page" : undefined}
          className={`px-2 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
            view === "dashboard"
              ? "bg-white text-slate-950"
              : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          <UiIcon icon={LayoutDashboard} size="sm" />
          <span className="hidden sm:inline">
            {user.role === "Admin" ? "All Student Repos" : "My Dashboard"}
          </span>
        </button>

        {user.role === "Student" && (
          <button
            type="button"
            onClick={onEnroll}
            aria-label="Enroll Project"
            aria-current={view === "enroll" ? "page" : undefined}
            className={`px-2 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
              view === "enroll"
                ? "bg-white text-slate-950"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            <UiIcon icon={Plus} size="sm" />
            <span className="hidden sm:inline">Enroll Project</span>
          </button>
        )}
      </nav>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <div className="text-right hidden lg:block">
          <div className="text-xs font-semibold text-white">{user.name}</div>
          <div className="text-[10px] text-slate-400">{user.email}</div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          aria-label="Logout"
          className="px-2 sm:px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-500/20 text-xs text-slate-300 hover:text-rose-300 flex items-center gap-1.5 transition"
        >
          <UiIcon icon={LogOut} size="sm" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
