// Generates simple side-view car illustrations for demo/mock mode.
// Usage: node scripts/generate-mock-images.mjs  → writes public/mock/*.svg
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "mock");
mkdirSync(outDir, { recursive: true });

// Body outline + window shape per body type (viewBox 800x600, wheels at y=385).
const shapes = {
  sedan: {
    body: "M115,385 L122,338 Q135,316 190,310 L290,302 Q335,248 385,240 L515,240 Q570,246 615,298 L682,310 Q702,318 706,342 L708,385 Z",
    window: "M310,300 Q345,256 388,250 L505,250 Q550,256 590,300 Z",
  },
  hatchback: {
    body: "M150,385 L156,334 Q170,312 222,306 L282,300 Q322,244 372,236 L560,236 Q598,248 636,318 L660,334 L664,385 Z",
    window: "M302,298 Q338,254 376,247 L548,247 Q578,258 606,298 Z",
  },
  suv: {
    body: "M108,385 L114,322 Q126,300 172,295 L250,289 Q292,224 342,214 L600,211 Q642,214 662,260 L692,300 Q706,316 706,346 L706,385 Z",
    window: "M272,287 Q308,232 346,225 L592,222 Q624,226 640,262 L652,287 Z",
  },
  pickup: {
    body: "M100,385 L104,330 Q112,309 152,304 L250,299 Q292,230 342,221 L470,219 Q492,222 496,242 L496,304 L702,304 L706,385 Z",
    window: "M272,297 Q306,240 346,232 L462,231 Q480,233 482,250 L482,297 Z",
  },
  van: {
    body: "M108,385 L112,300 Q124,214 200,204 L650,198 Q692,201 697,240 L702,385 Z",
    window: "M150,290 Q162,226 210,218 L640,213 Q676,215 680,245 L682,290 Z",
  },
  coupe: {
    body: "M118,385 L132,342 Q152,322 210,317 L320,309 Q372,262 422,257 L520,259 Q582,268 642,314 L690,321 Q706,330 706,352 L706,385 Z",
    window: "M342,306 Q380,268 424,265 L512,267 Q556,274 594,306 Z",
  },
};

const colors = {
  white: { body: "#f4f5f7", shade: "#d5d9e0" },
  black: { body: "#1f2329", shade: "#0d0f12" },
  silver: { body: "#c3c8cf", shade: "#9aa1ab" },
  gray: { body: "#6b7280", shade: "#4b5260" },
  red: { body: "#c8282e", shade: "#8e1a1f" },
  blue: { body: "#2563eb", shade: "#1a45a8" },
  orange: { body: "#ea7a1a", shade: "#b55a0c" },
};

// Three "photo" backgrounds so each listing has a small gallery.
const scenes = [
  { sky: ["#eef2f7", "#dfe6ef"], ground: "#c9d1dc" }, // studio
  { sky: ["#bfe0ff", "#eaf5ff"], ground: "#9cab8f" }, // outdoor
  { sky: ["#3b3f6b", "#e8a87c"], ground: "#4a4756" }, // dusk
];

function wheel(cx) {
  return `
  <circle cx="${cx}" cy="385" r="50" fill="#16181c"/>
  <circle cx="${cx}" cy="385" r="30" fill="#b9bec6"/>
  <circle cx="${cx}" cy="385" r="10" fill="#6b7280"/>`;
}

function svg(type, color, sceneIdx) {
  const s = shapes[type];
  const c = colors[color];
  const sc = scenes[sceneIdx];
  const id = `${type}-${color}-${sceneIdx}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="sky-${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${sc.sky[0]}"/><stop offset="1" stop-color="${sc.sky[1]}"/>
    </linearGradient>
    <linearGradient id="body-${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${c.body}"/><stop offset="1" stop-color="${c.shade}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#sky-${id})"/>
  <rect y="420" width="800" height="180" fill="${sc.ground}"/>
  <ellipse cx="410" cy="438" rx="320" ry="18" fill="#000" opacity="0.25"/>
  <path d="${s.body}" fill="url(#body-${id})" stroke="#00000033" stroke-width="2"/>
  <path d="${s.window}" fill="#2b3440" opacity="0.85"/>
  <rect x="660" y="328" width="34" height="12" rx="4" fill="#fde68a"/>
  <rect x="120" y="340" width="22" height="12" rx="4" fill="#ef4444"/>
  ${wheel(type === "van" ? 220 : 232)}
  ${wheel(type === "pickup" || type === "van" ? 600 : 588)}
</svg>`;
}

let count = 0;
for (const type of Object.keys(shapes)) {
  for (const color of Object.keys(colors)) {
    for (let i = 0; i < scenes.length; i++) {
      writeFileSync(join(outDir, `${type}-${color}-${i + 1}.svg`), svg(type, color, i));
      count++;
    }
  }
}
console.log(`Wrote ${count} images to ${outDir}`);
