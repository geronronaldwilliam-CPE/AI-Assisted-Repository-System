import { FolderOpen, GitCommit, Plus, Search } from "lucide-react";
import type { Project, User } from "../api";
import StatusBadge from "./status-badge";
import UiIcon from "./ui-icon";

interface HeatmapDay {
  date: string;
  count: number;
}

interface DashboardViewProps {
  user: User;
  projects: Project[];
  visibleProjects: Project[];
  loadingProjects: boolean;
  searchQuery: string;
  filterPlatform: string;
  totalPushes: number;
  heatmapDays: HeatmapDay[];
  getHeatColor: (count: number) => string;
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
  totalPushes,
  heatmapDays,
  getHeatColor,
  onSearchChange,
  onFilterPlatformChange,
  onEnroll,
  onOpenRepository,
}: DashboardViewProps) {
  return (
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
            type="button"
            onClick={onEnroll}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 self-start"
          >
            <UiIcon icon={Plus} size="md" /> New Repository
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cpe-card p-4">
          <div className="text-xs text-slate-400">
            {user.role === "Admin" ? "Total Student Repos" : "My Repositories"}
          </div>
          <div className="text-2xl font-bold text-white mt-1.5">
            {visibleProjects.length}
          </div>
        </div>
        <div className="cpe-card p-4">
          <div className="text-xs text-slate-400">Approved Projects</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1.5">
            {visibleProjects.filter((project) => project.status === "Approved").length}
          </div>
        </div>
        <div className="cpe-card p-4">
          <div className="text-xs text-slate-400">Pending Review</div>
          <div className="text-2xl font-bold text-amber-400 mt-1.5">
            {visibleProjects.filter((project) => project.status === "Pending Review").length}
          </div>
        </div>
        <div className="cpe-card p-4">
          <div className="text-xs text-slate-400">Hardware Targets</div>
          <div className="text-2xl font-bold text-indigo-400 mt-1.5">
            {visibleProjects.filter((project) => project.device !== "DOCKER-WEB").length}
          </div>
        </div>
      </div>

      <div className="cpe-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <UiIcon icon={Search} size="sm" className="text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search repository, description, or student..."
              aria-label="Search repositories"
              className="cpe-field w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["ALL", "ESP32", "ARDUINO", "RASPBERRY-PI", "DOCKER-WEB"].map((platform) => (
              <button
                type="button"
                key={platform}
                onClick={() => onFilterPlatformChange(platform)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                  filterPlatform === platform
                    ? "bg-indigo-600 text-white"
                    : "bg-[#0b0f19] text-slate-400 hover:text-white border border-slate-800"
                }`}
              >
                {platform}
              </button>
            ))}
          </div>
        </div>

        {loadingProjects ? (
          <div className="space-y-3" role="status" aria-label="Loading repositories">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-24 animate-pulse rounded-xl border border-slate-800 bg-[#0b0f19]"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-2.5" role="list" aria-label="Repositories">
            {visibleProjects.length === 0 ? (
              <div className="text-center py-10 text-sm text-slate-400">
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
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#0b0f19] border border-slate-800/90 hover:border-indigo-500/50 transition"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <UiIcon icon={FolderOpen} size="md" className="text-indigo-400" />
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
                      type="button"
                      onClick={() => onOpenRepository(repo)}
                      aria-label={`${user.role === "Admin" ? "Inspect and grade" : "Open"} ${repo.name}`}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-xs text-white transition"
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
        <div className="bg-[#111623] border border-slate-800 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                <UiIcon icon={GitCommit} size="md" className="text-emerald-400" />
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
            <div
              role="group"
              className="grid grid-rows-7 grid-flow-col gap-1.5 w-max"
              aria-label={`Daily contribution activity for the last 16 weeks; ${totalPushes} contributions in total`}
            >
              {heatmapDays.map((day) => (
                <div
                  key={day.date}
                  role="img"
                  aria-label={`${day.date}: ${day.count} contribution${day.count === 1 ? "" : "s"}`}
                  title={`${day.date}: ${day.count} push(es)`}
                  className={`w-3.5 h-3.5 rounded-[3px] border transition ${getHeatColor(day.count)}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
