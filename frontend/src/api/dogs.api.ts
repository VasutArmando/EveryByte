import { api } from "./axios";
import type { Dog } from "../types";

export type DogsDataMode = "auto" | "mock";
export type DogsDataSource = "api" | "mock";

export interface DogsFetchResult {
  dogs: Dog[];
  source: DogsDataSource;
  notice?: string;
}

export const mockDogs: Dog[] = [
  {
    id: 89,
    name: "Boxa 89",
    breed: "Metis",
    age: "7 ani",
    size: "Medie",
    sex: "M",
    kennel_number: "B 89",
    identification_number: "T 21016",
    medical_status: "Clinic Sanatos",
    captured_at: "2021-01-12",
    captured_location: "Cantonului",
    markings: "Negru Cu Crem",
    personality: ["Liniștit", "Obisnuit cu boxa"],
    description:
      "Câine adult aflat de mai mulți ani în adăpost; răspunde bine la o abordare calmă și răbdătoare.",
    media: [
      {
        id: 891,
        url: "/images/caine-boxa-hero.jpg",
        media_type: "image",
        is_primary: true,
      },
      {
        id: 892,
        url: "/images/caine-boxa-despre.jpg",
        media_type: "image",
        is_primary: false,
      },
    ],
  },
  {
    id: 44,
    name: "Boxa 44",
    breed: "Metis",
    age: "7 ani",
    size: "Mare",
    sex: "M",
    kennel_number: "B 44",
    identification_number: "T 22386",
    medical_status: "CLINIC SANATOS",
    captured_at: "2022-11-24",
    captured_location: "Ciucea",
    markings: "Negru Cravata Alba",
    personality: ["Așezat", "Atent la oameni"],
    description:
      "Câine matur cu blană închisă și pată albă pe piept, potrivit pentru o curte împrejmuită și plimbări regulate.",
    media: [
      {
        id: 441,
        url: "/images/caine-boxa-despre.jpg",
        media_type: "image",
        is_primary: true,
      },
    ],
  },
  {
    id: 105,
    name: "Boxa 105",
    breed: "Metis",
    age: "4 ani",
    size: "Medie",
    sex: "Femela",
    kennel_number: "105",
    identification_number: "T 19271",
    medical_status: "Clinic Sanatos",
    captured_at: "2019-06-16",
    captured_location: "Colonia Pata Rat",
    markings: "Alb Pete Negre Coada Scurta",
    personality: ["Curioasă", "Rezistentă"],
    description:
      "Femelă de talie medie aflată în evidența adăpostului din 2019; merită prioritate la vizitele de adopție.",
    media: [
      {
        id: 1051,
        url: "/images/caine-boxa-hero.jpg",
        media_type: "image",
        is_primary: true,
      },
    ],
  },
  {
    id: 21,
    name: "B 21",
    breed: "Metis",
    age: "2 ani",
    size: "Mică",
    sex: "Femela",
    kennel_number: "B 21",
    identification_number: "MOCK-21001",
    medical_status: "Clinic Sanatos",
    captured_at: "2026-07-10",
    captured_location: "Date mock locale",
    markings: "Maro deschis, urechi lăsate",
    personality: ["Timidă la început", "Blândă"],
    description:
      "Înregistrare mock pentru testarea filtrării pe talie mică și a câinilor ajunși recent în adăpost.",
    media: [],
  },
  {
    id: 24,
    name: "Boxa 24",
    breed: "Metis ciobănesc",
    age: "3 ani",
    size: "Medie",
    sex: "M",
    kennel_number: "B 24",
    identification_number: "MOCK-24002",
    medical_status: "Clinic Sanatos",
    captured_at: "2026-04-02",
    captured_location: "Date mock locale",
    markings: "Crem cu bot închis",
    personality: ["Sociabil cu alți câini", "Activ"],
    description:
      "Înregistrare mock pentru testarea câinilor sociabili care împart țarcul.",
    media: [],
  },
  {
    id: 28,
    name: "Boxa 28",
    breed: "Metis",
    age: "5 ani",
    size: "Mare",
    sex: "M",
    kennel_number: "B 28",
    identification_number: "MOCK-28003",
    medical_status: "Clinic Sanatos",
    captured_at: "2025-02-18",
    captured_location: "Date mock locale",
    markings: "Alb-gălbui, păr semilung",
    personality: ["Calm", "Merge bine în lesă"],
    description:
      "Înregistrare mock pentru testarea filtrării pe talie mare și a fișei detaliate.",
    media: [],
  },
];

function extractDogsArray(payload: unknown): Dog[] | null {
  if (Array.isArray(payload)) {
    return payload as Dog[];
  }
  if (typeof payload === "object" && payload !== null) {
    const record = payload as Record<string, unknown>;
    for (const key of ["items", "dogs", "data", "results"]) {
      if (Array.isArray(record[key])) {
        return record[key] as Dog[];
      }
    }
  }
  return null;
}

export async function fetchDogs(
  mode: DogsDataMode = "auto"
): Promise<DogsFetchResult> {
  if (mode === "mock") {
    return {
      dogs: mockDogs,
      source: "mock",
      notice: "Afișezi datele mock locale.",
    };
  }

  try {
    const { data } = await api.get<unknown>("/dogs");
    const parsed = extractDogsArray(data);
    if (parsed && parsed.length > 0) {
      return { dogs: parsed, source: "api" };
    }
    return {
      dogs: mockDogs,
      source: "mock",
      notice:
        "Endpoint-ul GET /dogs nu a returnat încă înregistrări; se afișează datele mock.",
    };
  } catch {
    return {
      dogs: mockDogs,
      source: "mock",
      notice:
        "Backend-ul GET /dogs nu este accesibil momentan; se afișează datele mock.",
    };
  }
}