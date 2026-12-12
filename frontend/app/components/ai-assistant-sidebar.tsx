import { Bot, Send, X } from "lucide-react";
import type { Project, User } from "../api";
import type { ChatMessage } from "../hooks/use-ai-assistant";
import UiIcon from "./ui-icon";

interface AiAssistantSidebarProps {
  open: boolean;
  activeRepo: Project | null;
  user: User;
  messages: ChatMessage[];
  isTyping: boolean;
  activeModel: string;
  input: string;
  onClose: () => void;
  onSendMessage: (prompt?: string) => void;
  onInputChange: (value: string) => void;
}

export default function AiAssistantSidebar({
  open,
  activeRepo,
  user,
  messages,
  isTyping,
  activeModel,
  input,
  onClose,
  onSendMessage,
  onInputChange,
}: AiAssistantSidebarProps) {
  if (!open) return null;

  return (
    <aside
      id="cpehub-ai-assistant"
      aria-label="CPE-Hub AI Assistant"
      className="fixed top-16 bottom-0 left-0 z-40 h-[calc(100dvh-4rem)] min-h-0 w-80 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--surface-1)] shadow-[var(--shadow-overlay)] flex flex-col sm:sticky sm:top-0 sm:bottom-auto sm:z-auto sm:h-full sm:w-96 sm:shadow-none"
    >
      <div className="shrink-0 p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-[var(--accent-subtle)] border border-[var(--accent)] flex items-center justify-center text-[var(--accent-text)]">
            <UiIcon icon={Bot} size="md" />
          </div>
          <div>
            <div className="text-xs font-bold text-[var(--text-primary)]">CPE-Hub AI Assistant</div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {activeRepo ? `${activeRepo.name} • ${activeModel}` : `Workspace • ${activeModel}`}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Assistant"
          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-lg hover:bg-[var(--surface-control)]"
        >
          <UiIcon icon={X} size="md" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3">
        <div className="text-center py-4 px-2">
          <div className="w-10 h-10 mx-auto rounded-lg bg-[var(--surface-control)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--accent-text)] mb-2.5">
            <UiIcon icon={Bot} size="md" />
          </div>
          <div className="text-sm font-bold text-[var(--text-primary)]">CPE-Hub AI Assistant</div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            What would you like to inspect or debug today?
          </div>
        </div>

        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.sender === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                message.sender === "user"
                  ? "bg-[var(--accent)] text-white rounded-lg"
                  : "bg-[var(--surface-3)] border-l-2 border-[var(--border-strong)] text-[var(--text-secondary)] rounded-r-md"
              }`}
            >
              {message.text}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="text-[11px] text-[var(--accent-text)] animate-pulse px-2">
            Assistant is analyzing...
          </div>
        )}
      </div>

      <div className="shrink-0 p-3.5 border-t border-[var(--border-subtle)] bg-[var(--surface-3)] space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {activeRepo ? (
            <>
              <button
                type="button"
                onClick={() => onSendMessage("Review this repository code")}
                className="px-2.5 py-1 rounded-md bg-[var(--surface-control)] hover:bg-[var(--accent-subtle)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]"
              >
                Check {activeRepo.file}
              </button>
              {user.role === "Admin" && (
                <button
                  type="button"
                  onClick={() => onSendMessage("Draft professor remarks")}
                  className="px-2.5 py-1 rounded-md bg-[var(--surface-control)] hover:bg-[var(--accent-subtle)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]"
                >
                  Draft Remarks
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onSendMessage("Check pending review status")}
                className="px-2.5 py-1 rounded-md bg-[var(--surface-control)] hover:bg-[var(--accent-subtle)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]"
              >
                Pending Repos
              </button>
              <button
                type="button"
                onClick={() => onSendMessage("ESP32 analog pin rules")}
                className="px-2.5 py-1 rounded-md bg-[var(--surface-control)] hover:bg-[var(--accent-subtle)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]"
              >
                ESP32 Pinout Help
              </button>
            </>
          )}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSendMessage();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            placeholder="Ask anything about your code..."
            className="cpe-field flex-1 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            className="cpe-button cpe-button-primary min-h-10 px-3"
            aria-label="Send message"
          >
            <UiIcon icon={Send} size="sm" />
          </button>
        </form>
      </div>
    </aside>
  );
}
