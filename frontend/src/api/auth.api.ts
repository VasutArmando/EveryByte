import { api } from "./axios";
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  User,
} from "../types";

// Schimbă în false după ce backend-ul implementează /auth/login și /auth/register
export const USE_MOCK_AUTH = true;

interface MockRecord {
  user: User;
  password: string;
}

const mockUsers: MockRecord[] = [
  {
    user: {
      id: 1,
      email: "admin@clujdogs.ro",
      full_name: "Admin Adăpost",
      role: "admin",
    },
    password: "admin123",
  },
  {
    user: {
      id: 2,
      email: "client@clujdogs.ro",
      full_name: "Andrei Popescu",
      role: "client",
    },
    password: "client123",
  },
];

export async function loginRequest(
  payload: LoginPayload
): Promise<AuthResponse> {
  if (USE_MOCK_AUTH) {
    const email = payload.email.trim().toLowerCase();
    const match = mockUsers.find(
      (entry) =>
        entry.user.email.toLowerCase() === email &&
        entry.password === payload.password
    );
    if (!match) {
      throw new Error("Email sau parolă incorectă.");
    }
    return {
      access_token: `mock-token-${match.user.id}-${match.user.role}`,
      token_type: "bearer",
      user: match.user,
    };
  }

  const { data } = await api.post<AuthResponse>("/auth/login", payload);
  return data;
}

export async function registerRequest(
  payload: RegisterPayload
): Promise<AuthResponse> {
  if (USE_MOCK_AUTH) {
    const email = payload.email.trim().toLowerCase();
    const exists = mockUsers.some(
      (entry) => entry.user.email.toLowerCase() === email
    );
    if (exists) {
      throw new Error("Există deja un cont cu acest email.");
    }
    const trimmedName = payload.full_name?.trim();
    const newUser: User = {
      id: mockUsers.length + 1,
      email,
      ...(trimmedName ? { full_name: trimmedName } : {}),
      role: "client",
    };
    mockUsers.push({ user: newUser, password: payload.password });
    return {
      access_token: `mock-token-${newUser.id}-client`,
      token_type: "bearer",
      user: newUser,
    };
  }

  const { data } = await api.post<AuthResponse>("/auth/register", payload);
  return data;
}