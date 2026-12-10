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
      className="fixed inset-y-16 left-0 z-40 w-80 shrink-0 border-r border-slate-800 bg-[#101524] shadow-xl flex flex-col justify-between sm:sticky sm:top-16 sm:z-auto sm:h-[calc(100vh-4rem)] sm:w-96 sm:bg-[#0d121f] sm:shadow-none"
    >
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
            <UiIcon icon={Bot} size="md" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">CPE-Hub AI Assistant</div>
            <div className="text-[10px] text-slate-400">
              {activeRepo ? `Context: ${activeRepo.name}` : "Workspace Ready"}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Assistant"
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
        >
          <UiIcon icon={X} size="md" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="text-center py-4 px-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center shadow-[0_0_25px_rgba(99,102,241,0.45)] mb-2.5">
            <UiIcon icon={Sparkles} size="lg" className="text-white" />
          </div>
          <div className="text-sm font-bold text-white">CPE-Hub AI Assistant</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            What would you like to inspect or debug today?
          </div>
        </div>

        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.sender === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                message.sender === "user"
                  ? "bg-indigo-600 text-white rounded-br-sm"
                  : "bg-[#161d31] border border-slate-800 text-slate-200 rounded-bl-sm"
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

      <div className="p-3.5 border-t border-slate-800/80 bg-[#0b0f19]/60 space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {activeRepo ? (
            <>
              <button
                type="button"
                onClick={() => onSendMessage("Review this repository code")}
                className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-indigo-600/30 border border-slate-700 text-[10px] text-slate-300"
              >
                Check {activeRepo.file}
              </button>
              {user.role === "Admin" && (
                <button
                  type="button"
                  onClick={() => onSendMessage("Draft professor remarks")}
                  className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-indigo-600/30 border border-slate-700 text-[10px] text-slate-300"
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
                className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-indigo-600/30 border border-slate-700 text-[10px] text-slate-300"
              >
                Pending Repos
              </button>
              <button
                type="button"
                onClick={() => onSendMessage("ESP32 analog pin rules")}
                className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-indigo-600/30 border border-slate-700 text-[10px] text-slate-300"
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
            className="flex-1 px-3.5 py-2 rounded-xl bg-[#111623] border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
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
