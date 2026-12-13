import { resolveMediaUrl } from "../../api/axios";
import type {
  AgeGroup,
  Compatibility,
  Dog,
  DogSize,
  EnergyLevel,
  Sex,
  Temperament,
} from "../../types";

const AGE_RO: Record<AgeGroup, string> = {
  puppy: "Pui (< 6 luni)",
  junior: "Junior (6–12 luni)",
  young_adult: "Tânăr (1–3 ani)",
  adult: "Adult (3–7 ani)",
  senior: "Senior (7+ ani)",
};

const SIZE_RO: Record<DogSize, string> = {
  toy: "Talie foarte mică",
  small: "Talie mică",
  medium: "Talie medie",
  large: "Talie mare",
  giant: "Talie foarte mare",
};

const SEX_RO: Record<Sex, string> = {
  male: "Mascul",
  female: "Femelă",
};

const TEMP_RO: Record<Temperament, string> = {
  shy: "Timid",
  calm: "Calm",
  friendly: "Prietenos",
  playful: "Jucăuș",
  independent: "Independent",
};

const ENERGY_RO: Record<EnergyLevel, string> = {
  calm: "Energie calmă",
  low: "Energie scăzută",
  moderate: "Energie moderată",
  energetic: "Energic",
  very_energetic: "Foarte energic",
};

const COMPAT_RO: Record<Compatibility, string> = {
  any_family: "Bun cu copii & animale",
  dogs_and_kids: "Bun cu câini & copii",
  dogs_only: "Compatibil cu câini",
  single_pet: "Singurul animal",
  adults_only: "Potrivit pt. adulți",
};

function getDogTitle(dog: Dog): string {
  if (dog.box_number) {
    return /^boxa\b/i.test(dog.box_number)
      ? dog.box_number
      : `Boxa ${dog.box_number}`;
  }
  return dog.name || `Câine #${dog.id}`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function loadDogImage(dog: Dog): Promise<HTMLImageElement | null> {
  const visual = dog.media
    .filter((m) => m.media_type === "image" || m.media_type === "gif")
    .sort(
      (a, b) =>
        Number(a.media_type === "gif") - Number(b.media_type === "gif") ||
        Number(b.is_primary) - Number(a.is_primary)
    );

  for (const item of visual) {
    const resolved = resolveMediaUrl(item.url);
    if (!resolved) continue;
    try {
      const resp = await fetch(resolved, { mode: "cors" });
      if (!resp.ok) continue;
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objUrl;
      });
      URL.revokeObjectURL(objUrl);
      return img;
    } catch {
      // Try next image if CORS or broken placeholder
    }
  }
  return null;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * 0.22;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 3 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1).trimEnd();
  }
  return `${cut}…`;
}

function drawPawAccent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Main pad
  ctx.beginPath();
  ctx.ellipse(0, 10, 16, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Four toes
  const toes: Array<[number, number, number]> = [
    [-18, -8, -0.35],
    [-6, -17, -0.12],
    [7, -17, 0.12],
    [18, -8, 0.35],
  ];
  for (const [tx, ty, rot] of toes) {
    ctx.beginPath();
    ctx.ellipse(tx, ty, 6.2, 8.5, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Generates an editorial 1080x1080 PNG poster ready for Instagram / Facebook.
 */
export async function renderSocialPosterDataUrl(dog: Dog): Promise<string> {
  const SIZE = 1080;
  const HERO_H = 740;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponibil.");

  // 1. Full-bleed hero photo area
  const img = await loadDogImage(dog);
  if (img) {
    drawCoverImage(ctx, img, 0, 0, SIZE, HERO_H);
  } else {
    const grad = ctx.createLinearGradient(0, 0, SIZE, HERO_H);
    grad.addColorStop(0, "#26493e");
    grad.addColorStop(1, "#173028");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SIZE, HERO_H);
    drawPawAccent(ctx, SIZE / 2, HERO_H / 2 - 40, 3.6, "rgba(255,255,255,0.08)");
  }

  // Top dark gradient for crisp top pills
  const topScrim = ctx.createLinearGradient(0, 0, 0, 190);
  topScrim.addColorStop(0, "rgba(18, 28, 24, 0.72)");
  topScrim.addColorStop(1, "rgba(18, 28, 24, 0)");
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, SIZE, 190);

  // Bottom dark gradient over hero for editorial white title overlay
  const bottomScrim = ctx.createLinearGradient(0, HERO_H - 300, 0, HERO_H);
  bottomScrim.addColorStop(0, "rgba(16, 26, 22, 0)");
  bottomScrim.addColorStop(0.45, "rgba(16, 26, 22, 0.58)");
  bottomScrim.addColorStop(1, "rgba(16, 26, 22, 0.92)");
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, HERO_H - 300, SIZE, 300);

  // 2. Top-left shelter badge pill
  const brandText = "CGCFS CLUJ-NAPOCA · ADOPTĂ UN PRIETEN PE VIAȚĂ";
  ctx.font = "700 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  const brandW = ctx.measureText(brandText).width + 44;
  ctx.fillStyle = "rgba(22, 39, 33, 0.78)";
  roundRect(ctx, 44, 40, brandW, 46, 23);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(brandText, 66, 69);

  // 3. Top-right terracotta badge (long-stay or free adoption)
  let rightBadge = "ADOPȚIE GRATUITĂ";
  if (dog.intake_date) {
    const days = Math.floor(
      (Date.now() - new Date(dog.intake_date).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (days >= 365) {
      const years = Math.floor(days / 365);
      rightBadge =
        years >= 2 ? `DE PESTE ${years} ANI ÎN ADĂPOST` : "DE PESTE 1 AN ÎN ADĂPOST";
    }
  }
  ctx.font = "700 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  const rbW = ctx.measureText(rightBadge).width + 40;
  ctx.fillStyle = "#b86b43";
  roundRect(ctx, SIZE - 44 - rbW, 40, rbW, 46, 23);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(rightBadge, SIZE - 44 - rbW + 20, 69);

  // 4. Hero overlay title (Boxa + Name + Breed)
  const title = getDogTitle(dog);

  // Warm clay accent bar above title
  ctx.fillStyle = "#d98a5f";
  roundRect(ctx, 52, HERO_H - 178, 64, 6, 3);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 76px Georgia, serif";
  ctx.fillText(title, 50, HERO_H - 94);

  const subParts = [
    dog.name && dog.box_number ? dog.name : null,
    dog.breed,
    dog.identification_number ? `ID ${dog.identification_number}` : null,
  ].filter(Boolean);

  ctx.fillStyle = "rgba(246, 241, 233, 0.92)";
  ctx.font = "500 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    truncateText(ctx, subParts.join("  ·  "), SIZE - 110),
    52,
    HERO_H - 42
  );

  // 5. Lower warm cream panel
  ctx.fillStyle = "#f6f1e9";
  ctx.fillRect(0, HERO_H, SIZE, SIZE - HERO_H);

  // Subtle decorative paw watermark on bottom-right of cream area
  drawPawAccent(ctx, SIZE - 110, HERO_H + 115, 2.2, "rgba(31, 61, 52, 0.055)");

  // Soft filled trait pills
  const pills = [
    AGE_RO[dog.age_group],
    SIZE_RO[dog.size],
    SEX_RO[dog.sex],
    dog.temperament ? TEMP_RO[dog.temperament] : null,
    dog.energy_level ? ENERGY_RO[dog.energy_level] : null,
    dog.compatibility ? COMPAT_RO[dog.compatibility] : null,
    dog.is_vaccinated === true ? "Vaccinat" : null,
    dog.is_neutered === true ? "Sterilizat" : null,
  ].filter((p): p is string => Boolean(p));

  ctx.font = "600 21px 'Plus Jakarta Sans', system-ui, sans-serif";
  let px = 52;
  let py = HERO_H + 34;
  const maxX = SIZE - 52;

  for (let i = 0; i < pills.length; i += 1) {
    const pill = pills[i];
    const w = ctx.measureText(pill).width + 36;
    if (px + w > maxX) {
      px = 52;
      py += 50;
    }
    if (py > HERO_H + 115) break;

    const isAccent = i === 0;
    ctx.fillStyle = isAccent ? "#1f3d34" : "#e8dfd0";
    roundRect(ctx, px, py, w, 40, 20);
    ctx.fill();

    ctx.fillStyle = isAccent ? "#ffffff" : "#1f3d34";
    ctx.fillText(pill, px + 18, py + 27);
    px += w + 12;
  }

  // Short tagline line
  const tagline =
    dog.description?.replace(/\s+/g, " ").trim() ||
    "Adopția, sterilizarea, vaccinarea și microciparea sunt complet gratuite.";
  ctx.fillStyle = "#4b544f";
  ctx.font = "italic 23px Georgia, serif";
  ctx.fillText(
    truncateText(ctx, `„${tagline}”`, SIZE - 104),
    52,
    HERO_H + 195
  );

  // 6. Rich forest footer bar with terracotta CTA pill
  const footerY = SIZE - 108;
  ctx.fillStyle = "#1f3d34";
  ctx.fillRect(0, footerY, SIZE, 108);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 24px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Str. Bobâlnei, nr. 65 · Cluj-Napoca", 52, footerY + 46);

  ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
  ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    "Tel: +0264 415788  ·  cgcfs@domeniulpublicnapoca.ro",
    52,
    footerY + 80
  );

  // Right-side CTA pill
  const ctaText = "VINO SĂ MĂ CUNOȘTI";
  ctx.font = "700 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  const ctaW = ctx.measureText(ctaText).width + 44;
  ctx.fillStyle = "#b86b43";
  roundRect(ctx, SIZE - 52 - ctaW, footerY + 30, ctaW, 48, 24);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(ctaText, SIZE - 52 - ctaW + 22, footerY + 60);

  return canvas.toDataURL("image/png");
}
