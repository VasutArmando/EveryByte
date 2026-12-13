import { api } from "./axios";
import type {
  EventCreatePayload,
  EventListResponse,
  EventUpdatePayload,
  ShelterEvent,
} from "../types";

export async function fetchEvents(
  params?: { tag?: string; limit?: number; offset?: number },
  signal?: AbortSignal
): Promise<EventListResponse> {
  const { data } = await api.get<EventListResponse>("/events", {
    params,
    signal,
  });
  return data;
}

export async function createEvent(
  payload: EventCreatePayload
): Promise<ShelterEvent> {
  const { data } = await api.post<ShelterEvent>("/events", payload);
  return data;
}

export async function updateEvent(
  eventId: number,
  payload: EventUpdatePayload
): Promise<ShelterEvent> {
  const { data } = await api.patch<ShelterEvent>(`/events/${eventId}`, payload);
  return data;
}

export async function deleteEvent(eventId: number): Promise<void> {
  await api.delete(`/events/${eventId}`);
}
