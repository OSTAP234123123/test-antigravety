import * as THREE from "../lib/three.module.js";

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Deterministic PRNG so textures look handcrafted and consistent across reloads.
 */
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
 * SpongeBob sponge albedo + bump map with organic pores and warm micro-grain.
 */
export function createSpongeTextures() {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  // Base warm sponge yellow
  const grad = cCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#FCE24C");
  grad.addColorStop(0.55, "#F6D32D");
  grad.addColorStop(1, "#E7BC1B");
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#C8C8C8";
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(4207);

  // Subtle sponge micro-cellular speckles
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.2;
    cCtx.fillStyle = rand() > 0.5 ? "rgba(255, 249, 190, 0.28)" : "rgba(186, 148, 12, 0.16)";
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const gVal = rand() > 0.5 ? 215 : 170;
    bCtx.fillStyle = `rgb(${gVal},${gVal},${gVal})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Signature olive-ochre pores (avoiding center face region somewhat via gentle scatter)
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 8 + rand() * 19;
    const ry = rx * (0.78 + rand() * 0.35);
    const angle = rand() * Math.PI;

    cCtx.save();
    cCtx.translate(x, y);
    cCtx.rotate(angle);

    // Subtle sunlit rim
    cCtx.fillStyle = "rgba(255, 245, 160, 0.45)";
    cCtx.beginPath();
    cCtx.ellipse(1.5, 2, rx * 1.07, ry * 1.07, 0, 0, Math.PI * 2);
    cCtx.fill();

    // Recessed olive-greenish pore
    const poreGrad = cCtx.createRadialGradient(-rx * 0.2, -ry * 0.2, rx * 0.1, 0, 0, rx);
    poreGrad.addColorStop(0, "#9E8D17");
    poreGrad.addColorStop(0.7, "#B9A41D");
    poreGrad.addColorStop(1, "#CEB423");
    cCtx.fillStyle = poreGrad;
    cCtx.beginPath();
    cCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();

    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(angle);
    const bGrad = bCtx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    bGrad.addColorStop(0, "#242424");
    bGrad.addColorStop(0.75, "#5C5C5C");
    bGrad.addColorStop(1, "#D8D8D8");
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Patrick coral-pink bumpy starfish skin texture + bump map.
 */
export function createPatrickSkinTextures() {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, "#FA9D94");
  grad.addColorStop(0.55, "#F4877E");
  grad.addColorStop(1, "#E6726A");
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#B8B8B8";
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(9001);

  // Soft starfish skin dimples and coral speckles
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3.6;
    cCtx.fillStyle = rand() > 0.45 ? "rgba(218, 92, 88, 0.24)" : "rgba(255, 200, 192, 0.26)";
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const v = rand() > 0.45 ? 145 : 225;
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Distinct deeper coral starfish dots
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 8;
    cCtx.fillStyle = "rgba(202, 78, 76, 0.34)";
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = "#8A8A8A";
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Patrick's iconic lime-green floral shorts texture.
 */
export function createPatrickShortsTexture() {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#9AD32E";
  ctx.fillRect(0, 0, size, size);

  // Subtle fabric texture
  const rand = mulberry32(31415);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(50,90,10,0.06)";
    ctx.fillRect(rand() * size, rand() * size, 3, 2);
  }

  // Hand-drawn purple tropical flowers
  function drawFlower(cx, cy, scale, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = "#7D48A8";
    for (let p = 0; p < 5; p++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(0, -18 * scale, 10 * scale, 19 * scale, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#9AD32E";
    ctx.beginPath();
    ctx.arc(0, 0, 6.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const spots = [
    [70, 95, 1.05, 0.2],
    [210, 145, 0.92, 0.9],
    [360, 88, 1.1, 0.4],
    [455, 220, 0.96, 1.2],
    [120, 295, 1.08, 0.6],
    [285, 325, 1.0, 0.1],
    [410, 415, 0.95, 0.8],
    [80, 445, 0.88, 1.4],
    [225, 460, 0.92, 0.5],
  ];
  for (const [x, y, s, r] of spots) {
    drawFlower(x, y, s, r);
  }

  // Dark green waistband hem line near top
  ctx.fillStyle = "rgba(46, 86, 14, 0.24)";
  ctx.fillRect(0, 0, size, 16);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

/**
 * Bikini Bottom seabed golden sand texture + bump map.
 */
export function createSandTextures() {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const cCtx = colorCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  cCtx.fillStyle = "#E1BE83";
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Subtle sand ripples
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin((y / size) * Math.PI * 16) * 0.5 + 0.5;
    cCtx.fillStyle = `rgba(255, 236, 190, ${wave * 0.12})`;
    cCtx.fillRect(0, y, size, 2);

    const bv = Math.floor(110 + wave * 42);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, 2);
  }

  const rand = mulberry32(777);
  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.7 + rand() * 1.8;
    cCtx.fillStyle =
      rand() > 0.5 ? "rgba(255, 245, 215, 0.35)" : "rgba(155, 114, 62, 0.25)";
    cCtx.fillRect(x, y, r, r);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 6);

  return { map, bumpMap };
}

/**
 * Hand-rolled paper texture for Patrick's joint.
 */
export function createJointPaperTexture() {
  const width = 256;
  const height = 256;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#231E1B"); // charred ash tip
  grad.addColorStop(0.12, "#443A32");
  grad.addColorStop(0.2, "#EAE1CF"); // rolling paper
  grad.addColorStop(0.78, "#EFE7D6");
  grad.addColorStop(0.82, "#D8C6A2"); // filter tip seam
  grad.addColorStop(1, "#DFCCA7");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle paper creases
  const rand = mulberry32(555);
  ctx.strokeStyle = "rgba(120, 102, 78, 0.14)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 28; i++) {
    const y = 45 + rand() * 165;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y + (rand() - 0.5) * 18);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/**
 * Soft multi-lobe volumetric smoke puff sprite texture.
 */
export function createSmokePuffTexture() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, size, size);

  const puffs = [
    [128, 128, 95, 0.42],
    [98, 118, 72, 0.34],
    [156, 116, 70, 0.34],
    [122, 152, 68, 0.3],
    [140, 96, 62, 0.28],
  ];

  for (const [x, y, r, alpha] of puffs) {
    const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
    g.addColorStop(0, `rgba(245, 248, 252, ${alpha})`);
    g.addColorStop(0.45, `rgba(224, 232, 238, ${alpha * 0.55})`);
    g.addColorStop(1, "rgba(210, 222, 230, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
