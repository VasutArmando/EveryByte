import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { getApiErrorMessage } from "../../api/axios";
import { fetchDogs } from "../../api/dogs.api";
import {
  createStory,
  deleteStory,
  fetchStories,
  updateStory,
} from "../../api/stories.api";
import type { DogSummary, SuccessStory } from "../../types";

interface StoryFormState {
  dog_id: string;
  title: string;
  body: string;
  published: boolean;
}

const EMPTY_STORY: StoryFormState = {
  dog_id: "",
  title: "",
  body: "",
  published: true,
};

function dogLabel(dog: DogSummary): string {
  const box = dog.box_number
    ? /^boxa\b/i.test(dog.box_number)
      ? dog.box_number
      : `Boxa ${dog.box_number}`
    : null;
  const name = dog.name ? `${dog.name}` : null;
  const statusRo =
    dog.status === "adopted"
      ? "Adoptat"
      : dog.status === "reserved"
        ? "Rezervat"
        : "Disponibil";
  return `${[box, name].filter(Boolean).join(" · ") || `Câine #${dog.id}`} (${dog.breed} · ${statusRo})`;
}

export function AdminStoriesPage() {
  const [stories, setStories] = useState<SuccessStory[]>([]);
  const [dogs, setDogs] = useState<DogSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<StoryFormState>(EMPTY_STORY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      fetchStories(true, controller.signal),
      fetchDogs(
        { status: ["adopted", "reserved", "available"], limit: 100 },
        controller.signal
      ),
    ])
      .then(([storyRes, dogRes]) => {
        setStories(storyRes.items);
        // Put adopted dogs first in the dropdown
        const sortedDogs = [...dogRes.items].sort(
          (a, b) =>
            Number(b.status === "adopted") - Number(a.status === "adopted")
        );
        setDogs(sortedDogs);
        setError(null);
        setLoaded(true);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setError(
          getApiErrorMessage(err, "Nu s-au putut încărca poveștile de succes.")
        );
        setLoaded(true);
      });

    return () => controller.abort();
  }, [reloadKey]);

  const availableDogsForNewStory = useMemo(() => {
    const usedIds = new Set(stories.map((s) => s.dog_id));
    return dogs.filter((d) => !usedIds.has(d.id));
  }, [dogs, stories]);

  function openCreate() {
    setEditingId(null);
    setForm({
      ...EMPTY_STORY,
      dog_id: availableDogsForNewStory[0]
        ? String(availableDogsForNewStory[0].id)
        : "",
    });
    setFormOpen(true);
    setError(null);
    setNotice(null);
  }

  function openEdit(story: SuccessStory) {
    setEditingId(story.id);
    setForm({
      dog_id: String(story.dog_id),
      title: story.title,
      body: story.body,
      published: story.published,
    });
    setFormOpen(true);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (editingId === null && !form.dog_id) {
      setError("Te rog selectează un câine pentru această poveste.");
      return;
    }
    if (!form.title.trim()) {
      setError("Te rog introdu un titlu.");
      return;
    }
    if (!form.body.trim()) {
      setError("Te rog scrie textul poveștii.");
      return;
    }

    setSaving(true);
    try {
      if (editingId === null) {
        await createStory({
          dog_id: Number(form.dog_id),
          title: form.title.trim(),
          body: form.body.trim(),
          published: form.published,
        });
        setNotice("Povestea de succes a fost adăugată.");
      } else {
        await updateStory(editingId, {
          title: form.title.trim(),
          body: form.body.trim(),
          published: form.published,
        });
        setNotice("Povestea de succes a fost actualizată.");
      }
      setFormOpen(false);
      setEditingId(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Salvarea poveștii a eșuat."));
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(story: SuccessStory) {
    setError(null);
    setNotice(null);
    try {
      await updateStory(story.id, { published: !story.published });
      setNotice(
        !story.published
          ? "Povestea a fost publicată pe prima pagină."
          : "Povestea a fost ascunsă (ciornă)."
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Actualizarea statusului a eșuat."));
    }
  }

  async function handleDelete(story: SuccessStory) {
    if (!window.confirm(`Ștergi povestea „${story.title}”?`)) return;
    setError(null);
    setNotice(null);
    try {
      await deleteStory(story.id);
      setStories((prev) => prev.filter((item) => item.id !== story.id));
      setNotice("Povestea de succes a fost ștearsă.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Ștergerea poveștii a eșuat."));
    }
  }

  return (
    <section>
      <header className="admin-head">
        <div>
          <span className="admin-kicker">Câini adoptați</span>
          <h1 className="admin-title">Povești de succes</h1>
          <p className="admin-subtitle">
            Adaugă, editează sau publică poveștile câinilor adoptați afișate pe
            pagina principală.
          </p>
        </div>

        <button
          type="button"
          className="admin-btn admin-btn--primary"
          onClick={openCreate}
        >
          + Adaugă poveste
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
                ? "Adaugă poveste de succes"
                : "Editează povestea de succes"}
            </h2>
            <button
              type="button"
              className="admin-btn admin-btn--outline admin-btn--sm"
              onClick={() => setFormOpen(false)}
            >
              Închide
            </button>
          </div>

          <form className="admin-form" onSubmit={handleSubmit} noValidate>
            <div className="admin-form-grid admin-form-grid--2">
              {editingId === null && (
                <div className="admin-field admin-field--full">
                  <label htmlFor="story-dog">Câine *</label>
                  <select
                    id="story-dog"
                    value={form.dog_id}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, dog_id: e.target.value }))
                    }
                  >
                    {availableDogsForNewStory.length === 0 ? (
                      <option value="">
                        Toți câinii au deja o poveste asociată
                      </option>
                    ) : (
                      availableDogsForNewStory.map((d) => (
                        <option key={d.id} value={d.id}>
                          {dogLabel(d)}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div className="admin-field admin-field--full">
                <label htmlFor="story-title">Titlu *</label>
                <input
                  id="story-title"
                  maxLength={150}
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="Ex: Bruno și-a găsit familia!"
                />
              </div>

              <div className="admin-field admin-field--full">
                <label htmlFor="story-body">Poveste *</label>
                <textarea
                  id="story-body"
                  rows={5}
                  maxLength={5000}
                  value={form.body}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, body: e.target.value }))
                  }
                  placeholder="Cum s-a acomodat în noua familie..."
                />
              </div>

              <div className="admin-field admin-field--full">
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    style={{ width: "auto" }}
                    checked={form.published}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        published: e.target.checked,
                      }))
                    }
                  />
                  Publică imediat pe pagina principală
                </label>
              </div>
            </div>

            <div className="admin-form-footer">
              <button
                type="submit"
                className="admin-btn admin-btn--primary"
                disabled={saving}
              >
                {saving ? "Se salvează..." : "Salvează povestea"}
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
        <p className="admin-empty">Se încarcă poveștile...</p>
      ) : stories.length === 0 ? (
        <p className="admin-empty">Nu există povești de succes încă.</p>
      ) : (
        <div className="admin-stack">
          {stories.map((story) => (
            <article key={story.id} className="admin-row-card">
              <div className="admin-row-card__top">
                <div>
                  <h2 className="admin-row-card__title">{story.title}</h2>
                  <p className="admin-row-card__meta">
                    Câine: <strong>{dogLabel(story.dog)}</strong>
                  </p>
                </div>

                <div className="admin-actions">
                  <span
                    className={`admin-badge ${
                      story.published
                        ? "admin-badge--approved"
                        : "admin-badge--pending"
                    }`}
                  >
                    {story.published ? "Publicată" : "Ciornă"}
                  </span>
                  <button
                    type="button"
                    className="admin-btn admin-btn--outline admin-btn--sm"
                    onClick={() => handleTogglePublish(story)}
                  >
                    {story.published ? "Ascunde" : "Publică"}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--outline admin-btn--sm"
                    onClick={() => openEdit(story)}
                  >
                    Editează
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--danger admin-btn--sm"
                    onClick={() => handleDelete(story)}
                  >
                    Șterge
                  </button>
                </div>
              </div>
              <p className="admin-row-card__body">{story.body}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
