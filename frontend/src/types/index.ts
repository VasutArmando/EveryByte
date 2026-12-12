export type UserRole = "client" | "admin";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: "bearer";
  user: User;
}

// ---- Dog enums (1:1 with backend database.models) ----

export type DogStatus = "available" | "reserved" | "adopted";
export type MediaType = "image" | "gif" | "audio";
export type AgeGroup = "puppy" | "junior" | "young_adult" | "adult" | "senior";
export type Sex = "male" | "female";
export type DogSize = "toy" | "small" | "medium" | "large" | "giant";
export type CoatType =
  | "short"
  | "medium"
  | "long"
  | "wirehaired"
  | "hairless_hypoallergenic";
export type SheddingLevel = "minimal" | "low" | "medium" | "high";
export type Temperament =
  | "shy"
  | "calm"
  | "friendly"
  | "playful"
  | "independent";
export type EnergyLevel =
  | "calm"
  | "low"
  | "moderate"
  | "energetic"
  | "very_energetic";
export type Trainability =
  | "very_easy"
  | "easy"
  | "moderate"
  | "hard"
  | "stubborn";
export type BarkingLevel =
  | "quiet"
  | "occasional"
  | "moderate"
  | "frequent"
  | "very_vocal";
export type Compatibility =
  | "any_family"
  | "dogs_and_kids"
  | "dogs_only"
  | "single_pet"
  | "adults_only";
export type CanStayAlone =
  | "yes_hours"
  | "yes_short"
  | "no_separation_anxiety"
  | "unknown";
export type YardRequirement = "required" | "preferred" | "not_required";
export type DogSort = "newest" | "oldest" | "longest_stay" | "name";

export interface DogMedia {
  id: number;
  media_type: MediaType;
  url: string;
  is_primary: boolean;
  sort_order: number;
  alt_text: string | null;
  created_at: string;
}

/** Compact card returned by GET /dogs */
export interface DogSummary {
  id: number;
  name: string;
  breed: string;
  age_group: AgeGroup;
  size: DogSize;
  sex: Sex;
  status: DogStatus;
  box_number: string | null;
  intake_date: string | null;
  primary_image: DogMedia | null;
}

export interface DogListResponse {
  items: DogSummary[];
  total: number;
  limit: number;
  offset: number;
}

/** Full profile returned by GET /dogs/{id}, POST /dogs, PATCH /dogs/{id} */
export interface Dog {
  id: number;
  created_at: string;
  status: DogStatus;
  media: DogMedia[];

  // Basic info & appearance
  name: string;
  breed: string;
  age_group: AgeGroup;
  approx_birth_date: string | null;
  size: DogSize;
  sex: Sex;
  coat_type: CoatType;
  shedding_level: SheddingLevel;
  markings: string | null;
  description: string | null;

  // Shelter records
  identification_number: string | null;
  box_number: string | null;
  intake_date: string | null;
  capture_location: string | null;

  // Medical status & documents
  is_neutered: boolean;
  is_microchipped: boolean;
  is_vaccinated: boolean;
  has_special_medical_needs: boolean;
  medical_status: string | null;

  // Personality & behavior
  temperament: Temperament;
  energy_level: EnergyLevel;
  trainability: Trainability;
  barking_level: BarkingLevel;
  leash_trained: boolean;
  car_trained: boolean;
  food_aggression: boolean;
  prey_drive: boolean;
  other_behavioral_issues: boolean;

  // Home situation & compatibility
  compatibility: Compatibility;
  can_stay_alone: CanStayAlone;
  yard_requirement: YardRequirement;
  can_climb_stairs: boolean;
}

export type DogCreatePayload = Omit<Dog, "id" | "created_at" | "status" | "media">;

export type DogUpdatePayload = Partial<DogCreatePayload> & {
  status?: DogStatus;
};

export interface DogListParams {
  status?: DogStatus[];
  size?: DogSize;
  sex?: Sex;
  age_group?: AgeGroup;
  temperament?: Temperament;
  energy_level?: EnergyLevel;
  compatibility?: Compatibility;
  can_stay_alone?: CanStayAlone;
  coat_type?: CoatType;
  yard_requirement?: YardRequirement;
  q?: string;
  sort?: DogSort;
  limit?: number;
  offset?: number;
}

// ---- Adoption requests & visits ----

export type RequestStatus = "pending" | "approved" | "rejected";
export type VisitStatus = "scheduled" | "completed" | "cancelled";

export interface UserBrief {
  id: number;
  full_name: string;
  email: string;
}

export interface DogBrief {
  id: number;
  name: string;
  box_number: string | null;
}

export interface Visit {
  id: number;
  request_id: number;
  scheduled_at: string;
  status: VisitStatus;
  created_at: string;
}

export interface AdoptionRequest {
  id: number;
  status: RequestStatus;
  message: string | null;
  created_at: string;
  dog: DogSummary;
  user: UserBrief;
  reviewed_by_id: number | null;
  visits: Visit[];
}

export interface AdoptionRequestListResponse {
  items: AdoptionRequest[];
  total: number;
  limit: number;
  offset: number;
}

export interface AdoptionRequestCreatePayload {
  dog_id: number;
  message?: string | null;
  consent: true;
}

export interface RequestBrief {
  id: number;
  status: RequestStatus;
  dog: DogBrief;
  user: UserBrief;
}

export interface VisitDetail extends Visit {
  request: RequestBrief;
}
