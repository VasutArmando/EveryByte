import axios from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent, MouseEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { createAdoptionRequest } from "../../api/adoption.api";
import { getApiErrorMessage, resolveMediaUrl } from "../../api/axios";
import {
  fetchDogById,
  fetchDogMedicalRecords,
  fetchDogs,
} from "../../api/dogs.api";
import { useAuth } from "../../context/AuthContext";
import type {
  AgeGroup,
  BarkingLevel,
  CanStayAlone,
  CoatType,
  Compatibility,
  Dog,
  DogMedia,
  DogSize,
  DogSort,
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
import "./dogs.css";

const PAGE_SIZE = 24;

const AGE_GROUP_LABELS: Record<AgeGroup, string> = {
  puppy: "Pui (< 6 luni)",
  junior: "Junior (6–12 luni)",
  young_adult: "Tânăr (1–3 ani)",
  adult: "Adult (3–7 ani)",
  senior: "Senior (7+ ani)",
};

const SIZE_LABELS: Record<DogSize, string> = {
  toy: "Foarte mică (< 5 kg)",
  small: "Mică (5–10 kg)",
  medium: "Medie (10–25 kg)",
  large: "Mare (25–40 kg)",
  giant: "Foarte mare (> 40 kg)",
};

const SEX_LABELS: Record<Sex, string> = {
  male: "Mascul",
  female: "Femelă",
};

const STATUS_LABELS: Record<DogStatus, string> = {
  available: "Disponibil",
  reserved: "Rezervat",
  adopted: "Adoptat",
};

const COAT_LABELS: Record<CoatType, string> = {
  short: "Păr scurt",
  medium: "Păr mediu",
  long: "Păr lung",
  wirehaired: "Păr sârmos",
  hairless_hypoallergenic: "Hipoalergenic / fără păr",
};

const SHEDDING_LABELS: Record<SheddingLevel, string> = {
  minimal: "Minimă",
  low: "Redusă",
  medium: "Medie",
  high: "Ridicată",
};

const TEMPERAMENT_LABELS: Record<Temperament, string> = {
  shy: "Timid",
  calm: "Calm",
  friendly: "Prietenos",
  playful: "Jucăuș",
  independent: "Independent",
};

const ENERGY_LABELS: Record<EnergyLevel, string> = {
  calm: "Calm (20–30 min/zi)",
  low: "Scăzut (30–45 min/zi)",
  moderate: "Moderat (30–60 min/zi)",
  energetic: "Energic (60–90 min/zi)",
  very_energetic: "Foarte energic (60–120 min/zi)",
};

const TRAINABILITY_LABELS: Record<Trainability, string> = {
  very_easy: "Foarte ușor",
  easy: "Ușor",
  moderate: "Moderat",
  hard: "Dificil",
  stubborn: "Încăpățânat",
};

const BARKING_LABELS: Record<BarkingLevel, string> = {
  quiet: "Liniștit",
  occasional: "Ocazional",
  moderate: "Moderat",
  frequent: "Frecvent",
  very_vocal: "Foarte vocal",
};

const COMPATIBILITY_LABELS: Record<Compatibility, string> = {
  any_family: "Orice familie (câini, pisici, copii)",
  dogs_and_kids: "Cu câini și copii (netestat cu pisici)",
  dogs_only: "Doar cu alți câini (fără pisici / copii mici)",
  single_pet: "Singurul animal din casă",
  adults_only: "Doar adulți (mediu liniștit)",
};

const ALONE_LABELS: Record<CanStayAlone, string> = {
  yes_hours: "Da, mai multe ore",
  yes_short: "Da, perioade scurte (necesită acomodare)",
  no_separation_anxiety: "Nu (anxietate de separare)",
  unknown: "Necunoscut",
};

const YARD_LABELS: Record<YardRequirement, string> = {
  required: "Curte necesară",
  preferred: "Curte preferată",
  not_required: "Potrivit și pentru apartament",
};

function getDogDisplayTitle(dog: {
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

function getShelterMonths(intakeDate: string | null): number | null {
  if (!intakeDate) return null;
  const parsed = new Date(intakeDate);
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

function getVisualMedia(media: DogMedia[]): DogMedia[] {
  return [...media]
    .filter((m) => m.media_type === "image" || m.media_type === "gif")
    .sort(
      (a, b) =>
        Number(b.media_type === "gif") - Number(a.media_type === "gif") ||
        Number(b.is_primary) - Number(a.is_primary) ||
        a.sort_order - b.sort_order ||
        a.id - b.id
    );
}

function getAudioMedia(media: DogMedia[]): DogMedia[] {
  return media.filter((m) => m.media_type === "audio");
}

function DogPhoto({
  urls,
  alt,
  label,
  subtitle,
}: {
  urls: Array<string | null | undefined>;
  alt: string;
  label: string;
  subtitle?: string;
}) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);

  const candidates = urls
    .map((u) => resolveMediaUrl(u))
    .filter((u): u is string => Boolean(u));
  const activeUrl = candidates.find((u) => !failedUrls.includes(u));

  if (!activeUrl) {
    return (
      <div className="dog-media-fallback">
        <strong>{label}</strong>
        {subtitle && <span>{subtitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={activeUrl}
      alt={alt}
      loading="lazy"
      onError={() =>
        setFailedUrls((prev) =>
          prev.includes(activeUrl) ? prev : [...prev, activeUrl]
        )
      }
    />
  );
}

export function DogsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const dogIdParam = Number(searchParams.get("dog"));

  const [dogs, setDogs] = useState<DogSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [settledRequestKey, setSettledRequestKey] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [queryInput, setQueryInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [size, setSize] = useState<"" | DogSize>("");
  const [sex, setSex] = useState<"" | Sex>("");
  const [ageGroup, setAgeGroup] = useState<"" | AgeGroup>("");
  const [statusFilter, setStatusFilter] = useState<"" | "available" | "reserved">("");
  const [sort, setSort] = useState<DogSort>("newest");
  const [onlyLongStay, setOnlyLongStay] = useState(false);
  const [page, setPage] = useState(0);

  // Card audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingDogId, setPlayingDogId] = useState<number | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  function handleToggleDogAudio(
    e: MouseEvent<HTMLButtonElement>,
    dog: DogSummary
  ) {
    e.stopPropagation();
    const audioUrl = resolveMediaUrl(dog.primary_audio?.url);
    if (!audioUrl) return;

    if (playingDogId === dog.id && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
      setPlayingDogId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    setPlayingDogId(dog.id);

    const clearIfCurrent = () => {
      if (audioRef.current === audio) {
        audioRef.current = null;
        setPlayingDogId(null);
      }
    };
    audio.addEventListener("ended", clearIfCurrent);
    audio.addEventListener("error", clearIfCurrent);
    audio.play().catch(clearIfCurrent);
  }

  function handleCardKeyDown(
    e: ReactKeyboardEvent<HTMLElement>,
    dog: DogSummary
  ) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openDogModal(dog);
    }
  }

  // Modal state
  const [selectedSummary, setSelectedSummary] = useState<DogSummary | null>(
    null
  );
  const [selectedDetail, setSelectedDetail] = useState<Dog | null>(null);
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>([]);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [brokenThumbIds, setBrokenThumbIds] = useState<number[]>([]);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Adoption request form inside modal
  const [adoptionMessage, setAdoptionMessage] = useState("");
  const [adoptionConsent, setAdoptionConsent] = useState(false);
  const [adoptionSubmitting, setAdoptionSubmitting] = useState(false);
  const [adoptionError, setAdoptionError] = useState<string | null>(null);
  const [adoptionSuccess, setAdoptionSuccess] = useState(false);

  const requestKey = JSON.stringify({
    debouncedQuery,
    size,
    sex,
    ageGroup,
    statusFilter,
    sort,
    onlyLongStay,
    page,
    reloadKey,
  });
  const loading = settledRequestKey !== requestKey;
  const detailLoading =
    Boolean(selectedSummary) &&
    selectedDetail?.id !== selectedSummary?.id &&
    !detailError;

  function openDogModal(dog: DogSummary) {
    setSelectedSummary(dog);
    setSelectedDetail(null);
    setMedicalRecords([]);
    setDetailError(null);
    setActiveMediaIndex(0);
    setBrokenThumbIds([]);
    setAdoptionMessage("");
    setAdoptionConsent(false);
    setAdoptionError(null);
    setAdoptionSuccess(false);
  }

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryInput);
      setPage(0);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  // Fetch dogs list from backend
  useEffect(() => {
    const controller = new AbortController();

    const limit = onlyLongStay ? 100 : PAGE_SIZE;
    const offset = onlyLongStay ? 0 : page * PAGE_SIZE;

    fetchDogs(
      {
        status: statusFilter ? [statusFilter] : undefined,
        q: debouncedQuery || undefined,
        size: size || undefined,
        sex: sex || undefined,
        age_group: ageGroup || undefined,
        sort: onlyLongStay ? "longest_stay" : sort,
        limit,
        offset,
      },
      controller.signal
    )
      .then((res) => {
        setDogs(res.items);
        setTotal(res.total);
        setError(null);
        setSettledRequestKey(requestKey);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setDogs([]);
        setTotal(0);
        setError(
          getApiErrorMessage(err, "Nu s-a putut încărca lista de câini.")
        );
        setSettledRequestKey(requestKey);
      });

    return () => controller.abort();
  }, [
    requestKey,
    debouncedQuery,
    size,
    sex,
    ageGroup,
    statusFilter,
    sort,
    onlyLongStay,
    page,
  ]);

  // Fetch full dog profile when modal opens
  useEffect(() => {
    if (!selectedSummary) return;

    const controller = new AbortController();

    fetchDogById(selectedSummary.id, controller.signal)
      .then((detail) => {
        setSelectedDetail(detail);
        setDetailError(null);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setDetailError(
          getApiErrorMessage(err, "Nu s-a putut încărca fișa completă.")
        );
      });

    fetchDogMedicalRecords(selectedSummary.id, controller.signal)
      .then((records) => {
        setMedicalRecords(records);
      })
      .catch(() => {
        // Ignore silent medical history fetch errors
      });

    return () => controller.abort();
  }, [selectedSummary]);

  function closeDogModal() {
    setLightboxOpen(false);
    setSelectedSummary(null);
    if (searchParams.has("dog")) {
      const next = new URLSearchParams(searchParams);
      next.delete("dog");
      setSearchParams(next, { replace: true });
    }
  }

  // Deep-link support: /caini?dog=<id> (e.g. from AI chatbot recommendations)
  useEffect(() => {
    if (!Number.isInteger(dogIdParam) || dogIdParam <= 0) return;
    if (selectedSummary?.id === dogIdParam) return;

    const controller = new AbortController();
    fetchDogById(dogIdParam, controller.signal)
      .then((detail) => {
        const visual = getVisualMedia(detail.media);
        const images = detail.media.filter((m) => m.media_type === "image");
        const audio = getAudioMedia(detail.media);
        setSelectedSummary({
          id: detail.id,
          name: detail.name,
          breed: detail.breed,
          age_group: detail.age_group,
          size: detail.size,
          sex: detail.sex,
          status: detail.status,
          box_number: detail.box_number,
          identification_number: detail.identification_number,
          intake_date: detail.intake_date,
          capture_location: detail.capture_location,
          medical_status: detail.medical_status,
          markings: detail.markings,
          primary_image:
            images.find((m) => m.is_primary) ?? images[0] ?? null,
          primary_gif: visual.find((m) => m.media_type === "gif") ?? null,
          primary_audio: audio[0] ?? null,
        });
        setSelectedDetail(detail);
        setDetailError(null);
        setActiveMediaIndex(0);
      })
      .catch(() => {
        // Ignore invalid/deleted dog IDs in query param
      });

    return () => controller.abort();
  }, [dogIdParam, selectedSummary?.id]);

  // Close lightbox or modal on Escape
  useEffect(() => {
    if (!selectedSummary) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (lightboxOpen) {
          setLightboxOpen(false);
        } else {
          setSelectedSummary(null);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedSummary, lightboxOpen]);

  const visibleDogs = useMemo(() => {
    if (!onlyLongStay) return dogs;
    return dogs.filter((dog) => (getShelterMonths(dog.intake_date) ?? 0) >= 12);
  }, [dogs, onlyLongStay]);

  const totalPages = onlyLongStay ? 1 : Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function handleAdoptionSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedSummary) return;
    if (!adoptionConsent) {
      setAdoptionError(
        "Trebuie să confirmi acordul pentru prelucrarea datelor personale."
      );
      return;
    }

    setAdoptionError(null);
    setAdoptionSubmitting(true);
    try {
      await createAdoptionRequest({
        dog_id: selectedSummary.id,
        message: adoptionMessage.trim() || null,
        consent: true,
      });
      setAdoptionSuccess(true);
    } catch (err) {
      setAdoptionError(
        getApiErrorMessage(err, "Cererea de adopție nu a putut fi trimisă.")
      );
    } finally {
      setAdoptionSubmitting(false);
    }
  }

  const modalVisualMedia: DogMedia[] = (
    selectedDetail
      ? getVisualMedia(selectedDetail.media)
      : [selectedSummary?.primary_gif, selectedSummary?.primary_image].filter(
          (m): m is DogMedia => Boolean(m)
        )
  ).filter((m) => !brokenThumbIds.includes(m.id));
  const modalAudioMedia: DogMedia[] = selectedDetail
    ? getAudioMedia(selectedDetail.media)
    : [];
  const activeMedia = modalVisualMedia[activeMediaIndex] ?? modalVisualMedia[0];
  const displayedCount = onlyLongStay ? visibleDogs.length : total;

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
          {!loading && !error && (
            <p className="dogs-count">
              {displayedCount}{" "}
              {displayedCount === 1 ? "câine găsit" : "câini găsiți"}
            </p>
          )}
        </div>
      </header>

      <div className="dogs-filters">
        <input
          type="search"
          className="dogs-search"
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          placeholder="Caută după nume, rasă, nr. boxă sau nr. ID..."
          aria-label="Caută câini"
        />

        <select
          className="dogs-select"
          value={size}
          onChange={(e) => {
            setSize(e.target.value as "" | DogSize);
            setPage(0);
          }}
          aria-label="Filtrează după talie"
        >
          <option value="">Toate taliile</option>
          <option value="toy">Foarte mică</option>
          <option value="small">Talie mică</option>
          <option value="medium">Talie medie</option>
          <option value="large">Talie mare</option>
          <option value="giant">Foarte mare</option>
        </select>

        <select
          className="dogs-select"
          value={sex}
          onChange={(e) => {
            setSex(e.target.value as "" | Sex);
            setPage(0);
          }}
          aria-label="Filtrează după sex"
        >
          <option value="">Mascul &amp; Femelă</option>
          <option value="male">Mascul</option>
          <option value="female">Femelă</option>
        </select>

        <select
          className="dogs-select"
          value={ageGroup}
          onChange={(e) => {
            setAgeGroup(e.target.value as "" | AgeGroup);
            setPage(0);
          }}
          aria-label="Filtrează după vârstă"
        >
          <option value="">Toate vârstele</option>
          <option value="puppy">Pui (&lt; 6 luni)</option>
          <option value="junior">Junior (6–12 luni)</option>
          <option value="young_adult">Tânăr (1–3 ani)</option>
          <option value="adult">Adult (3–7 ani)</option>
          <option value="senior">Senior (7+ ani)</option>
        </select>

        <select
          className="dogs-select"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(
              e.target.value as "" | "available" | "reserved"
            );
            setPage(0);
          }}
          aria-label="Filtrează după disponibilitate"
        >
          <option value="">Disponibil &amp; Rezervat</option>
          <option value="available">Doar disponibili</option>
          <option value="reserved">Doar rezervați</option>
        </select>

        <select
          className="dogs-select"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as DogSort);
            setPage(0);
          }}
          aria-label="Sortează câinii"
          disabled={onlyLongStay}
        >
          <option value="newest">Cele mai noi</option>
          <option value="longest_stay">Cel mai mult în adăpost</option>
          <option value="name">Nume (A–Z)</option>
          <option value="oldest">Cele mai vechi</option>
        </select>

        <label className="dogs-toggle">
          <input
            type="checkbox"
            checked={onlyLongStay}
            onChange={(e) => {
              setOnlyLongStay(e.target.checked);
              setPage(0);
            }}
          />
          De peste 1 an în adăpost
        </label>
      </div>

      {error && !loading && (
        <div className="dogs-notice dogs-notice--error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="dogs-retry-btn"
            onClick={() => setReloadKey((k) => k + 1)}
          >
            Reîncearcă
          </button>
        </div>
      )}

      {loading && <p className="dogs-empty">Se încarcă câinii...</p>}

      {!loading && !error && visibleDogs.length === 0 && (
        <p className="dogs-empty">
          Niciun câine nu corespunde filtrelor selectate.
        </p>
      )}

      {!loading && !error && visibleDogs.length > 0 && (
        <>
          <div className="dogs-grid">
            {visibleDogs.map((dog) => {
              const stayMonths = getShelterMonths(dog.intake_date);
              const cardTitle = getDogDisplayTitle(dog);
              const metaParts = [
                AGE_GROUP_LABELS[dog.age_group],
                SEX_LABELS[dog.sex],
              ];
              const summaryParts = [
                dog.breed,
                SIZE_LABELS[dog.size],
                dog.name ? `Nume: ${dog.name}` : null,
              ].filter(Boolean);

              const isPlayingAudio = playingDogId === dog.id;

              return (
                <article
                  key={dog.id}
                  role="button"
                  tabIndex={0}
                  className="dog-card"
                  onClick={() => openDogModal(dog)}
                  onKeyDown={(e) => handleCardKeyDown(e, dog)}
                >
                  <div className="dog-card__media">
                    <DogPhoto
                      urls={[dog.primary_gif?.url, dog.primary_image?.url]}
                      alt={
                        dog.primary_gif?.alt_text ||
                        dog.primary_image?.alt_text ||
                        cardTitle
                      }
                      label={cardTitle}
                      subtitle={dog.markings || dog.breed}
                    />
                    {dog.status === "reserved" && (
                      <span className="dog-card__badge">Rezervat</span>
                    )}
                    {dog.primary_audio && (
                      <button
                        type="button"
                        className={`dog-card__audio-btn ${
                          isPlayingAudio ? "dog-card__audio-btn--playing" : ""
                        }`}
                        onClick={(e) => handleToggleDogAudio(e, dog)}
                        aria-label={
                          isPlayingAudio
                            ? `Oprește sunetul pentru ${cardTitle}`
                            : `Ascultă-l pe ${cardTitle}`
                        }
                        title={
                          isPlayingAudio
                            ? "Oprește sunetul"
                            : `Ascultă-l pe ${cardTitle}`
                        }
                      >
                        {isPlayingAudio ? (
                          <svg
                            viewBox="0 0 24 24"
                            width="16"
                            height="16"
                            fill="currentColor"
                            aria-hidden="true"
                          >
                            <rect x="6" y="6" width="12" height="12" rx="2" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            width="16"
                            height="16"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <polygon
                              points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"
                              fill="currentColor"
                            />
                            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                          </svg>
                        )}
                      </button>
                    )}
                  </div>
                  <div className="dog-card__body">
                    <div className="dog-card__row">
                      <h2 className="dog-card__name">{cardTitle}</h2>
                      <span className="dog-card__meta">
                        {metaParts.join(" · ")}
                      </span>
                    </div>
                    <p className="dog-card__traits">
                      {summaryParts.join(" · ")}
                    </p>
                    <dl className="dog-card__shelter">
                      <div>
                        <dt>Nr. identificare</dt>
                        <dd>{dog.identification_number || "-"}</dd>
                      </div>
                      <div>
                        <dt>Locul capturării</dt>
                        <dd>{dog.capture_location || "-"}</dd>
                      </div>
                      <div className="dog-card__shelter-full">
                        <dt>Semnalmente</dt>
                        <dd>{dog.markings || "-"}</dd>
                      </div>
                    </dl>
                    {stayMonths !== null && stayMonths >= 12 && (
                      <p className="dog-card__longstay">
                        {formatShelterStay(stayMonths)}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav className="dogs-pagination" aria-label="Paginare câini">
              <button
                type="button"
                className="dogs-select"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                ← Pagina anterioară
              </button>
              <span className="dogs-count">
                Pagina {page + 1} din {totalPages}
              </span>
              <button
                type="button"
                className="dogs-select"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                Pagina următoare →
              </button>
            </nav>
          )}
        </>
      )}

      {selectedSummary && (
        <div
          className="dog-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dog-modal-title"
          onClick={closeDogModal}
        >
          <div className="dog-modal" onClick={(e) => e.stopPropagation()}>
            <div className="dog-modal__gallery">
              <div
                className={`dog-modal__media ${
                  activeMedia?.url ? "dog-modal__media--zoomable" : ""
                }`}
                onClick={() => {
                  if (activeMedia?.url) setLightboxOpen(true);
                }}
                role={activeMedia?.url ? "button" : undefined}
                tabIndex={activeMedia?.url ? 0 : undefined}
                onKeyDown={(e) => {
                  if (
                    activeMedia?.url &&
                    (e.key === "Enter" || e.key === " ")
                  ) {
                    e.preventDefault();
                    setLightboxOpen(true);
                  }
                }}
                title={
                  activeMedia?.url ? "Click pentru a mări imaginea" : undefined
                }
              >
                <DogPhoto
                  urls={[activeMedia?.url]}
                  alt={
                    activeMedia?.alt_text || getDogDisplayTitle(selectedSummary)
                  }
                  label={getDogDisplayTitle(selectedSummary)}
                  subtitle={selectedDetail?.markings || selectedSummary.breed}
                />
                {activeMedia?.url && (
                  <span className="dog-modal__zoom-hint">Mărește ⤢</span>
                )}
              </div>

              {modalVisualMedia.length > 1 && (
                <div className="dog-modal__thumbs">
                  {modalVisualMedia.map((item, index) => (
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
                      <img
                        src={resolveMediaUrl(item.url)}
                        alt={item.alt_text || ""}
                        onError={() =>
                          setBrokenThumbIds((prev) =>
                            prev.includes(item.id) ? prev : [...prev, item.id]
                          )
                        }
                      />
                    </button>
                  ))}
                </div>
              )}

              {modalAudioMedia.length > 0 && (
                <div className="dog-modal__audio">
                  {modalAudioMedia.map((clip, idx) => (
                    <div key={clip.id} className="dog-modal__audio-item">
                      <span>{clip.alt_text || `Sunet ${idx + 1}`}</span>
                      <audio controls src={resolveMediaUrl(clip.url)} />
                    </div>
                  ))}
                </div>
              )}

              {(selectedDetail?.status ?? selectedSummary.status) ===
                "available" && (
                <div className="dog-adopt dog-adopt--sidebar">
                  <h3 className="dog-adopt__title">Cere adopția</h3>
                  {!user ? (
                    <p className="dog-adopt__hint">
                      <Link to="/login">Autentifică-te (Login)</Link> sau{" "}
                      <Link to="/register">creează un cont (Register)</Link>{" "}
                      pentru a trimite o cerere de adopție pentru{" "}
                      {getDogDisplayTitle(selectedSummary)}.
                    </p>
                  ) : adoptionSuccess ? (
                    <p className="dog-adopt__success" role="status">
                      Cererea ta de adopție pentru{" "}
                      {getDogDisplayTitle(selectedSummary)} a fost înregistrată!
                      Echipa adăpostului o va analiza în curând.
                    </p>
                  ) : (
                    <form
                      className="dog-adopt__form"
                      onSubmit={handleAdoptionSubmit}
                      noValidate
                    >
                      <textarea
                        className="dog-adopt__textarea"
                        rows={3}
                        maxLength={2000}
                        value={adoptionMessage}
                        onChange={(e) => setAdoptionMessage(e.target.value)}
                        placeholder="Scrie câteva detalii despre tine, locuință sau alte animale (opțional)..."
                      />
                      <label className="dog-adopt__consent">
                        <input
                          type="checkbox"
                          checked={adoptionConsent}
                          onChange={(e) => setAdoptionConsent(e.target.checked)}
                        />
                        <span>
                          Sunt de acord cu prelucrarea datelor personale pentru
                          procesarea cererii de adopție.
                        </span>
                      </label>
                      {adoptionError && (
                        <p className="dog-adopt__error" role="alert">
                          {adoptionError}
                        </p>
                      )}
                      <button
                        type="submit"
                        className="dog-adopt__submit"
                        disabled={adoptionSubmitting}
                      >
                        {adoptionSubmitting
                          ? "Se trimite..."
                          : "Trimite cererea de adopție"}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            <div className="dog-modal__content">
              <div className="dog-modal__head">
                <div>
                  <h2 id="dog-modal-title" className="dog-modal__title">
                    {getDogDisplayTitle(selectedSummary)}
                  </h2>
                  <span className="dog-modal__status">
                    {STATUS_LABELS[selectedDetail?.status ?? selectedSummary.status]}
                  </span>
                </div>
                <button
                  type="button"
                  className="dog-modal__close"
                  onClick={closeDogModal}
                >
                  Închide
                </button>
              </div>

              {detailLoading && (
                <p className="dog-modal__desc">Se încarcă fișa completă...</p>
              )}

              {detailError && (
                <p className="dogs-notice dogs-notice--error" role="alert">
                  {detailError}
                </p>
              )}

              {selectedDetail?.description && (
                <p className="dog-modal__desc">{selectedDetail.description}</p>
              )}

              <dl className="dog-facts">
                <div>
                  <dt>Nume</dt>
                  <dd>
                    {selectedDetail?.name ?? selectedSummary.name ?? "-"}
                  </dd>
                </div>
                <div>
                  <dt>Rasă</dt>
                  <dd>{selectedSummary.breed}</dd>
                </div>
                <div>
                  <dt>Vârstă</dt>
                  <dd>
                    {AGE_GROUP_LABELS[selectedSummary.age_group]}
                    {selectedDetail?.approx_birth_date
                      ? ` (${selectedDetail.approx_birth_date})`
                      : ""}
                  </dd>
                </div>
                <div>
                  <dt>Sex</dt>
                  <dd>{SEX_LABELS[selectedSummary.sex]}</dd>
                </div>
                <div>
                  <dt>Talie</dt>
                  <dd>{SIZE_LABELS[selectedSummary.size]}</dd>
                </div>
                <div>
                  <dt>Nr. identificare</dt>
                  <dd>
                    {selectedDetail?.identification_number ??
                      selectedSummary.identification_number ??
                      "-"}
                  </dd>
                </div>
                <div>
                  <dt>Data capturării</dt>
                  <dd>
                    {selectedDetail?.intake_date ??
                      selectedSummary.intake_date ??
                      "-"}
                  </dd>
                </div>
                <div>
                  <dt>Locul capturării</dt>
                  <dd>
                    {selectedDetail?.capture_location ??
                      selectedSummary.capture_location ??
                      "-"}
                  </dd>
                </div>
                <div className="dog-facts__full">
                  <dt>Semnalmente</dt>
                  <dd>
                    {selectedDetail?.markings ??
                      selectedSummary.markings ??
                      "-"}
                  </dd>
                </div>

                {selectedDetail && (
                  <>
                    <div>
                      <dt>Temperament</dt>
                      <dd>
                        {selectedDetail.temperament
                          ? TEMPERAMENT_LABELS[selectedDetail.temperament]
                          : "-"}
                      </dd>
                    </div>
                    <div>
                      <dt>Nivel de energie</dt>
                      <dd>
                        {selectedDetail.energy_level
                          ? ENERGY_LABELS[selectedDetail.energy_level]
                          : "-"}
                      </dd>
                    </div>
                    <div>
                      <dt>Blană &amp; năpârlire</dt>
                      <dd>
                        {[
                          selectedDetail.coat_type
                            ? COAT_LABELS[selectedDetail.coat_type]
                            : null,
                          selectedDetail.shedding_level
                            ? SHEDDING_LABELS[selectedDetail.shedding_level]
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "-"}
                      </dd>
                    </div>
                    <div>
                      <dt>Dresaj &amp; lătrat</dt>
                      <dd>
                        {[
                          selectedDetail.trainability
                            ? TRAINABILITY_LABELS[selectedDetail.trainability]
                            : null,
                          selectedDetail.barking_level
                            ? BARKING_LABELS[selectedDetail.barking_level]
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "-"}
                      </dd>
                    </div>
                    <div className="dog-facts__full">
                      <dt>Compatibilitate</dt>
                      <dd>
                        {selectedDetail.compatibility
                          ? COMPATIBILITY_LABELS[selectedDetail.compatibility]
                          : "-"}
                      </dd>
                    </div>
                    <div>
                      <dt>Poate sta singur</dt>
                      <dd>
                        {selectedDetail.can_stay_alone
                          ? ALONE_LABELS[selectedDetail.can_stay_alone]
                          : "-"}
                      </dd>
                    </div>
                    <div>
                      <dt>Curte / locuință</dt>
                      <dd>
                        {selectedDetail.yard_requirement
                          ? YARD_LABELS[selectedDetail.yard_requirement]
                          : "-"}
                      </dd>
                    </div>
                    <div className="dog-facts__full">
                      <dt>Starea medicală</dt>
                      <dd>
                        {[
                          selectedDetail.medical_status,
                          selectedDetail.is_vaccinated === true
                            ? "Vaccinat"
                            : selectedDetail.is_vaccinated === false
                              ? "Nevaccinat"
                              : null,
                          selectedDetail.is_microchipped === true
                            ? "Microcipat"
                            : selectedDetail.is_microchipped === false
                              ? "Fără microcip"
                              : null,
                          selectedDetail.is_neutered === true
                            ? "Sterilizat"
                            : selectedDetail.is_neutered === false
                              ? "Nesterilizat"
                              : null,
                          selectedDetail.has_special_medical_needs === true
                            ? "Nevoi medicale speciale"
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "-"}
                      </dd>
                    </div>
                    <div className="dog-facts__full">
                      <dt>Comportament &amp; obiceiuri</dt>
                      <dd>
                        {[
                          selectedDetail.leash_trained === true
                            ? "Merge în lesă"
                            : selectedDetail.leash_trained === false
                              ? "Necesită acomodare în lesă"
                              : null,
                          selectedDetail.car_trained === true
                            ? "Obișnuit cu mașina"
                            : null,
                          selectedDetail.can_climb_stairs === true
                            ? "Poate urca scări"
                            : selectedDetail.can_climb_stairs === false
                              ? "Nu poate urca scări"
                              : null,
                          selectedDetail.food_aggression === true
                            ? "Sensibil în jurul hranei"
                            : null,
                          selectedDetail.prey_drive === true
                            ? "Instinct de vânătoare"
                            : null,
                          selectedDetail.other_behavioral_issues === true
                            ? "Alte nevoi comportamentale"
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "-"}
                      </dd>
                    </div>
                  </>
                )}
              </dl>

              {medicalRecords.length > 0 && (
                <div className="dog-medical-history">
                  <h3 className="dog-adopt__title">Istoric medical</h3>
                  <ul className="dog-medical-list">
                    {medicalRecords.map((rec) => (
                      <li key={rec.id}>
                        <strong>{rec.record_date}</strong> ·{" "}
                        <span className="dog-medical-type">{rec.type}</span>
                        {rec.notes ? ` — ${rec.notes}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {lightboxOpen && activeMedia?.url && (
        <div
          className="dog-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Vizualizare imagine mărită"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            className="dog-lightbox__close"
            onClick={() => setLightboxOpen(false)}
            aria-label="Închide imaginea mărită"
          >
            ✕
          </button>

          {modalVisualMedia.length > 1 && (
            <button
              type="button"
              className="dog-lightbox__nav dog-lightbox__nav--prev"
              onClick={(e) => {
                e.stopPropagation();
                setActiveMediaIndex(
                  (i) => (i - 1 + modalVisualMedia.length) % modalVisualMedia.length
                );
              }}
              aria-label="Imaginea anterioară"
            >
              ‹
            </button>
          )}

          <img
            src={resolveMediaUrl(activeMedia.url)}
            alt={activeMedia.alt_text || (selectedSummary ? getDogDisplayTitle(selectedSummary) : "")}
            className="dog-lightbox__img"
            onClick={(e) => e.stopPropagation()}
          />

          {modalVisualMedia.length > 1 && (
            <button
              type="button"
              className="dog-lightbox__nav dog-lightbox__nav--next"
              onClick={(e) => {
                e.stopPropagation();
                setActiveMediaIndex((i) => (i + 1) % modalVisualMedia.length);
              }}
              aria-label="Imaginea următoare"
            >
              ›
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default DogsPage;
