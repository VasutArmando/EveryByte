import axios from "axios";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { getApiErrorMessage } from "../../api/axios";
import {
  createEvent,
  deleteEvent,
  fetchEvents,
  updateEvent,
} from "../../api/events.api";
import type { ShelterEvent } from "../../types";

interface EventFormState {
  title: string;
  starts_at_local: string;
  date_label: string;
  tag: string;
  location: string;
  description: string;
  contact: string;
}

const EMPTY_EVENT: EventFormState = {
  title: "",
  starts_at_local: "",
  date_label: "",
  tag: "",
  location: "Cluj-Napoca",
  description: "",
  contact: "",
};

function toLocalDatetimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminEventsPage() {
  const [events, setEvents] = useState<ShelterEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_EVENT);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetchEvents({ limit: 100 }, controller.signal)
      .then((res) => {
        setEvents(res.items);
        setError(null);
        setLoaded(true);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setError(
          getApiErrorMessage(err, "Nu s-au putut încărca evenimentele.")
        );
        setLoaded(true);
      });

    return () => controller.abort();
  }, [reloadKey]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_EVENT);
    setFormOpen(true);
    setError(null);
    setNotice(null);
  }

  function openEdit(ev: ShelterEvent) {
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      starts_at_local: toLocalDatetimeInput(ev.starts_at),
      date_label: ev.date_label ?? "",
      tag: ev.tag ?? "",
      location: ev.location ?? "",
      description: ev.description ?? "",
      contact: ev.contact ?? "",
    });
    setFormOpen(true);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsedDate = new Date(form.starts_at_local);
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Te rog selectează o dată și oră valide.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      starts_at: parsedDate.toISOString(),
      date_label: form.date_label.trim() || null,
      tag: form.tag.trim() || null,
      location: form.location.trim() || null,
      description: form.description.trim() || null,
      contact: form.contact.trim() || null,
    };

    setSaving(true);
    try {
      if (editingId === null) {
        await createEvent(payload);
        setNotice("Evenimentul a fost publicat.");
      } else {
        await updateEvent(editingId, payload);
        setNotice("Evenimentul a fost actualizat.");
      }
      setFormOpen(false);
      setEditingId(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Salvarea evenimentului a eșuat."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(ev: ShelterEvent) {
    if (!window.confirm(`Ștergi evenimentul „${ev.title}”?`)) return;
    setError(null);
    setNotice(null);
    try {
      await deleteEvent(ev.id);
      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      setNotice("Evenimentul a fost șters.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Ștergerea evenimentului a eșuat."));
    }
  }

  return (
    <section>
      <header className="admin-head">
        <div>
          <span className="admin-kicker">Anunțuri publice</span>
          <h1 className="admin-title">Evenimente &amp; Campanii</h1>
          <p className="admin-subtitle">
            Gestionează evenimentele și campaniile afișate pe pagina principală.
          </p>
        </div>

        <button
          type="button"
          className="admin-btn admin-btn--primary"
          onClick={openCreate}
        >
          + Adaugă eveniment
        </button>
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

      {formOpen && (
        <div className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">
              {editingId === null
                ? "Adaugă eveniment / campanie"
                : "Editează eveniment"}
            </h2>
            <button
              type="button"
              className="admin-btn admin-btn--outline admin-btn--sm"
              onClick={() => setFormOpen(false)}
            >
              Închide
            </button>
          </div>

          <form className="admin-form" onSubmit={handleSubmit}>
            <div className="admin-form-grid admin-form-grid--2">
              <div className="admin-field admin-field--full">
                <label htmlFor="ev-title">Titlu *</label>
                <input
                  id="ev-title"
                  required
                  maxLength={200}
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="Ex: Adoptă un prieten pe viață!"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="ev-starts">Data și ora *</label>
                <input
                  id="ev-starts"
                  type="datetime-local"
                  required
                  value={form.starts_at_local}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      starts_at_local: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="admin-field">
                <label htmlFor="ev-label">Etichetă dată (opțional)</label>
                <input
                  id="ev-label"
                  maxLength={40}
                  value={form.date_label}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, date_label: e.target.value }))
                  }
                  placeholder="Ex: 2026 sau 2026-05-02"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="ev-tag">Etichetă / Categorie</label>
                <input
                  id="ev-tag"
                  maxLength={80}
                  value={form.tag}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, tag: e.target.value }))
                  }
                  placeholder="Ex: Campanie activă, Proiect de adopție"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="ev-location">Locație</label>
                <input
                  id="ev-location"
                  maxLength={150}
                  value={form.location}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, location: e.target.value }))
                  }
                  placeholder="Ex: Cluj-Napoca · Str. Bobâlnei, nr. 65"
                />
              </div>

              <div className="admin-field admin-field--full">
                <label htmlFor="ev-desc">Descriere</label>
                <textarea
                  id="ev-desc"
                  rows={5}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Detaliile evenimentului (separă paragrafele cu un rând gol)..."
                />
              </div>

              <div className="admin-field admin-field--full">
                <label htmlFor="ev-contact">Contact (opțional)</label>
                <input
                  id="ev-contact"
                  maxLength={250}
                  value={form.contact}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, contact: e.target.value }))
                  }
                  placeholder="Ex: Sesizări: +40 724 ... · email@..."
                />
              </div>
            </div>

            <div className="admin-form-footer">
              <button
                type="submit"
                className="admin-btn admin-btn--primary"
                disabled={saving}
              >
                {saving ? "Se salvează..." : "Salvează evenimentul"}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--outline"
                onClick={() => setFormOpen(false)}
              >
                Anulează
              </button>
            </div>
          </form>
        </div>
      )}

      {!loaded ? (
        <p className="admin-empty">Se încarcă evenimentele...</p>
      ) : events.length === 0 ? (
        <p className="admin-empty">Nu există evenimente publicate.</p>
      ) : (
        <div className="admin-stack">
          {events.map((ev) => (
            <article key={ev.id} className="admin-row-card">
              <div className="admin-row-card__top">
                <div>
                  <h2 className="admin-row-card__title">{ev.title}</h2>
                  <p className="admin-row-card__meta">
                    {ev.date_label || ev.starts_at.slice(0, 10)}
                    {ev.tag ? ` · ${ev.tag}` : ""}
                    {ev.location ? ` · ${ev.location}` : ""}
                  </p>
                </div>
                <div className="admin-actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn--outline admin-btn--sm"
                    onClick={() => openEdit(ev)}
                  >
                    Editează
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--danger admin-btn--sm"
                    onClick={() => handleDelete(ev)}
                  >
                    Șterge
                  </button>
                </div>
              </div>
              {ev.description && (
                <p className="admin-row-card__body">{ev.description}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
