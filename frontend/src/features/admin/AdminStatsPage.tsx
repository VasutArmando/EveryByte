import axios from "axios";
import { useEffect, useState } from "react";
import { getApiErrorMessage } from "../../api/axios";
import { fetchAdminStats } from "../../api/stats.api";
import type { AdminStats } from "../../types";

const SIZE_LABELS: Record<string, string> = {
  toy: "Foarte mică",
  small: "Mică",
  medium: "Medie",
  large: "Mare",
  giant: "Foarte mare",
};

const AGE_LABELS: Record<string, string> = {
  puppy: "Pui (< 6 luni)",
  junior: "Junior (6–12 luni)",
  young_adult: "Tânăr (1–3 ani)",
  adult: "Adult (3–7 ani)",
  senior: "Senior (7+ ani)",
};

function formatStay(days: number | null): string {
  if (days === null) return "-";
  if (days >= 365) {
    const years = (days / 365).toFixed(1);
    return `${Math.round(days)} zile (~${years} ani)`;
  }
  if (days >= 30) {
    const months = (days / 30).toFixed(1);
    return `${Math.round(days)} zile (~${months} luni)`;
  }
  return `${Math.round(days)} zile`;
}

function HorizontalBars({
  title,
  entries,
}: {
  title: string;
  entries: Array<{ label: string; value: number }>;
}) {
  const max = Math.max(1, ...entries.map((e) => e.value));
  return (
    <div className="admin-card" style={{ marginTop: 0 }}>
      <div className="admin-card__head">
        <h2 className="admin-card__title">{title}</h2>
      </div>
      <div className="admin-hbar-list">
        {entries.map((entry) => (
          <div key={entry.label} className="admin-hbar">
            <div className="admin-hbar__meta">
              <span>{entry.label}</span>
              <strong>{entry.value}</strong>
            </div>
            <div className="admin-hbar__track">
              <div
                className="admin-hbar__fill"
                style={{ width: `${(entry.value / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminStatsPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchAdminStats(controller.signal)
      .then((data) => {
        setStats(data);
        setError(null);
        setLoaded(true);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setError(
          getApiErrorMessage(err, "Nu s-au putut încărca statisticile.")
        );
        setLoaded(true);
      });

    return () => controller.abort();
  }, []);

  const maxMonthly = stats
    ? Math.max(
        1,
        ...stats.monthly_activity.flatMap((m) => [
          m.requests,
          m.approved,
          m.adoptions,
        ])
      )
    : 1;

  return (
    <section>
      <header className="admin-head">
        <div>
          <span className="admin-kicker">Raportare adăpost</span>
          <h1 className="admin-title">Statistici &amp; Indicatori</h1>
          <p className="admin-subtitle">
            Durata medie de ședere, rata de aprobare și evoluția lunară a
            cererilor și adopțiilor.
          </p>
        </div>
      </header>

      {error && (
        <p className="admin-alert admin-alert--error" role="alert">
          {error}
        </p>
      )}

      {!loaded ? (
        <p className="admin-empty">Se încarcă statisticile...</p>
      ) : (
        stats && (
          <>
            <div className="admin-stats">
              <div className="admin-stat">
                <span className="admin-stat__label">Durată medie în adăpost</span>
                <span className="admin-stat__value admin-stat__value--sm">
                  {formatStay(stats.avg_stay_days)}
                </span>
              </div>
              <div className="admin-stat">
                <span className="admin-stat__label">Câini de peste 1 an</span>
                <span className="admin-stat__value">
                  {stats.long_stay_count}
                </span>
              </div>
              <div className="admin-stat">
                <span className="admin-stat__label">Rată aprobare cereri</span>
                <span className="admin-stat__value">
                  {stats.approval_rate_pct}%
                </span>
              </div>
              <div className="admin-stat">
                <span className="admin-stat__label">Rată adopție câini</span>
                <span className="admin-stat__value">
                  {stats.adoption_conversion_rate_pct}%
                </span>
              </div>
              <div className="admin-stat">
                <span className="admin-stat__label">Conturi utilizatori</span>
                <span className="admin-stat__value">{stats.total_users}</span>
              </div>
              <div className="admin-stat">
                <span className="admin-stat__label">Evenimente publicate</span>
                <span className="admin-stat__value">{stats.total_events}</span>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card__head">
                <h2 className="admin-card__title">
                  Activitate lunară (ultimele 6 luni)
                </h2>
                <div className="admin-legend">
                  <span>
                    <i className="admin-dot admin-dot--req" /> Cereri primite
                  </span>
                  <span>
                    <i className="admin-dot admin-dot--app" /> Cereri aprobate
                  </span>
                  <span>
                    <i className="admin-dot admin-dot--adopt" /> Adopții
                  </span>
                </div>
              </div>

              <div className="admin-vchart">
                {stats.monthly_activity.map((m) => (
                  <div key={m.month} className="admin-vchart__col">
                    <div className="admin-vchart__bars">
                      <div className="admin-vchart__bar-wrap" title={`Cereri: ${m.requests}`}>
                        <span className="admin-vchart__val">{m.requests}</span>
                        <div
                          className="admin-vchart__bar admin-vchart__bar--req"
                          style={{
                            height: `${Math.max(4, (m.requests / maxMonthly) * 120)}px`,
                          }}
                        />
                      </div>
                      <div className="admin-vchart__bar-wrap" title={`Aprobate: ${m.approved}`}>
                        <span className="admin-vchart__val">{m.approved}</span>
                        <div
                          className="admin-vchart__bar admin-vchart__bar--app"
                          style={{
                            height: `${Math.max(4, (m.approved / maxMonthly) * 120)}px`,
                          }}
                        />
                      </div>
                      <div className="admin-vchart__bar-wrap" title={`Adopții: ${m.adoptions}`}>
                        <span className="admin-vchart__val">{m.adoptions}</span>
                        <div
                          className="admin-vchart__bar admin-vchart__bar--adopt"
                          style={{
                            height: `${Math.max(4, (m.adoptions / maxMonthly) * 120)}px`,
                          }}
                        />
                      </div>
                    </div>
                    <span className="admin-vchart__label">{m.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="admin-charts-grid">
              <HorizontalBars
                title="Distribuție câini după talie"
                entries={Object.entries(SIZE_LABELS).map(([k, label]) => ({
                  label,
                  value: stats.dogs_by_size[k] ?? 0,
                }))}
              />
              <HorizontalBars
                title="Distribuție câini după vârstă"
                entries={Object.entries(AGE_LABELS).map(([k, label]) => ({
                  label,
                  value: stats.dogs_by_age_group[k] ?? 0,
                }))}
              />
              <HorizontalBars
                title="Status câini în adăpost"
                entries={[
                  {
                    label: "Disponibili",
                    value: stats.dogs_by_status.available ?? 0,
                  },
                  {
                    label: "Rezervați",
                    value: stats.dogs_by_status.reserved ?? 0,
                  },
                  {
                    label: "Adoptați",
                    value: stats.dogs_by_status.adopted ?? 0,
                  },
                ]}
              />
              <HorizontalBars
                title="Status cereri de adopție"
                entries={[
                  {
                    label: "În așteptare",
                    value: stats.requests_by_status.pending ?? 0,
                  },
                  {
                    label: "Aprobate",
                    value: stats.requests_by_status.approved ?? 0,
                  },
                  {
                    label: "Respinse / Expirate",
                    value: stats.requests_by_status.rejected ?? 0,
                  },
                ]}
              />
            </div>
          </>
        )
      )}
    </section>
  );
}
