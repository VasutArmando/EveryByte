import { api } from "./axios";
import type {
  AdoptionRequest,
  AdoptionRequestCreatePayload,
  AdoptionRequestListResponse,
  RequestStatus,
  VisitDetail,
  VisitStatus,
} from "../types";

export async function createAdoptionRequest(
  payload: AdoptionRequestCreatePayload
): Promise<AdoptionRequest> {
  const { data } = await api.post<AdoptionRequest>(
    "/adoption-requests",
    payload
  );
  return data;
}

export async function fetchMyAdoptionRequests(): Promise<AdoptionRequest[]> {
  const { data } = await api.get<AdoptionRequest[]>("/adoption-requests/me");
  return data;
}

export async function withdrawAdoptionRequest(
  requestId: number
): Promise<void> {
  await api.delete(`/adoption-requests/${requestId}`);
}

export async function fetchAdoptionRequests(params?: {
  status?: RequestStatus;
  dog_id?: number;
  limit?: number;
  offset?: number;
}): Promise<AdoptionRequestListResponse> {
  const { data } = await api.get<AdoptionRequestListResponse>(
    "/adoption-requests",
    { params }
  );
  return data;
}

export async function reviewAdoptionRequest(
  requestId: number,
  status: "approved" | "rejected"
): Promise<AdoptionRequest> {
  const { data } = await api.patch<AdoptionRequest>(
    `/adoption-requests/${requestId}`,
    { status }
  );
  return data;
}

export async function scheduleVisit(
  requestId: number,
  scheduledAtIso: string
): Promise<VisitDetail> {
  const { data } = await api.post<VisitDetail>(
    `/adoption-requests/${requestId}/visits`,
    { scheduled_at: scheduledAtIso }
  );
  return data;
}

export async function fetchMyVisits(): Promise<VisitDetail[]> {
  const { data } = await api.get<VisitDetail[]>("/visits/me");
  return data;
}

export async function fetchVisits(params?: {
  date_from?: string;
  date_to?: string;
  status?: VisitStatus;
}): Promise<VisitDetail[]> {
  const { data } = await api.get<VisitDetail[]>("/visits", { params });
  return data;
}

export async function updateVisit(
  visitId: number,
  payload: { scheduled_at?: string; status?: VisitStatus }
): Promise<VisitDetail> {
  const { data } = await api.patch<VisitDetail>(`/visits/${visitId}`, payload);
  return data;
}
