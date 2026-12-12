import axios from "axios";
import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { fetchCurrentUser } from "../api/auth.api";
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from "../api/axios";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  authLoading: boolean;
  login: (nextUser: User, nextToken: string) => void;
  logout: () => void;
}

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function readStoredToken(): string | null {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  // Drop leftover mock tokens from earlier local dev runs
  if (token && token.startsWith("mock-token-")) {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    return null;
  }
  return token;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<User | null>(() =>
    readStoredToken() ? readStoredUser() : null
  );
  const [verifiedToken, setVerifiedToken] = useState<string | null>(null);

  const authLoading = Boolean(token) && verifiedToken !== token;

  useEffect(() => {
    if (!token || verifiedToken === token) {
      return;
    }

    let active = true;

    fetchCurrentUser()
      .then((freshUser) => {
        if (!active) return;
        setUser(freshUser);
        setVerifiedToken(token);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(freshUser));
      })
      .catch((err) => {
        if (!active) return;
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setUser(null);
          setToken(null);
          setVerifiedToken(null);
          localStorage.removeItem(AUTH_USER_KEY);
          localStorage.removeItem(AUTH_TOKEN_KEY);
        } else {
          setVerifiedToken(token);
        }
      });

    return () => {
      active = false;
    };
  }, [token, verifiedToken]);

  function login(nextUser: User, nextToken: string) {
    setUser(nextUser);
    setToken(nextToken);
    setVerifiedToken(nextToken);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
    localStorage.setItem(AUTH_TOKEN_KEY, nextToken);
  }

  function logout() {
    setUser(null);
    setToken(null);
    setVerifiedToken(null);
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
  }

  return (
    <AuthContext.Provider value={{ user, token, authLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth trebuie folosit în interiorul lui AuthProvider.");
  }
  return ctx;
}
