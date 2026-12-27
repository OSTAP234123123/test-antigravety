import * as THREE from "../lib/three.module.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Bikini Bottom golden sand seabed texture with ripples and pebbles.
 */
export function createSandTexture() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#E8CA8C";
  ctx.fillRect(0, 0, size, size);

  // Subtle sand dunes / ripples
  for (let y = 0; y < size; y += 3) {
    const wave = Math.sin((y / size) * Math.PI * 12) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(255, 242, 204, ${wave * 0.14})`;
    ctx.fillRect(0, y, size, 3);
  }

  const rand = mulberry32(2026);
  for (let i = 0; i < 4000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.1;
    ctx.fillStyle =
      rand() > 0.5 ? "rgba(255, 248, 224, 0.35)" : "rgba(176, 134, 72, 0.24)";
    ctx.fillRect(x, y, r, r);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  return tex;
}

/**
 * Bikini Bottom coral-asphalt road texture with yellow dashed centerline & sandy curbs.
 */
export function createRoadTexture() {
  const w = 256;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");

  // Main dark ocean-slate road surface
  ctx.fillStyle = "#485861";
  ctx.fillRect(0, 0, w, h);

  // Subtle road grit
  const rand = mulberry32(888);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  // Sandy shoulder borders
  ctx.fillStyle = "#B8A682";
  ctx.fillRect(0, 0, 14, h);
  ctx.fillRect(w - 14, 0, 14, h);

  // Crisp outer white lines
  ctx.fillStyle = "rgba(244, 248, 250, 0.72)";
  ctx.fillRect(20, 0, 5, h);
  ctx.fillRect(w - 25, 0, 5, h);

  // Iconic warm golden dashed centerline
  ctx.fillStyle = "#F5C63B";
  ctx.fillRect(w / 2 - 5, 18, 10, 96);
  ctx.fillRect(w / 2 - 5, 146, 10, 96);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Diamond crosshatch pineapple skin texture for SpongeBob's house.
 */
export function createPineappleTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#E88D22";
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "#B55D10";
  ctx.lineWidth = 4;
  const step = 32;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  // Warm center dots inside diamonds
  ctx.fillStyle = "#F8B342";
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      ctx.beginPath();
      ctx.arc(x + step / 2, y + step / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

/**
 * SpongeBob sponge texture with pores.
 */
export function createSpongeTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#F9DB39";
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(42);
  for (let i = 0; i < 24; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 5 + rand() * 11;
    ctx.fillStyle = "#B59C18";
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.85, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sesame-seeded toasted burger bun texture for the Patty Wagon hood.
 */
export function createSesameBunTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");

  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size * 0.6);
  grad.addColorStop(0, "#E8A24A");
  grad.addColorStop(0.7, "#D68732");
  grad.addColorStop(1, "#BA6D20");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(101);
  ctx.fillStyle = "#FFF4D1";
  for (let i = 0; i < 58; i++) {
    const x = 16 + rand() * (size - 32);
    const y = 16 + rand() * (size - 32);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp pickle-slice wheel face texture for the Patty Wagon tires!
 */
export function createPickleWheelTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");

  const cx = size / 2;
  const cy = size / 2;

  // Dark green pickle rind
  ctx.fillStyle = "#2E6922";
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  // Mid pickle flesh
  ctx.fillStyle = "#62A93E";
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.fill();

  // Bright inner translucent seed ring
  ctx.fillStyle = "#9ED16A";
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.fill();

  // Radial pickle seeds
  ctx.fillStyle = "#E4F2B6";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Center core hub
  ctx.fillStyle = "#5B9B3B";
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Iconic Bikini Bottom sky flower cloud sprite texture.
 */
export function createSkyFlowerTexture(colorHex) {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);

  ctx.fillStyle = colorHex;
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -54, 34, 56, 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hollow flower center like classic SpongeBob sky clouds
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Krusty Krab clam sign texture.
 */
export function createKrustySignTexture() {
  const w = 256;
  const h = 160;
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#F5E2B8";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#8C4A22";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = "#C92A22";
  ctx.font = "bold 40px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("KRUSTY", w / 2, 74);
  ctx.fillText("KRAB", w / 2, 124);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
