import * as THREE from "../lib/three.module.js";
import { buildBikiniBottomWorld } from "./world.js";
import { buildPattyWagon } from "./vehicle.js";
import { SoundEngine } from "./audio.js";

// === DOM ELEMENTS ===
const canvas = document.getElementById("game-canvas");
const startOverlay = document.getElementById("start-overlay");
const btnPlay = document.getElementById("btn-play");
const victoryBanner = document.getElementById("victory-banner");
const btnReplayPatties = document.getElementById("btn-replay-patties");

const elPattyCount = document.getElementById("patty-count");
const elPattyTotal = document.getElementById("patty-total");
const elZoneName = document.getElementById("zone-name");
const elSpeedValue = document.getElementById("speed-value");
const elNitroFill = document.getElementById("nitro-fill");
const elToast = document.getElementById("event-toast");

const btnCamera = document.getElementById("btn-camera");
const btnSound = document.getElementById("btn-sound");
const btnHorn = document.getElementById("btn-horn");
const btnRespawn = document.getElementById("btn-respawn");

const minimapCanvas = document.getElementById("minimap-canvas");
const minimapCtx = minimapCanvas.getContext("2d");

// === RENDERER & SCENE ===
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1f7d96, 0.0068);

const camera = new THREE.PerspectiveCamera(
  58,
  window.innerWidth / window.innerHeight,
  0.2,
  360
);

// === LIGHTING ===
const hemiLight = new THREE.HemisphereLight(0xb5f4ff, 0xc79e61, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1cc, 1.95);
sunLight.position.set(42, 68, 34);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 170;
const shadowExtent = 46;
sunLight.shadow.camera.left = -shadowExtent;
sunLight.shadow.camera.right = shadowExtent;
sunLight.shadow.camera.top = shadowExtent;
sunLight.shadow.camera.bottom = -shadowExtent;
sunLight.shadow.bias = -0.0007;
scene.add(sunLight);
scene.add(sunLight.target);

// === BUILD WORLD & PATTY WAGON ===
const world = buildBikiniBottomWorld(scene);
const car = buildPattyWagon();
scene.add(car.root);

const sound = new SoundEngine();

// === EXHAUST BUBBLES & COLLECT SPARKLES ===
const particles = [];
const bubbleGeo = new THREE.SphereGeometry(1, 10, 8);
const bubbleMat = new THREE.MeshStandardMaterial({
  color: 0xc2f6ff,
  emissive: 0x3ba8c4,
  emissiveIntensity: 0.3,
  transparent: true,
  opacity: 0.65,
  roughness: 0.1,
});
const sandMat = new THREE.MeshBasicMaterial({
  color: 0xebd19b,
  transparent: true,
  opacity: 0.55,
});
const sparkleMat = new THREE.MeshBasicMaterial({
  color: 0xffe44d,
  transparent: true,
  opacity: 0.9,
});

function spawnParticle(pos, vel, radius, maxAge, matType = "bubble") {
  if (particles.length > 90) return;
  const mat =
    matType === "sparkle"
      ? sparkleMat.clone()
      : matType === "sand"
        ? sandMat.clone()
        : bubbleMat.clone();
  const mesh = new THREE.Mesh(bubbleGeo, mat);
  mesh.position.copy(pos);
  mesh.scale.setScalar(radius);
  scene.add(mesh);
  particles.push({ mesh, vel, age: 0, maxAge, startScale: radius, startOp: mat.opacity, matType });
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.maxAge) {
      scene.remove(p.mesh);
      p.mesh.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    const t = p.age / p.maxAge;
    p.mesh.position.addScaledVector(p.vel, dt);
    if (p.matType === "bubble") {
      p.vel.y += dt * 1.4;
      p.mesh.scale.setScalar(p.startScale * (1 + t * 0.9));
    } else if (p.matType === "sand") {
      p.vel.multiplyScalar(1 - dt * 2.0);
      p.mesh.scale.setScalar(p.startScale * (1 + t * 1.5));
    } else {
      p.vel.y -= dt * 8.0;
      p.mesh.scale.setScalar(p.startScale * (1 - t * 0.8));
    }
    p.mesh.material.opacity = p.startOp * (1 - t);
  }
}

// === PLAYER & GAME STATE ===
const START_POS = { x: 24, y: 0, z: -27, yaw: -Math.PI * 0.52 };

const state = {
  playing: false,
  x: START_POS.x,
  y: START_POS.y,
  z: START_POS.z,
  vy: 0,
  yaw: START_POS.yaw,
  speed: 0,
  steer: 0,
  pitch: 0,
  roll: 0,
  wheelSpin: 0,
  onGround: true,
  lastRampHeight: 0,
  nitro: 100,
  collected: 0,
  totalPatties: world.patties.length,
  cameraMode: 0, // 0 = chase, 1 = close, 2 = high
  exhaustTimer: 0,
  airTime: 0,
};

elPattyTotal.textContent = String(state.totalPatties);

let toastTimeout = null;
function showToast(message) {
  elToast.textContent = message;
  elToast.classList.add("is-visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => {
    elToast.classList.remove("is-visible");
  }, 1900);
}

function resetCarToRoad() {
  state.x = START_POS.x;
  state.y = 0.2;
  state.z = START_POS.z;
  state.vy = 0;
  state.yaw = START_POS.yaw;
  state.speed = 0;
  state.steer = 0;
  state.onGround = true;
  showToast("Возврат на Конч-стрит!");
}

function respawnAllPatties() {
  for (const p of world.patties) {
    p.collected = false;
    p.group.visible = true;
  }
  state.collected = 0;
  elPattyCount.textContent = "0";
  victoryBanner.classList.remove("is-visible");
  showToast("Все 20 Крабсбургеров снова на карте!");
}

// === INPUTS (Uses e.code so WASD works on Russian, Ukrainian, and English keyboard layouts!) ===
const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
  boost: false,
  drift: false,
};

function startGame() {
  if (state.playing) return;
  state.playing = true;
  startOverlay.classList.add("is-hidden");
  sound.unlock();
  sound.playHorn();
  showToast("Поехали! Собирай Крабсбургеры по Бикини Боттом!");
}

btnPlay.addEventListener("click", startGame);
btnReplayPatties.addEventListener("click", respawnAllPatties);

btnCamera.addEventListener("click", () => {
  state.cameraMode = (state.cameraMode + 1) % 3;
  const names = ["Камера: Классика", "Камера: Близко", "Камера: Обзор"];
  showToast(names[state.cameraMode]);
});

btnSound.addEventListener("click", () => {
  sound.unlock();
  sound.setMuted(!sound.muted);
  btnSound.textContent = sound.muted ? "Звук: Выкл" : "Звук: Вкл";
});

btnHorn.addEventListener("click", () => {
  sound.unlock();
  sound.playHorn();
  showToast("Бип-бип!");
});

btnRespawn.addEventListener("click", resetCarToRoad);

window.addEventListener("keydown", (e) => {
  if (!state.playing && (e.code === "Enter" || e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp")) {
    startGame();
  }
  if (e.code === "KeyW" || e.code === "ArrowUp") keys.up = true;
  if (e.code === "KeyS" || e.code === "ArrowDown") keys.down = true;
  if (e.code === "KeyA" || e.code === "ArrowLeft") keys.left = true;
  if (e.code === "KeyD" || e.code === "ArrowRight") keys.right = true;
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") keys.boost = true;
  if (e.code === "Space") {
    if (state.playing) e.preventDefault();
    keys.drift = true;
  }
  if (e.code === "KeyH" && state.playing) {
    sound.unlock();
    sound.playHorn();
    showToast("Бип-бип!");
  }
  if (e.code === "KeyC" && state.playing) {
    state.cameraMode = (state.cameraMode + 1) % 3;
    const names = ["Камера: Классика", "Камера: Близко", "Камера: Обзор"];
    showToast(names[state.cameraMode]);
  }
  if (e.code === "KeyR" && state.playing) {
    resetCarToRoad();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "KeyW" || e.code === "ArrowUp") keys.up = false;
  if (e.code === "KeyS" || e.code === "ArrowDown") keys.down = false;
  if (e.code === "KeyA" || e.code === "ArrowLeft") keys.left = false;
  if (e.code === "KeyD" || e.code === "ArrowRight") keys.right = false;
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") keys.boost = false;
  if (e.code === "Space") keys.drift = false;
});

// Touch / mobile on-screen buttons
function bindHoldButton(id, keyName) {
  const el = document.getElementById(id);
  if (!el) return;
  const setDown = (e) => {
    e.preventDefault();
    if (!state.playing) startGame();
    keys[keyName] = true;
    el.classList.add("is-pressed");
  };
  const setUp = (e) => {
    e.preventDefault();
    keys[keyName] = false;
    el.classList.remove("is-pressed");
  };
  el.addEventListener("pointerdown", setDown);
  el.addEventListener("pointerup", setUp);
  el.addEventListener("pointercancel", setUp);
  el.addEventListener("pointerleave", setUp);
}
bindHoldButton("touch-left", "left");
bindHoldButton("touch-right", "right");
bindHoldButton("touch-gas", "up");
bindHoldButton("touch-brake", "down");
bindHoldButton("touch-boost", "boost");

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// === MINIMAP RENDERING ===
function drawMinimap() {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const scale = 0.62; // maps world [-95..95] nicely inside 136px circle

  minimapCtx.clearRect(0, 0, w, h);

  // Ocean radial background
  minimapCtx.fillStyle = "rgba(12, 48, 62, 0.85)";
  minimapCtx.beginPath();
  minimapCtx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
  minimapCtx.fill();

  // Road loop outline
  minimapCtx.strokeStyle = "rgba(232, 202, 140, 0.45)";
  minimapCtx.lineWidth = 6;
  minimapCtx.beginPath();
  world.roadLoopPts.forEach((pt, idx) => {
    const mx = cx + pt.x * scale;
    const my = cy + pt.z * scale;
    if (idx === 0) minimapCtx.moveTo(mx, my);
    else minimapCtx.lineTo(mx, my);
  });
  minimapCtx.closePath();
  minimapCtx.stroke();

  // Central cross road
  minimapCtx.beginPath();
  minimapCtx.moveTo(cx - 48 * scale, cy + 4 * scale);
  minimapCtx.lineTo(cx + 44 * scale, cy + 8 * scale);
  minimapCtx.stroke();

  // Landmarks
  for (const lm of world.landmarks) {
    minimapCtx.fillStyle = lm.color;
    minimapCtx.beginPath();
    minimapCtx.arc(cx + lm.x * scale, cy + lm.z * scale, 4.2, 0, Math.PI * 2);
    minimapCtx.fill();
  }

  // Remaining golden Krabby Patties
  minimapCtx.fillStyle = "#ffe44d";
  for (const p of world.patties) {
    if (p.collected) continue;
    minimapCtx.beginPath();
    minimapCtx.arc(cx + p.x * scale, cy + p.z * scale, 2.5, 0, Math.PI * 2);
    minimapCtx.fill();
  }

  // Player directional arrow
  const px = cx + state.x * scale;
  const py = cy + state.z * scale;
  minimapCtx.save();
  minimapCtx.translate(px, py);
  // In canvas, +Y is down (+Z in world), +X is right (+X in world)
  // Forward vector is (sin(yaw), cos(yaw)), so angle from -Y is atan2(sin(yaw), -cos(yaw))
  minimapCtx.rotate(Math.atan2(Math.sin(state.yaw), -Math.cos(state.yaw)));
  minimapCtx.fillStyle = "#ffffff";
  minimapCtx.beginPath();
  minimapCtx.moveTo(0, -7);
  minimapCtx.lineTo(5, 6);
  minimapCtx.lineTo(0, 3.5);
  minimapCtx.lineTo(-5, 6);
  minimapCtx.closePath();
  minimapCtx.fill();
  minimapCtx.restore();
}

// === MAIN PHYSICS & ANIMATION LOOP ===
const clock = new THREE.Clock();
const camLookTarget = new THREE.Vector3();
const desiredCamPos = new THREE.Vector3();
const tempVec = new THREE.Vector3();

function updateCarPhysics(dt, elapsed) {
  const isBoosting = state.playing && keys.boost && state.nitro > 1 && (keys.up || state.speed > 4);

  // Nitro consumption & recharge
  if (isBoosting) {
    state.nitro = Math.max(0, state.nitro - dt * 34);
  } else {
    state.nitro = Math.min(100, state.nitro + dt * 11);
  }

  const maxForward = isBoosting ? 42 : 28;
  const accelRate = isBoosting ? 36 : 22;
  const brakeRate = 32;
  const reverseMax = -12;

  if (state.playing) {
    if (keys.up) {
      state.speed = Math.min(maxForward, state.speed + accelRate * dt);
    } else if (keys.down) {
      if (state.speed > 0.5) {
        state.speed = Math.max(0, state.speed - brakeRate * dt);
      } else {
        state.speed = Math.max(reverseMax, state.speed - 14 * dt);
      }
    } else {
      // Gentle underwater rolling drag
      const drag = state.onGround ? 9.5 : 2.5;
      if (Math.abs(state.speed) < drag * dt) state.speed = 0;
      else state.speed -= Math.sign(state.speed) * drag * dt;
    }

    // Clamp overspeed gently when boost ends
    if (!isBoosting && state.speed > 28) {
      state.speed = THREE.MathUtils.lerp(state.speed, 28, dt * 3.2);
    }

    // Steering input
    const targetSteer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    state.steer = THREE.MathUtils.lerp(state.steer, targetSteer, Math.min(1, dt * 11));

    // Speed-sensitive turning (reverses direction naturally when backing up)
    const speedFactor = THREE.MathUtils.clamp(Math.abs(state.speed) / 7, 0, 1);
    const dirSign = state.speed >= -0.1 ? 1 : -1;
    const driftBonus = keys.drift && state.onGround ? 1.48 : 1.0;
    const turnRate = (2.15 - Math.min(Math.abs(state.speed) / 60, 0.55)) * driftBonus;

    state.yaw += state.steer * turnRate * speedFactor * dirSign * dt;

    // Handbrake drift slows slightly for tight powerslides
    if (keys.drift && state.onGround && Math.abs(state.speed) > 8) {
      state.speed *= 1 - dt * 0.45;
    }
  } else {
    state.speed = 0;
    state.steer = 0;
  }

  // Advance horizontal position
  const fwdX = Math.sin(state.yaw);
  const fwdZ = Math.cos(state.yaw);
  state.x += fwdX * state.speed * dt;
  state.z += fwdZ * state.speed * dt;

  // World outer sand-dune boundary (r <= 92)
  const distFromCenter = Math.hypot(state.x, state.z);
  if (distFromCenter > 92) {
    const nx = state.x / distFromCenter;
    const nz = state.z / distFromCenter;
    state.x = nx * 92;
    state.z = nz * 92;
    state.speed *= 0.65;
  }

  // Smooth circle collisions against Bikini Bottom landmarks
  const carRadius = 1.75;
  for (const col of world.colliders) {
    const dx = state.x - col.x;
    const dz = state.z - col.z;
    const d = Math.hypot(dx, dz);
    const minDist = col.r + carRadius;
    if (d < minDist && d > 0.0001) {
      const nx = dx / d;
      const nz = dz / d;
      state.x = col.x + nx * minDist;
      state.z = col.z + nz * minDist;
      state.speed *= 0.45;
    }
  }

  // Ramp & Jump Vertical Physics
  const surface = world.getSurfaceAt(state.x, state.z);
  const prevY = state.y;

  if (state.onGround) {
    // Check if we just drove off the high launch lip of a ramp!
    if (state.lastRampHeight > 1.2 && surface.height < state.lastRampHeight - 0.5 && state.speed > 10) {
      state.onGround = false;
      state.vy = Math.min(13.5, state.speed * 0.34);
      state.airTime = 0;
      sound.playJump();
      showToast("Мега-прыжок!");
    } else {
      state.y = surface.height;
      state.vy = 0;
    }
  } else {
    state.airTime += dt;
    state.vy -= 28.0 * dt; // Gravity
    state.y += state.vy * dt;
    if (state.y <= surface.height) {
      state.y = surface.height;
      state.vy = 0;
      state.onGround = true;
      // Landing sand puff!
      for (let i = 0; i < 6; i++) {
        spawnParticle(
          new THREE.Vector3(state.x + (Math.random() - 0.5) * 2, state.y + 0.2, state.z + (Math.random() - 0.5) * 2),
          new THREE.Vector3((Math.random() - 0.5) * 5, 1.8 + Math.random() * 2, (Math.random() - 0.5) * 5),
          0.35,
          0.65,
          "sand"
        );
      }
    }
  }
  state.lastRampHeight = surface.height;

  // Dynamic chassis pitch & roll for lively arcade suspension feel
  const targetPitch = !state.onGround
    ? THREE.MathUtils.clamp(-state.vy * 0.032, -0.36, 0.36)
    : surface.ramp
      ? -0.26
      : (keys.down && state.speed > 2 ? 0.07 : keys.up ? -0.055 : 0);
  const targetRoll = -state.steer * Math.min(Math.abs(state.speed) / 22, 1) * (keys.drift ? 0.22 : 0.12);

  state.pitch = THREE.MathUtils.lerp(state.pitch, targetPitch, Math.min(1, dt * 10));
  state.roll = THREE.MathUtils.lerp(state.roll, targetRoll, Math.min(1, dt * 10));

  // Apply transform to Patty Wagon
  car.root.position.set(state.x, state.y, state.z);
  car.root.rotation.y = state.yaw;

  const idleBob = state.onGround ? Math.sin(elapsed * 8.0) * 0.015 : 0;
  car.chassis.position.y = idleBob;
  car.chassis.rotation.x = state.pitch;
  car.chassis.rotation.z = state.roll;

  // Spin all 4 pickle wheels & steer front wheels + steering wheel + SpongeBob lean!
  state.wheelSpin += (state.speed * dt) / 0.48;
  for (const w of car.wheels) {
    w.rotation.x = state.wheelSpin;
  }
  for (const pivot of car.frontSteerPivots) {
    pivot.rotation.y = state.steer * 0.44;
  }
  car.steeringWheel.rotation.z = -state.steer * 0.85;
  car.driver.rotation.z = THREE.MathUtils.lerp(car.driver.rotation.z, state.steer * 0.22, dt * 8);
  car.driver.rotation.y = THREE.MathUtils.lerp(car.driver.rotation.y, state.steer * 0.28, dt * 8);

  // Brake lights & Turbo flames
  car.brakeLightMat.emissiveIntensity = keys.down ? 2.4 : 0.55;
  car.flameMat.opacity = isBoosting ? 0.78 + Math.sin(elapsed * 45) * 0.18 : 0;
  for (const f of car.flameMeshes) {
    f.scale.set(1, isBoosting ? 0.85 + Math.random() * 0.5 : 0.01, 1);
  }

  // Spawn bubble exhaust & drift sand puffs
  state.exhaustTimer += dt;
  const exhaustInterval = isBoosting ? 0.045 : Math.abs(state.speed) > 4 ? 0.14 : 0.35;
  if (state.exhaustTimer >= exhaustInterval) {
    state.exhaustTimer = 0;
    for (const anchor of car.exhaustAnchors) {
      anchor.getWorldPosition(tempVec);
      spawnParticle(
        tempVec.clone(),
        new THREE.Vector3(-fwdX * 2.2 + (Math.random() - 0.5), 1.4 + Math.random(), -fwdZ * 2.2 + (Math.random() - 0.5)),
        isBoosting ? 0.24 : 0.14,
        isBoosting ? 0.95 : 1.15,
        "bubble"
      );
    }
    if (keys.drift && state.onGround && Math.abs(state.speed) > 8) {
      spawnParticle(
        new THREE.Vector3(state.x - fwdX * 1.4, state.y + 0.15, state.z - fwdZ * 1.4),
        new THREE.Vector3((Math.random() - 0.5) * 2, 1.1, (Math.random() - 0.5) * 2),
        0.38,
        0.55,
        "sand"
      );
    }
  }

  // Check Krabby Patty collectibles only while actively driving
  if (state.playing) {
    for (const p of world.patties) {
      if (p.collected) continue;
      const dx = state.x - p.x;
      const dy = (state.y + 1.0) - p.y;
      const dz = state.z - p.z;
      if (dx * dx + dy * dy + dz * dz < 8.4) {
        p.collected = true;
        p.group.visible = false;
        state.collected += 1;
        state.nitro = Math.min(100, state.nitro + 35);
        elPattyCount.textContent = String(state.collected);
        sound.playCollect();

        for (let s = 0; s < 10; s++) {
          spawnParticle(
            new THREE.Vector3(p.x, p.y, p.z),
            new THREE.Vector3((Math.random() - 0.5) * 9, 3 + Math.random() * 5, (Math.random() - 0.5) * 9),
            0.18,
            0.7,
            "sparkle"
          );
        }

        if (state.collected >= state.totalPatties) {
          victoryBanner.classList.add("is-visible");
          sound.playHorn();
        } else {
          showToast(`Крабсбургер собран! (${state.collected}/${state.totalPatties}) +Нитро`);
        }
      }
    }
  }

  // Keep directional sun shadow centered near SpongeBob for crisp shadows everywhere!
  sunLight.position.set(state.x + 36, 62, state.z + 28);
  sunLight.target.position.set(state.x, 0, state.z);
  sunLight.target.updateMatrixWorld();

  // Update HUD & Engine Audio
  const kmh = Math.round(Math.abs(state.speed) * 3.1);
  elSpeedValue.textContent = String(kmh);
  elNitroFill.style.width = `${Math.round(state.nitro)}%`;
  elZoneName.textContent = world.getZoneName(state.x, state.z);
  if (state.playing) {
    sound.updateEngine(state.speed / 28, isBoosting);
  }
}

function updateCamera(dt, elapsed) {
  if (!state.playing) {
    // Cinematic orbiting camera around SpongeBob in the Patty Wagon on the title screen!
    const angle = elapsed * 0.32 - 0.85;
    camera.position.set(
      state.x + Math.sin(angle) * 9.5,
      state.y + 3.6 + Math.sin(elapsed * 0.7) * 0.4,
      state.z + Math.cos(angle) * 9.5
    );
    camera.lookAt(state.x, state.y + 1.4, state.z);
    return;
  }

  const fwdX = Math.sin(state.yaw);
  const fwdZ = Math.cos(state.yaw);

  // Camera presets: 0 = Classic Chase, 1 = Close Action, 2 = High Scenic
  const presets = [
    { dist: 10.2, height: 4.5, lookAhead: 5.5, fov: 58 },
    { dist: 6.8, height: 2.9, lookAhead: 7.0, fov: 64 },
    { dist: 16.0, height: 9.2, lookAhead: 4.0, fov: 54 },
  ];
  const cfg = presets[state.cameraMode];
  const boostFov = keys.boost && state.nitro > 1 ? 8 : 0;

  camera.fov = THREE.MathUtils.lerp(camera.fov, cfg.fov + boostFov, Math.min(1, dt * 6));
  camera.updateProjectionMatrix();

  desiredCamPos.set(
    state.x - fwdX * cfg.dist,
    state.y + cfg.height,
    state.z - fwdZ * cfg.dist
  );
  camera.position.lerp(desiredCamPos, Math.min(1, dt * 6.5));

  camLookTarget.set(
    state.x + fwdX * cfg.lookAhead,
    state.y + 1.4,
    state.z + fwdZ * cfg.lookAhead
  );
  camera.lookAt(camLookTarget);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  world.updateWorld(dt, elapsed);
  updateCarPhysics(dt, elapsed);
  updateParticles(dt);
  updateCamera(dt, elapsed);
  drawMinimap();

  renderer.render(scene, camera);
}

animate();
