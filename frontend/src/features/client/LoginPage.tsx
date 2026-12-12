import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginRequest, USE_MOCK_AUTH } from "../../api/auth.api";
import { useAuth } from "../../context/AuthContext";
import "./auth.css";

function getErrorMessage(err: unknown): string {
  if (
    typeof err === "object" &&
    err !== null &&
    "response" in err &&
    typeof (err as { response?: { data?: { detail?: string } } }).response
      ?.data?.detail === "string"
  ) {
    return (err as { response: { data: { detail: string } } }).response.data
      .detail;
  }
  return err instanceof Error ? err.message : "Autentificarea a eșuat.";
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginRequest({ email, password });
      login(res.user, res.access_token);
      navigate(res.user.role === "admin" ? "/admin" : "/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <h1 className="auth-card__title">Intră în cont</h1>
        <p className="auth-card__subtitle">
          Urmărește cererile de adopție și programările la adăpost.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nume@exemplu.ro"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="login-password">Parolă</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? "Se verifică..." : "Login"}
          </button>
        </form>

        <p className="auth-footer">
          Nu ai încă un cont? <Link to="/register">Register</Link>
        </p>

        {USE_MOCK_AUTH && (
          <div className="auth-demo">
            <span>Conturi mock:</span>
            <button
              type="button"
              onClick={() => {
                setEmail("client@clujdogs.ro");
                setPassword("client123");
              }}
            >
              Client
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("admin@clujdogs.ro");
                setPassword("admin123");
              }}
            >
              Admin
            </button>
          </div>
        )}
      </div>
    </section>
  );
}