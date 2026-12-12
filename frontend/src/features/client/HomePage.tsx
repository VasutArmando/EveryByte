import { useState } from "react";
import { Link } from "react-router-dom";
import "./home.css";

type AboutTab = "cine-suntem" | "misiune" | "istoric";

interface ShelterEvent {
  id: string;
  dateLabel: string;
  tag: string;
  location?: string;
  title: string;
  paragraphs: string[];
  contact?: string;
}

const HERO_IMAGE = "/images/caine-boxa-hero.jpg";
const ABOUT_IMAGE = "/images/caine-boxa-despre.jpg";

const TAB_LABELS: { id: AboutTab; label: string }[] = [
  { id: "cine-suntem", label: "Cine suntem" },
  { id: "misiune", label: "Misiunea noastră" },
  { id: "istoric", label: "Context instituțional" },
];

const SHELTER_EVENTS: ShelterEvent[] = [
  {
    id: "sterilizare-2026",
    dateLabel: "2026",
    tag: "Campanie activă",
    location: "Cluj-Napoca",
    title:
      "Program multianual de sterilizare a pisicilor de rasă comună și a metișilor",
    paragraphs: [
      "Prin HCL nr. 68/16.02.2026 a fost aprobat Programul multianual de sterilizare a pisicilor de rasă comună și a metișilor fără stăpân de pe raza municipiului Cluj-Napoca. Pentru anul 2026 a fost alocată din bugetul local suma de 123.900 lei (fără TVA), care acoperă anestezia, intervenția de sterilizare, tratamentul postoperator și cazarea pentru minimum o noapte în perioada postoperatorie.",
      "Domeniul Public Napoca a contractat serviciile de sterilizare prin contractul nr. 18/17.03.2026 cu SC Healthy Pet Center SRL, iar capturarea și transportul sunt realizate cu sprijinul voluntarilor Asociației Nuca Animal Welfare.",
    ],
    contact:
      "Sesizări: +40 724 534 425 (luni–vineri, 09:00–17:00) · asociatia_nuca@yahoo.com",
  },
  {
    id: "adopta-2026",
    dateLabel: "2026-05-02",
    tag: "Proiect de adopție",
    location: "Cluj-Napoca",
    title: "Adoptă un prieten pe viață!",
    paragraphs: [
      "Prin HCL 69/16.02.2026 a fost aprobat proiectul „ADOPTĂ UN PRIETEN PE VIAȚĂ” și încheierea unui protocol de cooperare între Municipiul Cluj-Napoca, Domeniul Public Napoca SA – Centrul de gestionare câini fără stăpân, Clubul Sportiv Universitatea Cluj, Asociația Sportivă Fotbal Club Universitatea Cluj, ACS U-BT Cluj-Napoca, Sala Polivalentă SA – BT Arena Cluj, Direcția Județeană pentru Sport și Tinere Cluj și Inspectoratul de Poliție Județean Cluj – Biroul Protecția Animalelor.",
      "Scopul proiectului este promovarea adopției câinilor fără stăpân din adăpostul public și informarea comunității privind importanța sterilizării ca modalitate de prevenție a înmulțirii necontrolate. Sportivii cluburilor clujene partenere promovează câinii din adăpost și încurajează comportamente responsabile față de animale.",
    ],
  },
  {
    id: "sterilizare-2024",
    dateLabel: "2024",
    tag: "Arhivă 2024",
    location: "Cluj-Napoca",
    title:
      "Programul multianual de sterilizare a pisicilor de rasă comună și a metișilor (etapa 2024)",
    paragraphs: [
      "Prin HCL nr. 682/11.10.2024 a fost aprobat Programul multianual de sterilizare pentru pisicile de rasă comună și metișii fără stăpân din municipiul Cluj-Napoca, cu o alocare pe anul 2024 de 35.000 lei (fără TVA) din bugetul local pentru anestezie, operația de sterilizare, tratament postoperator și cel puțin o noapte de cazare.",
      "Serviciile au fost contractate de RADP Cluj-Napoca prin contractul nr. 135/24.10.2024 cu SC Healthy Pet Center SRL, cu implicarea voluntarilor asociației Nuca Animal Welfare pentru capturare și transport la cabinet.",
    ],
    contact:
      "Sesizări: +40 724 534 425 (luni–vineri, 09:00–17:00) · asociatia_nuca@yahoo.com",
  },
  {
    id: "ziua-animalelor-2024",
    dateLabel: "2024-04-04",
    tag: "Arhivă 2024",
    location: "Str. Bobâlnei, nr. 65",
    title: "Ziua internațională a animalelor fără stăpân",
    paragraphs: [
      "Cu ocazia Zilei Internaționale a Animalelor fără Stăpân, centrul de pe strada Bobâlnei nr. 65 a fost deschis în data de 04.04.2024 între orele 10:00 și 20:00, precum și sâmbătă, 6 aprilie, între orele 10:00 și 14:00, pentru întâlnirea cu câinii din adăpost și adopție.",
    ],
  },
  {
    id: "ziua-animalelor-2018",
    dateLabel: "2018-04-04",
    tag: "Arhivă 2018",
    location: "Str. Bobâlnei, nr. 65",
    title: "Ziua internațională a animalelor fără stăpân",
    paragraphs: [
      "În data de 04.04.2018 (program 10:00–20:00), la centru erau adăpostiți 280 de câini fără stăpân. Evenimentul a fost organizat în colaborare cu Asociația de protecție a animalelor NUCA, care a oferit un kit de adopție cadou tuturor câinilor adoptați în ziua respectivă.",
    ],
  },
  {
    id: "ziua-animalelor-2017",
    dateLabel: "2017-04-04",
    tag: "Arhivă 2017",
    location: "Cluj-Napoca, Str. Bobâlnei, nr. 65",
    title: "Ziua internațională a animalelor fără stăpân",
    paragraphs: [
      "În data de 04.04.2017, între orele 10:00 și 20:00, centrul a fost deschis în colaborare cu ONG-uri de protecția animalelor din Cluj, care au oferit un cadou la adoptarea unui câine. La acel moment, 200 de câini așteptau în adăpost o familie.",
    ],
  },
  {
    id: "inaugurare-2014",
    dateLabel: "2014-08-13",
    tag: "Arhivă 2014",
    location: "Cluj-Napoca",
    title:
      "Inaugurarea unui nou adăpost de 60 locuri a Centrului de Gestionare a Câinilor fără Stăpân",
    paragraphs: [],
  },
];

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

export function HomePage() {
  const [activeTab, setActiveTab] = useState<AboutTab>("cine-suntem");
  const [showAllEvents, setShowAllEvents] = useState(false);

  const visibleEvents = showAllEvents
    ? SHELTER_EVENTS
    : SHELTER_EVENTS.slice(0, 2);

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
            <button
              type="button"
              className="home-btn home-btn--ghost"
              onClick={() => setShowAllEvents((prev) => !prev)}
            >
              {showAllEvents
                ? "Arată doar evenimentele din 2026"
                : `Vezi toate evenimentele (${SHELTER_EVENTS.length})`}
            </button>
          </div>

          <div className="home-events-list">
            {visibleEvents.map((ev) => (
              <article key={ev.id} className="home-event">
                <div className="home-event__aside">
                  <span className="home-event__date">{ev.dateLabel}</span>
                  {ev.location && (
                    <span className="home-event__place">{ev.location}</span>
                  )}
                </div>

                <div>
                  <span className="home-event__tag">{ev.tag}</span>
                  <h3 className="home-event__title">{ev.title}</h3>
                  {ev.paragraphs.map((text, index) => (
                    <p key={index} className="home-copy">
                      {text}
                    </p>
                  ))}
                  {ev.contact && (
                    <p className="home-event__meta">{ev.contact}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section home-section--alt" id="program">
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
              src="/images/logo-cgcfs.jpg"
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