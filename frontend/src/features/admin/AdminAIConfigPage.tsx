import axios from "axios";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { getApiErrorMessage } from "../../api/axios";
import { fetchAIConfig, updateAIConfig } from "../../api/chat.api";
import type { AIConfig } from "../../types";

export function AdminAIConfigPage() {
  const [config, setConfig] = useState<AIConfig | null>(null);
  const [userDaily, setUserDaily] = useState("20");
  const [anonDaily, setAnonDaily] = useState("10");
  const [siteDaily, setSiteDaily] = useState("500");
  const [siteMonthly, setSiteMonthly] = useState("10000");

  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchAIConfig(controller.signal)
      .then((cfg) => {
        setConfig(cfg);
        setUserDaily(String(cfg.user_daily_limit));
        setAnonDaily(String(cfg.anon_daily_limit));
        setSiteDaily(String(cfg.site_daily_limit));
        setSiteMonthly(String(cfg.site_monthly_limit));
        setError(null);
        setLoaded(true);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setError(
          getApiErrorMessage(err, "Nu s-a putut încărca configurarea AI.")
        );
        setLoaded(true);
      });

    return () => controller.abort();
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const updated = await updateAIConfig({
        user_daily_limit: Number(userDaily),
        anon_daily_limit: Number(anonDaily),
        site_daily_limit: Number(siteDaily),
        site_monthly_limit: Number(siteMonthly),
      });
      setConfig(updated);
      setNotice("Limitele asistentului AI au fost salvate în baza de date.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Salvarea limitelor AI a eșuat."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <header className="admin-head">
        <div>
          <span className="admin-kicker">Asistent adopții Gemini</span>
          <h1 className="admin-title">Configurare AI</h1>
          <p className="admin-subtitle">
            Setează limitele de întrebări pe utilizator și plafoanele zilnice /
            lunare ale site-ului (salvate în baza de date).
          </p>
        </div>
      </header>

      {error && (
        <p className="admin-alert admin-alert--error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="admin-alert admin-alert--success" role="status">
          {notice}
        </p>
      )}

      {config && (
        <div className="admin-stats">
          <div className="admin-stat">
            <span className="admin-stat__label">Folosit azi (site)</span>
            <span className="admin-stat__value">
              {config.site_daily_used} / {config.site_daily_limit}
            </span>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__label">Folosit luna aceasta</span>
            <span className="admin-stat__value">
              {config.site_monthly_used} / {config.site_monthly_limit}
            </span>
          </div>
        </div>
      )}

      {!loaded ? (
        <p className="admin-empty">Se încarcă configurarea...</p>
      ) : (
        <div className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">Limite întrebări chatbot</h2>
          </div>

          <form className="admin-form" onSubmit={handleSubmit}>
            <div className="admin-form-grid admin-form-grid--2">
              <div className="admin-field">
                <label htmlFor="ai-user-daily">
                  Întrebări / zi — utilizatori autentificați
                </label>
                <input
                  id="ai-user-daily"
                  type="number"
                  min={0}
                  max={500}
                  required
                  value={userDaily}
                  onChange={(e) => setUserDaily(e.target.value)}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="ai-anon-daily">
                  Întrebări / zi — vizitatori neautentificați
                </label>
                <input
                  id="ai-anon-daily"
                  type="number"
                  min={0}
                  max={500}
                  required
                  value={anonDaily}
                  onChange={(e) => setAnonDaily(e.target.value)}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="ai-site-daily">
                  Plafon zilnic total (întregul site)
                </label>
                <input
                  id="ai-site-daily"
                  type="number"
                  min={0}
                  max={100000}
                  required
                  value={siteDaily}
                  onChange={(e) => setSiteDaily(e.target.value)}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="ai-site-monthly">
                  Plafon lunar total (întregul site)
                </label>
                <input
                  id="ai-site-monthly"
                  type="number"
                  min={0}
                  max={1000000}
                  required
                  value={siteMonthly}
                  onChange={(e) => setSiteMonthly(e.target.value)}
                />
              </div>
            </div>

            <div className="admin-form-footer">
              <button
                type="submit"
                className="admin-btn admin-btn--primary"
                disabled={saving}
              >
                {saving ? "Se salvează..." : "Salvează limitele"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
