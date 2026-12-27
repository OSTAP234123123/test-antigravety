import * as THREE from "../lib/three.module.js";
import {
  createSpongeTextures,
  createPatrickSkinTextures,
  createPatrickShortsTexture,
  createJointPaperTexture,
} from "./textures.js";
import { createEmberShaderMaterial } from "./smoke.js";

/**
 * Helper to create a glossy 3D eyeball that rotates smoothly via lookAt().
 * Local +Z is forward (pupil direction).
 */
function createEyeball({
  radius = 0.26,
  irisColor = 0x3eb4f0,
  irisRadius = 0.125,
  pupilRadius = 0.068,
  scleraTint = 0xfff7f4,
  scaleY = 1.0,
}) {
  const socket = new THREE.Group();
  const eyeBall = new THREE.Group();
  eyeBall.scale.set(1, scaleY, 1);
  socket.add(eyeBall);

  // Glossy sclera with subtle warm chill tint
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: scleraTint,
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 24), scleraMat);
  sclera.castShadow = true;
  eyeBall.add(sclera);

  // Colored iris (SpongeBob bright sky-blue iris; Patrick solid glossy pupil)
  if (irisColor !== null) {
    const irisMat = new THREE.MeshPhysicalMaterial({
      color: irisColor,
      roughness: 0.18,
      clearcoat: 1.0,
    });
    const iris = new THREE.Mesh(
      new THREE.SphereGeometry(irisRadius, 24, 20),
      irisMat
    );
    iris.scale.set(1, 1, 0.34);
    iris.position.z = radius * 0.91;
    eyeBall.add(iris);

    // Crisp dark iris outline ring
    const irisRing = new THREE.Mesh(
      new THREE.TorusGeometry(irisRadius * 0.96, 0.012, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x0e1824 })
    );
    irisRing.position.z = radius * 0.985;
    eyeBall.add(irisRing);
  }

  // Deep glossy black pupil
  const pupilMat = new THREE.MeshPhysicalMaterial({
    color: 0x090b10,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(pupilRadius, 22, 18), pupilMat);
  pupil.scale.set(1, 1, 0.36);
  pupil.position.z = radius * 0.965;
  eyeBall.add(pupil);

  // Double glossy catchlights
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const glintBig = new THREE.Mesh(new THREE.SphereGeometry(pupilRadius * 0.38, 12, 10), glintMat);
  glintBig.position.set(pupilRadius * 0.5, pupilRadius * 0.52, radius * 1.03);
  eyeBall.add(glintBig);

  const glintSmall = new THREE.Mesh(new THREE.SphereGeometry(pupilRadius * 0.19, 10, 8), glintMat);
  glintSmall.position.set(-pupilRadius * 0.44, -pupilRadius * 0.44, radius * 1.02);
  eyeBall.add(glintSmall);

  return { socket, eyeBall };
}

/**
 * Helper to create a curved upper eyelid shell.
 * At rotation.x = 0, it covers the top half of the eye (equator at y=0).
 * Negative rotation.x tilts the lid BACKWARD to open the eye wide;
 * Positive rotation.x tilts the lid FORWARD to close/blink.
 */
function createEyelid(radius, color, scaleY = 1.0) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.74,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const geo = new THREE.SphereGeometry(
    radius * 1.065,
    24,
    14,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.5
  );
  const lid = new THREE.Mesh(geo, mat);
  lid.scale.set(1.01, scaleY * 1.02, 1.03);

  // Clean front-only dark lash-line arc along the front half of the lid equator
  const rimGeo = new THREE.TorusGeometry(radius * 1.07, 0.011, 8, 24, Math.PI);
  const rim = new THREE.Mesh(
    rimGeo,
    new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.7 })
  );
  rim.rotation.x = Math.PI / 2;
  lid.add(rim);

  return lid;
}

/**
 * Builds a richly detailed 3D SpongeBob with wavy scalloped sponge silhouette,
 * recessed pores, glossy tracking eyes, curved 3D nose, buck teeth, tie, and shoes.
 */
export function buildSpongeBob() {
  const root = new THREE.Group();
  root.name = "SpongeBob";

  const { map: spongeMap, bumpMap: spongeBump } = createSpongeTextures();

  const spongeMat = new THREE.MeshStandardMaterial({
    map: spongeMap,
    bumpMap: spongeBump,
    bumpScale: 0.045,
    roughness: 0.82,
    metalness: 0.02,
  });

  const yellowLimbMat = new THREE.MeshStandardMaterial({
    color: 0xf7d83a,
    roughness: 0.72,
  });

  const whiteShirtMat = new THREE.MeshStandardMaterial({
    color: 0xfaf8f2,
    roughness: 0.65,
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x6f431d,
    roughness: 0.78,
  });

  const redTieMat = new THREE.MeshStandardMaterial({
    color: 0xd92626,
    roughness: 0.45,
  });

  const blackShoeMat = new THREE.MeshPhysicalMaterial({
    color: 0x141518,
    roughness: 0.16,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
  });

  // Upper body pivot (turns gently toward cursor!)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 1.15, 0);
  root.add(upperBody);

  // Sculpted wavy-edged rectangular sponge body
  const bodyW = 1.62;
  const bodyH = 1.68;
  const bodyD = 0.76;
  const bodyGeo = new THREE.BoxGeometry(bodyW, bodyH, bodyD, 28, 30, 14);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Slight iconic trapezoid taper (wider shoulders, slightly trimmer waist)
    const ny = (y + bodyH / 2) / bodyH; // 0 bottom .. 1 top
    const taper = 0.9 + ny * 0.16;
    x *= taper;

    // Softly round off sharp box edges
    const nx = x / (bodyW * 0.5 * taper);
    const nz = z / (bodyD * 0.5);
    const edgeRound = Math.max(Math.abs(nx), Math.abs(nz));
    if (edgeRound > 0.75) {
      const pull = (edgeRound - 0.75) * 0.16;
      x *= 1 - pull * 0.28;
      z *= 1 - pull * 0.35;
    }

    // Signature scalloped wavy sponge silhouette along left/right/top edges
    const sideWave = Math.sin(y * 7.8) * 0.055;
    const topWave = Math.sin(x * 7.2) * 0.048;
    const edgeFactorX = Math.pow(Math.abs(nx), 2.2);
    const edgeFactorY = ny > 0.78 ? (ny - 0.78) / 0.22 : 0;

    x += Math.sign(x) * sideWave * edgeFactorX;
    y += topWave * edgeFactorY;
    // Slight plush pillow puff on front & back
    z += Math.sign(z) * (1 - nx * nx * 0.5) * (1 - (ny - 0.5) * (ny - 0.5)) * 0.07;

    pos.setXYZ(i, x, y, z);
  }
  bodyGeo.computeVertexNormals();

  const spongeMesh = new THREE.Mesh(bodyGeo, spongeMat);
  spongeMesh.position.y = 1.05;
  spongeMesh.castShadow = true;
  spongeMesh.receiveShadow = true;
  upperBody.add(spongeMesh);

  // Extra 3D recessed olive pores on front & sides for high detail
  const poreMat = new THREE.MeshStandardMaterial({
    color: 0xa49218,
    roughness: 0.92,
  });
  const porePositions = [
    [-0.64, 1.64, 0.39, 0.11],
    [0.65, 1.66, 0.39, 0.095],
    [-0.68, 1.04, 0.39, 0.085],
    [0.64, 0.92, 0.39, 0.11],
    [-0.52, 0.54, 0.39, 0.095],
    [0.54, 0.52, 0.39, 0.078],
    [0.02, 1.78, 0.39, 0.075],
    [-0.84, 1.38, 0.05, 0.10],
    [0.84, 1.24, -0.06, 0.11],
  ];
  for (const [px, py, pz, pr] of porePositions) {
    const pore = new THREE.Mesh(new THREE.SphereGeometry(pr, 14, 12), poreMat);
    pore.scale.set(1, 1.15, 0.32);
    pore.position.set(px, py, pz);
    if (Math.abs(px) > 0.78) pore.rotation.y = Math.PI / 2;
    upperBody.add(pore);
  }

  // White Shirt Band
  const shirtGeo = new THREE.BoxGeometry(1.52, 0.28, 0.77);
  const shirt = new THREE.Mesh(shirtGeo, whiteShirtMat);
  shirt.position.y = 0.24;
  shirt.castShadow = true;
  shirt.receiveShadow = true;
  upperBody.add(shirt);

  // Two Crisp Shirt Collar Flaps
  const collarShape = new THREE.Shape();
  collarShape.moveTo(0, 0);
  collarShape.lineTo(0.26, 0.02);
  collarShape.lineTo(0.11, -0.17);
  collarShape.closePath();
  const collarGeo = new THREE.ExtrudeGeometry(collarShape, { depth: 0.04, bevelEnabled: false });

  const collarLeft = new THREE.Mesh(collarGeo, whiteShirtMat);
  collarLeft.position.set(-0.34, 0.36, 0.38);
  collarLeft.rotation.z = -0.12;
  upperBody.add(collarLeft);

  const collarRight = new THREE.Mesh(collarGeo, whiteShirtMat);
  collarRight.scale.x = -1;
  collarRight.position.set(0.34, 0.36, 0.38);
  collarRight.rotation.z = 0.12;
  upperBody.add(collarRight);

  // Iconic Red Tie (knot + hanging diamond blade)
  const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), redTieMat);
  tieKnot.position.set(0, 0.29, 0.41);
  tieKnot.rotation.z = Math.PI * 0.25;
  upperBody.add(tieKnot);

  const tieShape = new THREE.Shape();
  tieShape.moveTo(-0.06, 0);
  tieShape.lineTo(0.06, 0);
  tieShape.lineTo(0.11, -0.34);
  tieShape.lineTo(0, -0.47);
  tieShape.lineTo(-0.11, -0.34);
  tieShape.closePath();
  const tieBlade = new THREE.Mesh(
    new THREE.ExtrudeGeometry(tieShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 }),
    redTieMat
  );
  tieBlade.position.set(0, 0.24, 0.39);
  tieBlade.castShadow = true;
  upperBody.add(tieBlade);

  // Brown Square Pants
  const pants = new THREE.Mesh(new THREE.BoxGeometry(1.53, 0.44, 0.78), pantsMat);
  pants.position.y = -0.12;
  pants.castShadow = true;
  pants.receiveShadow = true;
  upperBody.add(pants);

  // Black Belt Dashes around pants waist
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.5 });
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue; // leave room for tie tip
    const dashF = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.075, 0.04), beltMat);
    dashF.position.set(i * 0.31, 0.01, 0.39);
    upperBody.add(dashF);
  }
  for (let i = -2; i <= 2; i++) {
    const dashB = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.075, 0.04), beltMat);
    dashB.position.set(i * 0.31, 0.01, -0.39);
    upperBody.add(dashB);
  }

  // Shorts Leg Cuffs
  const cuffGeo = new THREE.CylinderGeometry(0.17, 0.2, 0.2, 16);
  const leftCuff = new THREE.Mesh(cuffGeo, pantsMat);
  leftCuff.position.set(-0.36, -0.38, 0);
  upperBody.add(leftCuff);

  const rightCuff = new THREE.Mesh(cuffGeo, pantsMat);
  rightCuff.position.set(0.36, -0.38, 0);
  upperBody.add(rightCuff);

  // === EXPRESSIVE FACE ===
  // Two Big Glossy Tracking Eyes
  const eyeY = 1.24;
  const eyeZ = 0.37;
  const leftEye = createEyeball({ radius: 0.28, irisColor: 0x3db7f5, irisRadius: 0.135, pupilRadius: 0.072 });
  leftEye.socket.position.set(-0.29, eyeY, eyeZ);
  upperBody.add(leftEye.socket);

  const rightEye = createEyeball({ radius: 0.28, irisColor: 0x3db7f5, irisRadius: 0.135, pupilRadius: 0.072 });
  rightEye.socket.position.set(0.29, eyeY, eyeZ);
  upperBody.add(rightEye.socket);

  // Relaxed Chill Half-Closed Eyelids (negative X tilts lid backward to open)
  const leftLid = createEyelid(0.28, 0xf6d42e);
  leftLid.rotation.x = -0.78;
  leftEye.socket.add(leftLid);

  const rightLid = createEyelid(0.28, 0xf6d42e);
  rightLid.rotation.x = -0.78;
  rightEye.socket.add(rightLid);

  // 3 Iconic Curved Eyelashes per Eye
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
  for (const eyeGroup of [leftEye.socket, rightEye.socket]) {
    for (const angle of [-0.36, 0, 0.36]) {
      const lash = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.14, 8), lashMat);
      lash.position.set(Math.sin(angle) * 0.22, 0.32, 0.06);
      lash.rotation.z = -angle * 1.1;
      lash.rotation.x = 0.22;
      eyeGroup.add(lash);
    }
  }

  // Long Iconic 3D Curved SpongeBob Nose
  const noseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.04, 0.41),
    new THREE.Vector3(0, 1.07, 0.64),
    new THREE.Vector3(0, 1.13, 0.86),
    new THREE.Vector3(0, 1.16, 0.94),
  ]);
  const noseGeo = new THREE.TubeGeometry(noseCurve, 18, 0.068, 14, false);
  const nose = new THREE.Mesh(noseGeo, yellowLimbMat);
  nose.castShadow = true;
  upperBody.add(nose);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), yellowLimbMat);
  noseTip.position.set(0, 1.16, 0.94);
  upperBody.add(noseTip);

  // Rosy Puffy Cheeks + 3 Cute Freckles Each
  const freckleMat = new THREE.MeshStandardMaterial({ color: 0xc24926, roughness: 0.7 });
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), yellowLimbMat);
    cheek.scale.set(1.25, 0.9, 0.55);
    cheek.position.set(side * 0.46, 0.94, 0.41);
    upperBody.add(cheek);

    const freckleOffsets = [
      [0.0, 0.03, 0.075],
      [-0.055, -0.02, 0.07],
      [0.055, -0.02, 0.07],
    ];
    for (const [fx, fy, fz] of freckleOffsets) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), freckleMat);
      f.position.set(side * 0.46 + fx, 0.94 + fy, 0.41 + fz);
      upperBody.add(f);
    }
  }

  // Wide Chill Smile + Two Buck Teeth
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.41, 0.88, 0.42),
    new THREE.Vector3(-0.2, 0.74, 0.46),
    new THREE.Vector3(0, 0.71, 0.47),
    new THREE.Vector3(0.2, 0.74, 0.46),
    new THREE.Vector3(0.41, 0.88, 0.42),
  ]);
  const smileTube = new THREE.Mesh(
    new THREE.TubeGeometry(smileCurve, 22, 0.025, 10, false),
    new THREE.MeshStandardMaterial({ color: 0x451212, roughness: 0.7 })
  );
  upperBody.add(smileTube);

  // Two Iconic Rounded White Buck Teeth
  const toothMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 0.6 });
  for (const side of [-1, 1]) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.14, 0.05), toothMat);
    tooth.position.set(side * 0.085, 0.66, 0.46);
    tooth.rotation.z = side * -0.05;
    upperBody.add(tooth);
  }

  // === ARMS & HANDS ===
  // Rolled white shirt sleeves
  const sleeveGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.22, 14);

  // Left arm (relaxed chill pose on hip)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.82, 0.56, 0.06);
  upperBody.add(leftArmPivot);

  const leftSleeve = new THREE.Mesh(sleeveGeo, whiteShirtMat);
  leftSleeve.rotation.z = 0.75;
  leftSleeve.position.set(-0.08, -0.04, 0);
  leftArmPivot.add(leftSleeve);

  const leftArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.12, -0.08, 0),
    new THREE.Vector3(-0.42, -0.42, 0.1),
    new THREE.Vector3(-0.12, -0.74, 0.24),
  ]);
  const leftArmMesh = new THREE.Mesh(new THREE.TubeGeometry(leftArmCurve, 16, 0.052, 10, false), yellowLimbMat);
  leftArmMesh.castShadow = true;
  leftArmPivot.add(leftArmMesh);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), yellowLimbMat);
  leftHand.position.set(-0.1, -0.76, 0.25);
  leftArmPivot.add(leftHand);

  // Right arm (friendly raised wave / chill gesture toward Patrick)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.82, 0.56, 0.06);
  upperBody.add(rightArmPivot);

  const rightSleeve = new THREE.Mesh(sleeveGeo, whiteShirtMat);
  rightSleeve.rotation.z = -0.75;
  rightSleeve.position.set(0.08, -0.04, 0);
  rightArmPivot.add(rightSleeve);

  const rightArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, -0.08, 0),
    new THREE.Vector3(0.46, -0.26, 0.14),
    new THREE.Vector3(0.58, 0.14, 0.28),
  ]);
  const rightArmMesh = new THREE.Mesh(new THREE.TubeGeometry(rightArmCurve, 16, 0.052, 10, false), yellowLimbMat);
  rightArmMesh.castShadow = true;
  rightArmPivot.add(rightArmMesh);

  // Sculpted hand with fingers
  const rightPalm = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), yellowLimbMat);
  rightPalm.position.set(0.59, 0.19, 0.29);
  rightArmPivot.add(rightPalm);
  for (let f = -1; f <= 1; f++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.09, 6, 8), yellowLimbMat);
    finger.position.set(0.59 + f * 0.055, 0.31, 0.3);
    finger.rotation.z = -f * 0.25;
    rightArmPivot.add(finger);
  }

  // === LEGS, STRIPED SOCKS & GLOSSY SHOES ===
  const sockWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const sockBlueMat = new THREE.MeshStandardMaterial({ color: 0x2a76d2, roughness: 0.7 });
  const sockRedMat = new THREE.MeshStandardMaterial({ color: 0xd9322c, roughness: 0.7 });

  for (const side of [-1, 1]) {
    const legX = side * 0.36;

    // Yellow leg
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.52, 12), yellowLimbMat);
    leg.position.set(legX, 0.56, 0);
    leg.castShadow = true;
    root.add(leg);

    // White sock
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.36, 14), sockWhiteMat);
    sock.position.set(legX, 0.24, 0);
    sock.castShadow = true;
    root.add(sock);

    // Classic blue & red sock stripes
    const blueStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.045, 14), sockBlueMat);
    blueStripe.position.set(legX, 0.35, 0);
    root.add(blueStripe);

    const redStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.045, 14), sockRedMat);
    redStripe.position.set(legX, 0.28, 0);
    root.add(redStripe);

    // Glossy Cartoon Black Shoe
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(legX, 0.08, 0.09);
    shoeGroup.rotation.y = side * -0.16;

    const shoeToe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), blackShoeMat);
    shoeToe.scale.set(0.9, 0.72, 1.25);
    shoeToe.position.set(0, 0.03, 0.14);
    shoeToe.castShadow = true;
    shoeGroup.add(shoeToe);

    const shoeHeel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.16, 16), blackShoeMat);
    shoeHeel.position.set(0, 0.02, -0.07);
    shoeHeel.castShadow = true;
    shoeGroup.add(shoeHeel);

    root.add(shoeGroup);
  }

  return {
    root,
    upperBody,
    eyes: [leftEye, rightEye],
    eyelids: [leftLid, rightLid],
    rightArmPivot,
    leftArmPivot,
    mouthAnchor: new THREE.Vector3(0, 1.9, 0.52),
  };
}

/**
 * Builds a richly detailed 3D Patrick Star with organic starfish cone silhouette,
 * floral lime-green shorts, expressive heavy-lidded tracking eyes, zig-zag eyebrows,
 * and a detailed 3D hand-rolled joint with a glowing GLSL scarlet-orange ember!
 */
export function buildPatrick() {
  const root = new THREE.Group();
  root.name = "Patrick";

  const { map: skinMap, bumpMap: skinBump } = createPatrickSkinTextures();
  const shortsMap = createPatrickShortsTexture();
  const jointPaperMap = createJointPaperTexture();

  const skinMat = new THREE.MeshStandardMaterial({
    map: skinMap,
    bumpMap: skinBump,
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.02,
  });

  const shortsMat = new THREE.MeshStandardMaterial({
    map: shortsMap,
    roughness: 0.72,
    metalness: 0.02,
  });

  // Upper body pivot for gentle cursor leaning/turning
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.85, 0);
  root.add(upperBody);

  // === SCULPTED ORGANIC STARFISH CONE-TORSO ===
  const lathePoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.76, 0.06),
    new THREE.Vector2(0.98, 0.34),
    new THREE.Vector2(1.06, 0.68), // plump belly
    new THREE.Vector2(0.95, 1.08),
    new THREE.Vector2(0.75, 1.48),
    new THREE.Vector2(0.56, 1.88),
    new THREE.Vector2(0.39, 2.26),
    new THREE.Vector2(0.22, 2.58),
    new THREE.Vector2(0.09, 2.77),
    new THREE.Vector2(0.0, 2.84), // rounded cone tip
  ];
  const bodyGeo = new THREE.LatheGeometry(lathePoints, 36);

  // Subtle organic bend to his cone head & belly bulge forward
  const bPos = bodyGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    let x = bPos.getX(i);
    let y = bPos.getY(i);
    let z = bPos.getZ(i);

    // Slight charming backwards tilt of the top cone tip
    if (y > 1.8) {
      const t = (y - 1.8) / 1.04;
      z -= t * t * 0.16;
      x += t * t * 0.08;
    }
    // Slight front belly protrusion
    if (y > 0.2 && y < 1.35 && z > 0) {
      const bellyBell = Math.sin(((y - 0.2) / 1.15) * Math.PI);
      z += bellyBell * 0.14 * (z / (Math.hypot(x, z) + 0.001));
    }
    bPos.setXYZ(i, x, y, z);
  }
  bodyGeo.computeVertexNormals();

  const torsoMesh = new THREE.Mesh(bodyGeo, skinMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  upperBody.add(torsoMesh);

  // Cute recessed belly button
  const navel = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.02, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xc85552, roughness: 0.9 })
  );
  navel.position.set(0, 0.62, 1.14);
  navel.rotation.x = 0.2;
  upperBody.add(navel);

  // === ICONIC LIME-GREEN FLORAL SHORTS ===
  const shortsPoints = [
    new THREE.Vector2(0.75, -0.22),
    new THREE.Vector2(0.95, -0.06),
    new THREE.Vector2(1.06, 0.22),
    new THREE.Vector2(1.04, 0.44),
    new THREE.Vector2(0.94, 0.46),
  ];
  const shortsMesh = new THREE.Mesh(new THREE.LatheGeometry(shortsPoints, 36), shortsMat);
  shortsMesh.position.y = 0.04;
  shortsMesh.castShadow = true;
  shortsMesh.receiveShadow = true;
  upperBody.add(shortsMesh);

  // Shorts leg openings
  for (const side of [-1, 1]) {
    const legShorts = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.34, 0.34, 22), shortsMat);
    legShorts.position.set(side * 0.44, -0.18, 0.02);
    legShorts.castShadow = true;
    upperBody.add(legShorts);
  }

  // === EXPRESSIVE FACE ===
  // Tall Oval Glossy Tracking Eyes
  const eyeY = 1.92;
  const eyeZ = 0.50;
  const leftEye = createEyeball({
    radius: 0.21,
    irisColor: null,
    pupilRadius: 0.082,
    scleraTint: 0xfff3f0,
    scaleY: 1.28,
  });
  leftEye.socket.position.set(-0.18, eyeY, eyeZ);
  upperBody.add(leftEye.socket);

  const rightEye = createEyeball({
    radius: 0.21,
    irisColor: null,
    pupilRadius: 0.082,
    scleraTint: 0xfff3f0,
    scaleY: 1.28,
  });
  rightEye.socket.position.set(0.18, eyeY, eyeZ);
  upperBody.add(rightEye.socket);

  // Chill Relaxed Pink Eyelids (negative X opens eyes while keeping a laid-back droop at top)
  const leftLid = createEyelid(0.21, 0xf2827a, 1.28);
  leftLid.rotation.x = -0.46;
  leftEye.socket.add(leftLid);

  const rightLid = createEyelid(0.21, 0xf2827a, 1.28);
  rightLid.rotation.x = -0.46;
  rightEye.socket.add(rightLid);

  // Iconic Thick Dark-Brown Zig-Zag Eyebrows tucked cleanly against the cone forehead
  const browMat = new THREE.MeshStandardMaterial({ color: 0x3b1e1c, roughness: 0.78 });
  const browGroupLeft = new THREE.Group();
  const browGroupRight = new THREE.Group();

  function buildZigZagBrow(side) {
    const g = new THREE.Group();
    const pts = [
      new THREE.Vector3(side * -0.14, 0.0, -0.02),
      new THREE.Vector3(side * -0.04, 0.05, 0.015),
      new THREE.Vector3(side * 0.05, -0.015, 0.015),
      new THREE.Vector3(side * 0.14, 0.04, -0.02),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.036, 8, false), browMat);
    g.add(mesh);
    return g;
  }

  browGroupLeft.add(buildZigZagBrow(-1));
  browGroupLeft.position.set(-0.20, 2.25, 0.37);
  browGroupLeft.rotation.set(0.22, -0.24, 0.14);
  upperBody.add(browGroupLeft);

  browGroupRight.add(buildZigZagBrow(1));
  browGroupRight.position.set(0.20, 2.25, 0.37);
  browGroupRight.rotation.set(0.22, 0.24, -0.14);
  upperBody.add(browGroupRight);

  // Expressive Chill Open Smile sitting cleanly on the front surface of Patrick's face!
  // At y = 1.48..1.58, the cone torso radius is ~0.73..0.76, so z = 0.76..0.82 sits right on the skin.
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0x4d141a, roughness: 0.85 })
  );
  mouthCavity.scale.set(1.45, 0.52, 0.32);
  mouthCavity.position.set(0, 1.48, 0.75);
  mouthCavity.rotation.x = 0.15;
  upperBody.add(mouthCavity);

  // Cute pink tongue peeking inside his chill grin
  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xf46d7a, roughness: 0.6 })
  );
  tongue.scale.set(1.2, 0.45, 0.42);
  tongue.position.set(0, 1.44, 0.785);
  upperBody.add(tongue);

  // Crisp upper & lower smile lip contour
  const smileLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, 1.54, 0.70),
    new THREE.Vector3(-0.15, 1.45, 0.80),
    new THREE.Vector3(0.0, 1.43, 0.82),
    new THREE.Vector3(0.15, 1.45, 0.80),
    new THREE.Vector3(0.32, 1.54, 0.70),
  ]);
  const mouthMesh = new THREE.Mesh(
    new THREE.TubeGeometry(smileLipCurve, 22, 0.024, 10, false),
    new THREE.MeshStandardMaterial({ color: 0x5c1a1c, roughness: 0.75 })
  );
  upperBody.add(mouthMesh);

  // === STARFISH ARMS & HAND-ROLLED JOINT ===
  // Left Arm (relaxed hanging down)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.78, 1.18, 0.08);
  upperBody.add(leftArmPivot);

  const leftArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.38, -0.16, 0.1),
    new THREE.Vector3(-0.62, -0.52, 0.2),
  ]);
  const leftArmGeo = new THREE.TubeGeometry(leftArmCurve, 18, 0.18, 14, false);
  const laPos = leftArmGeo.attributes.position;
  for (let i = 0; i < laPos.count; i++) {
    const x = laPos.getX(i);
    const y = laPos.getY(i);
    const z = laPos.getZ(i);
    const dist = Math.hypot(x, y, z);
    const shrink = Math.max(0.55, 1 - dist * 0.35);
    laPos.setXYZ(i, x, y * 0.98, z * shrink);
  }
  leftArmGeo.computeVertexNormals();
  const leftArmMesh = new THREE.Mesh(leftArmGeo, skinMat);
  leftArmMesh.castShadow = true;
  leftArmPivot.add(leftArmMesh);

  const leftTip = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), skinMat);
  leftTip.position.set(-0.63, -0.52, 0.16);
  leftArmPivot.add(leftTip);

  // Right Arm (raised forward-inward holding the joint cleanly near his smile)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.76, 1.22, 0.12);
  upperBody.add(rightArmPivot);

  const rightArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.28, -0.02, 0.34),
    new THREE.Vector3(-0.14, 0.18, 0.78),
  ]);
  const rightArmMesh = new THREE.Mesh(
    new THREE.TubeGeometry(rightArmCurve, 18, 0.155, 14, false),
    skinMat
  );
  rightArmMesh.castShadow = true;
  rightArmPivot.add(rightArmMesh);

  const rightHandTip = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  rightHandTip.position.set(-0.15, 0.19, 0.79);
  rightHandTip.castShadow = true;
  rightArmPivot.add(rightHandTip);

  // === DETAILED 3D HAND-ROLLED JOINT WITH GLOWING SCARLET EMBER ===
  const jointGroup = new THREE.Group();
  // Tucked cleanly into Patrick's starfish hand, angled forward-outward from the corner of his smile
  jointGroup.position.set(-0.22, 0.24, 0.85);
  jointGroup.rotation.set(0.12, -0.58, -0.14);
  rightArmPivot.add(jointGroup);

  // Sleek tapered cone rolling paper
  const jointBodyGeo = new THREE.CylinderGeometry(0.044, 0.024, 0.56, 18, 6);
  const jointBodyMat = new THREE.MeshStandardMaterial({
    map: jointPaperMap,
    roughness: 0.9,
    metalness: 0.0,
  });
  const jointBody = new THREE.Mesh(jointBodyGeo, jointBodyMat);
  jointBody.rotation.z = -Math.PI * 0.5;
  jointBody.position.x = 0.24;
  jointBody.castShadow = false; // avoids harsh distracting stripe across belly
  jointGroup.add(jointBody);

  // Glowing Scarlet-Orange Ember Tip (Custom GLSL Shader!)
  const emberMat = createEmberShaderMaterial();
  const emberTip = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 14), emberMat);
  emberTip.scale.set(0.84, 1.0, 1.0);
  emberTip.position.set(0.52, 0, 0);
  jointGroup.add(emberTip);

  // Warm flickering scarlet-orange ember point light
  const emberLight = new THREE.PointLight(0xff4214, 1.8, 4.2, 1.8);
  emberLight.position.set(0.58, 0.04, 0.06);
  jointGroup.add(emberLight);

  // Exact world-space anchor at the ember tip for continuous smoke spawning
  const emberAnchor = new THREE.Object3D();
  emberAnchor.position.set(0.54, 0.05, 0);
  jointGroup.add(emberAnchor);

  // Mouth exhale anchor positioned cleanly forward of Patrick's lips so smoke rings never block his eyes
  const mouthAnchorObj = new THREE.Object3D();
  mouthAnchorObj.position.set(0.28, 1.48, 1.15);
  upperBody.add(mouthAnchorObj);

  // === STUBBY STARFISH LEGS ===
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.88, 20), skinMat);
    leg.rotation.x = Math.PI; // wider at top, tapered rounded starfish foot at bottom
    leg.position.set(side * 0.44, 0.42, 0.02);
    leg.castShadow = true;
    leg.receiveShadow = true;
    root.add(leg);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), skinMat);
    foot.scale.set(1.1, 0.65, 1.35);
    foot.position.set(side * 0.44, 0.1, 0.1);
    foot.castShadow = true;
    root.add(foot);
  }

  return {
    root,
    upperBody,
    eyes: [leftEye, rightEye],
    eyelids: [leftLid, rightLid],
    brows: [browGroupLeft, browGroupRight],
    rightArmPivot,
    leftArmPivot,
    emberMat,
    emberLight,
    emberAnchor,
    mouthAnchorObj,
  };
}
