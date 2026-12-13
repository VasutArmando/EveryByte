import axios from "axios";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getApiErrorMessage, resolveMediaUrl } from "../../api/axios";
import { fetchEvents } from "../../api/events.api";
import { fetchStories } from "../../api/stories.api";
import type { ShelterEvent, SuccessStory } from "../../types";
import "./home.css";

type AboutTab = "cine-suntem" | "misiune" | "istoric";

const HERO_IMAGE = "/images/caine-boxa-hero.jpg";
const ABOUT_IMAGE = "/images/caine-boxa-despre.jpg";

const TAB_LABELS: { id: AboutTab; label: string }[] = [
  { id: "cine-suntem", label: "Cine suntem" },
  { id: "misiune", label: "Misiunea noastră" },
  { id: "istoric", label: "Context instituțional" },
];

function formatEventDate(ev: ShelterEvent): string {
  if (ev.date_label) return ev.date_label;
  const parsed = new Date(ev.starts_at);
  if (Number.isNaN(parsed.getTime())) return ev.starts_at;
  return parsed.toISOString().slice(0, 10);
}

function splitParagraphs(description: string | null): string[] {
  if (!description) return [];
  return description
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function ShelterPhoto({
  src,
  alt,
  filename,
}: {
  src: string;
  alt: string;
  filename: string;
}) {
  const [missing, setMissing] = useState(false);

  if (missing) {
    return (
      <div className="home-photo-placeholder">
        <strong>Poză câine de talie medie din adăpost</strong>
        <span>
          Salvează imaginea în <code>frontend/public/images/{filename}</code>
        </span>
      </div>
    );
  }

  return <img src={src} alt={alt} onError={() => setMissing(true)} />;
}

function StoryPhoto({ story }: { story: SuccessStory }) {
  const [failed, setFailed] = useState<string[]>([]);
  const candidates = [
    story.dog.primary_gif?.url,
    story.dog.primary_image?.url,
  ]
    .map((u) => resolveMediaUrl(u))
    .filter((u): u is string => Boolean(u));
  const src = candidates.find((u) => !failed.includes(u));
  const label = story.dog.box_number
    ? `Boxa ${story.dog.box_number}`
    : story.dog.name || `Câine #${story.dog.id}`;

  if (!src) {
    return (
      <div className="home-story__fallback">
        <strong>{label}</strong>
        <span>{story.dog.breed}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={story.title}
      loading="lazy"
      onError={() => setFailed((prev) => [...prev, src])}
    />
  );
}

export function HomePage() {
  const [activeTab, setActiveTab] = useState<AboutTab>("cine-suntem");
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [events, setEvents] = useState<ShelterEvent[]>([]);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [stories, setStories] = useState<SuccessStory[]>([]);
  const [storiesLoaded, setStoriesLoaded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetchEvents({ limit: 50 }, controller.signal)
      .then((res) => {
        setEvents(res.items);
        setEventsError(null);
        setEventsLoaded(true);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setEventsError(
          getApiErrorMessage(err, "Nu s-au putut încărca evenimentele.")
        );
        setEventsLoaded(true);
      });

    fetchStories(false, controller.signal)
      .then((res) => {
        setStories(res.items);
        setStoriesLoaded(true);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setStoriesLoaded(true);
      });

    return () => controller.abort();
  }, []);

  const visibleEvents = showAllEvents ? events : events.slice(0, 2);

  return (
    <div className="home-page">
      <div
        className="home-topbar"
        aria-label="Date de contact rapide"
        style={{ backgroundColor: "#1f3d34", color: "#f6f1e9" }}
      >
        <div className="home-wrap home-topbar__inner">
          <div className="home-topbar__group">
            <span style={{ color: "#f6f1e9" }}>
              Telefon:{" "}
              <a href="tel:+40264415788" style={{ color: "#f6f1e9" }}>
                +0264 415788
              </a>{" "}
              (în timpul programului de lucru afișat)
            </span>
            <span
              className="home-topbar__sep"
              aria-hidden="true"
              style={{ color: "#f6f1e9" }}
            >
              |
            </span>
            <span style={{ color: "#f6f1e9" }}>Fax: +0372 003500</span>
          </div>
          <div className="home-topbar__group">
            <span style={{ color: "#f6f1e9" }}>
              Email:{" "}
              <a
                href="mailto:cgcfs@domeniulpublicnapoca.ro"
                style={{ color: "#f6f1e9" }}
              >
                cgcfs@domeniulpublicnapoca.ro
              </a>
            </span>
          </div>
        </div>
      </div>

      <section className="home-hero">
        <div className="home-wrap home-hero__grid">
          <div>
            <span className="home-kicker">
              Centrul de Gestionare Câini Fără Stăpân · Str. Bobâlnei, nr. 65
            </span>
            <h1 className="home-hero__title">
              Ce merită să știi înainte să adopți un câine
            </h1>
            <p className="home-hero__lead">
              Majoritatea câinilor din boxele adăpostului sunt metiși de talie
              medie care așteaptă răbdători o familie. Vezi câinii disponibili
              și vino să îi cunoști pe Strada Bobâlnei, nr. 65, Cluj-Napoca.
            </p>
            <div className="home-hero__actions">
              <Link
                className="home-btn home-btn--primary"
                to="/caini"
                style={{
                  backgroundColor: "#1f3d34",
                  borderColor: "#1f3d34",
                  color: "#f6f1e9",
                }}
              >
                Vezi câinii disponibili
              </Link>
              <a href="#evenimente" className="home-btn home-btn--ghost">
                Evenimente și campanii
              </a>
            </div>
          </div>

          <figure className="home-hero__figure">
            <ShelterPhoto
              src={HERO_IMAGE}
              alt="Câine metis de talie medie din adăpostul CGCFS Cluj-Napoca"
              filename="caine-boxa-hero.jpg"
            />
          </figure>
        </div>
      </section>

      <section className="home-section home-section--alt" id="despre">
        <div className="home-wrap home-about__grid">
          <div className="home-about__photo">
            <ShelterPhoto
              src={ABOUT_IMAGE}
              alt="Câine de talie medie din boxele adăpostului așteptând adopția"
              filename="caine-boxa-despre.jpg"
            />
          </div>

          <div>
            <span className="home-kicker">Despre centru</span>
            <h2 className="home-section__title">
              Cine suntem și cum lucrăm pentru comunitate
            </h2>

            <div className="home-tabs" role="tablist" aria-label="Despre CGCFS">
              {TAB_LABELS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`home-tab ${isActive ? "home-tab--active" : ""}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === "cine-suntem" && (
              <>
                <p className="home-copy">
                  CGCFS funcționează ca serviciu public dedicat gestionării
                  câinilor fără stăpân de pe raza municipiului Cluj-Napoca, cu
                  finanțare din bugetul local al Consiliului Local Cluj-Napoca.
                </p>
                <p className="home-copy">
                  Echipa asigură adăpostirea, hrănirea, îngrijirea veterinară și
                  sterilizarea animalelor, facilitând întâlnirile directe dintre
                  câini și viitorii adoptatori.
                </p>
              </>
            )}

            {activeTab === "misiune" && (
              <>
                <p className="home-copy">
                  Obiectivul principal este promovarea adopțiilor responsabile
                  și reducerea timpului petrecut de câini în adăpost, inclusiv
                  pentru animalele adulte sau aflate de mai multe luni în centru.
                </p>
                <p className="home-copy">
                  Prin prezentarea clară a temperamentului și a nevoilor
                  fiecărui câine, fiecare adopție devine mai ușor de potrivit cu
                  stilul de viață al familiei.
                </p>
              </>
            )}

            {activeTab === "istoric" && (
              <>
                <p className="home-copy">
                  Structura publică din care face parte centrul își are originea
                  în anul 1970, ca serviciu municipal pentru parcuri și străzi
                  aflat în subordinea Primăriei Cluj-Napoca.
                </p>
                <p className="home-copy">
                  În 1991 a fost reorganizată în baza Legii nr. 15/1990 și a
                  Deciziei Prefecturii Cluj nr. 510/1990 ca regie autonomă cu
                  personalitate juridică și autonomie financiară, administrând
                  bunurile din patrimoniul propriu.
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="home-section" id="evenimente">
        <div className="home-wrap">
          <div className="home-section__head">
            <div>
              <span className="home-kicker">Calendar și anunțuri publice</span>
              <h2 className="home-section__title">Evenimente și campanii</h2>
            </div>
            {events.length > 2 && (
              <button
                type="button"
                className="home-btn home-btn--ghost"
                onClick={() => setShowAllEvents((prev) => !prev)}
              >
                {showAllEvents
                  ? "Arată doar ultimele 2 evenimente"
                  : `Vezi toate evenimentele (${events.length})`}
              </button>
            )}
          </div>

          {!eventsLoaded && (
            <p className="home-copy">Se încarcă evenimentele...</p>
          )}

          {eventsLoaded && eventsError && (
            <p className="home-copy" role="alert">
              {eventsError}
            </p>
          )}

          {eventsLoaded && !eventsError && events.length === 0 && (
            <p className="home-copy">
              Nu există evenimente publicate momentan.
            </p>
          )}

          {eventsLoaded && !eventsError && visibleEvents.length > 0 && (
            <div className="home-events-list">
              {visibleEvents.map((ev) => {
                const paragraphs = splitParagraphs(ev.description);
                return (
                  <article key={ev.id} className="home-event">
                    <div className="home-event__aside">
                      <span className="home-event__date">
                        {formatEventDate(ev)}
                      </span>
                      {ev.location && (
                        <span className="home-event__place">{ev.location}</span>
                      )}
                    </div>

                    <div>
                      {ev.tag && <span className="home-event__tag">{ev.tag}</span>}
                      <h3 className="home-event__title">{ev.title}</h3>
                      {paragraphs.map((text, index) => (
                        <p key={index} className="home-copy">
                          {text}
                        </p>
                      ))}
                      {ev.contact && (
                        <p className="home-event__meta">{ev.contact}</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="home-section home-section--alt" id="povesti">
        <div className="home-wrap">
          <div className="home-section__head">
            <div>
              <span className="home-kicker">Câini adoptați</span>
              <h2 className="home-section__title">Povești de succes</h2>
            </div>
            <Link to="/caini" className="home-btn home-btn--ghost">
              Adoptă și tu un prieten →
            </Link>
          </div>

          {!storiesLoaded ? (
            <p className="home-copy">Se încarcă poveștile de succes...</p>
          ) : stories.length === 0 ? (
            <p className="home-copy">
              Primele povești ale câinilor adoptați vor fi publicate în curând.
            </p>
          ) : (
            <div className="home-stories-grid">
              {stories.map((story) => {
                const dogLabel = story.dog.box_number
                  ? `Boxa ${story.dog.box_number}`
                  : story.dog.name || `Câine #${story.dog.id}`;
                return (
                  <article key={story.id} className="home-story">
                    <div className="home-story__media">
                      <StoryPhoto story={story} />
                      <span className="home-story__badge">Adoptat</span>
                    </div>
                    <div className="home-story__body">
                      <span className="home-story__dog">
                        {dogLabel}
                        {story.dog.name && story.dog.box_number
                          ? ` · ${story.dog.name}`
                          : ""}{" "}
                        · {story.dog.breed}
                      </span>
                      <h3 className="home-story__title">{story.title}</h3>
                      <p className="home-story__text">{story.body}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="home-section" id="program">
        <div className="home-wrap">
          <span className="home-kicker">Vizite și contact</span>
          <h2 className="home-section__title">Program cu publicul</h2>

          <div className="home-visit__grid">
            <div>
              <table className="home-hours">
                <tbody>
                  <tr>
                    <th scope="row">Luni – Marți</th>
                    <td>07:00 – 15:00</td>
                  </tr>
                  <tr>
                    <th scope="row">Miercuri</th>
                    <td>07:00 – 17:00</td>
                  </tr>
                  <tr>
                    <th scope="row">Joi – Vineri</th>
                    <td>07:00 – 15:00</td>
                  </tr>
                  <tr>
                    <th scope="row">Sâmbătă – Duminică</th>
                    <td>09:00 – 11:00</td>
                  </tr>
                </tbody>
              </table>

              <ul className="home-contact-list">
                <li>
                  <strong>Adresă:</strong> Str. Bobâlnei, nr. 65, Cluj-Napoca
                </li>
                <li>
                  <strong>Telefon:</strong>{" "}
                  <a href="tel:+40264415788">+0264 415788</a> (în timpul
                  programului de lucru afișat) · Fax: +0372 003500
                </li>
                <li>
                  <strong>Email:</strong>{" "}
                  <a href="mailto:cgcfs@domeniulpublicnapoca.ro">
                    cgcfs@domeniulpublicnapoca.ro
                  </a>
                </li>
              </ul>
            </div>

            <div className="home-map">
              <iframe
                title="Harta CGCFS — Str. Bobâlnei, nr. 65, Cluj-Napoca"
                src="https://maps.google.com/maps?q=Strada+Bobalnei+65,+Cluj-Napoca,+Romania&t=&z=16&ie=UTF8&iwloc=&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <a
                href="https://www.google.com/maps/search/?api=1&query=Strada+Bobalnei+65,+Cluj-Napoca,+Romania"
                target="_blank"
                rel="noreferrer"
                className="home-map__link"
              >
                Deschide Str. Bobâlnei, nr. 65 în Google Maps →
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="home-footer">
        <div className="home-wrap home-footer__inner">
          <div className="home-footer__brand">
            <img
              src="/images/logo-cgcfs.png"
              alt="Centrul de Gestionare Câini Fără Stăpân"
              className="home-footer__logo"
            />
            <span>CGCFS Cluj-Napoca · Str. Bobâlnei, nr. 65</span>
          </div>
          <span>
            Telefon: +0264 415788 · Fax: +0372 003500 ·
            cgcfs@domeniulpublicnapoca.ro
          </span>
        </div>
      </footer>
    </div>
  );
}