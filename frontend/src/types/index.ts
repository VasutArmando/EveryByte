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