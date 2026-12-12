import {
  LayoutDashboard,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Bot,
  Sun,
} from "lucide-react";
import type { User } from "../api";
import UiIcon from "./ui-icon";

type WorkspaceView = "dashboard" | "enroll" | "repo-detail";

interface WorkspaceHeaderProps {
  user: User;
  view: WorkspaceView;
  assistantOpen: boolean;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onToggleAssistant: () => void;
  onDashboard: () => void;
  onEnroll: () => void;
  onLogout: () => void;
}

export default function WorkspaceHeader({
  user,
  view,
  assistantOpen,
  theme,
  onToggleTheme,
  onToggleAssistant,
  onDashboard,
  onEnroll,
  onLogout,
}: WorkspaceHeaderProps) {
  return (
    <header className="border-b border-[var(--border-subtle)] bg-[var(--surface-1)] px-2 sm:px-6 min-h-16 flex items-center justify-between gap-1 sm:gap-2 sticky top-0 z-30">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onToggleAssistant}
          aria-expanded={assistantOpen}
          aria-controls="cpehub-ai-assistant"
          aria-label="Toggle CPE-Hub AI Assistant"
          title="Toggle CPE-Hub AI Assistant"
          className={`px-2 sm:px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 sm:gap-2 border transition ${
            assistantOpen
              ? "bg-[var(--accent)] border-[var(--accent)] text-white"
              : "bg-[var(--surface-2)] border-[var(--border-strong)] text-[var(--accent-text)] hover:border-[var(--accent)]"
          }`}
        >
          {assistantOpen ? (
            <UiIcon icon={PanelLeftClose} size="md" />
          ) : (
            <UiIcon icon={PanelLeftOpen} size="md" />
          )}
          <UiIcon icon={Bot} size="sm" />
          <span className="hidden lg:inline">AI Assistant</span>
        </button>

        <div className="h-6 w-px bg-[var(--border-subtle)] mx-1 hidden sm:block" />

        <div className="w-9 h-9 rounded-lg bg-[var(--surface-control)] border border-[var(--border-subtle)] flex items-center justify-center font-bold text-[var(--text-primary)] text-sm">
          UB
        </div>
        <div>
          <div className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            Repository System V2
            <span
              className={`hidden md:inline-flex text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                user.role === "Admin"
                  ? "bg-amber-500/15 text-amber-500 border border-amber-500/30"
                  : "bg-[var(--surface-control)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
              }`}
            >
              {user.role === "Admin" ? "INSTRUCTOR / ADMIN" : "STUDENT WORKSPACE"}
            </span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] hidden sm:block">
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
              ? "bg-[var(--tab-active-bg)] text-[var(--tab-active-text)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--surface-control)]"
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
                ? "bg-[var(--tab-active-bg)] text-[var(--tab-active-text)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface-control)]"
            }`}
          >
            <UiIcon icon={Plus} size="sm" />
            <span className="hidden sm:inline">Enroll Project</span>
          </button>
        )}
      </nav>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition"
        >
          <UiIcon icon={theme === "dark" ? Sun : Moon} size="sm" />
          <span className="hidden xl:inline">
            {theme === "dark" ? "Light" : "Dark"}
          </span>
        </button>
        <div className="text-right hidden lg:block">
          <div className="text-xs font-semibold text-[var(--text-primary)]">{user.name}</div>
          <div className="text-[10px] text-[var(--text-muted)]">{user.email}</div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          aria-label="Logout"
          className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--danger-subtle)] border border-[var(--border-subtle)] hover:border-[var(--danger-border)] text-xs font-medium text-[var(--text-primary)] hover:text-[var(--danger-text)] transition"
        >
          <UiIcon icon={LogOut} size="sm" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
