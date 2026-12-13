import axios from "axios";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  fetchMyAdoptionRequests,
  scheduleVisit,
  updateVisit,
  withdrawAdoptionRequest,
} from "../../api/adoption.api";
import { getApiErrorMessage, resolveMediaUrl } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import type { AdoptionRequest, RequestStatus, VisitStatus } from "../../types";
import "./my-requests.css";

const STATUS_LABELS: Record<RequestStatus, string> = {
  pending: "În așteptare",
  approved: "Aprobată",
  rejected: "Respinsă",
};

const VISIT_LABELS: Record<VisitStatus, string> = {
  pending: "În așteptare aprobare",
  approved: "Aprobată",
  rejected: "Respinsă",
  scheduled: "Programată",
  completed: "Finalizată",
  cancelled: "Anulată",
};

const ACTIVE_VISIT_STATUSES: VisitStatus[] = [
  "pending",
  "approved",
  "scheduled",
];

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("ro-RO", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function dogTitle(req: AdoptionRequest): string {
  if (req.dog.box_number) {
    return /^boxa\b/i.test(req.dog.box_number)
      ? req.dog.box_number
      : `Boxa ${req.dog.box_number}`;
  }
  return req.dog.name || `Câine #${req.dog.id}`;
}

export function MyRequestsPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<AdoptionRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [visitDateByReq, setVisitDateByReq] = useState<Record<number, string>>(
    {}
  );
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    fetchMyAdoptionRequests()
      .then((list) => {
        if (!active) return;
        setRequests(list);
        setError(null);
        setLoaded(true);
      })
      .catch((err) => {
        if (!active || axios.isCancel(err)) return;
        setError(
          getApiErrorMessage(
            err,
            "Nu s-au putut încărca cererile tale de adopție."
          )
        );
        setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [user, reloadKey]);

  async function handleWithdraw(req: AdoptionRequest) {
    if (
      !window.confirm(
        `Ești sigur că vrei să retragi cererea de adopție pentru ${dogTitle(req)}?`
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
      setNotice(`Cererea pentru ${dogTitle(req)} a fost retrasă.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Nu s-a putut retrage cererea."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleBookVisit(
    e: FormEvent<HTMLFormElement>,
    req: AdoptionRequest
  ) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const raw = visitDateByReq[req.id] || "";
    if (!raw) {
      setError("Te rog selectează data și ora dorite pentru vizită.");
      return;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      setError("Data și ora introduse nu sunt valide.");
      return;
    }
    if (parsed.getTime() <= Date.now()) {
      setError("Data și ora vizitei trebuie să fie în viitor.");
      return;
    }

    setBusyId(req.id);
    try {
      await scheduleVisit(req.id, parsed.toISOString());
      setNotice(
        `Solicitarea de vizită pentru ${dogTitle(req)} a fost trimisă spre confirmare!`
      );
      setVisitDateByReq((prev) => ({ ...prev, [req.id]: "" }));
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Nu s-a putut trimite programarea."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelVisit(visitId: number) {
    if (!window.confirm("Anulezi această solicitare de vizită?")) return;
    setError(null);
    setNotice(null);
    try {
      await updateVisit(visitId, { status: "cancelled" });
      setNotice("Vizita a fost anulată.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Nu s-a putut anula vizita."));
    }
  }

  if (!user) {
    return (
      <section className="myreq-page">
        <header className="myreq-header">
          <span className="myreq-kicker">Contul meu · CGCFS Cluj-Napoca</span>
          <h1 className="myreq-title">Cererile mele de adopție</h1>
        </header>
        <p className="myreq-empty">
          Te rog <Link to="/login">autentifică-te (Login)</Link> pentru a vedea
          statusul cererilor tale de adopție.
        </p>
      </section>
    );
  }

  const approvedCount = requests.filter((r) => r.status === "approved").length;

  return (
    <section className="myreq-page">
      <header className="myreq-header">
        <div>
          <span className="myreq-kicker">Contul meu · CGCFS Cluj-Napoca</span>
          <h1 className="myreq-title">Cererile mele de adopție</h1>
          <p className="myreq-subtitle">
            Urmărește statusul cererilor și al vizitelor tale la adăpostul de pe
            Str. Bobâlnei, nr. 65.
          </p>
        </div>

        <Link to="/caini" className="myreq-cta">
          Vezi câinii disponibili →
        </Link>
      </header>

      {approvedCount > 0 && (
        <div className="myreq-banner myreq-banner--approved" role="status">
          <strong>Vești bune!</strong> Ai{" "}
          {approvedCount === 1
            ? "o cerere de adopție aprobată"
            : `${approvedCount} cereri de adopție aprobate`}
          . Poți veni oricând în timpul programului în termen de{" "}
          <strong>7 zile</strong> sau poți solicita o programare de vizită mai
          jos (consultă actele necesare în{" "}
          <Link to="/legislatie">Legislație</Link>).
        </div>
      )}

      {error && (
        <p className="myreq-banner myreq-banner--error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="myreq-banner myreq-banner--success" role="status">
          {notice}
        </p>
      )}

      {!loaded ? (
        <p className="myreq-empty">Se încarcă cererile tale...</p>
      ) : requests.length === 0 ? (
        <div className="myreq-empty-card">
          <p>Nu ai trimis încă nicio cerere de adopție.</p>
          <Link to="/caini" className="myreq-cta">
            Explorează câinii din adăpost
          </Link>
        </div>
      ) : (
        <div className="myreq-list">
          {requests.map((req) => {
            const title = dogTitle(req);
            const thumb = resolveMediaUrl(
              req.dog.primary_gif?.url || req.dog.primary_image?.url
            );
            const hasActiveVisit = req.visits.some((v) =>
              ACTIVE_VISIT_STATUSES.includes(v.status)
            );
            const canBookVisit =
              (req.status === "pending" || req.status === "approved") &&
              !hasActiveVisit;

            return (
              <article key={req.id} className="myreq-card">
                <div className="myreq-card__main">
                  <Link
                    to={`/caini?dog=${req.dog.id}`}
                    className="myreq-card__thumb"
                    aria-label={`Vezi profilul pentru ${title}`}
                  >
                    {thumb ? (
                      <img src={thumb} alt={title} />
                    ) : (
                      <span>{title}</span>
                    )}
                  </Link>

                  <div className="myreq-card__info">
                    <div className="myreq-card__top">
                      <div>
                        <h2 className="myreq-card__title">
                          <Link to={`/caini?dog=${req.dog.id}`}>{title}</Link>
                          {req.dog.name ? ` · ${req.dog.name}` : ""}
                        </h2>
                        <p className="myreq-card__meta">
                          {req.dog.breed} · Cerere trimisă la{" "}
                          {formatDateTime(req.created_at)}
                        </p>
                      </div>

                      <span
                        className={`myreq-badge myreq-badge--${req.status}`}
                      >
                        {STATUS_LABELS[req.status]}
                      </span>
                    </div>

                    {req.status === "approved" && (
                      <p className="myreq-status-note myreq-status-note--approved">
                        Cererea ta a fost aprobată! Câinele este rezervat pentru
                        tine.
                        {req.reservation_expires_at ? (
                          <>
                            {" "}
                            Rezervarea expiră automat pe{" "}
                            <strong>
                              {formatDateTime(req.reservation_expires_at)}
                            </strong>{" "}
                            dacă nu vii la adăpost și nu ai o vizită programată.
                          </>
                        ) : (
                          <>
                            {" "}
                            Rezervarea rămâne activă datorită programării de
                            vizită.
                          </>
                        )}
                      </p>
                    )}
                    {req.status === "pending" && (
                      <p className="myreq-status-note">
                        Cererea este în curs de verificare de către echipa
                        adăpostului.
                      </p>
                    )}
                    {req.status === "rejected" && (
                      <p className="myreq-status-note myreq-status-note--rejected">
                        Cererea nu a fost aprobată sau rezervarea de 7 zile a
                        expirat. Poți explora alți câini disponibili în adăpost.
                      </p>
                    )}

                    {req.message && (
                      <p className="myreq-card__message">
                        <strong>Mesajul tău:</strong> {req.message}
                      </p>
                    )}

                    {req.status === "pending" && (
                      <div className="myreq-card__actions">
                        <button
                          type="button"
                          className="myreq-btn myreq-btn--danger"
                          disabled={busyId === req.id}
                          onClick={() => handleWithdraw(req)}
                        >
                          Retrage cererea
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {(req.status === "pending" || req.status === "approved") && (
                  <div className="myreq-visits">
                    <h3 className="myreq-visits__title">Vizite la adăpost</h3>
                    <p className="myreq-status-note">
                      Poți veni oricând în timpul programului cu publicul pe{" "}
                      <strong>Str. Bobâlnei, nr. 65, Cluj-Napoca</strong>{" "}
                      (Luni–Marți 07:00–15:00 · Miercuri 07:00–17:00 · Joi–Vineri
                      07:00–15:00 · Sâmbătă–Duminică 09:00–11:00) sau sună la{" "}
                      <a href="tel:+40264415788">+0264 415788</a> pentru
                      informații. Rezervarea expiră în <strong>7 zile</strong>{" "}
                      dacă nu vii și nu ai o vizită programată.
                    </p>

                    {req.visits.map((visit) => (
                      <div key={visit.id} className="myreq-visit-row">
                        <span>
                          <strong>{formatDateTime(visit.scheduled_at)}</strong>{" "}
                          <span
                            className={`myreq-badge myreq-badge--${visit.status}`}
                          >
                            {VISIT_LABELS[visit.status]}
                          </span>
                        </span>
                        {ACTIVE_VISIT_STATUSES.includes(visit.status) && (
                          <button
                            type="button"
                            className="myreq-btn myreq-btn--danger"
                            onClick={() => handleCancelVisit(visit.id)}
                          >
                            Anulează vizita
                          </button>
                        )}
                      </div>
                    ))}

                    {canBookVisit && (
                      <form
                        className="myreq-visit-form"
                        onSubmit={(e) => handleBookVisit(e, req)}
                        noValidate
                      >
                        <label htmlFor={`visit-${req.id}`}>
                          Sau solicită o programare de vizită (va fi confirmată
                          de adăpost):
                        </label>
                        <div className="myreq-visit-form__row">
                          <input
                            id={`visit-${req.id}`}
                            type="datetime-local"
                            value={visitDateByReq[req.id] || ""}
                            onChange={(e) =>
                              setVisitDateByReq((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="submit"
                            className="myreq-btn myreq-btn--primary"
                            disabled={busyId === req.id}
                          >
                            Solicită vizită
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default MyRequestsPage;
