export type UserRole = "client" | "admin";

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  phone: string;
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
  name: string | null;
  breed: string;
  age_group: AgeGroup;
  size: DogSize;
  sex: Sex;
  status: DogStatus;
  box_number: string | null;
  identification_number: string | null;
  intake_date: string | null;
  capture_location: string | null;
  medical_status: string | null;
  markings: string | null;
  primary_image: DogMedia | null;
  primary_gif: DogMedia | null;
  primary_audio: DogMedia | null;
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
  name: string | null;
  breed: string;
  age_group: AgeGroup;
  approx_birth_date: string | null;
  size: DogSize;
  sex: Sex;
  coat_type: CoatType | null;
  shedding_level: SheddingLevel | null;
  markings: string | null;
  description: string | null;

  // Shelter records
  identification_number: string | null;
  box_number: string | null;
  intake_date: string | null;
  capture_location: string | null;

  // Medical status & documents
  is_neutered: boolean | null;
  is_microchipped: boolean | null;
  is_vaccinated: boolean | null;
  has_special_medical_needs: boolean | null;
  medical_status: string | null;

  // Personality & behavior
  temperament: Temperament | null;
  energy_level: EnergyLevel | null;
  trainability: Trainability | null;
  barking_level: BarkingLevel | null;
  leash_trained: boolean | null;
  car_trained: boolean | null;
  food_aggression: boolean | null;
  prey_drive: boolean | null;
  other_behavioral_issues: boolean | null;

  // Home situation & compatibility
  compatibility: Compatibility | null;
  can_stay_alone: CanStayAlone | null;
  yard_requirement: YardRequirement | null;
  can_climb_stairs: boolean | null;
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
export type VisitStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "scheduled"
  | "completed"
  | "cancelled";

export interface UserBrief {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
}

export interface DogBrief {
  id: number;
  name: string | null;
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
  updated_at?: string;
  reservation_expires_at?: string | null;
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

// ---- Chatbot ----

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  text: string;
}

export interface ChatDogCard {
  id: number;
  name: string | null;
  box_number?: string | null;
  breed: string;
}

export interface ChatQuota {
  remaining: number;
  limit: number;
  resets_at: string;
  status: "ok" | "user_limit" | "site_limit";
}

export interface ChatReply {
  reply: string;
  dogs: ChatDogCard[];
  quota: ChatQuota;
}

export interface AIConfig {
  user_daily_limit: number;
  anon_daily_limit: number;
  site_daily_limit: number;
  site_monthly_limit: number;
  site_daily_used: number;
  site_monthly_used: number;
}

export type AIConfigUpdatePayload = Partial<
  Pick<
    AIConfig,
    | "user_daily_limit"
    | "anon_daily_limit"
    | "site_daily_limit"
    | "site_monthly_limit"
  >
>;

// ---- Events & campaigns ----

export interface ShelterEvent {
  id: number;
  title: string;
  starts_at: string;
  date_label: string | null;
  tag: string | null;
  location: string | null;
  description: string | null;
  contact: string | null;
  created_by_id: number | null;
  created_at: string;
}

export interface EventListResponse {
  items: ShelterEvent[];
  total: number;
  limit: number;
  offset: number;
}

export interface EventCreatePayload {
  title: string;
  starts_at: string;
  date_label?: string | null;
  tag?: string | null;
  location?: string | null;
  description?: string | null;
  contact?: string | null;
}

export type EventUpdatePayload = Partial<EventCreatePayload>;

// ---- Compatibility quiz & Admin stats ----

export interface DogMatchRequest {
  housing: "apartment_no_elevator" | "apartment_elevator" | "house_yard";
  has_yard: boolean;
  household: "kids_and_pets" | "kids_only" | "pets_only" | "adults_only";
  hours_alone: "short" | "few_hours" | "most_day";
  activity_level: "calm" | "moderate" | "active";
}

export interface DogMatchItem {
  dog: DogSummary;
  score: number;
  reasons: string[];
}

export interface DogMatchResponse {
  items: DogMatchItem[];
  total_evaluated: number;
}

export interface MonthlyActivityPoint {
  month: string;
  label: string;
  requests: number;
  approved: number;
  adoptions: number;
}

export interface AdminStats {
  dogs_by_status: Record<string, number>;
  dogs_by_size: Record<string, number>;
  dogs_by_age_group: Record<string, number>;
  total_dogs: number;
  avg_stay_days: number | null;
  long_stay_count: number;
  requests_by_status: Record<string, number>;
  total_requests: number;
  approval_rate_pct: number;
  adoption_conversion_rate_pct: number;
  monthly_activity: MonthlyActivityPoint[];
  total_users: number;
  total_events: number;
}

// ---- Success stories ----

export interface SuccessStory {
  id: number;
  dog_id: number;
  title: string;
  body: string;
  published: boolean;
  created_at: string;
  dog: DogSummary;
}

export interface StoryListResponse {
  items: SuccessStory[];
  total: number;
}

export interface StoryCreatePayload {
  dog_id: number;
  title: string;
  body: string;
  published?: boolean;
}

export interface StoryUpdatePayload {
  title?: string;
  body?: string;
  published?: boolean;
}

// ---- Medical records ----

export interface MedicalRecord {
  id: number;
  dog_id: number;
  record_date: string;
  type: string;
  notes: string | null;
  recorded_by_id: number | null;
  created_at: string;
}

export interface MedicalRecordCreatePayload {
  record_date: string;
  type: string;
  notes?: string | null;
}


