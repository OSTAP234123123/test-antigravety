import * as THREE from "../lib/three.module.js";
import { createSmokePuffTexture } from "./textures.js";

/**
 * Custom glowing scarlet-orange ember ShaderMaterial for the joint tip.
 */
export function createEmberShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        float n = noise(vUv * 8.0 + vec2(uTime * 1.2, -uTime * 0.8));
        float n2 = noise(vUv * 18.0 - vec2(uTime * 1.9, uTime * 1.1));
        float crack = smoothstep(0.28, 0.85, n * 0.65 + n2 * 0.35);

        float pulse = 0.82 + 0.18 * sin(uTime * 5.2 + n * 4.0);
        float heat = clamp(crack * pulse * uIntensity, 0.0, 1.8);

        vec3 ashColor = vec3(0.14, 0.11, 0.10);
        vec3 scarletColor = vec3(0.95, 0.16, 0.05);
        vec3 orangeCore = vec3(1.0, 0.68, 0.16);

        vec3 col = mix(ashColor, scarletColor, smoothstep(0.1, 0.7, heat));
        col = mix(col, orangeCore, smoothstep(0.65, 1.35, heat));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Volumetric rising smoke plume + interactive 3D smoke rings + iridescent bubbles.
 */
export class EffectsManager {
  constructor(scene) {
    this.scene = scene;
    this.smokeTexture = createSmokePuffTexture();

    this.puffs = [];
    this.rings = [];
    this.bubbles = [];

    this.spawnTimer = 0;

    // Fast glossy iridescent bubble material (avoids heavy multi-pass transmission)
    this.bubbleMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xb7f1ff,
      emissive: 0x246b82,
      emissiveIntensity: 0.18,
      roughness: 0.05,
      metalness: 0.15,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    });
    this.bubbleGeo = new THREE.SphereGeometry(1, 18, 16);
  }

  spawnSmokePuff(origin, options = {}) {
    const mat = new THREE.SpriteMaterial({
      map: this.smokeTexture,
      transparent: true,
      opacity: options.opacity ?? 0.36,
      depthWrite: false,
      color: new THREE.Color(options.color ?? 0xe8eff4),
    });

    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(origin);
    const startScale = options.startScale ?? (0.14 + Math.random() * 0.08);
    sprite.scale.set(startScale, startScale, 1);

    this.scene.add(sprite);
    this.puffs.push({
      sprite,
      age: 0,
      maxAge: options.maxAge ?? (2.8 + Math.random() * 1.4),
      startScale,
      endScale: options.endScale ?? (1.15 + Math.random() * 0.65),
      startOpacity: mat.opacity,
      velocity: options.velocity ?? new THREE.Vector3(
        (Math.random() - 0.45) * 0.18,
        0.52 + Math.random() * 0.25,
        (Math.random() - 0.5) * 0.14
      ),
      swirlPhase: Math.random() * Math.PI * 2,
      swirlAmp: options.swirlAmp ?? (0.18 + Math.random() * 0.16),
      rotSpeed: (Math.random() - 0.5) * 0.8,
    });
  }

  spawnExhaleCloud(mouthWorldPos, dirToCursor) {
    // Emit a lush billowing exhale cloud + an expanding smoke ring
    for (let i = 0; i < 16; i++) {
      const spread = new THREE.Vector3(
        (Math.random() - 0.5) * 0.5,
        (Math.random() - 0.2) * 0.4,
        (Math.random() - 0.5) * 0.45
      );
      const vel = dirToCursor
        .clone()
        .multiplyScalar(0.85 + Math.random() * 0.65)
        .add(spread)
        .add(new THREE.Vector3(0, 0.42, 0));

      this.spawnSmokePuff(
        mouthWorldPos.clone().add(spread.clone().multiplyScalar(0.18)),
        {
          opacity: 0.44,
          startScale: 0.24 + Math.random() * 0.16,
          endScale: 1.9 + Math.random() * 0.9,
          maxAge: 3.1 + Math.random() * 1.3,
          velocity: vel,
          swirlAmp: 0.24,
        }
      );
    }

    // 3D Smoke Ring!
    const ringGeo = new THREE.TorusGeometry(0.16, 0.055, 14, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xeaf2f6,
      transparent: true,
      opacity: 0.62,
      roughness: 1.0,
      metalness: 0.0,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(mouthWorldPos);
    ring.lookAt(mouthWorldPos.clone().add(dirToCursor));
    this.scene.add(ring);

    this.rings.push({
      mesh: ring,
      age: 0,
      maxAge: 2.7,
      velocity: dirToCursor.clone().multiplyScalar(1.25).add(new THREE.Vector3(0, 0.35, 0)),
    });
  }

  spawnBubbles(origin, count = 9) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.bubbleGeo, this.bubbleMaterial);
      const r = 0.09 + Math.random() * 0.16;
      mesh.scale.setScalar(r);
      mesh.position.copy(origin).add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 0.8,
          (Math.random() - 0.2) * 0.5,
          (Math.random() - 0.5) * 0.5
        )
      );
      this.scene.add(mesh);
      this.bubbles.push({
        mesh,
        baseRadius: r,
        age: 0,
        maxAge: 3.4 + Math.random() * 2.0,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 0.45,
          0.75 + Math.random() * 0.55,
          (Math.random() - 0.5) * 0.35
        ),
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  update(dt, emberWorldPos, isPuffing) {
    // Continuous curling smoke stream from glowing joint ember
    this.spawnTimer += dt;
    const interval = isPuffing ? 0.045 : 0.085;
    if (this.spawnTimer >= interval && emberWorldPos) {
      this.spawnTimer = 0;
      this.spawnSmokePuff(emberWorldPos, {
        opacity: isPuffing ? 0.48 : 0.32,
        startScale: isPuffing ? 0.16 : 0.11,
        endScale: isPuffing ? 1.45 : 1.05,
        maxAge: 2.8 + Math.random() * 1.1,
      });
    }

    // Update smoke sprites
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.scene.remove(p.sprite);
        p.sprite.material.dispose();
        this.puffs.splice(i, 1);
        continue;
      }

      const t = p.age / p.maxAge;
      p.sprite.position.addScaledVector(p.velocity, dt);
      p.sprite.position.x += Math.sin(p.age * 2.1 + p.swirlPhase) * p.swirlAmp * dt;
      p.sprite.position.z += Math.cos(p.age * 1.7 + p.swirlPhase) * p.swirlAmp * 0.7 * dt;
      p.velocity.multiplyScalar(1 - dt * 0.25);
      p.velocity.y += dt * 0.14;

      const s = THREE.MathUtils.lerp(p.startScale, p.endScale, Math.pow(t, 0.78));
      p.sprite.scale.set(s, s, 1);
      p.sprite.material.rotation += p.rotSpeed * dt;

      // Smooth fade-in then long fade-out
      const fadeIn = Math.min(t * 7.5, 1);
      const fadeOut = Math.pow(1 - t, 1.45);
      p.sprite.material.opacity = p.startOpacity * fadeIn * fadeOut;
    }

    // Update 3D smoke rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.maxAge;
      r.mesh.position.addScaledVector(r.velocity, dt);
      r.velocity.multiplyScalar(1 - dt * 0.45);
      const scale = 1 + t * 4.4;
      r.mesh.scale.set(scale, scale, scale * 0.85);
      r.mesh.material.opacity = 0.62 * Math.pow(1 - t, 1.5);
    }

    // Update soap bubbles
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.scene.remove(b.mesh);
        this.bubbles.splice(i, 1);
        continue;
      }
      const t = b.age / b.maxAge;
      b.mesh.position.addScaledVector(b.velocity, dt);
      b.mesh.position.x += Math.sin(b.age * 3.4 + b.phase) * 0.28 * dt;
      const wobble = 1 + Math.sin(b.age * 7 + b.phase) * 0.08;
      const pop = t > 0.92 ? 1 - (t - 0.92) / 0.08 : 1;
      b.mesh.scale.set(
        b.baseRadius * wobble * pop,
        b.baseRadius * (2 - wobble) * pop,
        b.baseRadius * wobble * pop
      );
    }
  }
}
