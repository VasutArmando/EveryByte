import { api } from "./axios";
import type { AdminStats } from "../types";

export async function fetchAdminStats(
  signal?: AbortSignal
): Promise<AdminStats> {
  const { data } = await api.get<AdminStats>("/admin/stats", { signal });
  return data;
}
