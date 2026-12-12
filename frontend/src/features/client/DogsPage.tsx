import { useEffect, useMemo, useState } from "react";
import { fetchDogs } from "../../api/dogs.api";
import type {
  DogsDataMode,
  DogsDataSource,
} from "../../api/dogs.api";
import type { Dog, DogMedia, DogSize } from "../../types";
import "./dogs.css";

function getOrderedMedia(dog: Dog): DogMedia[] {
  const list = Array.isArray(dog.media) ? dog.media : [];
  return [...list].sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
}

function getShelterMonths(dog: Dog): number | null {
  if (typeof dog.months_in_shelter === "number") {
    return dog.months_in_shelter;
  }
  if (!dog.captured_at) return null;
  const parsed = new Date(dog.captured_at);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const months =
    (now.getFullYear() - parsed.getFullYear()) * 12 +
    (now.getMonth() - parsed.getMonth());
  return Math.max(0, months);
}

function formatShelterStay(months: number): string {
  if (months >= 24) {
    const years = Math.floor(months / 12);
    return `În adăpost de peste ${years} ani`;
  }
  if (months >= 12) {
    return "În adăpost de peste 1 an";
  }
  return `În adăpost de ${months} luni`;
}

function normalizeSex(raw?: string): "M" | "F" | "" {
  if (!raw) return "";
  const lower = raw.trim().toLowerCase();
  if (lower.startsWith("m")) return "M";
  if (lower.startsWith("f")) return "F";
  return "";
}

function DogPhoto({
  url,
  alt,
  label,
  subtitle,
}: {
  url?: string;
  alt: string;
  label: string;
  subtitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!url || failed) {
    return (
      <div className="dog-media-fallback">
        <strong>{label}</strong>
        {subtitle && <span>{subtitle}</span>}
      </div>
    );
  }

  return (
    <img src={url} alt={alt} loading="lazy" onError={() => setFailed(true)} />
  );
}

export function DogsPage() {
  const [mode, setMode] = useState<DogsDataMode>("auto");
  const [dogs, setDogs] = useState<Dog[]>([]);
  const [source, setSource] = useState<DogsDataSource>("mock");
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [size, setSize] = useState<"" | DogSize>("");
  const [sex, setSex] = useState<"" | "M" | "F">("");
  const [onlyLongStay, setOnlyLongStay] = useState(false);
  const [selectedDog, setSelectedDog] = useState<Dog | null>(null);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchDogs(mode)
      .then((result) => {
        if (!active) return;
        setDogs(result.dogs);
        setSource(result.source);
        setNotice(result.notice);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  useEffect(() => {
    if (!selectedDog) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedDog(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedDog]);

  const filteredDogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dogs.filter((dog) => {
      if (size && dog.size !== size) return false;
      if (sex && normalizeSex(dog.sex) !== sex) return false;
      const stayMonths = getShelterMonths(dog);
      if (onlyLongStay && (stayMonths ?? 0) < 12) return false;
      if (!q) return true;
      const haystack = [
        dog.name,
        dog.breed,
        dog.kennel_number,
        dog.identification_number,
        dog.captured_location,
        dog.markings,
        ...(dog.personality ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [dogs, query, size, sex, onlyLongStay]);

  function openDogModal(dog: Dog) {
    setSelectedDog(dog);
    setActiveMediaIndex(0);
  }

  const selectedMedia = selectedDog ? getOrderedMedia(selectedDog) : [];
  const activeMedia = selectedMedia[activeMediaIndex] ?? selectedMedia[0];

  return (
    <section className="dogs-page">
      <header className="dogs-header">
        <div>
          <span className="dogs-kicker">
            CGCFS Cluj-Napoca · Str. Bobâlnei, nr. 65
          </span>
          <h1 className="dogs-title">Câini disponibili pentru adopție</h1>
        </div>

        <div className="dogs-header__aside">
          <div className="dogs-mode" role="group" aria-label="Sursă date câini">
            <button
              type="button"
              className={`dogs-mode__btn ${
                mode === "auto" ? "dogs-mode__btn--active" : ""
              }`}
              onClick={() => setMode("auto")}
            >
              Auto (DB)
            </button>
            <button
              type="button"
              className={`dogs-mode__btn ${
                mode === "mock" ? "dogs-mode__btn--active" : ""
              }`}
              onClick={() => setMode("mock")}
            >
              Mock
            </button>
          </div>

          {!loading && (
            <p className="dogs-count">
              {filteredDogs.length}{" "}
              {filteredDogs.length === 1 ? "câine afișat" : "câini afișați"} ·{" "}
              {source === "api" ? "bază de date" : "mock local"}
            </p>
          )}
        </div>
      </header>

      {notice && !loading && <p className="dogs-notice">{notice}</p>}

      <div className="dogs-filters">
        <input
          type="search"
          className="dogs-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Caută după boxă, nume, rasă, nr. ID sau semnalmente..."
          aria-label="Caută câini"
        />

        <select
          className="dogs-select"
          value={size}
          onChange={(e) => setSize(e.target.value as "" | DogSize)}
          aria-label="Filtrează după talie"
        >
          <option value="">Toate taliile</option>
          <option value="Mică">Talie mică</option>
          <option value="Medie">Talie medie</option>
          <option value="Mare">Talie mare</option>
        </select>

        <select
          className="dogs-select"
          value={sex}
          onChange={(e) => setSex(e.target.value as "" | "M" | "F")}
          aria-label="Filtrează după sex"
        >
          <option value="">Mascul &amp; Femelă</option>
          <option value="M">Mascul</option>
          <option value="F">Femelă</option>
        </select>

        <label className="dogs-toggle">
          <input
            type="checkbox"
            checked={onlyLongStay}
            onChange={(e) => setOnlyLongStay(e.target.checked)}
          />
          De peste 1 an în adăpost
        </label>
      </div>

      {loading && <p className="dogs-empty">Se încarcă câinii...</p>}

      {!loading && filteredDogs.length === 0 && (
        <p className="dogs-empty">
          Niciun câine nu corespunde filtrelor selectate.
        </p>
      )}

      {!loading && filteredDogs.length > 0 && (
        <div className="dogs-grid">
          {filteredDogs.map((dog) => {
            const primaryMedia = getOrderedMedia(dog)[0];
            const metaParts = [dog.age, dog.sex].filter(Boolean);
            const summaryLine =
              dog.personality && dog.personality.length > 0
                ? dog.personality.slice(0, 2).join(" · ")
                : dog.markings || dog.breed;
            const stayMonths = getShelterMonths(dog);

            return (
              <button
                key={dog.id}
                type="button"
                className="dog-card"
                onClick={() => openDogModal(dog)}
              >
                <div className="dog-card__media">
                  <DogPhoto
                    url={primaryMedia?.url}
                    alt={dog.name}
                    label={dog.name}
                    subtitle={dog.markings || dog.breed}
                  />
                </div>
                <div className="dog-card__body">
                  <div className="dog-card__row">
                    <h2 className="dog-card__name">{dog.name}</h2>
                    {metaParts.length > 0 && (
                      <span className="dog-card__meta">
                        {metaParts.join(" · ")}
                      </span>
                    )}
                  </div>
                  <p className="dog-card__traits">{summaryLine}</p>
                  {stayMonths !== null && stayMonths >= 12 && (
                    <p className="dog-card__longstay">
                      {formatShelterStay(stayMonths)}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selectedDog && (
        <div
          className="dog-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dog-modal-title"
          onClick={() => setSelectedDog(null)}
        >
          <div className="dog-modal" onClick={(e) => e.stopPropagation()}>
            <div className="dog-modal__gallery">
              <div className="dog-modal__media">
                <DogPhoto
                  url={activeMedia?.url}
                  alt={selectedDog.name}
                  label={selectedDog.name}
                  subtitle={selectedDog.markings || selectedDog.breed}
                />
              </div>

              {selectedMedia.length > 1 && (
                <div className="dog-modal__thumbs">
                  {selectedMedia.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`dog-modal__thumb ${
                        index === activeMediaIndex
                          ? "dog-modal__thumb--active"
                          : ""
                      }`}
                      onClick={() => setActiveMediaIndex(index)}
                      aria-label={`Media ${index + 1} (${item.media_type})`}
                    >
                      <img src={item.url} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="dog-modal__content">
              <div className="dog-modal__head">
                <h2 id="dog-modal-title" className="dog-modal__title">
                  {selectedDog.name}
                </h2>
                <button
                  type="button"
                  className="dog-modal__close"
                  onClick={() => setSelectedDog(null)}
                >
                  Închide
                </button>
              </div>

              {selectedDog.description && (
                <p className="dog-modal__desc">{selectedDog.description}</p>
              )}

              <dl className="dog-facts">
                <div>
                  <dt>Rasă</dt>
                  <dd>{selectedDog.breed}</dd>
                </div>
                {selectedDog.age && (
                  <div>
                    <dt>Vârstă</dt>
                    <dd>{selectedDog.age}</dd>
                  </div>
                )}
                {selectedDog.sex && (
                  <div>
                    <dt>Sex</dt>
                    <dd>{selectedDog.sex}</dd>
                  </div>
                )}
                {selectedDog.size && (
                  <div>
                    <dt>Talie</dt>
                    <dd>{selectedDog.size}</dd>
                  </div>
                )}
                {selectedDog.kennel_number && (
                  <div>
                    <dt>Nr. boxă</dt>
                    <dd>{selectedDog.kennel_number}</dd>
                  </div>
                )}
                {selectedDog.identification_number && (
                  <div>
                    <dt>Nr. identificare</dt>
                    <dd>{selectedDog.identification_number}</dd>
                  </div>
                )}
                {selectedDog.captured_at && (
                  <div>
                    <dt>Data capturării</dt>
                    <dd>{selectedDog.captured_at}</dd>
                  </div>
                )}
                {selectedDog.captured_location && (
                  <div>
                    <dt>Locul capturării</dt>
                    <dd>{selectedDog.captured_location}</dd>
                  </div>
                )}
                {selectedDog.medical_status && (
                  <div className="dog-facts__full">
                    <dt>Starea medicală</dt>
                    <dd>{selectedDog.medical_status}</dd>
                  </div>
                )}
                {selectedDog.markings && (
                  <div className="dog-facts__full">
                    <dt>Semnalmente</dt>
                    <dd>{selectedDog.markings}</dd>
                  </div>
                )}
                {selectedDog.personality &&
                  selectedDog.personality.length > 0 && (
                    <div className="dog-facts__full">
                      <dt>Personalitate</dt>
                      <dd>{selectedDog.personality.join(" · ")}</dd>
                    </div>
                  )}
              </dl>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default DogsPage;