import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./legislation.css";

type SectionId = "adoptie" | "revendicare" | "legislatie" | "costuri";

interface AccordionSection {
  id: SectionId;
  title: string;
  icon: ReactNode;
  content: ReactNode;
}

const LEGISLATION_LINKS = [
  {
    label: "Lege nr. 205/2004 din 26/05/2004",
    description: "privind protecția animalelor",
    url: "https://centru-caini.domeniulpublicnapoca.ro/public/uploads/media/files/Lege%20Nr_%20205-2004%20.pdf",
    altUrl:
      "https://centru-caini.domeniulpublicnapoca.ro/public/uploads/media/files/Lege%20Nr_%20205-2004%20(1).pdf",
  },
  {
    label: "Ordonanța de urgență nr. 155/2001",
    description:
      "privind aprobarea programului de gestionare a câinilor fără stăpân",
    url: "https://centru-caini.domeniulpublicnapoca.ro/public/uploads/media/files/OUG%20155%202001.pdf",
  },
  {
    label: "HCL nr. 68/2006",
    description:
      "privind aprobarea documentației pentru delegarea prin concesiune a gestiunii serviciului public de ecarisaj",
    url: "https://centru-caini.domeniulpublicnapoca.ro/public/uploads/media/files/68-2006.PDF",
  },
  {
    label: "HCL nr. 185/1998",
    description:
      "privind înființarea unui punct de ecarisaj în Municipiul Cluj-Napoca",
    url: "https://centru-caini.domeniulpublicnapoca.ro/public/uploads/media/files/SSCAN14082613300.pdf",
  },
];

function InfoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function ScaleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v18" />
      <path d="M5 7h14" />
      <path d="M5 7l-2.5 6h5L5 7z" />
      <path d="M19 7l-2.5 6h5L19 7z" />
      <path d="M8 21h8" />
    </svg>
  );
}

function CostIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M14.5 9.5a2.5 2.5 0 0 0-5 0c0 2 5 1.5 5 4a2.5 2.5 0 0 1-5 0" />
      <path d="M12 6.5v11" />
    </svg>
  );
}

const SECTIONS: AccordionSection[] = [
  {
    id: "adoptie",
    title: "Adopție",
    icon: <InfoIcon />,
    content: (
      <>
        <p className="leg-lead">
          Documente necesare pentru adopția unui câine din adăpost:
        </p>
        <ul className="leg-list">
          <li>Act de identitate (CI / BI)</li>
          <li>Adeverință de venit de la locul de muncă sau cupon de pensie</li>
          <li>
            Copie după act care să dovedească proprietatea sau închirierea
            imobilului unde va fi găzduit câinele
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "revendicare",
    title: "Revendicare",
    icon: <InfoIcon />,
    content: (
      <>
        <p className="leg-lead">
          Documente necesare pentru revendicarea unui câine de către proprietar:
        </p>
        <ul className="leg-list">
          <li>
            Carnetul de sănătate al câinelui care să ateste proprietatea asupra
            animalului
          </li>
          <li>Act de identitate (CI / BI)</li>
          <li>Adeverință de venit de la locul de muncă sau cupon de pensie</li>
          <li>
            Copie după act care să dovedească proprietatea sau închirierea
            imobilului unde va fi găzduit câinele
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "legislatie",
    title: "Legislație",
    icon: <ScaleIcon />,
    content: (
      <ul className="leg-list leg-list--docs">
        {LEGISLATION_LINKS.map((doc) => (
          <li key={doc.url}>
            <a
              href={doc.url}
              target="_blank"
              rel="noreferrer"
              className="leg-doc-link"
            >
              {doc.label}
            </a>{" "}
            <span>{doc.description}</span>
            {doc.altUrl && (
              <>
                {" "}
                <a
                  href={doc.altUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="leg-doc-alt"
                >
                  (PDF alternativ)
                </a>
              </>
            )}
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: "costuri",
    title: "Costuri",
    icon: <CostIcon />,
    content: (
      <>
        <p className="leg-lead">
          <strong>Proceduri gratuite:</strong>
        </p>
        <ul className="leg-list">
          <li>Adopția</li>
          <li>Sterilizare, vaccinare, deparazitare internă + externă</li>
          <li>Microcipare</li>
          <li>Înregistrare în sistemul R.E.C.S.</li>
        </ul>
        <p className="leg-note">
          Procedura de revendicare este suportată de proprietar în funcție de
          cheltuielile medicale și de întreținere care s-au făcut cu câinele în
          timpul cazării în centru, prin prețuri aprobate de Consiliul Local,
          conform HG 1059/2013.
        </p>
      </>
    ),
  },
];

export function LegislationPage() {
  const [openIds, setOpenIds] = useState<SectionId[]>(["adoptie", "legislatie"]);

  function toggleSection(id: SectionId) {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  return (
    <section className="leg-page">
      <header className="leg-header">
        <div>
          <span className="leg-kicker">
            CGCFS Cluj-Napoca · Str. Bobâlnei, nr. 65
          </span>
          <h1 className="leg-title">
            Ce trebuie să știi dacă vrei să adopți un câine
          </h1>
          <p className="leg-subtitle">
            Acte necesare pentru adopție și revendicare, cadrul legislativ în
            vigoare și procedurile gratuite oferite de centru.
          </p>
        </div>

        <Link to="/caini" className="leg-cta">
          Vezi câinii disponibili →
        </Link>
      </header>

      <div className="leg-accordion">
        {SECTIONS.map((section) => {
          const isOpen = openIds.includes(section.id);
          return (
            <article
              key={section.id}
              className={`leg-item ${isOpen ? "leg-item--open" : ""}`}
            >
              <button
                type="button"
                className="leg-trigger"
                aria-expanded={isOpen}
                aria-controls={`leg-panel-${section.id}`}
                onClick={() => toggleSection(section.id)}
              >
                <span className="leg-trigger__left">
                  <span className="leg-trigger__icon">{section.icon}</span>
                  <span className="leg-trigger__title">{section.title}</span>
                </span>
                <svg
                  className="leg-trigger__chevron"
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {isOpen && (
                <div
                  id={`leg-panel-${section.id}`}
                  className="leg-panel"
                >
                  {section.content}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <footer className="leg-contact">
        <strong>Informații contact:</strong> Telefon{" "}
        <a href="tel:+40264415788">+0264 415788</a> (în timpul programului de
        lucru afișat) · Fax: +0372 003500 · Email:{" "}
        <a href="mailto:cgcfs@domeniulpublicnapoca.ro">
          cgcfs@domeniulpublicnapoca.ro
        </a>
      </footer>
    </section>
  );
}

export default LegislationPage;
