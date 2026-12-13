import { api } from "./axios";
import type {
  StoryCreatePayload,
  StoryListResponse,
  StoryUpdatePayload,
  SuccessStory,
} from "../types";

export async function fetchStories(
  includeUnpublished = false,
  signal?: AbortSignal
): Promise<StoryListResponse> {
  const { data } = await api.get<StoryListResponse>("/stories", {
    params: includeUnpublished ? { include_unpublished: true } : undefined,
    signal,
  });
  return data;
}

export async function createStory(
  payload: StoryCreatePayload
): Promise<SuccessStory> {
  const { data } = await api.post<SuccessStory>("/stories", payload);
  return data;
}

export async function updateStory(
  storyId: number,
  payload: StoryUpdatePayload
): Promise<SuccessStory> {
  const { data } = await api.patch<SuccessStory>(
    `/stories/${storyId}`,
    payload
  );
  return data;
}

export async function deleteStory(storyId: number): Promise<void> {
  await api.delete(`/stories/${storyId}`);
}
