import { useState } from "react";
import type { Project } from "../api";

export interface ChatMessage {
  sender: "user" | "ai";
  text: string;
}

export function useAiAssistant(activeRepo: Project | null, projects: Project[]) {
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: "ai",
      text: "Hi! I am your CPE-Hub assistant. Ask me to check your microcontroller pins, review your Dockerfile, or summarize a student repository.",
    },
  ]);

  const sendMessage = (customPrompt?: string) => {
    const promptText = (customPrompt ?? input).trim();
    if (!promptText) return;

    setMessages((previous) => [...previous, { sender: "user", text: promptText }]);
    if (!customPrompt) setInput("");
    setIsTyping(true);

    setTimeout(() => {
      const question = promptText.toLowerCase();
      let reply = "";

      if (activeRepo) {
        if (
          question.includes("review") ||
          question.includes("check") ||
          question.includes("code") ||
          question.includes("bug")
        ) {
          const lineCount = activeRepo.code.split("\n").length;
          reply = `I checked ${activeRepo.file} (${lineCount} lines) under ${activeRepo.name}. `;
          if (activeRepo.device === "ESP32") {
            reply +=
              "Serial baud rate is set properly. Make sure any analog input pins use ADC1 (GPIO 32-39) if WiFi is active, since ADC2 conflicts with WiFi.";
          } else if (activeRepo.device === "ARDUINO") {
            reply +=
              "Pin initialization looks clean. Avoid long blocking delay() calls inside loop() if you plan to read serial commands at the same time.";
          } else if (activeRepo.device === "DOCKER-WEB") {
            reply +=
              "The container exposes its service port cleanly. Make sure EXPOSE matches your web server port (e.g., 8080) before clicking Build & Run.";
          } else {
            reply += "Structure is readable and ready for deployment testing.";
          }
        } else if (
          question.includes("remark") ||
          question.includes("grade") ||
          question.includes("feedback")
        ) {
          reply = `Suggested remark for ${activeRepo.ownerName}: "Code structure in ${activeRepo.file} is clear and compiles cleanly for ${activeRepo.device}. Approved for lab demonstration."`;
        } else {
          reply = `You are viewing ${activeRepo.name} (${activeRepo.device}). Ask me to check ${activeRepo.file} for pin conflicts or draft evaluation remarks.`;
        }
      } else if (question.includes("pending") || question.includes("status")) {
        const pendingCount = projects.filter(
          (project) => project.status === "Pending Review"
        ).length;
        reply = `There are currently ${pendingCount} repository(s) marked as Pending Review out of ${projects.length} total repositories.`;
      } else if (question.includes("esp32") || question.includes("pin")) {
        reply =
          "For ESP32 projects, use GPIO 21 (SDA) and GPIO 22 (SCL) for I2C sensors, and stick to GPIO 32-39 for analog readings when WiFi is enabled.";
      } else {
        reply =
          "Open any repository first if you want me to inspect its source code, or ask about ESP32/Arduino pinouts and Docker deployment.";
      }

      setMessages((previous) => [...previous, { sender: "ai", text: reply }]);
      setIsTyping(false);
    }, 600);
  };

  return {
    input,
    setInput,
    isTyping,
    messages,
    sendMessage,
  };
}
