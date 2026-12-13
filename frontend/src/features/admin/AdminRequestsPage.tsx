import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import {
  fetchAdoptionRequests,
  reviewAdoptionRequest,
  updateVisit,
  withdrawAdoptionRequest,
} from "../../api/adoption.api";
import { getApiErrorMessage } from "../../api/axios";
import type { AdoptionRequest, RequestStatus, VisitStatus } from "../../types";

const STATUS_LABELS: Record<RequestStatus, string> = {
  pending: "În așteptare",
  approved: "Aprobată",
  rejected: "Respinsă",
};

const VISIT_LABELS: Record<VisitStatus, string> = {
  pending: "În așteptare",
  approved: "Aprobată",
  rejected: "Respinsă",
  scheduled: "Programată",
  completed: "Finalizată",
  cancelled: "Anulată",
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("ro-RO", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function dogLabel(req: AdoptionRequest): string {
  if (req.dog.box_number) {
    return /^boxa\b/i.test(req.dog.box_number)
      ? req.dog.box_number
      : `Boxa ${req.dog.box_number}`;
  }
  return req.dog.name || `Câine #${req.dog.id}`;
}

export function AdminRequestsPage() {
  const [statusFilter, setStatusFilter] = useState<"" | RequestStatus>(
    "pending"
  );
  const [visitFilter, setVisitFilter] = useState<
    "" | "pending_visit" | "approved_visit" | "no_visit"
  >("");
  const [searchQuery, setSearchQuery] = useState("");
  const [requests, setRequests] = useState<AdoptionRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchAdoptionRequests({
      status: statusFilter || undefined,
      limit: 100,
    })
      .then((res) => {
        if (!active) return;
        setRequests(res.items);
        setError(null);
        setLoaded(true);
      })
      .catch((err) => {
        if (!active || axios.isCancel(err)) return;
        setError(
          getApiErrorMessage(err, "Nu s-au putut încărca cererile de adopție.")
        );
        setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [statusFilter, reloadKey]);

  async function handleReview(
    req: AdoptionRequest,
    decision: "approved" | "rejected"
  ) {
    setError(null);
    setNotice(null);
    setBusyId(req.id);
    try {
      await reviewAdoptionRequest(req.id, decision);
      setNotice(
        decision === "approved"
          ? `Cererea #${req.id} a fost aprobată (${dogLabel(req)} este acum rezervat).`
          : `Cererea #${req.id} a fost respinsă.`
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Acțiunea asupra cererii a eșuat."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleVisitStatus(visitId: number, status: VisitStatus) {
    setError(null);
    setNotice(null);
    try {
      await updateVisit(visitId, { status });
      setNotice(`Vizita #${visitId} a fost actualizată (${VISIT_LABELS[status]}).`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Actualizarea vizitei a eșuat."));
    }
  }

  async function handleDeleteRequest(req: AdoptionRequest) {
    if (
      !window.confirm(
        `Ștergi definitiv cererea #${req.id} pentru ${dogLabel(req)}?`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    setBusyId(req.id);
    try {
      await withdrawAdoptionRequest(req.id);
      setRequests((prev) => prev.filter((item) => item.id !== req.id));
      setNotice(`Cererea #${req.id} a fost ștearsă.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Ștergerea cererii a eșuat."));
    } finally {
      setBusyId(null);
    }
  }

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (visitFilter === "pending_visit") {
        if (!req.visits.some((v) => v.status === "pending")) return false;
      } else if (visitFilter === "approved_visit") {
        if (
          !req.visits.some(
            (v) => v.status === "approved" || v.status === "scheduled"
          )
        ) {
          return false;
        }
      } else if (visitFilter === "no_visit") {
        if (req.visits.length > 0) return false;
      }

      if (!q) return true;
      const hay = [
        req.user.full_name,
        req.user.email,
        req.user.phone,
        req.dog.box_number,
        req.dog.name,
        req.dog.breed,
        req.message,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [requests, searchQuery, visitFilter]);

  return (
    <section>
      <header className="admin-head">
        <div>
          <span className="admin-kicker">Adopții &amp; vizite</span>
          <h1 className="admin-title">Cereri de adopție</h1>
          <p className="admin-subtitle">
            Aprobarea unei cereri setează automat câinele ca rezervat. Când
            pleacă acasă, marchează-l ca adoptat din secțiunea Câini.
          </p>
        </div>
      </header>

      <div className="admin-toolbar">
        <input
          type="search"
          className="admin-search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Caută solicitant, email, telefon, boxă, câine..."
          aria-label="Caută cereri de adopție"
        />

        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => {
            setLoaded(false);
            setStatusFilter(e.target.value as "" | RequestStatus);
          }}
          aria-label="Filtrează după status cerere"
        >
          <option value="pending">În așteptare</option>
          <option value="approved">Aprobate</option>
          <option value="rejected">Respinse</option>
          <option value="">Toate cererile</option>
        </select>

        <select
          className="admin-select"
          value={visitFilter}
          onChange={(e) =>
            setVisitFilter(
              e.target.value as
                | ""
                | "pending_visit"
                | "approved_visit"
                | "no_visit"
            )
          }
          aria-label="Filtrează după vizită"
        >
          <option value="">Toate vizitele</option>
          <option value="pending_visit">Cu vizită în așteptare</option>
          <option value="approved_visit">Cu vizită aprobată</option>
          <option value="no_visit">Fără vizită solicitată</option>
        </select>
      </div>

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

      {!loaded ? (
        <p className="admin-empty">Se încarcă cererile...</p>
      ) : filteredRequests.length === 0 ? (
        <p className="admin-empty">
          Nu există cereri în categoria selectată.
        </p>
      ) : (
        <div className="admin-stack">
          {filteredRequests.map((req) => (
            <article key={req.id} className="admin-row-card">
              <div className="admin-row-card__top">
                <div>
                  <h2 className="admin-row-card__title">
                    {dogLabel(req)}
                    {req.dog.name ? ` · ${req.dog.name}` : ""} ({req.dog.breed})
                  </h2>
                  <p className="admin-row-card__meta">
                    Solicitant: <strong>{req.user.full_name}</strong> (
                    {req.user.email}
                    {req.user.phone ? ` · Tel: ${req.user.phone}` : ""}) ·
                    Trimisă la {formatDateTime(req.created_at)}
                  </p>
                </div>

                <div className="admin-actions">
                  <span
                    className={`admin-badge admin-badge--${req.status}`}
                  >
                    {STATUS_LABELS[req.status]}
                  </span>
                  {req.status === "pending" && (
                    <>
                      <button
                        type="button"
                        className="admin-btn admin-btn--primary admin-btn--sm"
                        disabled={busyId === req.id}
                        onClick={() => handleReview(req, "approved")}
                      >
                        Aprobă
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--danger admin-btn--sm"
                        disabled={busyId === req.id}
                        onClick={() => handleReview(req, "rejected")}
                      >
                        Respinge
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="admin-btn admin-btn--outline admin-btn--sm"
                    disabled={busyId === req.id}
                    onClick={() => handleDeleteRequest(req)}
                  >
                    Șterge
                  </button>
                </div>
              </div>

              {req.message && (
                <p className="admin-row-card__body">{req.message}</p>
              )}

              {req.visits.length > 0 && (
                <div className="admin-visits">
                  {req.visits.map((visit) => (
                    <div key={visit.id} className="admin-visit-row">
                      <span>
                        Vizită solicitată:{" "}
                        <strong>{formatDateTime(visit.scheduled_at)}</strong>{" "}
                        <span
                          className={`admin-badge admin-badge--${visit.status}`}
                        >
                          {VISIT_LABELS[visit.status]}
                        </span>
                      </span>
                      {visit.status === "pending" && (
                        <div className="admin-actions">
                          <button
                            type="button"
                            className="admin-btn admin-btn--primary admin-btn--sm"
                            onClick={() =>
                              handleVisitStatus(visit.id, "approved")
                            }
                          >
                            Aprobă vizita
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn--danger admin-btn--sm"
                            onClick={() =>
                              handleVisitStatus(visit.id, "rejected")
                            }
                          >
                            Respinge vizita
                          </button>
                        </div>
                      )}
                      {(visit.status === "approved" ||
                        visit.status === "scheduled") && (
                        <div className="admin-actions">
                          <button
                            type="button"
                            className="admin-btn admin-btn--outline admin-btn--sm"
                            onClick={() =>
                              handleVisitStatus(visit.id, "completed")
                            }
                          >
                            Finalizează
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn--danger admin-btn--sm"
                            onClick={() =>
                              handleVisitStatus(visit.id, "cancelled")
                            }
                          >
                            Anulează
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
