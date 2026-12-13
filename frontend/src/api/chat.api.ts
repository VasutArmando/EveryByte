import { api } from "./axios";
import type {
  AIConfig,
  AIConfigUpdatePayload,
  ChatMessage,
  ChatQuota,
  ChatReply,
} from "../types";

export async function fetchChatQuota(signal?: AbortSignal): Promise<ChatQuota> {
  const { data } = await api.get<ChatQuota>("/chat/quota", { signal });
  return data;
}

export async function sendChatMessage(
  messages: ChatMessage[]
): Promise<ChatReply> {
  const { data } = await api.post<ChatReply>("/chat", {
    messages: messages.slice(-20),
  });
  return data;
}

export async function fetchAIConfig(signal?: AbortSignal): Promise<AIConfig> {
  const { data } = await api.get<AIConfig>("/chat/config", { signal });
  return data;
}

export async function updateAIConfig(
  payload: AIConfigUpdatePayload
): Promise<AIConfig> {
  const { data } = await api.patch<AIConfig>("/chat/config", payload);
  return data;
}
