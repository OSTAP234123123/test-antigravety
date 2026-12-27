import * as THREE from "../lib/three.module.js";
import {
  createSesameBunTexture,
  createPickleWheelTexture,
  createSpongeTexture,
} from "./textures.js";

/**
 * Builds SpongeBob's iconic Patty Wagon (Крабсбургер-мобиль) facing +Z forward,
 * complete with spinning/steering pickle-slice wheels, sesame bun hood,
 * melted cheese corners, chrome bubble exhausts, brake lights, and 3D SpongeBob
 * steering the wheel inside the cockpit!
 */
export function buildPattyWagon() {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const bunTex = createSesameBunTexture();
  const pickleTex = createPickleWheelTexture();
  const spongeTex = createSpongeTexture();

  const bottomBunMat = new THREE.MeshStandardMaterial({ color: 0xde913a, roughness: 0.72 });
  const topBunMat = new THREE.MeshStandardMaterial({ map: bunTex, roughness: 0.65 });
  const pattyMat = new THREE.MeshStandardMaterial({ color: 0x5c2d14, roughness: 0.88 });
  const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x52c437, roughness: 0.65 });
  const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xffc125, roughness: 0.48 });
  const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xde352c, roughness: 0.42 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ea, metalness: 0.85, roughness: 0.18 });

  // === LAYERED BURGER BODY ===
  // Bottom bun base
  const bottomBun = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.34, 3.5), bottomBunMat);
  bottomBun.position.y = 0.56;
  bottomBun.castShadow = true;
  bottomBun.receiveShadow = true;
  chassis.add(bottomBun);

  // Rounded front/back bumpers on bottom bun
  for (const bz of [-1.72, 1.72]) {
    const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.24, 14), bottomBunMat);
    bumper.rotation.z = Math.PI / 2;
    bumper.position.set(0, 0.58, bz);
    chassis.add(bumper);
  }

  // Juicy grilled Krabby Patty layer
  const meat = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.38, 3.62), pattyMat);
  meat.position.y = 0.86;
  meat.castShadow = true;
  chassis.add(meat);

  // Melted Cheddar Cheese slice (slightly rotated so golden corners poke out!)
  const cheese = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.12, 3.55), cheeseMat);
  cheese.position.y = 1.07;
  chassis.add(cheese);
  for (const [cx, cz] of [[-1.2, 1.55], [1.2, 1.55], [-1.2, -1.55], [1.2, -1.55]]) {
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.35, 4), cheeseMat);
    flap.rotation.x = Math.PI;
    flap.position.set(cx, 0.92, cz);
    chassis.add(flap);
  }

  // Crinkled crisp green lettuce leaves around perimeter
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), lettuceMat);
    leaf.scale.set(1.25, 0.32, 1.15);
    leaf.position.set(Math.cos(a) * 1.18, 1.15, Math.sin(a) * 1.65);
    chassis.add(leaf);
  }

  // Juicy red tomato slices peeking from the sides
  for (const side of [-1, 1]) {
    for (const tz of [-0.75, 0.75]) {
      const tom = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 14), tomatoMat);
      tom.position.set(side * 1.02, 1.21, tz);
      chassis.add(tom);
    }
  }

  // Sesame-seeded Front Hood Bun (curves cleanly over front half)
  const frontHood = new THREE.Mesh(
    new THREE.SphereGeometry(1.24, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    topBunMat
  );
  frontHood.scale.set(0.98, 0.62, 1.06);
  frontHood.position.set(0, 1.18, 0.68);
  frontHood.castShadow = true;
  chassis.add(frontHood);

  // Sesame-seeded Rear Spoiler / Seat Back Bun
  const rearBun = new THREE.Mesh(
    new THREE.SphereGeometry(1.14, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    topBunMat
  );
  rearBun.scale.set(1.0, 0.68, 0.72);
  rearBun.position.set(0, 1.18, -1.06);
  rearBun.castShadow = true;
  chassis.add(rearBun);

  // Translucent curved windshield in front of SpongeBob
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.54, 0.07),
    new THREE.MeshPhysicalMaterial({
      color: 0xc2f6ff,
      transparent: true,
      opacity: 0.45,
      roughness: 0.08,
      metalness: 0.1,
    })
  );
  windshield.position.set(0, 1.68, 0.46);
  windshield.rotation.x = -0.45;
  chassis.add(windshield);

  // Cute pickle-jar headlight pods in front
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8c7,
    emissive: 0xffd754,
    emissiveIntensity: 0.9,
  });
  for (const side of [-1, 1]) {
    const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.26, 12), chromeMat);
    lampHousing.rotation.x = Math.PI / 2;
    lampHousing.position.set(side * 0.78, 1.12, 1.78);
    chassis.add(lampHousing);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), headlightMat);
    bulb.position.set(side * 0.78, 1.12, 1.9);
    chassis.add(bulb);
  }

  // Rear Brake Lights (glow bright red when braking!)
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xd92626,
    emissive: 0x770808,
    emissiveIntensity: 0.6,
  });
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), brakeLightMat);
    tail.position.set(side * 0.76, 1.08, -1.8);
    chassis.add(tail);
  }

  // Dual Chrome Exhaust Pipes & Turbo Flame Cones
  const exhaustAnchors = [];
  const flameMeshes = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x4deeff,
    transparent: true,
    opacity: 0,
  });
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.65, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.18;
    pipe.position.set(side * 0.48, 0.68, -1.94);
    chassis.add(pipe);

    const anchor = new THREE.Object3D();
    anchor.position.set(side * 0.48, 0.74, -2.32);
    chassis.add(anchor);
    exhaustAnchors.push(anchor);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 10), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side * 0.48, 0.74, -2.65);
    chassis.add(flame);
    flameMeshes.push(flame);
  }

  // === STEERING WHEEL ===
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 1.56, 0.25);
  steeringWheel.rotation.x = 0.55;
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.04, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5 })
  );
  steeringWheel.add(wheelRim);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), chromeMat);
  wheelHub.rotation.x = Math.PI / 2;
  steeringWheel.add(wheelHub);
  chassis.add(steeringWheel);

  // === DETAILED 3D SPONGEBOB AT THE WHEEL ===
  const driver = new THREE.Group();
  driver.position.set(0, 1.32, -0.3);
  chassis.add(driver);

  const sbMat = new THREE.MeshStandardMaterial({ map: spongeTex, roughness: 0.75 });
  const sbBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.96, 0.44), sbMat);
  sbBody.position.y = 0.52;
  sbBody.castShadow = true;
  driver.add(sbBody);

  // White collar & bright red tie
  const shirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.18, 0.45),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
  );
  shirt.position.y = 0.08;
  driver.add(shirt);

  const tie = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.26, 4),
    new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.45 })
  );
  tie.rotation.x = Math.PI;
  tie.position.set(0, 0.02, 0.24);
  driver.add(tie);

  // Big glossy SpongeBob eyes facing forward (+Z)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x3db7f5, roughness: 0.2 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x10141a });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), scleraMat);
    eye.position.set(side * 0.16, 0.65, 0.22);
    driver.add(eye);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), irisMat);
    iris.scale.set(1, 1, 0.4);
    iris.position.set(side * 0.16, 0.65, 0.35);
    driver.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), pupilMat);
    pupil.scale.set(1, 1, 0.4);
    pupil.position.set(side * 0.16, 0.65, 0.37);
    driver.add(pupil);
  }

  // Cute SpongeBob 3D nose
  const nose = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.045, 0.26, 10),
    new THREE.MeshStandardMaterial({ color: 0xf7d83a, roughness: 0.7 })
  );
  nose.rotation.x = Math.PI / 2 - 0.15;
  nose.position.set(0, 0.54, 0.34);
  driver.add(nose);

  // Happy buck teeth
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  for (const side of [-1, 1]) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.04), toothMat);
    tooth.position.set(side * 0.05, 0.38, 0.23);
    driver.add(tooth);
  }

  // SpongeBob yellow arms reaching forward to grab the steering wheel!
  const armMat = new THREE.MeshStandardMaterial({ color: 0xf7d83a, roughness: 0.7 });
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 8), armMat);
    arm.rotation.x = Math.PI / 2 + 0.15;
    arm.rotation.z = side * 0.35;
    arm.position.set(side * 0.34, 0.28, 0.34);
    driver.add(arm);
  }

  // === 4 PICKLE-SLICE WHEELS (FRONT STEER + ALL SPIN) ===
  const wheelSideMat = new THREE.MeshStandardMaterial({ map: pickleTex, roughness: 0.65 });
  const wheelTreadMat = new THREE.MeshStandardMaterial({ color: 0x2d6822, roughness: 0.85 });
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.36, 22);
  wheelGeo.rotateZ(Math.PI / 2); // cylinder axis along X so rotating around X rolls forward!

  const wheelMaterials = [wheelTreadMat, wheelSideMat, wheelSideMat];
  const wheels = [];
  const frontSteerPivots = [];

  const wheelLayout = [
    { x: -1.26, z: 1.18, front: true },
    { x: 1.26, z: 1.18, front: true },
    { x: -1.26, z: -1.16, front: false },
    { x: 1.26, z: -1.16, front: false },
  ];

  for (const cfg of wheelLayout) {
    const pivot = new THREE.Group();
    pivot.position.set(cfg.x, 0.48, cfg.z);
    root.add(pivot);

    const mesh = new THREE.Mesh(wheelGeo, wheelMaterials);
    mesh.castShadow = true;
    pivot.add(mesh);

    wheels.push(mesh);
    if (cfg.front) frontSteerPivots.push(pivot);
  }

  return {
    root,
    chassis,
    driver,
    steeringWheel,
    wheels,
    frontSteerPivots,
    brakeLightMat,
    exhaustAnchors,
    flameMeshes,
    flameMat,
  };
}
