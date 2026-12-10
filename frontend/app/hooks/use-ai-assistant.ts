import { useState } from "react";
import { api, ApiError, type Project } from "../api";

export interface ChatMessage {
  sender: "user" | "ai";
  text: string;
}

export function useAiAssistant(
  activeRepo: Project | null,
  deployLogs: string[] = []
) {
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [activeModel, setActiveModel] = useState<string>("Gemini API");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: "ai",
      text: "Hi! I am your CPE-Hub AI Assistant. Ask me to review your code, check ESP32/Arduino pinouts, inspect your Dockerfile, or debug console errors.",
    },
  ]);

  const sendMessage = async (customPrompt?: string) => {
    const promptText = (customPrompt ?? input).trim();
    if (!promptText || isTyping) return;

    const historySnapshot = messages.slice(-10);
    setMessages((previous) => [...previous, { sender: "user", text: promptText }]);
    if (!customPrompt) setInput("");
    setIsTyping(true);

    try {
      const response = await api.aiChat({
        message: promptText,
        projectId: activeRepo ? activeRepo.id : null,
        deployLogs: activeRepo ? deployLogs.slice(-20) : [],
        history: historySnapshot,
      });
      setActiveModel(
        response.provider === "local"
          ? `Local (${response.model})`
          : response.model
      );
      setMessages((previous) => [
        ...previous,
        { sender: "ai", text: response.reply },
      ]);
    } catch (error) {
      const detail =
        error instanceof ApiError
          ? error.detail
          : "Unable to reach the CPE-Hub AI endpoint.";
      setMessages((previous) => [
        ...previous,
        { sender: "ai", text: `[AI Error] ${detail}` },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  return {
    input,
    setInput,
    isTyping,
    activeModel,
    messages,
    sendMessage,
  };
}
