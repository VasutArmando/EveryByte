import { useState } from "react";
import { Link } from "react-router-dom";
import { getApiErrorMessage, resolveMediaUrl } from "../../api/axios";
import { matchDogs } from "../../api/dogs.api";
import type {
  AgeGroup,
  DogMatchItem,
  DogMatchRequest,
  DogSize,
  Sex,
} from "../../types";
import "./match-quiz.css";

const AGE_LABELS: Record<AgeGroup, string> = {
  puppy: "Pui",
  junior: "Junior",
  young_adult: "Tânăr",
  adult: "Adult",
  senior: "Senior",
};

const SIZE_LABELS: Record<DogSize, string> = {
  toy: "Foarte mică",
  small: "Mică",
  medium: "Medie",
  large: "Mare",
  giant: "Foarte mare",
};

const SEX_LABELS: Record<Sex, string> = {
  male: "Mascul",
  female: "Femelă",
};

function dogTitle(dog: DogMatchItem["dog"]): string {
  if (dog.box_number) {
    return /^boxa\b/i.test(dog.box_number)
      ? dog.box_number
      : `Boxa ${dog.box_number}`;
  }
  return dog.name || `Câine #${dog.id}`;
}

function MatchThumb({ dog, title }: { dog: DogMatchItem["dog"]; title: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const candidates = [dog.primary_gif?.url, dog.primary_image?.url]
    .map((u) => resolveMediaUrl(u))
    .filter((u): u is string => Boolean(u));
  const src = candidates.find((u) => !failed.includes(u));

  if (!src) {
    return (
      <div className="quiz-card__fallback">
        <strong>{title}</strong>
        <span>{dog.breed}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={title}
      loading="lazy"
      onError={() => setFailed((prev) => [...prev, src])}
    />
  );
}

const DEFAULT_ANSWERS: DogMatchRequest = {
  housing: "apartment_elevator",
  has_yard: false,
  household: "adults_only",
  hours_alone: "few_hours",
  activity_level: "moderate",
};

export function MatchQuizPage() {
  const [answers, setAnswers] = useState<DogMatchRequest>(DEFAULT_ANSWERS);
  const [results, setResults] = useState<DogMatchItem[] | null>(null);
  const [evaluated, setEvaluated] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFindMatches() {
    setLoading(true);
    setError(null);
    try {
      const res = await matchDogs(answers, 12);
      setResults(res.items);
      setEvaluated(res.total_evaluated);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Nu s-a putut calcula potrivirea momentan.")
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="quiz-page">
      <header className="quiz-header">
        <div>
          <span className="quiz-kicker">
            Chestionar interactiv · CGCFS Cluj-Napoca
          </span>
          <h1 className="quiz-title">Ce câine ți se potrivește?</h1>
          <p className="quiz-subtitle">
            Răspunde la 5 întrebări scurte despre stilul tău de viață și îți
            ordonăm câinii disponibili în funcție de compatibilitate.
          </p>
        </div>

        <Link to="/caini" className="quiz-link">
          Vezi toți câinii →
        </Link>
      </header>

      <div className="quiz-grid">
        <div className="quiz-step">
          <span className="quiz-step__num">1 / 5</span>
          <h2 className="quiz-step__q">Unde locuiești?</h2>
          <div className="quiz-options">
            {[
              { value: "apartment_no_elevator", label: "Apartament fără lift" },
              { value: "apartment_elevator", label: "Apartament cu lift / parter" },
              { value: "house_yard", label: "Casă" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`quiz-opt ${
                  answers.housing === opt.value ? "quiz-opt--active" : ""
                }`}
                onClick={() =>
                  setAnswers((prev) => ({
                    ...prev,
                    housing: opt.value as DogMatchRequest["housing"],
                    has_yard:
                      opt.value === "house_yard" ? true : prev.has_yard,
                  }))
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="quiz-step">
          <span className="quiz-step__num">2 / 5</span>
          <h2 className="quiz-step__q">Ai acces la o curte împrejmuită?</h2>
          <div className="quiz-options">
            {[
              { value: true, label: "Da, am curte împrejmuită" },
              { value: false, label: "Nu, doar plimbări afară" },
            ].map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                className={`quiz-opt ${
                  answers.has_yard === opt.value ? "quiz-opt--active" : ""
                }`}
                onClick={() =>
                  setAnswers((prev) => ({ ...prev, has_yard: opt.value }))
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="quiz-step">
          <span className="quiz-step__num">3 / 5</span>
          <h2 className="quiz-step__q">Cine mai locuiește cu tine?</h2>
          <div className="quiz-options">
            {[
              { value: "adults_only", label: "Doar adulți (fără alte animale)" },
              { value: "kids_only", label: "Familie cu copii" },
              { value: "pets_only", label: "Am deja alte animale" },
              { value: "kids_and_pets", label: "Copii și alte animale" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`quiz-opt ${
                  answers.household === opt.value ? "quiz-opt--active" : ""
                }`}
                onClick={() =>
                  setAnswers((prev) => ({
                    ...prev,
                    household: opt.value as DogMatchRequest["household"],
                  }))
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="quiz-step">
          <span className="quiz-step__num">4 / 5</span>
          <h2 className="quiz-step__q">
            Cât timp va rămâne câinele singur acasă zilnic?
          </h2>
          <div className="quiz-options">
            {[
              { value: "short", label: "Puțin (< 2 ore, lucrez de acasă)" },
              { value: "few_hours", label: "Moderat (2–5 ore)" },
              { value: "most_day", label: "Program normal (6–8+ ore)" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`quiz-opt ${
                  answers.hours_alone === opt.value ? "quiz-opt--active" : ""
                }`}
                onClick={() =>
                  setAnswers((prev) => ({
                    ...prev,
                    hours_alone: opt.value as DogMatchRequest["hours_alone"],
                  }))
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="quiz-step quiz-step--full">
          <span className="quiz-step__num">5 / 5</span>
          <h2 className="quiz-step__q">
            Câtă mișcare îți dorești să faceți împreună?
          </h2>
          <div className="quiz-options">
            {[
              { value: "calm", label: "Plimbări liniștite (20–40 min/zi)" },
              { value: "moderate", label: "Plimbări zilnice active (45–60 min/zi)" },
              { value: "active", label: "Foarte activ / alergare / drumeții (60+ min/zi)" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`quiz-opt ${
                  answers.activity_level === opt.value ? "quiz-opt--active" : ""
                }`}
                onClick={() =>
                  setAnswers((prev) => ({
                    ...prev,
                    activity_level:
                      opt.value as DogMatchRequest["activity_level"],
                  }))
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="quiz-actions">
        <button
          type="button"
          className="quiz-submit"
          disabled={loading}
          onClick={handleFindMatches}
        >
          {loading
            ? "Se calculează compatibilitatea..."
            : "Vezi câinii potriviți pentru mine"}
        </button>
      </div>

      {error && (
        <p className="quiz-error" role="alert">
          {error}
        </p>
      )}

      {results !== null && (
        <div className="quiz-results">
          <div className="quiz-results__head">
            <h2>Recomandările tale ({results.length} din {evaluated} disponibili)</h2>
          </div>

          {results.length === 0 ? (
            <p className="quiz-empty">
              Nu există câini disponibili momentan în adăpost.
            </p>
          ) : (
            <div className="quiz-cards">
              {results.map(({ dog, score, reasons }) => {
                const title = dogTitle(dog);
                return (
                  <Link
                    key={dog.id}
                    to={`/caini?dog=${dog.id}`}
                    className="quiz-card"
                  >
                    <div className="quiz-card__media">
                      <MatchThumb dog={dog} title={title} />
                      <span className="quiz-score">{score}% potrivire</span>
                    </div>
                    <div className="quiz-card__body">
                      <div className="quiz-card__top">
                        <h3>{title}</h3>
                        <span>
                          {AGE_LABELS[dog.age_group]} · {SEX_LABELS[dog.sex]}
                        </span>
                      </div>
                      <p className="quiz-card__meta">
                        {dog.breed} · {SIZE_LABELS[dog.size]}
                        {dog.name ? ` · Nume: ${dog.name}` : ""}
                      </p>
                      <ul className="quiz-reasons">
                        {reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default MatchQuizPage;
