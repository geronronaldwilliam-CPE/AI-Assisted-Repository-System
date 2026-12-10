import { Bot, Send, Sparkles, X } from "lucide-react";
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
      className="fixed inset-y-16 left-0 z-40 w-80 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--surface-1)] shadow-xl flex flex-col justify-between sm:sticky sm:top-16 sm:z-auto sm:h-[calc(100dvh-4rem)] sm:w-96 sm:shadow-none"
    >
      <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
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

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="text-center py-4 px-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center shadow-[0_0_25px_rgba(99,102,241,0.45)] mb-2.5">
            <UiIcon icon={Sparkles} size="lg" className="text-white" />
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
                  ? "bg-indigo-600 text-white rounded-br-sm"
                  : "bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[var(--text-secondary)] rounded-bl-sm"
              }`}
            >
              {message.text}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="text-[11px] text-indigo-400 animate-pulse px-2">
            Assistant is analyzing...
          </div>
        )}
      </div>

      <div className="p-3.5 border-t border-[var(--border-subtle)] bg-[var(--surface-3)] space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {activeRepo ? (
            <>
              <button
                type="button"
                onClick={() => onSendMessage("Review this repository code")}
                className="px-2.5 py-1 rounded-full bg-[var(--surface-control)] hover:bg-indigo-600/20 border border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)]"
              >
                Check {activeRepo.file}
              </button>
              {user.role === "Admin" && (
                <button
                  type="button"
                  onClick={() => onSendMessage("Draft professor remarks")}
                  className="px-2.5 py-1 rounded-full bg-[var(--surface-control)] hover:bg-indigo-600/20 border border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)]"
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
                className="px-2.5 py-1 rounded-full bg-[var(--surface-control)] hover:bg-indigo-600/20 border border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)]"
              >
                Pending Repos
              </button>
              <button
                type="button"
                onClick={() => onSendMessage("ESP32 analog pin rules")}
                className="px-2.5 py-1 rounded-full bg-[var(--surface-control)] hover:bg-indigo-600/20 border border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)]"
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
            className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition"
            aria-label="Send message"
          >
            <UiIcon icon={Send} size="sm" />
          </button>
        </form>
      </div>
    </aside>
  );
}
