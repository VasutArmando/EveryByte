export type UserRole = "client" | "admin";

export interface User {
  id: number;
  email: string;
  full_name?: string;
  role: UserRole;
}

export type MediaType = "image" | "gif";

export interface DogMedia {
  id: number;
  url: string;
  media_type: MediaType;
  is_primary: boolean;
}

export interface Dog {
  id: number;
  name: string;
  breed: string;
  media: DogMedia[];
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