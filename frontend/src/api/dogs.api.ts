import { api } from "./axios";
import type {
  Dog,
  DogCreatePayload,
  DogListParams,
  DogListResponse,
  DogMedia,
  DogUpdatePayload,
  MediaType,
} from "../types";

export async function fetchDogs(
  params: DogListParams = {},
  signal?: AbortSignal
): Promise<DogListResponse> {
  const search = new URLSearchParams();

  if (params.status && params.status.length > 0) {
    for (const st of params.status) {
      search.append("status", st);
    }
  }
  if (params.size) search.set("size", params.size);
  if (params.sex) search.set("sex", params.sex);
  if (params.age_group) search.set("age_group", params.age_group);
  if (params.temperament) search.set("temperament", params.temperament);
  if (params.energy_level) search.set("energy_level", params.energy_level);
  if (params.compatibility) search.set("compatibility", params.compatibility);
  if (params.can_stay_alone) search.set("can_stay_alone", params.can_stay_alone);
  if (params.coat_type) search.set("coat_type", params.coat_type);
  if (params.yard_requirement) {
    search.set("yard_requirement", params.yard_requirement);
  }
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.sort) search.set("sort", params.sort);
  if (typeof params.limit === "number") search.set("limit", String(params.limit));
  if (typeof params.offset === "number") {
    search.set("offset", String(params.offset));
  }

  const query = search.toString();
  const { data } = await api.get<DogListResponse>(
    query ? `/dogs?${query}` : "/dogs",
    { signal }
  );
  return data;
}

export async function fetchDogById(
  dogId: number,
  signal?: AbortSignal
): Promise<Dog> {
  const { data } = await api.get<Dog>(`/dogs/${dogId}`, { signal });
  return data;
}

export async function fetchDogMedia(
  dogId: number,
  mediaType?: MediaType
): Promise<DogMedia[]> {
  const { data } = await api.get<DogMedia[]>(`/dogs/${dogId}/media`, {
    params: mediaType ? { media_type: mediaType } : undefined,
  });
  return data;
}

export async function createDog(payload: DogCreatePayload): Promise<Dog> {
  const { data } = await api.post<Dog>("/dogs", payload);
  return data;
}

export async function updateDog(
  dogId: number,
  payload: DogUpdatePayload
): Promise<Dog> {
  const { data } = await api.patch<Dog>(`/dogs/${dogId}`, payload);
  return data;
}

export async function deleteDog(dogId: number): Promise<void> {
  await api.delete(`/dogs/${dogId}`);
}

export async function uploadDogMedia(
  dogId: number,
  files: File[]
): Promise<DogMedia[]> {
  const form = new FormData();
  for (const file of files) {
    form.append("files", file);
  }
  const { data } = await api.post<DogMedia[]>(`/dogs/${dogId}/media`, form);
  return data;
}

export async function deleteDogMedia(
  dogId: number,
  mediaId: number
): Promise<void> {
  await api.delete(`/dogs/${dogId}/media/${mediaId}`);
}
