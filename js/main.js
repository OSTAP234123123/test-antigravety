import * as THREE from "../lib/three.module.js";
import { buildSpongeBob, buildPatrick } from "./characters.js";
import { createSandTextures } from "./textures.js";
import { EffectsManager } from "./smoke.js";

const canvas = document.getElementById("scene-canvas");
const btnPuff = document.getElementById("btn-puff");
const btnBubbles = document.getElementById("btn-bubbles");
const btnReset = document.getElementById("btn-reset");
const hintBadge = document.getElementById("hint-text");

// === RENDERER ===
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
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

// === SCENE & ATMOSPHERE ===
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x164a5b, 0.036);

const camera = new THREE.PerspectiveCamera(
  38,
  window.innerWidth / window.innerHeight,
  0.1,
  120
);
const DEFAULT_CAM_AZIMUTH = 0;
const DEFAULT_CAM_ELEVATION = 0.14;
const DEFAULT_CAM_DIST = 9.2;
const CAM_TARGET = new THREE.Vector3(0, 1.95, 0);

const orbitState = {
  azimuth: DEFAULT_CAM_AZIMUTH,
  elevation: DEFAULT_CAM_ELEVATION,
  distance: DEFAULT_CAM_DIST,
  targetAzimuth: DEFAULT_CAM_AZIMUTH,
  targetElevation: DEFAULT_CAM_ELEVATION,
  targetDistance: DEFAULT_CAM_DIST,
  dragging: false,
  dragMoved: false,
  lastX: 0,
  lastY: 0,
};

// === UNDERWATER SUNSET SKY DOME (CUSTOM GLSL SHADER) ===
const skyShaderMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vWorldPos;

    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

      // Rich tropical underwater sunset palette: deep teal abyss -> turquoise mid -> warm golden-scarlet surface
      vec3 deepSea = vec3(0.05, 0.20, 0.28);
      vec3 midTeal = vec3(0.11, 0.42, 0.51);
      vec3 sunsetAmber = vec3(0.88, 0.44, 0.25);
      vec3 sunGlow = vec3(1.0, 0.78, 0.42);

      vec3 col = mix(deepSea, midTeal, smoothstep(0.32, 0.62, h));
      col = mix(col, sunsetAmber, smoothstep(0.58, 0.85, h) * 0.62);

      // Animated underwater god-rays filtering from above
      float angle = atan(dir.x, -dir.z);
      float ray1 = sin(angle * 7.0 + uTime * 0.45) * 0.5 + 0.5;
      float ray2 = sin(angle * 13.0 - uTime * 0.32 + 1.4) * 0.5 + 0.5;
      float rays = pow(ray1 * 0.6 + ray2 * 0.4, 2.4) * smoothstep(0.45, 0.96, h);
      col += sunGlow * rays * 0.24;

      // Subtle warm sun disc glow near upper horizon
      vec3 sunDir = normalize(vec3(0.35, 0.62, -0.7));
      float sunAmt = pow(max(dot(dir, sunDir), 0.0), 10.0);
      col += sunGlow * sunAmt * 0.45;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(58, 32, 24), skyShaderMat);
scene.add(skyDome);

// === LIGHTING ===
const hemiLight = new THREE.HemisphereLight(0x9be7f2, 0x9c6e3b, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffdfb0, 2.15);
sunLight.position.set(5.5, 9.5, 6.2);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 28;
sunLight.shadow.camera.left = -7;
sunLight.shadow.camera.right = 7;
sunLight.shadow.camera.top = 7;
sunLight.shadow.camera.bottom = -4;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Cool turquoise underwater rim light from back-left
const rimLight = new THREE.DirectionalLight(0x55d8f0, 0.95);
rimLight.position.set(-6.5, 4.5, -5.5);
scene.add(rimLight);

// Subtle warm scarlet-coral bounce from back-right
const warmRim = new THREE.DirectionalLight(0xff6b4a, 0.65);
warmRim.position.set(6.0, 2.8, -4.5);
scene.add(warmRim);

// === BIKINI BOTTOM ENVIRONMENT ===
function buildEnvironment() {
  const envGroup = new THREE.Group();

  // Rolling sandy seabed
  const { map: sandMap, bumpMap: sandBump } = createSandTextures();
  const sandGeo = new THREE.CircleGeometry(34, 64);
  sandGeo.rotateX(-Math.PI / 2);
  const sPos = sandGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const z = sPos.getZ(i);
    const dist = Math.hypot(x, z);
    // Flat stage center under SpongeBob & Patrick, gentle sand dunes outside
    const duneBlend = THREE.MathUtils.smoothstep(dist, 2.6, 11.0);
    const y =
      (Math.sin(x * 0.42) * Math.cos(z * 0.36) * 0.55 +
        Math.sin(dist * 0.6) * 0.25) *
      duneBlend;
    sPos.setY(i, y);
  }
  sandGeo.computeVertexNormals();

  const sandMat = new THREE.MeshStandardMaterial({
    map: sandMap,
    bumpMap: sandBump,
    bumpScale: 0.08,
    roughness: 0.94,
    metalness: 0.0,
  });
  const sandFloor = new THREE.Mesh(sandGeo, sandMat);
  sandFloor.receiveShadow = true;
  envGroup.add(sandFloor);

  // Stylized distant Pineapple House (cleanly framed with leaves, glass porthole, and arched door)
  const pineapple = new THREE.Group();
  pineapple.position.set(-8.6, 0.0, -14.8);
  pineapple.scale.setScalar(0.8);

  const pineBody = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 22, 18),
    new THREE.MeshStandardMaterial({ color: 0xde821d, roughness: 0.82 })
  );
  pineBody.scale.set(1, 1.42, 1);
  pineBody.position.y = 2.45;
  pineapple.add(pineBody);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b8f42, roughness: 0.72 });
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.0, 8), leafMat);
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.44, 5.55, Math.sin(a) * 0.44);
    leaf.rotation.z = Math.cos(a) * -0.42;
    leaf.rotation.x = Math.sin(a) * 0.42;
    pineapple.add(leaf);
  }

  // Porthole frame + bright underwater glass fill
  const porthole = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.1, 10, 22),
    new THREE.MeshStandardMaterial({ color: 0x5c8094, roughness: 0.45, metalness: 0.35 })
  );
  porthole.position.set(0.35, 3.35, 2.06);
  pineapple.add(porthole);

  const portholeGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshStandardMaterial({
      color: 0x8be2f7,
      emissive: 0x267d96,
      emissiveIntensity: 0.45,
      roughness: 0.15,
    })
  );
  portholeGlass.position.set(0.35, 3.35, 2.04);
  pineapple.add(portholeGlass);

  // Iconic steel arched door at bottom of Pineapple House
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5d8296, roughness: 0.45, metalness: 0.35 });
  const doorRect = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 0.24), doorMat);
  doorRect.position.set(0.35, 0.72, 2.08);
  pineapple.add(doorRect);
  const doorArch = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.24, 18), doorMat);
  doorArch.rotation.x = Math.PI / 2;
  doorArch.position.set(0.35, 1.4, 2.08);
  pineapple.add(doorArch);

  envGroup.add(pineapple);

  // Stylized Patrick's Brown Rock Home (right-back)
  const patrickRock = new THREE.Group();
  patrickRock.position.set(8.6, 0.0, -12.6);
  const rockDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: 0x5d3528, roughness: 0.95 })
  );
  rockDome.scale.set(1.15, 0.95, 1.05);
  patrickRock.add(rockDome);

  const weatherVane = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2b62b, roughness: 0.4 })
  );
  weatherVane.position.y = 2.6;
  patrickRock.add(weatherVane);
  envGroup.add(patrickRock);

  // Foreground colorful coral & sea pebbles
  const coralColors = [0xe85a50, 0xee9536, 0x3eb489, 0xd86999];
  const coralSpots = [
    [-4.1, 0, -1.6, 0.9],
    [4.2, 0, -1.3, 0.95],
    [-3.5, 0, 1.9, 0.55],
    [3.8, 0, 1.6, 0.6],
    [0.1, 0, -3.5, 0.8],
  ];
  coralSpots.forEach(([cx, cy, cz, scale], idx) => {
    const cluster = new THREE.Group();
    cluster.position.set(cx, cy, cz);
    const mat = new THREE.MeshStandardMaterial({
      color: coralColors[idx % coralColors.length],
      roughness: 0.8,
    });
    for (let b = 0; b < 3; b++) {
      const h = (0.55 + b * 0.22) * scale;
      const branch = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.11 * scale, h, 6, 10),
        mat
      );
      branch.position.set((b - 1) * 0.22 * scale, h * 0.5, (b % 2) * 0.14 * scale);
      branch.rotation.z = (b - 1) * 0.28;
      branch.castShadow = true;
      cluster.add(branch);
    }
    envGroup.add(cluster);
  });

  // Soft circular plankton micro-particles
  const moteCanvas = document.createElement("canvas");
  moteCanvas.width = 32;
  moteCanvas.height = 32;
  const mCtx = moteCanvas.getContext("2d");
  const mGrad = mCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  mGrad.addColorStop(0, "rgba(235, 252, 255, 0.9)");
  mGrad.addColorStop(1, "rgba(235, 252, 255, 0)");
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, 32, 32);
  const moteTex = new THREE.CanvasTexture(moteCanvas);

  const moteCount = 65;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 20;
    motePos[i * 3 + 1] = 0.6 + Math.random() * 8.5;
    motePos[i * 3 + 2] = -2 - Math.random() * 12;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: moteTex,
    size: 0.14,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  envGroup.add(motes);

  scene.add(envGroup);
  return { motes };
}

const env = buildEnvironment();

// === BUILD CHARACTERS ===
const spongebob = buildSpongeBob();
spongebob.root.position.set(-1.55, 0, 0.15);
spongebob.root.rotation.y = 0.18;
scene.add(spongebob.root);

const patrick = buildPatrick();
patrick.root.position.set(1.55, 0, -0.05);
patrick.root.rotation.y = -0.2;
scene.add(patrick.root);

const effects = new EffectsManager(scene);

// Invisible subtle warm light following the cursor in 3D space (catches highlights in their eyes!)
const cursorOrb = new THREE.Object3D();
const cursorOrbLight = new THREE.PointLight(0xffe4b5, 0.85, 6.0);
cursorOrb.add(cursorOrbLight);
scene.add(cursorOrb);

// === INTERACTION STATE ===
const pointerNdc = new THREE.Vector2(0, 0.05);
const lookTarget = new THREE.Vector3(0, 2.25, 3.6);
const smoothLookTarget = lookTarget.clone();
const raycaster = new THREE.Raycaster();
const lookPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -3.5);

let pointerSpeed = 0;
let lastPointerTime = performance.now();

// Character animation timers
const animState = {
  sbBounce: 0,
  sbBlink: 0,
  nextSbBlink: 2.2,
  patBlink: 0,
  nextPatBlink: 3.1,
  puffPhase: 0, // 0 = idle, >0 = active puff cycle (0..2.4s)
  autoPuffTimer: 3.8,
  exhaledThisPuff: false,
};

function triggerPatrickPuff() {
  if (animState.puffPhase > 0.1 && animState.puffPhase < 1.8) return;
  animState.puffPhase = 0.001;
  animState.exhaledThisPuff = false;
  animState.autoPuffTimer = 7.5;
  hintBadge.textContent = "Патрик делает затяжку и выпускает кольцо дыма...";
}

function triggerSpongeBobLaugh() {
  animState.sbBounce = 1.0;
  const mouthWorld = spongebob.mouthAnchor.clone().applyMatrix4(spongebob.root.matrixWorld);
  effects.spawnBubbles(mouthWorld, 11);
  hintBadge.textContent = "Спанч Боб смеётся и пускает мыльные пузыри!";
}

// === POINTER & ORBIT EVENTS ===
function updatePointerFromEvent(clientX, clientY) {
  const nx = (clientX / window.innerWidth) * 2 - 1;
  const ny = -(clientY / window.innerHeight) * 2 + 1;

  const now = performance.now();
  const dt = Math.max(now - lastPointerTime, 8);
  const delta = Math.hypot(nx - pointerNdc.x, ny - pointerNdc.y);
  pointerSpeed = THREE.MathUtils.lerp(pointerSpeed, (delta / dt) * 90, 0.35);
  lastPointerTime = now;

  pointerNdc.set(nx, ny);
}

canvas.addEventListener("pointermove", (e) => {
  updatePointerFromEvent(e.clientX, e.clientY);
  if (orbitState.dragging) {
    const dx = e.clientX - orbitState.lastX;
    const dy = e.clientY - orbitState.lastY;
    if (Math.hypot(dx, dy) > 3) orbitState.dragMoved = true;
    orbitState.lastX = e.clientX;
    orbitState.lastY = e.clientY;
    orbitState.targetAzimuth = THREE.MathUtils.clamp(
      orbitState.targetAzimuth - dx * 0.0065,
      -0.95,
      0.95
    );
    orbitState.targetElevation = THREE.MathUtils.clamp(
      orbitState.targetElevation + dy * 0.005,
      0.02,
      0.55
    );
  }
});

canvas.addEventListener("pointerdown", (e) => {
  updatePointerFromEvent(e.clientX, e.clientY);
  orbitState.dragging = true;
  orbitState.dragMoved = false;
  orbitState.lastX = e.clientX;
  orbitState.lastY = e.clientY;
});

window.addEventListener("pointerup", (e) => {
  if (!orbitState.dragging) return;
  orbitState.dragging = false;

  // Treat a crisp non-drag click as character interaction
  if (!orbitState.dragMoved) {
    updatePointerFromEvent(e.clientX, e.clientY);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects([spongebob.root, patrick.root], true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj.parent && obj.parent !== scene) {
        obj = obj.parent;
      }
      if (obj === patrick.root) {
        triggerPatrickPuff();
      } else if (obj === spongebob.root) {
        triggerSpongeBobLaugh();
      }
    }
  }
});

canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    orbitState.targetDistance = THREE.MathUtils.clamp(
      orbitState.targetDistance + e.deltaY * 0.005,
      5.8,
      13.5
    );
  },
  { passive: false }
);

btnPuff.addEventListener("click", triggerPatrickPuff);
btnBubbles.addEventListener("click", triggerSpongeBobLaugh);
btnReset.addEventListener("click", () => {
  orbitState.targetAzimuth = DEFAULT_CAM_AZIMUTH;
  orbitState.targetElevation = DEFAULT_CAM_ELEVATION;
  orbitState.targetDistance = DEFAULT_CAM_DIST;
  hintBadge.textContent = "Води курсором — оба следят за тобой. Потяни фон, чтобы покрутить 3D-сцену!";
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    triggerPatrickPuff();
  }
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// === EYE TRACKING HELPER ===
const _tempLocal = new THREE.Vector3();

function aimEyeAtTarget(eye, worldTarget, lerpFactor) {
  _tempLocal.copy(worldTarget);
  eye.socket.worldToLocal(_tempLocal);

  const yaw = THREE.MathUtils.clamp(Math.atan2(_tempLocal.x, _tempLocal.z), -0.58, 0.58);
  const horiz = Math.hypot(_tempLocal.x, _tempLocal.z);
  const pitch = THREE.MathUtils.clamp(Math.atan2(-_tempLocal.y, horiz), -0.44, 0.44);

  eye.eyeBall.rotation.y = THREE.MathUtils.lerp(eye.eyeBall.rotation.y, yaw, lerpFactor);
  eye.eyeBall.rotation.x = THREE.MathUtils.lerp(eye.eyeBall.rotation.x, pitch, lerpFactor);
}

// === MAIN ANIMATION LOOP ===
const clock = new THREE.Clock();
const emberWorldPos = new THREE.Vector3();
const patMouthWorldPos = new THREE.Vector3();
const exhaleDir = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  // Decay pointer speed
  pointerSpeed = THREE.MathUtils.lerp(pointerSpeed, 0, dt * 4.0);

  // Update sky shader & gentle ambient motes
  skyShaderMat.uniforms.uTime.value = elapsed;
  env.motes.rotation.y = elapsed * 0.025;
  env.motes.position.y = Math.sin(elapsed * 0.5) * 0.2;

  // Smooth orbit camera position
  orbitState.azimuth = THREE.MathUtils.lerp(orbitState.azimuth, orbitState.targetAzimuth, 0.09);
  orbitState.elevation = THREE.MathUtils.lerp(orbitState.elevation, orbitState.targetElevation, 0.09);
  orbitState.distance = THREE.MathUtils.lerp(orbitState.distance, orbitState.targetDistance, 0.09);

  const camX =
    Math.sin(orbitState.azimuth) * Math.cos(orbitState.elevation) * orbitState.distance;
  const camY =
    CAM_TARGET.y + Math.sin(orbitState.elevation) * orbitState.distance;
  const camZ =
    Math.cos(orbitState.azimuth) * Math.cos(orbitState.elevation) * orbitState.distance;

  camera.position.set(camX, camY, camZ);
  camera.lookAt(CAM_TARGET);

  // Project mouse ray onto a front plane facing the camera so lookTarget always feels intuitive
  const camForward = new THREE.Vector3();
  camera.getWorldDirection(camForward);
  lookPlane.setFromNormalAndCoplanarPoint(
    camForward.clone().negate(),
    CAM_TARGET.clone().addScaledVector(camForward, -3.5)
  );
  raycaster.setFromCamera(pointerNdc, camera);
  const hitPoint = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(lookPlane, hitPoint)) {
    hitPoint.x = THREE.MathUtils.clamp(hitPoint.x, -6.5, 6.5);
    hitPoint.y = THREE.MathUtils.clamp(hitPoint.y, 0.3, 5.4);
    lookTarget.copy(hitPoint);
  }
  smoothLookTarget.lerp(lookTarget, 0.16);
  cursorOrb.position.copy(smoothLookTarget);
  cursorOrb.scale.setScalar(0.9 + Math.sin(elapsed * 4.5) * 0.12);

  // === SPONGEBOB ANIMATION & CURSOR TRACKING ===
  // Gentle idle breathing + click laugh bounce
  if (animState.sbBounce > 0) {
    animState.sbBounce = Math.max(0, animState.sbBounce - dt * 1.8);
  }
  const sbHop = Math.sin(animState.sbBounce * Math.PI * 3) * animState.sbBounce * 0.22;
  const sbBreath = Math.sin(elapsed * 2.2) * 0.035;
  spongebob.upperBody.position.y = 1.15 + sbBreath + Math.max(0, sbHop);

  // Head/torso smoothly leans & rotates toward 3D cursor
  const sbTargetYaw = THREE.MathUtils.clamp((smoothLookTarget.x - spongebob.root.position.x) * 0.12, -0.45, 0.45);
  const sbTargetPitch = THREE.MathUtils.clamp(-(smoothLookTarget.y - 2.35) * 0.08, -0.22, 0.22);
  spongebob.upperBody.rotation.y = THREE.MathUtils.lerp(spongebob.upperBody.rotation.y, sbTargetYaw, 0.09);
  spongebob.upperBody.rotation.x = THREE.MathUtils.lerp(spongebob.upperBody.rotation.x, sbTargetPitch, 0.09);
  spongebob.upperBody.rotation.z = Math.sin(elapsed * 1.5) * 0.03 - sbTargetYaw * 0.14;

  // SpongeBob friendly arm wave
  spongebob.rightArmPivot.rotation.z = Math.sin(elapsed * 2.6) * 0.12 + animState.sbBounce * 0.35;
  spongebob.leftArmPivot.rotation.z = Math.sin(elapsed * 1.8 + 1.1) * 0.05;

  // SpongeBob natural blinking + chill open eyelids (negative X opens wide, positive X closes for blink)
  animState.nextSbBlink -= dt;
  if (animState.nextSbBlink <= 0) {
    animState.sbBlink = 1.0;
    animState.nextSbBlink = 2.8 + Math.random() * 3.4;
  }
  if (animState.sbBlink > 0) {
    animState.sbBlink = Math.max(0, animState.sbBlink - dt * 5.2);
  }
  const sbBlinkCurve = Math.sin(animState.sbBlink * Math.PI);
  const sbBaseLid = THREE.MathUtils.clamp(-0.82 - pointerSpeed * 0.18, -1.12, -0.74);
  const sbLidAngle = THREE.MathUtils.lerp(sbBaseLid, 0.68, sbBlinkCurve);
  for (const lid of spongebob.eyelids) {
    lid.rotation.x = THREE.MathUtils.lerp(lid.rotation.x, sbLidAngle, 0.35);
  }

  // Update matrix before eye tracking so worldToLocal sees current body rotation
  spongebob.root.updateMatrixWorld(true);
  for (const eye of spongebob.eyes) {
    aimEyeAtTarget(eye, smoothLookTarget, 0.24);
  }

  // === PATRICK ANIMATION, PUFF CHOREOGRAPHY & CURSOR TRACKING ===
  const patBreath = Math.sin(elapsed * 1.8 + 0.9) * 0.03;
  patrick.upperBody.position.y = 0.85 + patBreath;

  const patTargetYaw = THREE.MathUtils.clamp((smoothLookTarget.x - patrick.root.position.x) * 0.11, -0.45, 0.45);
  const patTargetPitch = THREE.MathUtils.clamp(-(smoothLookTarget.y - 2.65) * 0.075, -0.2, 0.2);
  patrick.upperBody.rotation.y = THREE.MathUtils.lerp(patrick.upperBody.rotation.y, patTargetYaw, 0.08);
  patrick.upperBody.rotation.x = THREE.MathUtils.lerp(patrick.upperBody.rotation.x, patTargetPitch, 0.08);
  patrick.upperBody.rotation.z = Math.sin(elapsed * 1.3 + 0.7) * 0.025 - patTargetYaw * 0.12;

  patrick.leftArmPivot.rotation.z = Math.sin(elapsed * 1.5) * 0.06;

  // Periodic automatic chill puff every ~7.5s
  animState.autoPuffTimer -= dt;
  if (animState.autoPuffTimer <= 0 && animState.puffPhase === 0) {
    animState.puffPhase = 0.001;
    animState.exhaledThisPuff = false;
    animState.autoPuffTimer = 7.5 + Math.random() * 3.5;
  }

  // Puff choreography: raise joint to mouth (0..0.7s) -> inhale/glow scarlet (0.7..1.35s) -> lower arm & exhale smoke ring (1.35..2.3s)
  let puffLift = 0;
  let emberBoost = 1.0;
  let isPuffingNow = false;

  if (animState.puffPhase > 0) {
    animState.puffPhase += dt;
    const p = animState.puffPhase;
    if (p < 0.7) {
      puffLift = THREE.MathUtils.smoothstep(p, 0, 0.7);
    } else if (p < 1.35) {
      puffLift = 1.0;
      isPuffingNow = true;
      emberBoost = 2.35 + Math.sin(elapsed * 22) * 0.25;
    } else if (p < 2.25) {
      puffLift = 1.0 - THREE.MathUtils.smoothstep(p, 1.35, 2.25);
      emberBoost = THREE.MathUtils.lerp(2.1, 1.0, (p - 1.35) / 0.9);

      // Trigger big exhale cloud + 3D smoke ring drifting slightly right/up/forward so Patrick's eyes stay clear!
      if (!animState.exhaledThisPuff && p > 1.48) {
        animState.exhaledThisPuff = true;
        patrick.mouthAnchorObj.getWorldPosition(patMouthWorldPos);
        exhaleDir
          .set(0.55, 0.35, 0.75)
          .normalize();
        effects.spawnExhaleCloud(patMouthWorldPos, exhaleDir);
      }
    } else {
      animState.puffPhase = 0;
    }
  }

  // Animate Patrick's right arm bringing the joint to his mouth & back
  patrick.rightArmPivot.position.x = THREE.MathUtils.lerp(0.76, 0.56, puffLift);
  patrick.rightArmPivot.position.y = THREE.MathUtils.lerp(1.22, 1.29, puffLift);
  patrick.rightArmPivot.rotation.y = THREE.MathUtils.lerp(0.0, -0.28, puffLift);
  patrick.rightArmPivot.rotation.x = THREE.MathUtils.lerp(0.06, -0.04, puffLift) + Math.sin(elapsed * 1.9) * 0.03;

  // Update GLSL scarlet-orange ember shader + dynamic warm PointLight
  patrick.emberMat.uniforms.uTime.value = elapsed;
  patrick.emberMat.uniforms.uIntensity.value = THREE.MathUtils.lerp(
    patrick.emberMat.uniforms.uIntensity.value,
    emberBoost,
    0.16
  );
  const flicker = 0.88 + Math.sin(elapsed * 14.3) * 0.12 + Math.cos(elapsed * 23.1) * 0.08;
  patrick.emberLight.intensity = THREE.MathUtils.lerp(
    patrick.emberLight.intensity,
    (isPuffingNow ? 5.2 : 1.75) * flicker,
    0.2
  );

  // Patrick blinking + relaxed chill drooping lids (negative X keeps pupils clearly visible!)
  animState.nextPatBlink -= dt;
  if (animState.nextPatBlink <= 0) {
    animState.patBlink = 1.0;
    animState.nextPatBlink = 3.2 + Math.random() * 4.0;
  }
  if (animState.patBlink > 0) {
    animState.patBlink = Math.max(0, animState.patBlink - dt * 4.4);
  }
  const patBlinkCurve = Math.sin(animState.patBlink * Math.PI);
  const patBaseLid = THREE.MathUtils.clamp(
    -0.46 + puffLift * 0.24 - pointerSpeed * 0.15,
    -0.72,
    -0.18
  );
  const patLidAngle = THREE.MathUtils.lerp(patBaseLid, 0.72, patBlinkCurve);
  for (const lid of patrick.eyelids) {
    lid.rotation.x = THREE.MathUtils.lerp(lid.rotation.x, patLidAngle, 0.25);
  }

  // Expressive zig-zag eyebrows react to cursor speed and puffs
  const browLift = pointerSpeed * 0.05 - puffLift * 0.035;
  patrick.brows[0].position.y = THREE.MathUtils.lerp(patrick.brows[0].position.y, 2.25 + browLift, 0.15);
  patrick.brows[1].position.y = THREE.MathUtils.lerp(patrick.brows[1].position.y, 2.25 + browLift, 0.15);

  patrick.root.updateMatrixWorld(true);
  for (const eye of patrick.eyes) {
    aimEyeAtTarget(eye, smoothLookTarget, 0.22);
  }

  // Spawn & update volumetric smoke plume from the exact world position of the glowing ember
  patrick.emberAnchor.getWorldPosition(emberWorldPos);
  effects.update(dt, emberWorldPos, isPuffingNow);

  renderer.render(scene, camera);
}

animate();
