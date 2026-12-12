import { FolderOpen, Plus, Search } from "lucide-react";
import type { ActivityItem, Project, User } from "../api";
import ContributionHeatmap from "./contribution-heatmap";
import StatusBadge from "./status-badge";
import UiIcon from "./ui-icon";

interface DashboardViewProps {
  user: User;
  projects: Project[];
  visibleProjects: Project[];
  loadingProjects: boolean;
  searchQuery: string;
  filterPlatform: string;
  activity: ActivityItem[];
  onSearchChange: (value: string) => void;
  onFilterPlatformChange: (value: string) => void;
  onEnroll: () => void;
  onOpenRepository: (project: Project) => void;
}

export default function DashboardView({
  user,
  projects,
  visibleProjects,
  loadingProjects,
  searchQuery,
  filterPlatform,
  activity,
  onSearchChange,
  onFilterPlatformChange,
  onEnroll,
  onOpenRepository,
}: DashboardViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {user.role === "Admin"
              ? "Faculty Repository Oversight"
              : `Welcome back, ${user.name}!`}
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {user.role === "Admin"
              ? "Inspect student source code, review hardware projects, and post evaluation remarks."
              : `Student ID: ${user.studentId} • Manage your enrolled hardware & container repositories`}
          </p>
        </div>
        {user.role === "Student" && (
          <button
            type="button"
            onClick={onEnroll}
            className="cpe-button cpe-button-primary self-start"
          >
            <UiIcon icon={Plus} size="md" /> New Repository
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] overflow-hidden">
        <div className="p-4 border-r border-b lg:border-b-0 border-[var(--border-subtle)]">
          <div className="text-sm text-[var(--text-muted)]">
            {user.role === "Admin" ? "Total Student Repos" : "My Repositories"}
          </div>
          <div className="text-2xl font-semibold tabular-nums text-[var(--text-primary)] mt-1.5">
            {visibleProjects.length}
          </div>
        </div>
        <div className="p-4 lg:border-r border-b lg:border-b-0 border-[var(--border-subtle)]">
          <div className="text-sm text-[var(--text-muted)]">Approved Projects</div>
          <div className="text-2xl font-semibold tabular-nums text-[var(--text-primary)] mt-1.5">
            {visibleProjects.filter((project) => project.status === "Approved").length}
          </div>
        </div>
        <div className="p-4 border-r border-[var(--border-subtle)]">
          <div className="text-sm text-[var(--text-muted)]">Pending Review</div>
          <div className="text-2xl font-semibold tabular-nums text-[var(--text-primary)] mt-1.5">
            {visibleProjects.filter((project) => project.status === "Pending Review").length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-sm text-[var(--text-muted)]">Hardware Targets</div>
          <div className="text-2xl font-semibold tabular-nums text-[var(--text-primary)] mt-1.5">
            {visibleProjects.filter((project) => project.device !== "DOCKER-WEB").length}
          </div>
        </div>
      </div>

      <div className="cpe-card overflow-hidden">
        <div className="p-4 border-b border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative w-full min-w-0 lg:flex-1">
            <UiIcon icon={Search} size="sm" className="text-[var(--text-muted)] absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search repository, description, or student..."
              aria-label="Search repositories"
              className="cpe-field w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <div className="flex shrink-0 flex-wrap gap-2" aria-label="Filter by hardware platform">
            {[
              { value: "ALL", label: "All" },
              { value: "ESP32", label: "ESP32" },
              { value: "ARDUINO", label: "Arduino" },
              { value: "RASPBERRY-PI", label: "Raspberry Pi" },
              { value: "DOCKER-WEB", label: "Docker" },
            ].map(({ value, label }) => (
              <button
                type="button"
                key={value}
                onClick={() => onFilterPlatformChange(value)}
                aria-pressed={filterPlatform === value}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition ${
                  filterPlatform === value
                    ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] border-[var(--accent)]"
                    : "bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loadingProjects ? (
          <div className="space-y-3 p-4" role="status" aria-label="Loading repositories">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-md border border-[var(--border-subtle)] bg-[var(--surface-3)]"
              />
            ))}
          </div>
        ) : (
          <div
            className="cpe-scroll-region max-h-[460px] overflow-y-auto divide-y divide-[var(--border-subtle)]"
            role="list"
            aria-label="Repositories"
          >
            {visibleProjects.length === 0 ? (
              <div className="text-center py-10 text-sm text-[var(--text-muted)]">
                {projects.length === 0 ? (
                  <>
                    <p>No repositories have been enrolled yet.</p>
                    {user.role === "Student" && (
                      <button
                        type="button"
                        onClick={onEnroll}
                        className="mt-3 cpe-button cpe-button-primary"
                      >
                        Enroll your first project
                      </button>
                    )}
                  </>
                ) : (
                  <p>No repositories match these filters. Try changing your search or platform.</p>
                )}
              </div>
            ) : (
              visibleProjects.map((repo) => (
                <article
                  key={repo.id}
                  role="listitem"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[var(--surface-2)] hover:bg-[var(--surface-control)] transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <UiIcon icon={FolderOpen} size="md" className="text-[var(--text-muted)]" />
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {repo.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[var(--surface-control)] text-[10px] font-mono text-[var(--text-secondary)]">
                        {repo.device}
                      </span>
                      <StatusBadge status={repo.status} />
                    </div>
                    <p className="text-sm text-[var(--text-secondary)]">{repo.desc}</p>
                    <div className="text-xs text-[var(--text-muted)] flex items-center gap-3 pt-0.5 flex-wrap">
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
                      type="button"
                      onClick={() => onOpenRepository(repo)}
                      aria-label={`${user.role === "Admin" ? "Inspect and grade" : "Open"} ${repo.name}`}
                      className="cpe-button-sm cpe-button-primary"
                    >
                      {user.role === "Admin" ? "Inspect & Grade" : "Open Repo"}
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </div>

      {user.role === "Student" && (
        <ContributionHeatmap activity={activity} />
      )}
    </div>
  );
}
