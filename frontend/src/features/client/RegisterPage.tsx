import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerRequest } from "../../api/auth.api";
import { getApiErrorMessage } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import "./auth.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s\-().]{6,29}$/;

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError("Te rog introdu numele complet (minim 2 caractere).");
      return;
    }
    if (!trimmedPhone || !PHONE_RE.test(trimmedPhone)) {
      setError(
        "Te rog introdu un număr de telefon valid (ex: 0740 123 456)."
      );
      return;
    }
    if (!trimmedEmail) {
      setError("Te rog introdu adresa de email.");
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setError(
        "Adresa de email nu este validă (trebuie să conțină „@” și un domeniu, ex: nume@exemplu.ro)."
      );
      return;
    }
    if (password.length < 8) {
      setError("Parola trebuie să aibă cel puțin 8 caractere.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Parolele nu coincid.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerRequest({
        email: trimmedEmail,
        password,
        full_name: trimmedName,
        phone: trimmedPhone,
      });
      login(res.user, res.access_token);
      navigate("/", { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, "Înregistrarea a eșuat."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-split">
        <div className="auth-media">
          <img
            src="/images/caine-boxa-despre.jpg"
            alt="Câine de talie medie din boxele adăpostului așteptând adopția"
            className="auth-media__img"
          />
          <div className="auth-media__scrim" />
          <div className="auth-media__top">
            <span className="auth-media__kicker">
              CGCFS Cluj-Napoca · Adopții responsabile
            </span>
          </div>
          <div className="auth-media__bottom">
            <h2 className="auth-media__quote">
              Găsește un câine potrivit programului și casei tale.
            </h2>
            <p className="auth-media__meta">
              Strada Bobâlnei, nr. 65, Cluj-Napoca
            </p>
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-panel__inner">
            <h1 className="auth-title">Creează cont</h1>
            <p className="auth-subtitle">
              Contul nou primește automat rolul de adoptator.
            </p>

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <div className="auth-field">
                <label htmlFor="register-name">Nume complet *</label>
                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Andrei Popescu"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="register-phone">Număr de telefon *</label>
                <input
                  id="register-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0740 123 456"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="register-email">Email *</label>
                <input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nume@exemplu.ro"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="register-password">Parolă *</label>
                <input
                  id="register-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minim 8 caractere"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="register-confirm">Confirmă parola *</label>
                <input
                  id="register-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repetă parola"
                />
              </div>

              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="auth-submit"
                disabled={submitting}
              >
                {submitting ? "Se creează contul..." : "Register"}
              </button>
            </form>

            <p className="auth-footer">
              Ai deja cont? <Link to="/login">Login</Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
