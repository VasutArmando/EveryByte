import axios from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { getApiErrorMessage, resolveMediaUrl } from "../../api/axios";
import {
  createDog,
  createDogMedicalRecord,
  deleteDog,
  deleteDogMedia,
  deleteDogMedicalRecord,
  fetchDogById,
  fetchDogMedicalRecords,
  fetchDogs,
  generateDogSocialCaption,
  updateDog,
  uploadDogMedia,
} from "../../api/dogs.api";
import { renderSocialPosterDataUrl } from "./socialPoster";
import type {
  AgeGroup,
  BarkingLevel,
  CanStayAlone,
  CoatType,
  Compatibility,
  Dog,
  DogCreatePayload,
  DogSize,
  DogStatus,
  DogSummary,
  EnergyLevel,
  MedicalRecord,
  Sex,
  SheddingLevel,
  Temperament,
  Trainability,
  YardRequirement,
} from "../../types";

type TriBool = "" | "true" | "false";

interface DogFormState {
  box_number: string;
  name: string;
  breed: string;
  age_group: AgeGroup;
  approx_birth_date: string;
  size: DogSize;
  sex: Sex;
  status: DogStatus;
  identification_number: string;
  intake_date: string;
  capture_location: string;
  markings: string;
  description: string;
  coat_type: "" | CoatType;
  shedding_level: "" | SheddingLevel;
  medical_status: string;
  is_neutered: TriBool;
  is_microchipped: TriBool;
  is_vaccinated: TriBool;
  has_special_medical_needs: TriBool;
  temperament: "" | Temperament;
  energy_level: "" | EnergyLevel;
  trainability: "" | Trainability;
  barking_level: "" | BarkingLevel;
  leash_trained: TriBool;
  car_trained: TriBool;
  food_aggression: TriBool;
  prey_drive: TriBool;
  other_behavioral_issues: TriBool;
  compatibility: "" | Compatibility;
  can_stay_alone: "" | CanStayAlone;
  yard_requirement: "" | YardRequirement;
  can_climb_stairs: TriBool;
}

const EMPTY_FORM: DogFormState = {
  box_number: "",
  name: "",
  breed: "Metis",
  age_group: "adult",
  approx_birth_date: "",
  size: "medium",
  sex: "male",
  status: "available",
  identification_number: "",
  intake_date: "",
  capture_location: "",
  markings: "",
  description: "",
  coat_type: "",
  shedding_level: "",
  medical_status: "",
  is_neutered: "",
  is_microchipped: "",
  is_vaccinated: "",
  has_special_medical_needs: "",
  temperament: "",
  energy_level: "",
  trainability: "",
  barking_level: "",
  leash_trained: "",
  car_trained: "",
  food_aggression: "",
  prey_drive: "",
  other_behavioral_issues: "",
  compatibility: "",
  can_stay_alone: "",
  yard_requirement: "",
  can_climb_stairs: "",
};

function toTriBool(v: boolean | null): TriBool {
  if (v === true) return "true";
  if (v === false) return "false";
  return "";
}

function fromTriBool(v: TriBool): boolean | null {
  if (v === "true") return true;
  if (v === "false") return false;
  return null;
}

function cleanOpt(v: string): string | null {
  const trimmed = v.trim();
  return !trimmed || trimmed === "-" ? null : trimmed;
}

function dogToForm(dog: Dog): DogFormState {
  return {
    box_number: dog.box_number ?? "",
    name: dog.name ?? "",
    breed: dog.breed,
    age_group: dog.age_group,
    approx_birth_date: dog.approx_birth_date ?? "",
    size: dog.size,
    sex: dog.sex,
    status: dog.status,
    identification_number: dog.identification_number ?? "",
    intake_date: dog.intake_date ?? "",
    capture_location: dog.capture_location ?? "",
    markings: dog.markings ?? "",
    description: dog.description ?? "",
    coat_type: dog.coat_type ?? "",
    shedding_level: dog.shedding_level ?? "",
    medical_status: dog.medical_status ?? "",
    is_neutered: toTriBool(dog.is_neutered),
    is_microchipped: toTriBool(dog.is_microchipped),
    is_vaccinated: toTriBool(dog.is_vaccinated),
    has_special_medical_needs: toTriBool(dog.has_special_medical_needs),
    temperament: dog.temperament ?? "",
    energy_level: dog.energy_level ?? "",
    trainability: dog.trainability ?? "",
    barking_level: dog.barking_level ?? "",
    leash_trained: toTriBool(dog.leash_trained),
    car_trained: toTriBool(dog.car_trained),
    food_aggression: toTriBool(dog.food_aggression),
    prey_drive: toTriBool(dog.prey_drive),
    other_behavioral_issues: toTriBool(dog.other_behavioral_issues),
    compatibility: dog.compatibility ?? "",
    can_stay_alone: dog.can_stay_alone ?? "",
    yard_requirement: dog.yard_requirement ?? "",
    can_climb_stairs: toTriBool(dog.can_climb_stairs),
  };
}

function formToPayload(f: DogFormState): DogCreatePayload {
  return {
    name: cleanOpt(f.name),
    breed: f.breed.trim(),
    age_group: f.age_group,
    approx_birth_date: cleanOpt(f.approx_birth_date),
    size: f.size,
    sex: f.sex,
    coat_type: f.coat_type || null,
    shedding_level: f.shedding_level || null,
    markings: cleanOpt(f.markings),
    description: cleanOpt(f.description),
    identification_number: cleanOpt(f.identification_number),
    box_number: cleanOpt(f.box_number),
    intake_date: cleanOpt(f.intake_date),
    capture_location: cleanOpt(f.capture_location),
    is_neutered: fromTriBool(f.is_neutered),
    is_microchipped: fromTriBool(f.is_microchipped),
    is_vaccinated: fromTriBool(f.is_vaccinated),
    has_special_medical_needs: fromTriBool(f.has_special_medical_needs),
    medical_status: cleanOpt(f.medical_status),
    temperament: f.temperament || null,
    energy_level: f.energy_level || null,
    trainability: f.trainability || null,
    barking_level: f.barking_level || null,
    leash_trained: fromTriBool(f.leash_trained),
    car_trained: fromTriBool(f.car_trained),
    food_aggression: fromTriBool(f.food_aggression),
    prey_drive: fromTriBool(f.prey_drive),
    other_behavioral_issues: fromTriBool(f.other_behavioral_issues),
    compatibility: f.compatibility || null,
    can_stay_alone: f.can_stay_alone || null,
    yard_requirement: f.yard_requirement || null,
    can_climb_stairs: fromTriBool(f.can_climb_stairs),
  };
}

function dogTitle(dog: {
  id: number;
  box_number: string | null;
  name: string | null;
}): string {
  if (dog.box_number) {
    return /^boxa\b/i.test(dog.box_number)
      ? dog.box_number
      : `Boxa ${dog.box_number}`;
  }
  return dog.name || `Câine #${dog.id}`;
}

export function DashboardPage() {
  const [dogs, setDogs] = useState<DogSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | DogStatus>("");

  // Add / Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<DogFormState>(EMPTY_FORM);
  const [initialFiles, setInitialFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  // Media manager state
  const [mediaDog, setMediaDog] = useState<Dog | null>(null);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  // Social media poster & AI caption state
  const [posterDog, setPosterDog] = useState<Dog | null>(null);
  const [posterDataUrl, setPosterDataUrl] = useState<string | null>(null);
  const [posterCaption, setPosterCaption] = useState("");
  const [posterSource, setPosterSource] = useState<"ai" | "template" | null>(
    null
  );
  const [posterLoading, setPosterLoading] = useState(false);
  const [captionLoading, setCaptionLoading] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);

  // Medical history state
  const [medDog, setMedDog] = useState<DogSummary | null>(null);
  const [medRecords, setMedRecords] = useState<MedicalRecord[]>([]);
  const [medLoading, setMedLoading] = useState(false);
  const [medDate, setMedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [medType, setMedType] = useState("Vaccinare");
  const [medNotes, setMedNotes] = useState("");
  const [medSaving, setMedSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetchDogs(
      {
        status: ["available", "reserved", "adopted"],
        limit: 100,
        sort: "newest",
      },
      controller.signal
    )
      .then((res) => {
        setDogs(res.items);
        setError(null);
        setLoaded(true);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setError(
          getApiErrorMessage(err, "Nu s-a putut încărca lista de câini.")
        );
        setLoaded(true);
      });

    return () => controller.abort();
  }, [reloadKey]);

  const counts = useMemo(() => {
    let available = 0;
    let reserved = 0;
    let adopted = 0;
    for (const d of dogs) {
      if (d.status === "available") available += 1;
      else if (d.status === "reserved") reserved += 1;
      else if (d.status === "adopted") adopted += 1;
    }
    return { total: dogs.length, available, reserved, adopted };
  }, [dogs]);

  const filteredDogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dogs.filter((d) => {
      if (statusFilter && d.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        d.box_number,
        d.name,
        d.breed,
        d.identification_number,
        d.capture_location,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [dogs, query, statusFilter]);

  function openCreateForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setInitialFiles([]);
    setFormOpen(true);
    setMediaDog(null);
    setError(null);
    setNotice(null);
  }

  async function openEditForm(dogId: number) {
    setError(null);
    setNotice(null);
    setMediaDog(null);
    try {
      const full = await fetchDogById(dogId);
      setEditingId(full.id);
      setForm(dogToForm(full));
      setInitialFiles([]);
      setFormOpen(true);
    } catch (err) {
      setError(getApiErrorMessage(err, "Nu s-a putut încărca fișa câinelui."));
    }
  }

  async function openMediaManager(dogId: number) {
    setError(null);
    setNotice(null);
    setFormOpen(false);
    setPosterDog(null);
    setMediaLoading(true);
    try {
      const full = await fetchDogById(dogId);
      setMediaDog(full);
    } catch (err) {
      setError(getApiErrorMessage(err, "Nu s-au putut încărca fișierele media."));
    } finally {
      setMediaLoading(false);
    }
  }

  async function openSocialPoster(dogId: number) {
    setError(null);
    setNotice(null);
    setFormOpen(false);
    setMediaDog(null);
    setPosterLoading(true);
    setPosterDataUrl(null);
    setPosterCaption("");
    setPosterSource(null);
    setCopiedCaption(false);
    try {
      const full = await fetchDogById(dogId);
      setPosterDog(full);
      const [dataUrl, cap] = await Promise.all([
        renderSocialPosterDataUrl(full),
        generateDogSocialCaption(full.id),
      ]);
      setPosterDataUrl(dataUrl);
      setPosterCaption(cap.caption);
      setPosterSource(cap.source);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Nu s-a putut genera materialul social media.")
      );
    } finally {
      setPosterLoading(false);
    }
  }

  async function handleRegenerateCaption() {
    if (!posterDog) return;
    setCaptionLoading(true);
    setCopiedCaption(false);
    try {
      const cap = await generateDogSocialCaption(posterDog.id);
      setPosterCaption(cap.caption);
      setPosterSource(cap.source);
    } catch (err) {
      setError(getApiErrorMessage(err, "Nu s-a putut regenera textul."));
    } finally {
      setCaptionLoading(false);
    }
  }

  function handleDownloadPoster() {
    if (!posterDataUrl || !posterDog) return;
    const link = document.createElement("a");
    const slug = (posterDog.box_number || posterDog.name || `caine-${posterDog.id}`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    link.download = `poster-${slug}.png`;
    link.href = posterDataUrl;
    link.click();
  }

  async function handleCopyCaption() {
    if (!posterCaption) return;
    try {
      await navigator.clipboard.writeText(posterCaption);
      setCopiedCaption(true);
    } catch {
      setError("Nu s-a putut copia textul în clipboard.");
    }
  }

  async function openMedicalHistory(dog: DogSummary) {
    setError(null);
    setNotice(null);
    setFormOpen(false);
    setMediaDog(null);
    setPosterDog(null);
    setMedDog(dog);
    setMedLoading(true);
    try {
      const list = await fetchDogMedicalRecords(dog.id);
      setMedRecords(list);
    } catch (err) {
      setError(getApiErrorMessage(err, "Nu s-a putut încărca istoricul medical."));
    } finally {
      setMedLoading(false);
    }
  }

  async function handleAddMedicalRecord(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!medDog) return;
    if (!medDate) {
      setError("Te rog selectează data procedurii medicale.");
      return;
    }
    setError(null);
    setNotice(null);
    setMedSaving(true);
    try {
      const created = await createDogMedicalRecord(medDog.id, {
        record_date: medDate,
        type: medType,
        notes: medNotes.trim() || null,
      });
      setMedRecords((prev) => [created, ...prev]);
      setMedNotes("");
      setNotice("Înregistrarea medicală a fost adăugată.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Salvarea înregistrării medicale a eșuat."));
    } finally {
      setMedSaving(false);
    }
  }

  async function handleDeleteMedicalRecord(recordId: number) {
    if (!medDog) return;
    if (!window.confirm("Ștergi această înregistrare medicală?")) return;
    setError(null);
    setNotice(null);
    try {
      await deleteDogMedicalRecord(medDog.id, recordId);
      setMedRecords((prev) => prev.filter((r) => r.id !== recordId));
      setNotice("Înregistrarea medicală a fost ștearsă.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Ștergerea înregistrării a eșuat."));
    }
  }

  async function handleSaveDog(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const payload = formToPayload(form);
      if (editingId === null) {
        const created = await createDog(payload);
        if (initialFiles.length > 0) {
          await uploadDogMedia(created.id, initialFiles);
        }
        setNotice(`Câinele ${dogTitle(created)} a fost adăugat.`);
      } else {
        const updated = await updateDog(editingId, {
          ...payload,
          status: form.status,
        });
        setNotice(`Fișa pentru ${dogTitle(updated)} a fost actualizată.`);
      }
      setFormOpen(false);
      setEditingId(null);
      setInitialFiles([]);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Salvarea câinelui a eșuat."));
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatus(dog: DogSummary, nextStatus: DogStatus) {
    setError(null);
    setNotice(null);
    try {
      await updateDog(dog.id, { status: nextStatus });
      setDogs((prev) =>
        prev.map((item) =>
          item.id === dog.id ? { ...item, status: nextStatus } : item
        )
      );
      setNotice(`Statusul pentru ${dogTitle(dog)} a fost actualizat.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Nu s-a putut schimba statusul."));
    }
  }

  async function handleDeleteDog(dog: DogSummary) {
    if (
      !window.confirm(
        `Ștergi definitiv ${dogTitle(dog)} și toate fișierele lui media?`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await deleteDog(dog.id);
      setDogs((prev) => prev.filter((item) => item.id !== dog.id));
      if (mediaDog?.id === dog.id) setMediaDog(null);
      setNotice(`${dogTitle(dog)} a fost șters.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Ștergerea câinelui a eșuat."));
    }
  }

  async function handleUploadMedia(files: FileList | null) {
    if (!mediaDog || !files || files.length === 0) return;
    setError(null);
    setNotice(null);
    setMediaUploading(true);
    try {
      await uploadDogMedia(mediaDog.id, Array.from(files));
      const refreshed = await fetchDogById(mediaDog.id);
      setMediaDog(refreshed);
      setReloadKey((k) => k + 1);
      setNotice("Fișierele media au fost încărcate.");
      if (mediaInputRef.current) mediaInputRef.current.value = "";
    } catch (err) {
      setError(getApiErrorMessage(err, "Încărcarea fișierelor a eșuat."));
    } finally {
      setMediaUploading(false);
    }
  }

  async function handleDeleteMedia(mediaId: number) {
    if (!mediaDog) return;
    if (!window.confirm("Ștergi acest fișier media?")) return;
    setError(null);
    setNotice(null);
    try {
      await deleteDogMedia(mediaDog.id, mediaId);
      const refreshed = await fetchDogById(mediaDog.id);
      setMediaDog(refreshed);
      setReloadKey((k) => k + 1);
      setNotice("Fișierul media a fost șters.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Nu s-a putut șterge fișierul media."));
    }
  }

  function updateField<K extends keyof DogFormState>(
    key: K,
    value: DogFormState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <section>
      <header className="admin-head">
        <div>
          <span className="admin-kicker">Administrare adăpost</span>
          <h1 className="admin-title">Câini &amp; Media</h1>
          <p className="admin-subtitle">
            Adaugă, modifică sau șterge câini și gestionează pozele, GIF-urile
            și sunetele lor.
          </p>
        </div>

        <button
          type="button"
          className="admin-btn admin-btn--primary"
          onClick={openCreateForm}
        >
          + Adaugă câine
        </button>
      </header>

      <div className="admin-stats">
        <div className="admin-stat">
          <span className="admin-stat__label">Total câini</span>
          <span className="admin-stat__value">{counts.total}</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Disponibili</span>
          <span className="admin-stat__value">{counts.available}</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Rezervați</span>
          <span className="admin-stat__value">{counts.reserved}</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Adoptați</span>
          <span className="admin-stat__value">{counts.adopted}</span>
        </div>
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

      {formOpen && (
        <div className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">
              {editingId === null
                ? "Formular adăugare câine"
                : `Editează fișa · ${dogTitle({
                    id: editingId,
                    box_number: form.box_number || null,
                    name: form.name || null,
                  })}`}
            </h2>
            <button
              type="button"
              className="admin-btn admin-btn--outline admin-btn--sm"
              onClick={() => setFormOpen(false)}
            >
              Închide formularul
            </button>
          </div>

          <form className="admin-form" onSubmit={handleSaveDog}>
            <fieldset className="admin-fieldset">
              <legend>1. Informații de bază &amp; evidență adăpost</legend>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="dog-box">Nr. boxă</label>
                  <input
                    id="dog-box"
                    value={form.box_number}
                    onChange={(e) => updateField("box_number", e.target.value)}
                    placeholder="Ex: B 80 (sau -)"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-name">Nume (opțional)</label>
                  <input
                    id="dog-name"
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    placeholder="Lasă gol sau - dacă nu are"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-breed">Rasă *</label>
                  <input
                    id="dog-breed"
                    required
                    value={form.breed}
                    onChange={(e) => updateField("breed", e.target.value)}
                    placeholder="Ex: Metis"
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="dog-age">Grupă de vârstă *</label>
                  <select
                    id="dog-age"
                    value={form.age_group}
                    onChange={(e) =>
                      updateField("age_group", e.target.value as AgeGroup)
                    }
                  >
                    <option value="puppy">Pui (&lt; 6 luni)</option>
                    <option value="junior">Junior (6–12 luni)</option>
                    <option value="young_adult">Tânăr (1–3 ani)</option>
                    <option value="adult">Adult (3–7 ani)</option>
                    <option value="senior">Senior (7+ ani)</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-size">Talie *</label>
                  <select
                    id="dog-size"
                    value={form.size}
                    onChange={(e) =>
                      updateField("size", e.target.value as DogSize)
                    }
                  >
                    <option value="toy">Foarte mică (&lt; 5 kg)</option>
                    <option value="small">Mică (5–10 kg)</option>
                    <option value="medium">Medie (10–25 kg)</option>
                    <option value="large">Mare (25–40 kg)</option>
                    <option value="giant">Foarte mare (&gt; 40 kg)</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-sex">Sex *</label>
                  <select
                    id="dog-sex"
                    value={form.sex}
                    onChange={(e) => updateField("sex", e.target.value as Sex)}
                  >
                    <option value="male">Mascul</option>
                    <option value="female">Femelă</option>
                  </select>
                </div>

                <div className="admin-field">
                  <label htmlFor="dog-idnum">Nr. identificare</label>
                  <input
                    id="dog-idnum"
                    value={form.identification_number}
                    onChange={(e) =>
                      updateField("identification_number", e.target.value)
                    }
                    placeholder="Ex: T 21293"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-intake">Data capturării</label>
                  <input
                    id="dog-intake"
                    type="date"
                    value={form.intake_date}
                    onChange={(e) => updateField("intake_date", e.target.value)}
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-location">Locul capturării</label>
                  <input
                    id="dog-location"
                    value={form.capture_location}
                    onChange={(e) =>
                      updateField("capture_location", e.target.value)
                    }
                    placeholder="Ex: Sopor / Cantonului"
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="dog-birth">Data nașterii aprox. (YYYY-MM)</label>
                  <input
                    id="dog-birth"
                    value={form.approx_birth_date}
                    onChange={(e) =>
                      updateField("approx_birth_date", e.target.value)
                    }
                    placeholder="Ex: 2024-05"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-coat">Tip blană</label>
                  <select
                    id="dog-coat"
                    value={form.coat_type}
                    onChange={(e) =>
                      updateField("coat_type", e.target.value as "" | CoatType)
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="short">Păr scurt</option>
                    <option value="medium">Păr mediu</option>
                    <option value="long">Păr lung</option>
                    <option value="wirehaired">Păr sârmos</option>
                    <option value="hairless_hypoallergenic">
                      Hipoalergenic / fără păr
                    </option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-shedding">Nivel năpârlire</label>
                  <select
                    id="dog-shedding"
                    value={form.shedding_level}
                    onChange={(e) =>
                      updateField(
                        "shedding_level",
                        e.target.value as "" | SheddingLevel
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="minimal">Minimă</option>
                    <option value="low">Redusă</option>
                    <option value="medium">Medie</option>
                    <option value="high">Ridicată</option>
                  </select>
                </div>

                {editingId !== null && (
                  <div className="admin-field">
                    <label htmlFor="dog-status">Status adopție</label>
                    <select
                      id="dog-status"
                      value={form.status}
                      onChange={(e) =>
                        updateField("status", e.target.value as DogStatus)
                      }
                    >
                      <option value="available">Disponibil</option>
                      <option value="reserved">Rezervat</option>
                      <option value="adopted">Adoptat</option>
                    </select>
                  </div>
                )}

                <div className="admin-field admin-field--full">
                  <label htmlFor="dog-markings">Semnalmente</label>
                  <input
                    id="dog-markings"
                    value={form.markings}
                    onChange={(e) => updateField("markings", e.target.value)}
                    placeholder="Ex: Alb cu pete negre"
                  />
                </div>
                <div className="admin-field admin-field--full">
                  <label htmlFor="dog-desc">Descriere</label>
                  <textarea
                    id="dog-desc"
                    rows={3}
                    value={form.description}
                    onChange={(e) => updateField("description", e.target.value)}
                    placeholder="Poveste, comportament observat în adăpost, nevoi speciale..."
                  />
                </div>
              </div>
            </fieldset>

            <fieldset className="admin-fieldset">
              <legend>2. Status medical</legend>
              <div className="admin-form-grid">
                <div className="admin-field admin-field--full">
                  <label htmlFor="dog-med-status">Starea medicală</label>
                  <input
                    id="dog-med-status"
                    value={form.medical_status}
                    onChange={(e) =>
                      updateField("medical_status", e.target.value)
                    }
                    placeholder="Ex: Clinic sănătos (sau -)"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-neutered">Sterilizat</label>
                  <select
                    id="dog-neutered"
                    value={form.is_neutered}
                    onChange={(e) =>
                      updateField("is_neutered", e.target.value as TriBool)
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="true">Da</option>
                    <option value="false">Nu</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-chip">Microcipat</label>
                  <select
                    id="dog-chip"
                    value={form.is_microchipped}
                    onChange={(e) =>
                      updateField("is_microchipped", e.target.value as TriBool)
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="true">Da</option>
                    <option value="false">Nu</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-vax">Vaccinat la zi</label>
                  <select
                    id="dog-vax"
                    value={form.is_vaccinated}
                    onChange={(e) =>
                      updateField("is_vaccinated", e.target.value as TriBool)
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="true">Da</option>
                    <option value="false">Nu</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-special">Nevoi medicale speciale</label>
                  <select
                    id="dog-special"
                    value={form.has_special_medical_needs}
                    onChange={(e) =>
                      updateField(
                        "has_special_medical_needs",
                        e.target.value as TriBool
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="false">Nu</option>
                    <option value="true">Da</option>
                  </select>
                </div>
              </div>
            </fieldset>

            <fieldset className="admin-fieldset">
              <legend>3. Personalitate &amp; comportament</legend>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="dog-temp">Temperament</label>
                  <select
                    id="dog-temp"
                    value={form.temperament}
                    onChange={(e) =>
                      updateField(
                        "temperament",
                        e.target.value as "" | Temperament
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="shy">Timid</option>
                    <option value="calm">Calm</option>
                    <option value="friendly">Prietenos</option>
                    <option value="playful">Jucăuș</option>
                    <option value="independent">Independent</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-energy">Nivel de energie</label>
                  <select
                    id="dog-energy"
                    value={form.energy_level}
                    onChange={(e) =>
                      updateField(
                        "energy_level",
                        e.target.value as "" | EnergyLevel
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="calm">Calm (20–30 min/zi)</option>
                    <option value="low">Scăzut (30–45 min/zi)</option>
                    <option value="moderate">Moderat (30–60 min/zi)</option>
                    <option value="energetic">Energic (60–90 min/zi)</option>
                    <option value="very_energetic">
                      Foarte energic (60–120 min/zi)
                    </option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-train">Dresaj</label>
                  <select
                    id="dog-train"
                    value={form.trainability}
                    onChange={(e) =>
                      updateField(
                        "trainability",
                        e.target.value as "" | Trainability
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="very_easy">Foarte ușor</option>
                    <option value="easy">Ușor</option>
                    <option value="moderate">Moderat</option>
                    <option value="hard">Dificil</option>
                    <option value="stubborn">Încăpățânat</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-bark">Nivel de lătrat</label>
                  <select
                    id="dog-bark"
                    value={form.barking_level}
                    onChange={(e) =>
                      updateField(
                        "barking_level",
                        e.target.value as "" | BarkingLevel
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="quiet">Liniștit</option>
                    <option value="occasional">Ocazional</option>
                    <option value="moderate">Moderat</option>
                    <option value="frequent">Frecvent</option>
                    <option value="very_vocal">Foarte vocal</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-leash">Merge în lesă</label>
                  <select
                    id="dog-leash"
                    value={form.leash_trained}
                    onChange={(e) =>
                      updateField("leash_trained", e.target.value as TriBool)
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="true">Da</option>
                    <option value="false">Nu</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-car">Obișnuit cu mașina</label>
                  <select
                    id="dog-car"
                    value={form.car_trained}
                    onChange={(e) =>
                      updateField("car_trained", e.target.value as TriBool)
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="true">Da</option>
                    <option value="false">Nu</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-food">Sensibil în jurul hranei</label>
                  <select
                    id="dog-food"
                    value={form.food_aggression}
                    onChange={(e) =>
                      updateField("food_aggression", e.target.value as TriBool)
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="false">Nu</option>
                    <option value="true">Da</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-prey">Instinct de vânătoare</label>
                  <select
                    id="dog-prey"
                    value={form.prey_drive}
                    onChange={(e) =>
                      updateField("prey_drive", e.target.value as TriBool)
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="false">Nu</option>
                    <option value="true">Da</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-other-beh">
                    Alte nevoi comportamentale
                  </label>
                  <select
                    id="dog-other-beh"
                    value={form.other_behavioral_issues}
                    onChange={(e) =>
                      updateField(
                        "other_behavioral_issues",
                        e.target.value as TriBool
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="false">Nu</option>
                    <option value="true">Da</option>
                  </select>
                </div>
              </div>
            </fieldset>

            <fieldset className="admin-fieldset">
              <legend>4. Compatibilitate &amp; locuință</legend>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="dog-compat">Compatibilitate</label>
                  <select
                    id="dog-compat"
                    value={form.compatibility}
                    onChange={(e) =>
                      updateField(
                        "compatibility",
                        e.target.value as "" | Compatibility
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="any_family">
                      Orice familie (câini, pisici, copii)
                    </option>
                    <option value="dogs_and_kids">
                      Cu câini și copii (netestat cu pisici)
                    </option>
                    <option value="dogs_only">
                      Doar cu alți câini (fără pisici / copii mici)
                    </option>
                    <option value="single_pet">Singurul animal din casă</option>
                    <option value="adults_only">Doar adulți</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-alone">Poate sta singur</label>
                  <select
                    id="dog-alone"
                    value={form.can_stay_alone}
                    onChange={(e) =>
                      updateField(
                        "can_stay_alone",
                        e.target.value as "" | CanStayAlone
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="yes_hours">Da, mai multe ore</option>
                    <option value="yes_short">Da, perioade scurte</option>
                    <option value="no_separation_anxiety">
                      Nu (anxietate de separare)
                    </option>
                    <option value="unknown">Necunoscut</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-yard">Cerință curte</label>
                  <select
                    id="dog-yard"
                    value={form.yard_requirement}
                    onChange={(e) =>
                      updateField(
                        "yard_requirement",
                        e.target.value as "" | YardRequirement
                      )
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="not_required">
                      Potrivit și pentru apartament
                    </option>
                    <option value="preferred">Curte preferată</option>
                    <option value="required">Curte necesară</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="dog-stairs">Poate urca scări</label>
                  <select
                    id="dog-stairs"
                    value={form.can_climb_stairs}
                    onChange={(e) =>
                      updateField("can_climb_stairs", e.target.value as TriBool)
                    }
                  >
                    <option value="">- (Necunoscut)</option>
                    <option value="true">Da</option>
                    <option value="false">Nu</option>
                  </select>
                </div>
              </div>
            </fieldset>

            {editingId === null && (
              <fieldset className="admin-fieldset">
                <legend>5. Fișiere media inițiale (opțional)</legend>
                <div className="admin-field">
                  <label htmlFor="dog-init-media">
                    Poze (JPG/PNG/WebP), GIF-uri sau audio (MP3/WAV/OGG/M4A)
                  </label>
                  <input
                    id="dog-init-media"
                    type="file"
                    multiple
                    accept="image/*,.gif,audio/*"
                    onChange={(e) =>
                      setInitialFiles(
                        e.target.files ? Array.from(e.target.files) : []
                      )
                    }
                  />
                </div>
              </fieldset>
            )}

            <div className="admin-form-footer">
              <button
                type="submit"
                className="admin-btn admin-btn--primary"
                disabled={saving}
              >
                {saving
                  ? "Se salvează..."
                  : editingId === null
                    ? "Salvează câinele"
                    : "Salvează modificările"}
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

      {(mediaLoading || mediaDog) && (
        <div className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">
              {mediaLoading
                ? "Se încarcă media..."
                : `Media · ${dogTitle(mediaDog!)}`}
            </h2>
            <button
              type="button"
              className="admin-btn admin-btn--outline admin-btn--sm"
              onClick={() => setMediaDog(null)}
            >
              Închide
            </button>
          </div>

          {mediaDog && (
            <>
              <div className="admin-toolbar" style={{ marginTop: 0 }}>
                <input
                  ref={mediaInputRef}
                  type="file"
                  multiple
                  accept="image/*,.gif,audio/*"
                  disabled={mediaUploading}
                  onChange={(e) => handleUploadMedia(e.target.files)}
                />
                {mediaUploading && (
                  <span className="admin-subtitle">Se încarcă...</span>
                )}
              </div>

              {mediaDog.media.length === 0 ? (
                <p className="admin-empty">
                  Acest câine nu are încă fișiere media.
                </p>
              ) : (
                <div className="admin-media-grid">
                  {mediaDog.media.map((m) => (
                    <div key={m.id} className="admin-media-card">
                      <div className="admin-media-preview">
                        {m.media_type === "audio" ? (
                          <audio controls src={resolveMediaUrl(m.url)} />
                        ) : (
                          <img
                            src={resolveMediaUrl(m.url)}
                            alt={m.alt_text || m.media_type}
                          />
                        )}
                      </div>
                      <div className="admin-media-meta">
                        <span>
                          {m.media_type.toUpperCase()}
                          {m.is_primary ? " · Principal" : ""}
                        </span>
                        <button
                          type="button"
                          className="admin-btn admin-btn--danger admin-btn--sm"
                          onClick={() => handleDeleteMedia(m.id)}
                        >
                          Șterge
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {(posterLoading || posterDog) && (
        <div className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">
              {posterLoading
                ? "Se generează posterul social media..."
                : `Poster Social Media · ${dogTitle(posterDog!)}`}
            </h2>
            <button
              type="button"
              className="admin-btn admin-btn--outline admin-btn--sm"
              onClick={() => setPosterDog(null)}
            >
              Închide
            </button>
          </div>

          {!posterLoading && posterDog && (
            <div className="admin-poster-grid">
              <div className="admin-poster-preview">
                {posterDataUrl && (
                  <img
                    src={posterDataUrl}
                    alt={`Poster ${dogTitle(posterDog)}`}
                  />
                )}
                <button
                  type="button"
                  className="admin-btn admin-btn--primary"
                  onClick={handleDownloadPoster}
                  disabled={!posterDataUrl}
                >
                  Descarcă poster (PNG 1080×1080)
                </button>
              </div>

              <div className="admin-poster-caption">
                <div className="admin-field">
                  <label htmlFor="poster-caption-text">
                    Text postare Facebook / Instagram{" "}
                    {posterSource === "ai"
                      ? "(generat cu Gemini AI)"
                      : "(șablon automat)"}
                  </label>
                  <textarea
                    id="poster-caption-text"
                    rows={9}
                    value={posterCaption}
                    onChange={(e) => {
                      setPosterCaption(e.target.value);
                      setCopiedCaption(false);
                    }}
                  />
                </div>

                <div className="admin-actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn--primary admin-btn--sm"
                    onClick={handleCopyCaption}
                  >
                    {copiedCaption ? "Copiat!" : "Copiază textul"}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--outline admin-btn--sm"
                    disabled={captionLoading}
                    onClick={handleRegenerateCaption}
                  >
                    {captionLoading ? "Se generează..." : "Regenerează cu AI"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {medDog && (
        <div className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">
              Istoric medical · {dogTitle(medDog)}
            </h2>
            <button
              type="button"
              className="admin-btn admin-btn--outline admin-btn--sm"
              onClick={() => setMedDog(null)}
            >
              Închide
            </button>
          </div>

          <form
            className="admin-form"
            onSubmit={handleAddMedicalRecord}
            noValidate
          >
            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="med-date">Data *</label>
                <input
                  id="med-date"
                  type="date"
                  value={medDate}
                  onChange={(e) => setMedDate(e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="med-type">Tip procedură *</label>
                <select
                  id="med-type"
                  value={medType}
                  onChange={(e) => setMedType(e.target.value)}
                >
                  <option value="Vaccinare">Vaccinare</option>
                  <option value="Sterilizare">Sterilizare</option>
                  <option value="Deparazitare">Deparazitare</option>
                  <option value="Microcipare">Microcipare</option>
                  <option value="Consultație">Consultație</option>
                  <option value="Tratament">Tratament</option>
                  <option value="Altele">Altele</option>
                </select>
              </div>
              <div className="admin-field">
                <label htmlFor="med-notes">Observații</label>
                <input
                  id="med-notes"
                  value={medNotes}
                  onChange={(e) => setMedNotes(e.target.value)}
                  placeholder="Ex: Vaccin antirabic anual..."
                />
              </div>
            </div>
            <div className="admin-form-footer">
              <button
                type="submit"
                className="admin-btn admin-btn--primary admin-btn--sm"
                disabled={medSaving}
              >
                {medSaving ? "Se salvează..." : "+ Adaugă înregistrare"}
              </button>
            </div>
          </form>

          {medLoading ? (
            <p className="admin-empty">Se încarcă istoricul medical...</p>
          ) : medRecords.length === 0 ? (
            <p className="admin-empty">
              Nu există înregistrări medicale pentru acest câine.
            </p>
          ) : (
            <div className="admin-stack">
              {medRecords.map((rec) => (
                <div key={rec.id} className="admin-visit-row">
                  <span>
                    <strong>{rec.record_date}</strong> ·{" "}
                    <span className="admin-badge admin-badge--available">
                      {rec.type}
                    </span>
                    {rec.notes ? ` — ${rec.notes}` : ""}
                  </span>
                  <button
                    type="button"
                    className="admin-btn admin-btn--danger admin-btn--sm"
                    onClick={() => handleDeleteMedicalRecord(rec.id)}
                  >
                    Șterge
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="admin-toolbar">
        <input
          type="search"
          className="admin-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Caută după boxă, nume, rasă, nr. ID..."
        />
        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "" | DogStatus)}
        >
          <option value="">Toate statusurile</option>
          <option value="available">Disponibili</option>
          <option value="reserved">Rezervați</option>
          <option value="adopted">Adoptați</option>
        </select>
      </div>

      {!loaded ? (
        <p className="admin-empty">Se încarcă câinii...</p>
      ) : filteredDogs.length === 0 ? (
        <p className="admin-empty">Nu există câini care să corespundă.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Boxă</th>
                <th>Nume</th>
                <th>Rasă</th>
                <th>Nr. ID</th>
                <th>Status</th>
                <th>Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {filteredDogs.map((dog) => (
                <tr key={dog.id}>
                  <td>
                    <strong>{dogTitle(dog)}</strong>
                  </td>
                  <td>{dog.name || "-"}</td>
                  <td>{dog.breed}</td>
                  <td>{dog.identification_number || "-"}</td>
                  <td>
                    <select
                      className="admin-select"
                      value={dog.status}
                      onChange={(e) =>
                        handleQuickStatus(dog, e.target.value as DogStatus)
                      }
                      aria-label={`Status pentru ${dogTitle(dog)}`}
                    >
                      <option value="available">Disponibil</option>
                      <option value="reserved">Rezervat</option>
                      <option value="adopted">Adoptat</option>
                    </select>
                  </td>
                  <td>
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--outline admin-btn--sm"
                        onClick={() => openEditForm(dog.id)}
                      >
                        Editează
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--outline admin-btn--sm"
                        onClick={() => openMediaManager(dog.id)}
                      >
                        Media
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--outline admin-btn--sm"
                        onClick={() => openMedicalHistory(dog)}
                      >
                        Medical
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--outline admin-btn--sm"
                        onClick={() => openSocialPoster(dog.id)}
                      >
                        Poster
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--danger admin-btn--sm"
                        onClick={() => handleDeleteDog(dog)}
                      >
                        Șterge
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
