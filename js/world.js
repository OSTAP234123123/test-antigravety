import * as THREE from "../lib/three.module.js";
import {
  createSandTexture,
  createRoadTexture,
  createPineappleTexture,
  createSkyFlowerTexture,
  createKrustySignTexture,
} from "./textures.js";

/**
 * Builds the entire explorable 3D Bikini Bottom open world:
 * - Curved road loop & cross-street
 * - Conch Street (Pineapple, Squidward's Moai, Patrick's Rock)
 * - Krusty Krab & Chum Bucket
 * - Jellyfish Fields with animated glowing 3D jellyfish
 * - Goo Lagoon beach with umbrellas & lifeguard tower
 * - 4 Stunt Jump Ramps with exact height queries
 * - 20 Spinning Golden Krabby Patty collectibles
 * - Classic Bikini Bottom sky flowers & swaying kelp
 */
export function buildBikiniBottomWorld(scene) {
  const worldGroup = new THREE.Group();
  const colliders = []; // { x, z, r, name }
  const ramps = []; // { x, z, yaw, width, length, height }
  const patties = []; // collectible Krabby Patties
  const jellyfish = []; // animated glowing jellyfish
  const kelps = []; // swaying kelp stalks
  const landmarks = []; // for minimap & zone naming

  // === UNDERWATER SKY DOME (CUSTOM GLSL SUNBEAM SHADER) ===
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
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
        vec3 horizon = vec3(0.18, 0.64, 0.78);
        vec3 zenith = vec3(0.06, 0.36, 0.58);
        vec3 sunTint = vec3(0.85, 0.96, 0.72);
        vec3 col = mix(horizon, zenith, smoothstep(0.45, 0.95, h));

        // Gentle shimmering underwater sunbeams
        float ang = atan(dir.x, dir.z);
        float beam = sin(ang * 9.0 + uTime * 0.35) * 0.5 + 0.5;
        float beam2 = sin(ang * 15.0 - uTime * 0.22) * 0.5 + 0.5;
        float rays = pow(beam * 0.6 + beam2 * 0.4, 2.5) * smoothstep(0.5, 0.96, h);
        col += sunTint * rays * 0.22;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(220, 28, 20), skyMat));

  // === CLASSIC BIKINI BOTTOM SKY FLOWERS ===
  const flowerColors = [
    "rgba(255, 160, 178, 0.55)",
    "rgba(164, 238, 200, 0.52)",
    "rgba(255, 224, 128, 0.52)",
    "rgba(176, 212, 255, 0.52)",
  ];
  const flowerTextures = flowerColors.map(createSkyFlowerTexture);
  const skyFlowers = [];
  for (let i = 0; i < 20; i++) {
    const mat = new THREE.SpriteMaterial({
      map: flowerTextures[i % flowerTextures.length],
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    const sp = new THREE.Sprite(mat);
    const angle = (i / 20) * Math.PI * 2;
    const radius = 85 + (i % 3) * 28;
    const height = 28 + (i % 4) * 11;
    sp.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    const s = 14 + (i % 3) * 6;
    sp.scale.set(s, s, 1);
    worldGroup.add(sp);
    skyFlowers.push({ sprite: sp, baseAngle: angle, radius, height, speed: 0.012 + (i % 3) * 0.004 });
  }

  // === GOLDEN SEABED GROUND & PERIMETER SAND HILLS ===
  const sandTex = createSandTexture();
  const groundGeo = new THREE.PlaneGeometry(340, 340, 72, 72);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const dist = Math.hypot(x, z);
    // Keep playable Bikini Bottom arena flat (r < 96), raise scenic sand canyon rim beyond
    if (dist > 96) {
      const t = (dist - 96) / 60;
      const hill =
        t * t * 24 +
        (Math.sin(x * 0.08) * Math.cos(z * 0.08) * 3.5) * Math.min(t * 2, 1);
      gPos.setY(i, hill);
    }
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // === CURVED ROAD LOOP + CENTRAL AVENUE ===
  const roadTex = createRoadTexture();
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.88,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Closed loop around the whole town
  const loopPoints = [
    new THREE.Vector3(-42, 0, -24),
    new THREE.Vector3(0, 0, -28),
    new THREE.Vector3(42, 0, -22),
    new THREE.Vector3(44, 0, 12),
    new THREE.Vector3(36, 0, 42),
    new THREE.Vector3(-4, 0, 40),
    new THREE.Vector3(-44, 0, 36),
    new THREE.Vector3(-50, 0, 4),
  ];
  const roadCurve = new THREE.CatmullRomCurve3(loopPoints, true, "catmullrom", 0.5);

  function buildRoadRibbon(curve, width, segments, closed) {
    const pts = curve.getPoints(segments);
    const positions = [];
    const uvs = [];
    const indices = [];
    let totalLen = 0;

    for (let i = 0; i <= segments; i++) {
      const idx = closed ? i % segments : Math.min(i, pts.length - 1);
      const curr = pts[idx];
      const next = pts[closed ? (idx + 1) % segments : Math.min(idx + 1, pts.length - 1)];
      const prev = pts[closed ? (idx - 1 + segments) % segments : Math.max(idx - 1, 0)];

      if (i > 0) {
        totalLen += curr.distanceTo(prev);
      }

      const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
      const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

      const leftPt = curr.clone().addScaledVector(right, -width / 2);
      const rightPt = curr.clone().addScaledVector(right, width / 2);

      positions.push(leftPt.x, 0.06, leftPt.z, rightPt.x, 0.06, rightPt.z);
      uvs.push(0, totalLen / 12, 1, totalLen / 12);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
    return pts;
  }

  const roadLoopPts = buildRoadRibbon(roadCurve, 10.5, 110, true);

  // Central east-west cross road through the Bikini Bottom plaza
  const crossCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-48, 0, 4),
    new THREE.Vector3(-16, 0, 2),
    new THREE.Vector3(16, 0, 4),
    new THREE.Vector3(44, 0, 8),
  ]);
  buildRoadRibbon(crossCurve, 9.2, 36, false);

  // Central coral roundabout plaza
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 9.2, 0.16, 32),
    new THREE.MeshStandardMaterial({ color: 0x5c6e78, roughness: 0.85 })
  );
  plaza.position.set(0, 0.02, 3);
  plaza.receiveShadow = true;
  worldGroup.add(plaza);

  // Cute golden starfish monument in center of Bikini Bottom plaza
  const fountainBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.2, 0.9, 20),
    new THREE.MeshStandardMaterial({ color: 0xd9c29c, roughness: 0.78 })
  );
  fountainBase.position.set(0, 0.45, 3);
  fountainBase.castShadow = true;
  fountainBase.receiveShadow = true;
  worldGroup.add(fountainBase);

  const fountainWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 0.2, 20),
    new THREE.MeshStandardMaterial({
      color: 0x4de0f5,
      emissive: 0x1688a6,
      emissiveIntensity: 0.35,
      roughness: 0.15,
    })
  );
  fountainWater.position.set(0, 0.86, 3);
  worldGroup.add(fountainWater);

  const fountainTop = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.1, 0),
    new THREE.MeshStandardMaterial({ color: 0xf7c53b, roughness: 0.3, metalness: 0.4 })
  );
  fountainTop.position.set(0, 2.1, 3);
  fountainTop.castShadow = true;
  worldGroup.add(fountainTop);
  colliders.push({ x: 0, z: 3, r: 3.5, name: "Фонтан" });

  // === 1. CONCH STREET TRIO (NORTH: z ≈ -45) ===
  // 1a. SpongeBob's Pineapple House (x = 18, z = -46)
  {
    const g = new THREE.Group();
    g.position.set(18, 0, -46);

    const pineTex = createPineappleTexture();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 24, 20),
      new THREE.MeshStandardMaterial({ map: pineTex, roughness: 0.78 })
    );
    body.scale.set(1, 1.48, 1);
    body.position.y = 6.2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x359642, roughness: 0.7 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.1, 5.2, 7), leafMat);
      leaf.position.set(Math.cos(a) * 1.3, 14.5, Math.sin(a) * 1.3);
      leaf.rotation.z = -Math.cos(a) * 0.52;
      leaf.rotation.x = Math.sin(a) * 0.52;
      leaf.castShadow = true;
      g.add(leaf);
    }

    // Steel door & portholes facing south (+Z) toward Conch Street
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c859e, roughness: 0.4, metalness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x9cf0ff,
      emissive: 0x2c97b8,
      emissiveIntensity: 0.45,
      roughness: 0.15,
    });

    const doorRect = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, 0.7), steelMat);
    doorRect.position.set(0, 1.6, 5.1);
    g.add(doorRect);
    const doorArch = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.7, 18), steelMat);
    doorArch.rotation.x = Math.PI / 2;
    doorArch.position.set(0, 3.2, 5.1);
    g.add(doorArch);

    for (const [wx, wy, wz] of [[-2.1, 7.6, 5.0], [2.2, 5.4, 5.1]]) {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.22, 10, 20), steelMat);
      frame.position.set(wx, wy, wz);
      g.add(frame);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.95, 18), glassMat);
      glass.position.set(wx, wy, wz - 0.04);
      g.add(glass);
    }

    // Chimney pipe on right side
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 4.2, 12), steelMat);
    chimney.position.set(5.4, 10.6, 0);
    g.add(chimney);

    worldGroup.add(g);
    colliders.push({ x: 18, z: -46, r: 6.4, name: "Дом-ананас" });
    landmarks.push({ x: 18, z: -46, label: "Ананас", color: "#f59d2a" });
  }

  // 1b. Squidward's Easter Island Moai House (x = 0, z = -47)
  {
    const g = new THREE.Group();
    g.position.set(0, 0, -47);

    const moaiMat = new THREE.MeshStandardMaterial({ color: 0x3b586e, roughness: 0.85 });
    const head = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 5.0, 14.5, 20), moaiMat);
    head.position.y = 7.25;
    head.castShadow = true;
    head.receiveShadow = true;
    g.add(head);

    // Heavy iconic unibrow ridge
    const brow = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.5, 2.2), moaiMat);
    brow.position.set(0, 10.9, 3.6);
    brow.castShadow = true;
    g.add(brow);

    // Big long Moai nose
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 5.4, 2.4), moaiMat);
    nose.position.set(0, 7.6, 4.5);
    nose.rotation.x = -0.1;
    nose.castShadow = true;
    g.add(nose);

    // Ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.4, 1.8), moaiMat);
      ear.position.set(side * 4.5, 7.6, 0);
      g.add(ear);
    }

    // Glowing porthole eyes
    const eyeFrameMat = new THREE.MeshStandardMaterial({ color: 0x8a6434, roughness: 0.5, metalness: 0.4 });
    const eyeGlassMat = new THREE.MeshStandardMaterial({
      color: 0x9ef0ff,
      emissive: 0x3190ad,
      emissiveIntensity: 0.5,
    });
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.2, 10, 18), eyeFrameMat);
      ring.position.set(side * 1.9, 9.2, 4.25);
      g.add(ring);
      const pane = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), eyeGlassMat);
      pane.position.set(side * 1.9, 9.2, 4.2);
      g.add(pane);
    }

    // Wooden door
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 3.6, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x7d4c24, roughness: 0.8 })
    );
    door.position.set(0, 1.8, 4.75);
    g.add(door);

    worldGroup.add(g);
    colliders.push({ x: 0, z: -47, r: 5.8, name: "Дом Сквидварда" });
    landmarks.push({ x: 0, z: -47, label: "Сквидвард", color: "#5887a8" });
  }

  // 1c. Patrick's Brown Rock House (x = -18, z = -46)
  {
    const g = new THREE.Group();
    g.position.set(-18, 0, -46);

    const rock = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0x613829, roughness: 0.94 })
    );
    rock.scale.set(1.1, 0.9, 1.05);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 2.8, 8),
      new THREE.MeshStandardMaterial({ color: 0xe6b832, metalness: 0.5, roughness: 0.35 })
    );
    pole.position.y = 5.7;
    g.add(pole);

    const arrow = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.25, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xe6b832, metalness: 0.5, roughness: 0.35 })
    );
    arrow.position.y = 6.9;
    g.add(arrow);

    worldGroup.add(g);
    colliders.push({ x: -18, z: -46, r: 6.2, name: "Камень Патрика" });
    landmarks.push({ x: -18, z: -46, label: "Патрик", color: "#9c5c46" });
  }

  // === 2. THE KRUSTY KRAB (EAST-NORTH: x = 62, z = -8) ===
  {
    const g = new THREE.Group();
    g.position.set(62, 0, -8);
    g.rotation.y = -Math.PI * 0.5; // faces west toward the road

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8f5228, roughness: 0.85 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3216, roughness: 0.9 });

    // Iconic lobster-trap arched wooden hall
    const hall = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 6.8, 15.0, 20, 1, false, 0, Math.PI),
      woodMat
    );
    hall.rotation.z = Math.PI / 2;
    hall.scale.set(1.0, 1.0, 1.15);
    hall.position.y = 1.6;
    hall.castShadow = true;
    hall.receiveShadow = true;
    g.add(hall);

    const baseWall = new THREE.Mesh(new THREE.BoxGeometry(15.0, 2.2, 13.4), darkWoodMat);
    baseWall.position.y = 1.1;
    baseWall.castShadow = true;
    g.add(baseWall);

    // Big warm-lit front glass windows + double doors
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0xbff4ff,
      emissive: 0xffd578,
      emissiveIntensity: 0.35,
      roughness: 0.15,
    });
    const frontWindow = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4.4, 0.35), windowMat);
    frontWindow.position.set(0, 3.2, 6.72);
    g.add(frontWindow);

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.2, 0.55), darkWoodMat);
    doorFrame.position.set(0, 2.1, 6.78);
    g.add(doorFrame);

    // Festive colorful nautical flags strung across roof
    const flagColors = [0xe83b3b, 0xf7cf3b, 0x35a7e8, 0x4ec95b, 0xe86ca8];
    for (let i = -4; i <= 4; i++) {
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 1.2, 3),
        new THREE.MeshStandardMaterial({ color: flagColors[(i + 4) % flagColors.length], roughness: 0.6 })
      );
      flag.rotation.x = Math.PI;
      flag.position.set(i * 1.6, 8.6, 6.4);
      g.add(flag);
    }

    // Iconic Clam-Shell Krusty Krab Sign beside road
    const signGroup = new THREE.Group();
    signGroup.position.set(-10.5, 0, 8.5);
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 9.5, 10), darkWoodMat);
    signPole.position.y = 4.75;
    signPole.castShadow = true;
    signGroup.add(signPole);

    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 3.5, 0.45),
      new THREE.MeshStandardMaterial({ map: createKrustySignTexture(), roughness: 0.6 })
    );
    signBoard.position.y = 8.4;
    signBoard.castShadow = true;
    signGroup.add(signBoard);
    g.add(signGroup);

    worldGroup.add(g);
    colliders.push({ x: 62, z: -8, r: 9.2, name: "Красти Краб" });
    landmarks.push({ x: 62, z: -8, label: "Красти Краб", color: "#e84838" });
  }

  // === 3. THE CHUM BUCKET (EAST-SOUTH: x = 62, z = 24) ===
  {
    const g = new THREE.Group();
    g.position.set(62, 0, 24);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x708491,
      roughness: 0.35,
      metalness: 0.68,
    });
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 4.4, 10.5, 24), steelMat);
    bucket.position.y = 5.25;
    bucket.castShadow = true;
    bucket.receiveShadow = true;
    g.add(bucket);

    // Steel rim & bucket handle arch
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5.45, 0.36, 10, 28), steelMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 10.4;
    g.add(rim);

    // Towering robotic fist on top of Chum Bucket!
    const fistPalm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.8, 3.2), steelMat);
    fistPalm.position.y = 12.6;
    fistPalm.castShadow = true;
    g.add(fistPalm);
    for (let f = -1.5; f <= 1.5; f += 1.0) {
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 10), steelMat);
      knuckle.position.set(f * 0.85, 14.5, 0.7);
      g.add(knuckle);
    }

    // Glowing red Chum sign band
    const redGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(5.22, 5.08, 1.4, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xd92b2b,
        emissive: 0x991111,
        emissiveIntensity: 0.4,
      })
    );
    redGlow.position.y = 7.4;
    g.add(redGlow);

    worldGroup.add(g);
    colliders.push({ x: 62, z: 24, r: 6.2, name: "Помойное ведро" });
    landmarks.push({ x: 62, z: 24, label: "Ведро", color: "#8fa8b8" });
  }

  // === 4. JELLYFISH FIELDS (WEST-SOUTH: x = -66, z = 14) ===
  {
    const meadowMat = new THREE.MeshStandardMaterial({ color: 0x3ea87e, roughness: 0.92 });
    const hillSpots = [
      [-68, 14, 16, 2.2],
      [-76, 28, 13, 3.0],
      [-64, -4, 12, 1.8],
    ];
    for (const [hx, hz, hr, hh] of hillSpots) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(hr, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), meadowMat);
      hill.scale.set(1, hh / hr, 1);
      hill.position.set(hx, -0.2, hz);
      hill.receiveShadow = true;
      worldGroup.add(hill);
    }

    // Animated glowing pink 3D Jellyfish floating in Jellyfish Fields!
    const jellyBellMat = new THREE.MeshStandardMaterial({
      color: 0xff77c8,
      emissive: 0xd9268c,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.86,
      roughness: 0.25,
    });
    const jellyTentacleMat = new THREE.MeshStandardMaterial({
      color: 0xffa6de,
      emissive: 0xc22b82,
      emissiveIntensity: 0.35,
    });

    for (let i = 0; i < 10; i++) {
      const jf = new THREE.Group();
      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        jellyBellMat
      );
      jf.add(bell);

      for (let t = 0; t < 4; t++) {
        const a = (t / 4) * Math.PI * 2;
        const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.04, 2.1, 6), jellyTentacleMat);
        tent.position.set(Math.cos(a) * 0.45, -1.0, Math.sin(a) * 0.45);
        jf.add(tent);
      }

      const jx = -56 - (i % 4) * 9 + Math.sin(i * 2.1) * 4;
      const jz = -6 + Math.floor(i / 3) * 14 + Math.cos(i) * 5;
      const jy = 5.5 + (i % 3) * 2.6;
      jf.position.set(jx, jy, jz);
      worldGroup.add(jf);
      jellyfish.push({ group: jf, baseY: jy, baseX: jx, baseZ: jz, phase: i * 1.17 });
    }

    landmarks.push({ x: -64, z: 14, label: "Поля Медуз", color: "#ff72c2" });
  }

  // === 5. GOO LAGOON BEACH (SOUTH: x = -4, z = 62) ===
  {
    const lagoon = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 0.16, 36),
      new THREE.MeshStandardMaterial({
        color: 0x2fdcf5,
        emissive: 0x0b7b9e,
        emissiveIntensity: 0.4,
        roughness: 0.12,
        metalness: 0.15,
      })
    );
    lagoon.scale.set(1.35, 1, 0.85);
    lagoon.position.set(-4, 0.03, 66);
    worldGroup.add(lagoon);

    // Colorful beach umbrellas along Goo Lagoon shore
    const umbColors = [0xff5c4d, 0xffcc33, 0x4cd479, 0x5ba8ff];
    const umbPos = [[-22, 52], [-10, 49], [10, 50], [20, 54]];
    umbPos.forEach(([ux, uz], idx) => {
      const u = new THREE.Group();
      u.position.set(ux, 0, uz);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8),
        new THREE.MeshStandardMaterial({ color: 0xeee5d5 })
      );
      pole.position.y = 2.2;
      u.add(pole);
      const top = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 1.2, 10),
        new THREE.MeshStandardMaterial({ color: umbColors[idx % umbColors.length], roughness: 0.7 })
      );
      top.position.y = 4.3;
      top.castShadow = true;
      u.add(top);
      worldGroup.add(u);
      colliders.push({ x: ux, z: uz, r: 0.9, name: "Зонтик" });
    });

    landmarks.push({ x: -4, z: 62, label: "Гу-Лагуна", color: "#34d8f2" });
  }

  // === 6. STUNT JUMP RAMPS (with exact surface height query!) ===
  function addRamp(x, z, yaw, width, length, height) {
    // Wedge geometry aligned along +Z (low at -length/2, peak at +length/2)
    const shape = new THREE.Shape();
    shape.moveTo(-length / 2, 0);
    shape.lineTo(length / 2, 0);
    shape.lineTo(length / 2, height);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    // Center width on X and rotate so ramp ascends along local +Z
    geo.translate(0, 0, -width / 2);
    geo.rotateY(-Math.PI / 2);

    const rampMat = new THREE.MeshStandardMaterial({
      color: 0xff7b29,
      roughness: 0.65,
    });
    const mesh = new THREE.Mesh(geo, rampMat);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    worldGroup.add(mesh);

    // Bright yellow chevron boost stripes on ramp lip
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.92, 0.18, 0.6),
      new THREE.MeshStandardMaterial({ color: 0xffe44d, emissive: 0xaa7c00, emissiveIntensity: 0.35 })
    );
    stripe.position.set(0, height - 0.1, length / 2 - 0.35);
    mesh.add(stripe);

    ramps.push({ x, z, yaw, width, length, height });
  }

  // 4 well-placed fun stunt ramps around Bikini Bottom!
  addRamp(-22, 3, Math.PI * 0.5, 6.2, 10.0, 2.8); // Central avenue jump
  addRamp(42, -3, 0, 6.4, 10.5, 3.0); // Right in front of Krusty Krab!
  addRamp(-4, 42, Math.PI * 0.5, 6.4, 10.5, 3.0); // Goo Lagoon beach jump!
  addRamp(-46, -12, Math.PI, 6.0, 10.0, 2.7); // Jellyfish Fields highway jump!

  // === 7. SWAYING KELP FORESTS & CORAL ARCHES ===
  const kelpMat = new THREE.MeshStandardMaterial({ color: 0x2a8c54, roughness: 0.8 });
  const kelpSpots = [
    [-34, -36], [34, -36], [38, -32], [-38, -28], [72, 8],
    [-76, -18], [-32, 54], [28, 52], [52, 46], [-56, 48],
    [14, -20], [-28, 22], [22, 22],
  ];
  kelpSpots.forEach(([kx, kz], idx) => {
    const stalkGroup = new THREE.Group();
    stalkGroup.position.set(kx, 0, kz);
    for (let s = 0; s < 3; s++) {
      const h = 6.5 + ((idx + s) % 3) * 3.0;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, h, 8), kelpMat);
      stalk.position.set((s - 1) * 0.8, h / 2, (s % 2) * 0.6);
      stalk.castShadow = true;
      stalkGroup.add(stalk);
    }
    worldGroup.add(stalkGroup);
    kelps.push({ group: stalkGroup, phase: idx * 0.9 });
  });

  // Colorful Coral Archways spanning cleanly across roads
  const archColors = [0xff6b5c, 0xeb649f, 0xffaa3b];
  const archPlacements = [
    [0, -28, Math.PI / 2], // spans N-S across East-West Conch Street
    [43, 12, 0], // spans E-W across North-South Krusty Krab boulevard
    [-49, 4, 0], // spans E-W across North-South Jellyfish Fields highway
  ];
  archPlacements.forEach(([ax, az, arot], idx) => {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(7.2, 0.72, 10, 22, Math.PI),
      new THREE.MeshStandardMaterial({ color: archColors[idx % archColors.length], roughness: 0.72 })
    );
    arch.position.set(ax, 0, az);
    arch.rotation.y = arot;
    arch.castShadow = true;
    worldGroup.add(arch);
  });

  // === 8. 20 SPINNING GOLDEN KRABBY PATTY COLLECTIBLES ===
  const bunMat = new THREE.MeshStandardMaterial({
    color: 0xf2aa44,
    emissive: 0x6b3c00,
    emissiveIntensity: 0.25,
    roughness: 0.45,
  });
  const meatMat = new THREE.MeshStandardMaterial({ color: 0x633015, roughness: 0.7 });
  const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x56c93b, roughness: 0.6 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffe45c,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });

  function spawnKrabbyPatty(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const bottomBun = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.7, 0.24, 16), bunMat);
    bottomBun.position.y = -0.25;
    g.add(bottomBun);

    const meat = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.26, 16), meatMat);
    g.add(meat);

    const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.12, 14), lettuceMat);
    lettuce.position.y = 0.16;
    g.add(lettuce);

    const topBun = new THREE.Mesh(
      new THREE.SphereGeometry(0.78, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      bunMat
    );
    topBun.scale.set(1, 0.68, 1);
    topBun.position.y = 0.2;
    g.add(topBun);

    // Subtle golden pickup halo beneath
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 20), ringMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -y + 0.14;
    g.add(halo);

    worldGroup.add(g);
    patties.push({ group: g, x, y, z, baseY: y, collected: false, phase: patties.length * 0.6 });
  }

  // Place 20 collectibles along roads, landmarks, and right at the apex of jump ramps!
  const pattySpots = [
    // Conch Street (starts ahead of spawn x=24, z=-27 so counter starts cleanly at 0/20)
    [12, 1.3, -28], [-2, 1.3, -28], [-18, 1.3, -27], [-36, 1.3, -24],
    // Central crossroad & ramp apex!
    [-14, 3.8, 3], [14, 1.3, 4], [28, 1.3, 6],
    // Krusty Krab & Chum Bucket boulevard + jump apex
    [42, 4.1, 4], [48, 1.3, -10], [48, 1.3, 22], [40, 1.3, 35],
    // Goo Lagoon beach & jump apex
    [16, 1.3, 42], [4, 4.1, 42], [-18, 1.3, 42], [-34, 1.3, 38],
    // Jellyfish Fields & west highway jump apex
    [-46, 3.8, -19], [-52, 1.3, 18], [-62, 1.8, 10], [-60, 1.8, 24],
    // Bonus golden patty near Pineapple front lawn!
    [18, 1.3, -36],
  ];
  for (const [px, py, pz] of pattySpots) {
    spawnKrabbyPatty(px, py, pz);
  }

  scene.add(worldGroup);

  /**
   * Returns exact ground/ramp height & slope pitch at world (wx, wz).
   */
  function getSurfaceAt(wx, wz) {
    let bestH = 0;
    let onRamp = null;

    for (const r of ramps) {
      // Transform point into ramp local space
      const dx = wx - r.x;
      const dz = wz - r.z;
      const cosY = Math.cos(-r.yaw);
      const sinY = Math.sin(-r.yaw);
      const lx = dx * cosY - dz * sinY;
      const lz = dx * sinY + dz * cosY;

      if (Math.abs(lx) <= r.width * 0.52 && lz >= -r.length * 0.5 && lz <= r.length * 0.5) {
        const t = (lz + r.length * 0.5) / r.length; // 0 at base .. 1 at launch lip
        const h = t * r.height;
        if (h > bestH) {
          bestH = h;
          onRamp = r;
        }
      }
    }
    return { height: bestH, ramp: onRamp };
  }

  /**
   * Returns Russian neighborhood name based on player position.
   */
  function getZoneName(x, z) {
    if (z < -26 && x > -34 && x < 34) return "Конч-стрит";
    if (x > 34 && z < 8) return "Красти Краб";
    if (x > 34 && z >= 8) return "Помойное ведро";
    if (x < -38) return "Поля Медуз";
    if (z > 36 && x > -32 && x < 32) return "Гу-Лагуна";
    return "Центр Бикини Боттом";
  }

  function updateWorld(dt, elapsed) {
    skyMat.uniforms.uTime.value = elapsed;

    // Slowly drift Bikini Bottom sky flowers around the horizon
    for (const f of skyFlowers) {
      const a = f.baseAngle + elapsed * f.speed;
      f.sprite.position.x = Math.cos(a) * f.radius;
      f.sprite.position.z = Math.sin(a) * f.radius;
    }

    // Bob glowing Jellyfish smoothly
    for (const jf of jellyfish) {
      jf.group.position.y = jf.baseY + Math.sin(elapsed * 2.1 + jf.phase) * 1.1;
      const pulse = 1 + Math.sin(elapsed * 4.2 + jf.phase) * 0.1;
      jf.group.scale.set(pulse, 2 - pulse, pulse);
    }

    // Gently sway kelp stalks
    for (const k of kelps) {
      k.group.rotation.z = Math.sin(elapsed * 1.4 + k.phase) * 0.09;
      k.group.rotation.x = Math.cos(elapsed * 1.1 + k.phase) * 0.06;
    }

    // Spin & bob golden Krabby Patties
    for (const p of patties) {
      if (p.collected) continue;
      p.group.rotation.y = elapsed * 2.1 + p.phase;
      p.group.position.y = p.baseY + Math.sin(elapsed * 3.0 + p.phase) * 0.22;
    }
  }

  return {
    colliders,
    ramps,
    patties,
    landmarks,
    roadLoopPts,
    getSurfaceAt,
    getZoneName,
    updateWorld,
  };
}
