export type UserRole = "client" | "admin";

export interface User {
  id: number;
  email: string;
  full_name?: string;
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

export type MediaType = "image" | "gif";

export interface DogMedia {
  id: number;
  url: string;
  media_type: MediaType;
  is_primary: boolean;
}

export type DogSize = "Mică" | "Medie" | "Mare";

export interface Dog {
  id: number;
  name: string;
  breed: string;
  media: DogMedia[];
  age?: string;
  size?: DogSize;
  sex?: string;
  kennel_number?: string;
  identification_number?: string;
  medical_status?: string;
  captured_at?: string;
  captured_location?: string;
  markings?: string;
  personality?: string[];
  description?: string;
  months_in_shelter?: number;
}