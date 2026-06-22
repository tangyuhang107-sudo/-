(() => {
  const B = window.Bloom;
  const fields = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    name: [
      "reverse-growth", "topology-fracture", "polar-fluid", "space-fold", "curl-ribbon", "sdf-petal",
      "water-vortex", "wood-helix", "fire-shear", "blue-bloom", "afterburn", "ash-return"
    ][i % 12]
  }));

  function createFlower(rootPos, newborn = true) {
    const existing = B.flowers.find(f => f.root.distanceTo(rootPos) < 1.8 && f.state !== "dead");
    if (existing) return existing;
    const f = {
      root: rootPos.clone(),
      center: rootPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
      age: 0,
      growth: newborn ? 0 : 1,
      bloom: newborn ? 0 : 1,
      burn: 0,
      state: "growing",
      lastEmit: 0,
      radius: 1.7 + Math.random() * 0.9,
      height: 3.4 + Math.random() * 2.4,
      petals: 6 + ((Math.random() * 4) | 0),
      lean: (Math.random() - 0.5) * 0.75,
      seed: Math.random() * 1000,
      skeleton: null
    };
    rebuildSkeleton(f);
    B.flowers.push(f);
    return f;
  }

  function stemPoint(f, t) {
    const s = f.skeleton || {};
    const bend = s.bend || new THREE.Vector3(0.2, 0, 0.1);
    const sway = Math.sin(t * Math.PI) * 0.72;
    return f.root.clone().add(new THREE.Vector3(
      f.lean * t + bend.x * sway,
      f.height * easeOut(t),
      bend.z * sway + Math.sin(t * 5.2 + f.seed) * 0.06
    ));
  }

  function stemTangent(f, t) {
    const a = stemPoint(f, Math.max(0, t - 0.025));
    const b = stemPoint(f, Math.min(1, t + 0.025));
    return b.sub(a).normalize();
  }

  function makeBasis(axis, roll = 0) {
    const up = axis.clone().normalize();
    const ref = Math.abs(up.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, ref).normalize();
    const forward = new THREE.Vector3().crossVectors(right, up).normalize();
    right.applyAxisAngle(up, roll);
    forward.applyAxisAngle(up, roll);
    return { up, right, forward };
  }

  function rebuildSkeleton(f) {
    const bend = new THREE.Vector3((Math.random() - 0.5) * 0.42, 0, (Math.random() - 0.5) * 0.32);
    const leafAnchors = [];
    const leafCount = 4 + ((Math.random() * 3) | 0);
    for (let i = 0; i < leafCount; i++) {
      const t = 0.18 + i * (0.58 / Math.max(1, leafCount - 1)) + (Math.random() - 0.5) * 0.04;
      const side = i % 2 === 0 ? -1 : 1;
      leafAnchors.push({
        t,
        side,
        length: 0.85 + Math.random() * 0.55,
        width: 0.22 + Math.random() * 0.16,
        roll: side * (0.75 + Math.random() * 0.45),
        zLift: (Math.random() - 0.5) * 0.3
      });
    }
    f.skeleton = {
      bend,
      flowerHeadAnchor: null,
      leafAnchors
    };
    f.center.copy(stemPoint(f, 1));
    f.skeleton.flowerHeadAnchor = f.center.clone();
  }

  function createBouquet(newborn = true) {
    if (B.flowers.some(f => f.state !== "dead")) return;
    const stems = [
      new THREE.Vector3(0, -1.0, 0),
      new THREE.Vector3(-0.78, -1.18, 0.28),
      new THREE.Vector3(0.82, -1.22, -0.22),
      new THREE.Vector3(-0.34, -1.32, -0.66),
      new THREE.Vector3(0.42, -1.42, 0.72),
      new THREE.Vector3(0.08, -1.58, -0.12),
      new THREE.Vector3(-1.05, -1.34, -0.08),
      new THREE.Vector3(1.08, -1.38, 0.16)
    ];
    for (let i = 0; i < stems.length; i++) {
      const f = createFlower(B.convergenceCenter.clone().add(stems[i]), newborn);
      f.height = 3.8 + i * 0.26 + Math.random() * 0.42;
      f.radius = 1.55 + Math.random() * 0.52;
      f.petals = 5 + (i % 2);
      f.lean = (i - 3.5) * 0.22 + (Math.random() - 0.5) * 0.24;
      f.seed += i * 73;
      rebuildSkeleton(f);
    }
    B.state.ritualState = "growing";
    B.state.reactionGlow = Math.max(B.state.reactionGlow, 0.7);
  }

  function reviveAsh(center) {
    for (let i = B.ashes.length - 1; i >= 0; i--) {
      if (B.ashes[i].distanceTo(center) < 2.2) {
        B.ashes.splice(i, 1);
        B.state.reactionGlow = Math.max(B.state.reactionGlow, 0.5);
        return true;
      }
    }
    return false;
  }

  function waterTouch(center, priorState = B.state.ritualState) {
    if (priorState === "burning") {
      for (const p of B.particles) {
        if (p.type === "fire" || p.type === "ember" || p.type === "smoke") p.life = Math.min(p.life, 1.5);
      }
      B.flowers.length = 0;
      B.ashes.length = 0;
      createBouquet(true);
      B.state.ritualState = "growing";
      return;
    }
    if (reviveAsh(center)) createBouquet(true);
    const hasWood = B.particles.some(p => p.type === "wood" && p.pos.distanceTo(B.convergenceCenter) < 4.6);
    if (hasWood || B.state.ritualState === "ashes") createBouquet(true);
  }

  function woodTouch() {
    const hasWater = B.particles.some(p => p.type === "water" && p.pos.distanceTo(B.convergenceCenter) < 5.0);
    if (hasWater || B.state.ritualState === "waterVortex" || B.state.ritualState === "forming") createBouquet(true);
  }

  function fireTouch() {
    for (const f of B.flowers) {
      if (f.state !== "dead") {
        f.state = "burning";
        f.burn = Math.max(f.burn, 0.05);
      }
    }
    if (B.flowers.length && B.state.ritualState !== "landscapeInkMode") B.state.ritualState = "burning";
  }

  function spawn(type, center, amount, force = 1) {
    const priorState = B.state.ritualState;
    if (B.state.elementMemory && type in B.state.elementMemory) B.state.elementMemory[type] = true;
    if (type === "water") {
      B.state.ritualState = "waterVortex";
      B.state.vortexStrength = Math.max(B.state.vortexStrength, 0.55);
    }
    if (type === "wood") {
      B.state.ritualState = B.state.ritualState === "waterVortex" || B.particles.some(p => p.type === "water") ? "forming" : "woodVortex";
      B.state.vortexStrength = Math.max(B.state.vortexStrength, 0.7);
    }
    if (type === "earth") {
      B.state.ritualState = B.particles.some(p => p.type === "water" || p.type === "waterMistParticles") ? "landscapeInkMode" : "earthSediment";
      B.state.vortexStrength = Math.max(B.state.vortexStrength, 0.48);
    }
    if (type === "fire") {
      if (B.state.ritualState !== "landscapeInkMode") B.state.ritualState = "burning";
      else B.state.landscapeBurning = true;
      B.state.vortexStrength = Math.max(B.state.vortexStrength, 0.8);
      fireTouch();
    }

    const count = type === "water" ? Math.floor(amount * 3.25) : type === "wood" ? Math.floor(amount * 2.7) : type === "earth" ? Math.floor(amount * 3.1) : type === "fire" ? Math.floor(amount * 1.45) : amount;

    function edgeSource() {
      const side = (Math.random() * 4) | 0;
      const xSpan = 17 + Math.random() * 8;
      const ySpan = 8.5 + Math.random() * 4.5;
      if (side === 0) return new THREE.Vector3(-xSpan, (Math.random() - 0.5) * ySpan * 2, (Math.random() - 0.5) * 9);
      if (side === 1) return new THREE.Vector3(xSpan, (Math.random() - 0.5) * ySpan * 2, (Math.random() - 0.5) * 9);
      if (side === 2) return new THREE.Vector3((Math.random() - 0.5) * xSpan * 2, -ySpan, (Math.random() - 0.5) * 9);
      return new THREE.Vector3((Math.random() - 0.5) * xSpan * 2, ySpan, (Math.random() - 0.5) * 9);
    }

    for (let i = 0; i < count; i++) {
      const spread = B.state.brush * (0.25 + Math.random() * 0.42);
      let p;
      if (type === "water") {
        const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.45;
        const band = 4.2 + Math.random() * 9.5;
        const sheet = (Math.random() - 0.5) * 3.6;
        const curtain = B.convergenceCenter.clone().add(new THREE.Vector3(
          Math.cos(a) * band + sheet * 0.42,
          Math.sin(a * 0.72) * 1.15 + sheet * 0.28,
          Math.sin(a) * band * 0.38 + sheet
        ));
        p = edgeSource().lerp(curtain, 0.32).lerp(center, 0.08);
      } else if (type === "wood") {
        const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.7;
        const band = 3.8 + Math.random() * 8.2;
        const sheet = (Math.random() - 0.5) * 4.4;
        const curtain = B.convergenceCenter.clone().add(new THREE.Vector3(
          Math.cos(a) * band * 0.9 + sheet * 0.75,
          Math.sin(a * 0.5) * 1.05 + sheet * 0.18,
          Math.sin(a) * band * 0.55 + sheet * 0.9
        ));
        p = edgeSource().lerp(curtain, 0.38).lerp(center, 0.06);
      } else if (type === "earth") {
        const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.8;
        const radius = 2.2 + Math.random() * 5.5;
        const target = B.convergenceCenter.clone().add(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a * 0.8) * 0.8 - 0.8, Math.sin(a) * radius * 0.42));
        const drift = edgeSource().lerp(center, 0.18);
        p = drift.lerp(target.clone().add(B.randSphere(2.6)), 0.18);
      } else {
        p = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread));
      }
      const v = B.randSphere((0.015 + Math.random() * 0.045) * force);
      if (type === "water") v.y -= 0.015 + Math.max(0, -B.state.bias) * 0.015;
      if (type === "wood") v.y -= 0.009;
      if (type === "earth") v.y -= 0.04 + Math.random() * 0.025;
      if (type === "fire") v.y += 0.04 + Math.max(0, B.state.bias) * 0.03;
      const particle = B.addParticle(type, p, v, type === "fire" ? 5.2 : type === "water" ? 18 : type === "earth" ? 28 : 15, type === "fire" ? 0.09 : type === "water" ? 0.052 + Math.random() * 0.06 : type === "earth" ? 0.04 + Math.random() * 0.06 : type === "wood" ? 0.065 + Math.random() * 0.08 : 0.07 + Math.random() * 0.075, null, Math.random());
      particle.target = type === "earth" ? B.convergenceCenter.clone() : B.convergenceCenter.clone();
      if (type === "earth") {
        particle.type = "earth";
        particle.color = new THREE.Color("#d7ad42").lerp(new THREE.Color("#fff0a8"), Math.random() * 0.45);
        particle.originalColor = particle.color.clone();
        particle.elementType = "earth";
      }
      particle.vortex = type;
      particle.life += 8;
    }
    if (type === "water") waterTouch(B.convergenceCenter, priorState);
    if (type === "wood") woodTouch();
    if (type === "fire") fireTouch();
    if (type === "water" || type === "earth") checkLandscapeReaction();
  }

  function easeOut(v) {
    return 1 - Math.pow(1 - v, 2.2);
  }

  function softNoise(x, y, z, time) {
    return Math.sin(x * 0.83 + time * 0.92) + Math.sin(y * 1.17 - time * 0.57) + Math.cos(z * 0.71 + x * 0.26 + time * 0.41);
  }

  function terrainNoise(x, z) {
    return (
      Math.sin(x * 0.42 + z * 0.8) * 0.5 +
      Math.sin(x * 0.9 - z * 1.35) * 0.28 +
      Math.cos(x * 0.18 + z * 1.7) * 0.22 +
      0.5
    );
  }

  function landscapeHeight(x, z) {
    const ridgeA = Math.exp(-Math.pow((x + 9.2) / 2.1, 2)) * 4.8;
    const ridgeB = Math.exp(-Math.pow((x + 3.1) / 3.0, 2)) * 6.3;
    const ridgeC = Math.exp(-Math.pow((x - 3.5) / 2.7, 2)) * 4.2;
    const ridgeD = Math.exp(-Math.pow((x - 8.6) / 2.0, 2)) * 7.2;
    const wave = Math.sin(x * 0.72 + z * 0.45) * 0.75 + Math.cos(x * 0.27 - z * 1.1) * 0.55;
    const base = 1.25 + ridgeA + ridgeB + ridgeC + ridgeD + wave;
    const depthFalloff = Math.max(0.48, 1 - Math.abs(z) * 0.17);
    return Math.max(1.0, base * depthFalloff + terrainNoise(x, z) * 1.15);
  }

  function silkSurfacePoint(x, layer = 0, u = 0.5, side = 0) {
    const ridge = landscapeHeight(x, side * 0.55);
    const layerOffset = (layer - 1.5) * 0.42;
    const ribbon = Math.sin(x * 0.46 + layer * 1.7) * 0.48 + Math.cos(x * 0.19 - layer) * 0.32;
    const y = -2.72 + ridge * (0.16 + u * 0.86) + ribbon * (0.5 + u * 0.45) + layerOffset;
    const z = side * (0.65 + u * 1.2) + Math.sin(x * 0.34 + layer * 1.2) * 0.44 + (Math.random() - 0.5) * 0.16;
    return B.convergenceCenter.clone().add(new THREE.Vector3(x, y, z));
  }

  function landscapeTarget(kind = "earth", shade = Math.random()) {
    const width = 28;
    const x = (Math.random() - 0.5) * width;
    const layer = (Math.random() * 4) | 0;
    const u = Math.pow(Math.random(), kind === "water" ? 1.4 : 0.72);
    const side = (Math.random() - 0.5) * 2.2;
    if (kind === "water") {
      return silkSurfacePoint(x, layer, Math.min(0.72, u), side).add(new THREE.Vector3(0, -0.35 + Math.sin(x * 0.64 + shade * 7) * 0.18, side * 0.36));
    }
    return silkSurfacePoint(x, layer, u, side);
  }

  function landscapeInfoForTarget(target, sourceType = "earth") {
    const lx = target.x - B.convergenceCenter.x;
    const lz = target.z - B.convergenceCenter.z;
    const localY = target.y - B.convergenceCenter.y + 2.65;
    const h = landscapeHeight(lx, lz);
    if (sourceType === "water") {
      return { type: "waterMistParticles", role: Math.random() < 0.55 ? "flowLine" : "waterMist", color: new THREE.Color(Math.random() < 0.45 ? "#23d8f2" : "#0c7c91") };
    }
    if (localY > h * 0.76) return { type: "earthRidgeParticles", role: "ridge", color: new THREE.Color(Math.random() < 0.5 ? "#ead7b5" : "#69e6dc") };
    if (localY < h * 0.28 || Math.random() < 0.26) return { type: "earthShadowParticles", role: "shadow", color: new THREE.Color(Math.random() < 0.45 ? "#15100e" : "#6a2c1f") };
    if (Math.random() < 0.18) return { type: "mossParticles", role: "moss", color: new THREE.Color(Math.random() < 0.5 ? "#2f6b58" : "#b96b45") };
    return { type: "earth", role: "mountainBody", color: new THREE.Color(Math.random() < 0.5 ? "#9d5138" : "#c8a36a") };
  }

  function earthTypeForTarget(target) {
    return landscapeInfoForTarget(target, "earth").type;
  }

  function assignLandscapeTarget(p, index = 0) {
    const source = p.elementType === "water" || p.type === "water" || p.type === "waterMistParticles" ? "water" : "earth";
    const target = landscapeTarget(source, p.shade + index * 0.001);
    const info = landscapeInfoForTarget(target, source);
    p.landscapeTarget = target.clone();
    p.targetPosition = target.clone();
    p.target = target.clone();
    p.targetColor = info.color.clone();
    p.landscapeRole = info.role;
    p.elementType = source;
    p.type = info.type;
    p.color = p.color || B.colorFor(p.type, Math.random(), p.shade);
    p.originalColor = p.originalColor || p.color.clone();
    p.life = Math.max(p.life, source === "water" ? 34 + Math.random() * 16 : 46 + Math.random() * 22);
    p.maxLife = Math.max(p.maxLife, p.life);
    p.morphProgress = Math.max(p.morphProgress || 0, 0.02);
  }

  function emitLandscapeRidge(count = 180) {
    for (let i = 0; i < count; i++) {
      const u = i / Math.max(1, count - 1);
      const x = -13.8 + u * 27.6 + (Math.random() - 0.5) * 0.12;
      const layer = i % 4;
      const target = silkSurfacePoint(x, layer, 0.98, (Math.random() - 0.5) * 1.4);
      const start = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 7, -2 - Math.random() * 3, (Math.random() - 0.5) * 5));
      const p = B.addParticle("earthRidgeParticles", start, B.randSphere(0.018), 50, 0.06 + Math.random() * 0.042, null, Math.random());
      p.elementType = "earth";
      p.landscapeRole = "ridge";
      p.landscapeTarget = target.clone();
      p.targetPosition = target.clone();
      p.target = target.clone();
      p.targetColor = new THREE.Color(Math.random() < 0.34 ? "#f1e0c3" : Math.random() < 0.62 ? "#4de0d6" : "#b56a45");
      p.originalColor = p.color.clone();
      p.morphProgress = 0.04;
    }
  }

  function emitLandscapeBody(count = 1200) {
    for (let i = 0; i < count; i++) {
      const x = -13.5 + Math.random() * 27;
      const layer = (Math.random() * 4) | 0;
      const u = Math.pow(Math.random(), 0.55);
      const target = silkSurfacePoint(x, layer, u, (Math.random() - 0.5) * 2.0);
      const info = landscapeInfoForTarget(target, "earth");
      const start = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 12, -3.5 - Math.random() * 3, (Math.random() - 0.5) * 8));
      const p = B.addParticle(info.type, start, B.randSphere(0.014), 46 + Math.random() * 18, info.role === "ridge" ? 0.058 : 0.032 + Math.random() * 0.036, null, Math.random());
      p.elementType = "earth";
      p.landscapeRole = info.role;
      p.landscapeTarget = target.clone();
      p.targetPosition = target.clone();
      p.target = target.clone();
      p.targetColor = info.color.clone();
      p.originalColor = p.color.clone();
      p.morphProgress = 0.02;
    }
  }

  function emitLandscapeWaterFlow(count = 620) {
    for (let i = 0; i < count; i++) {
      const target = landscapeTarget("water", Math.random());
      const info = landscapeInfoForTarget(target, "water");
      const start = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 5, -4 - Math.random() * 4));
      const p = B.addParticle("waterMistParticles", start, B.randSphere(0.02), 38 + Math.random() * 18, 0.032 + Math.random() * 0.046, null, Math.random());
      p.elementType = "water";
      p.landscapeRole = info.role;
      p.landscapeTarget = target.clone();
      p.targetPosition = target.clone();
      p.target = target.clone();
      p.targetColor = info.color.clone();
      p.originalColor = p.color.clone();
      p.morphProgress = 0.02;
    }
  }

  function triggerLandscapeMode() {
    const firstTrigger = B.state.ritualState !== "landscapeInkMode";
    if (B.state.ritualState !== "landscapeInkMode") {
      B.state.ritualState = "landscapeInkMode";
      B.state.landscapeProgress = 0;
      B.state.landscapeLogged = true;
      B.state.glow = Math.max(B.state.glow, 0.78);
      console.log("Reaction triggered: water + earth => landscapeInkMode");
      emitLandscapeRidge(1200);
      emitLandscapeBody(3600);
      emitLandscapeWaterFlow(1900);
    }
    let index = 0;
    for (const p of B.particles) {
      const isEarth = p.type === "earth" || p.type === "earthRidgeParticles" || p.type === "earthShadowParticles" || p.type === "mossParticles" || p.elementType === "earth";
      const isWater = p.type === "water" || p.type === "waterMistParticles" || p.elementType === "water";
      if ((isEarth || isWater) && (firstTrigger || !p.targetPosition)) assignLandscapeTarget(p, index++);
    }
  }

  function checkLandscapeReaction() {
    if (B.state.landscapeDissolved) return;
    const hasWater = B.state.elementMemory?.water || B.particles.some(p => p.type === "water" || p.type === "waterMistParticles");
    const hasEarth = B.state.elementMemory?.earth || B.particles.some(p => p.type === "earth" || p.type === "earthRidgeParticles" || p.type === "earthShadowParticles" || p.type === "mossParticles");
    if (hasWater && hasEarth) triggerLandscapeMode();
  }

  function emitPinkFlow(f, time, intensity = 1) {
    if (f.bloom < 0.18 || f.state === "dead") return;
    const amount = Math.floor((26 + f.bloom * 44) * intensity);
    for (let i = 0; i < amount; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const phase = Math.random();
      const stream = Math.pow(Math.random(), 0.72);
      const yBand = (Math.random() - 0.5) * (1.3 + stream * 2.2) + Math.sin(time * 0.8 + f.seed + phase * 6) * 0.42;
      const zBand = (Math.random() - 0.5) * (1.1 + stream * 3.6) + Math.cos(time * 0.7 + phase * 5) * 0.6;
      const p = f.center.clone().add(new THREE.Vector3(
        side * (0.6 + stream * 1.4),
        yBand * 0.46 + Math.sin(phase * Math.PI) * 0.36,
        zBand * 0.34 - 1.15 - stream * 1.25
      ));
      const speed = 0.052 + stream * 0.14 + f.bloom * 0.028;
      const vel = new THREE.Vector3(
        side * speed,
        (Math.random() - 0.32) * 0.035 + Math.sin(phase * 8 + time) * 0.018,
        (Math.random() - 0.5) * (0.05 + stream * 0.08)
      );
      const type = Math.random() < 0.72 ? "pinkFlowParticles" : "pinkMistParticles";
      B.addParticle(type, p, vel, 7.5 + Math.random() * 8 + stream * 5, 0.035 + Math.random() * 0.065 + stream * 0.025, f, 0.18 + Math.random() * 0.58);
    }
  }

  function emitBackgroundDust(time) {
    const target = 2600;
    let current = 0;
    for (const p of B.particles) if (p.type === "backgroundDustParticles") current++;
    const needed = Math.min(42, target - current);
    for (let i = 0; i < needed; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const p = new THREE.Vector3(
        side * (8 + Math.random() * 22),
        -5 + Math.random() * 10,
        -10 + Math.random() * 20
      );
      const v = new THREE.Vector3(-side * (0.003 + Math.random() * 0.012), Math.sin(time + i) * 0.002, (Math.random() - 0.5) * 0.004);
      B.addParticle("backgroundDustParticles", p, v, 18 + Math.random() * 20, 0.018 + Math.random() * 0.045, null, Math.random());
    }
  }

  function emitFlower(f, dt) {
    if (B.state.ritualState === "landscapeInkMode" && B.state.landscapeBurning) return;
    f.lastEmit += dt;
    if (f.lastEmit < 0.012) return;
    const batches = Math.min(6, Math.floor(f.lastEmit / 0.012));
    f.lastEmit = 0;
    for (let b = 0; b < batches; b++) {
      const head = stemPoint(f, Math.min(1, f.growth));
      f.center.copy(stemPoint(f, 1));
      if (f.skeleton) f.skeleton.flowerHeadAnchor = f.center.clone();

      if (f.state === "growing") {
        const g = f.growth;
        const stemSamples = 18;
        for (let i = 0; i < stemSamples; i++) {
          const t = Math.random() * Math.max(0.05, g);
          const axis = stemTangent(f, t);
          const basis = makeBasis(axis, f.seed * 0.01 + t * 4);
          const ring = Math.random() * Math.PI * 2;
          const thickness = (0.035 + (1 - t) * 0.045) * Math.random();
          const p = stemPoint(f, t)
            .add(basis.right.clone().multiplyScalar(Math.cos(ring) * thickness))
            .add(basis.forward.clone().multiplyScalar(Math.sin(ring) * thickness));
          B.addParticle("stem", p, axis.multiplyScalar(0.012).add(B.randSphere(0.007)), 12, 0.045 + Math.random() * 0.035, f, 0.22 + t * 0.55);
        }

        for (const leafAnchor of f.skeleton.leafAnchors) {
          if (g < leafAnchor.t + 0.08) continue;
          const leafGrow = Math.min(1, (g - leafAnchor.t) / 0.26);
          const anchor = stemPoint(f, leafAnchor.t);
          const axis = stemTangent(f, leafAnchor.t);
          const basis = makeBasis(axis, leafAnchor.roll);
          const leafDir = basis.right.clone().multiplyScalar(leafAnchor.side).add(axis.clone().multiplyScalar(0.18)).normalize();
          const leafTan = new THREE.Vector3().crossVectors(axis, leafDir).normalize();
          const leafSamples = 34;
          for (let l = 0; l < leafSamples; l++) {
            const u = Math.pow(Math.random(), 0.62) * leafGrow;
            const width = (Math.random() - 0.5) * Math.sin(u * Math.PI) * leafAnchor.width;
            const vein = Math.abs(width) < leafAnchor.width * 0.08;
            const p = anchor.clone()
              .add(leafDir.clone().multiplyScalar(u * leafAnchor.length))
              .add(leafTan.clone().multiplyScalar(width))
              .add(axis.clone().multiplyScalar(Math.sin(u * Math.PI) * 0.08 + leafAnchor.zLift * u));
            B.addParticle(vein ? "stemLeafParticles" : "leaf", p, leafDir.clone().multiplyScalar(0.008).add(B.randSphere(0.006)), 13, vein ? 0.052 : 0.044 + Math.random() * 0.035, f, 0.18 + u * 0.62);
          }
        }

        if (g > 0.7) {
          for (let i = 0; i < 10; i++) {
            const budBasis = makeBasis(stemTangent(f, 1), f.seed * 0.02);
            const p = head.clone()
              .add(budBasis.right.clone().multiplyScalar((Math.random() - 0.5) * 0.18))
              .add(budBasis.forward.clone().multiplyScalar((Math.random() - 0.5) * 0.16));
            B.addParticle("bud", p, B.randSphere(0.012), 8, 0.06, f, Math.random());
          }
        }
      }

      if (f.bloom > 0.02 && f.state !== "dead") {
        const bloom = f.bloom;
        const flowerAxis = stemTangent(f, 1).add(new THREE.Vector3(0, 0.8, 0)).normalize();
        const basis0 = makeBasis(flowerAxis, f.seed * 0.016);
        const petalSamples = Math.floor(86 + bloom * 118);
        for (let i = 0; i < petalSamples; i++) {
          const lobe = i % f.petals;
          const a = (lobe / f.petals) * Math.PI * 2 + f.seed * 0.018;
          const petalDir = basis0.right.clone().multiplyScalar(Math.cos(a)).add(basis0.forward.clone().multiplyScalar(Math.sin(a))).normalize();
          const petalTan = new THREE.Vector3().crossVectors(flowerAxis, petalDir).normalize();
          const u = Math.pow(Math.random(), 0.54) * bloom;
          const widthCurve = Math.sin(u * Math.PI);
          const side = (Math.random() - 0.5) * widthCurve * (0.38 + f.radius * 0.22);
          const major = f.radius * (0.12 + u * 0.82);
          const cup = flowerAxis.clone().multiplyScalar(Math.sin(u * Math.PI) * 0.38 + Math.pow(u, 1.8) * 0.46);
          const p = f.center.clone()
            .add(petalDir.clone().multiplyScalar(major))
            .add(petalTan.clone().multiplyScalar(side))
            .add(cup);
          const edge = u > 0.84 || Math.abs(side) > widthCurve * (0.2 + f.radius * 0.08);
          const centerVein = Math.abs(side) < 0.035;
          const type = edge && Math.random() < 0.34 ? "flowerRimParticles" : centerVein && Math.random() < 0.32 ? "flowerCoreParticles" : "petal";
          const outward = petalDir.clone().multiplyScalar(0.006 + u * 0.006).add(flowerAxis.clone().multiplyScalar(0.004));
          B.addParticle(type, p, outward.add(B.randSphere(0.005)), 9 + Math.random() * 6, edge ? 0.062 + Math.random() * 0.035 : 0.05 + Math.random() * 0.04, f, 0.24 + u * 0.62);
        }

        for (let i = 0; i < 16; i++) {
          const p = f.center.clone()
            .add(basis0.right.clone().multiplyScalar((Math.random() - 0.5) * 0.2))
            .add(basis0.forward.clone().multiplyScalar((Math.random() - 0.5) * 0.18))
            .add(flowerAxis.clone().multiplyScalar(Math.random() * 0.18));
          B.addParticle(Math.random() < 0.4 ? "flowerCoreParticles" : "heart", p, B.randSphere(0.006), 8, 0.045 + Math.random() * 0.025, f, 0.35 + Math.random() * 0.35);
        }
        emitPinkFlow(f, performance.now() * 0.001, 0.16);
      }

      if (f.state === "burning") {
        const count = 12 + Math.floor(f.burn * 28);
        for (let i = 0; i < count; i++) {
          const p = f.center.clone().add(B.randSphere(f.radius * (0.35 + Math.random() * 0.85)));
          const a = Math.random() * Math.PI * 2;
          const radial = 0.08 + f.burn * (0.14 + Math.random() * 0.18);
          const spray = new THREE.Vector3(
            Math.cos(a) * radial,
            -0.02 + Math.random() * (0.11 + f.burn * 0.08),
            Math.sin(a) * radial * (0.7 + Math.random() * 0.8)
          );
          if (Math.random() < 0.28) spray.multiplyScalar(1.9 + Math.random() * 1.2);
          B.addParticle(Math.random() < 0.42 ? "ember" : "smoke", p, spray.add(B.randSphere(0.055)), 3.2 + Math.random() * 5, 0.07 + Math.random() * 0.08, f);
        }
      }
    }
  }

  function updateFlowers(dt) {
    emitBackgroundDust(performance.now() * 0.001);
    for (const f of B.flowers) {
      f.age += dt;
      if (B.state.ritualState === "landscapeInkMode" && B.state.landscapeBurning) {
        f.burn = Math.max(f.burn, B.state.landscapeFireProgress || 0);
        if ((B.state.landscapeWhiteoutTime || 0) > 0.25) f.state = "dead";
      }
      if (f.state === "growing") {
        f.growth = Math.min(1, f.growth + dt * (0.34 + Math.max(0, -B.state.bias) * 0.18));
        if (f.growth > 0.5) f.bloom = Math.min(1, f.bloom + dt * (0.48 + Math.max(0, -B.state.bias) * 0.22));
        if (f.bloom >= 1) f.state = "blooming";
      } else if (f.state === "blooming") {
        f.bloom = 1;
      } else if (f.state === "burning") {
        f.burn = Math.min(1, f.burn + dt * (0.14 + Math.max(0, B.state.bias) * 0.14));
        f.bloom = Math.max(0, f.bloom - dt * (0.1 + f.burn * 0.24));
        if (f.burn >= 1) {
          f.state = "dead";
          B.ashes.push(f.root.clone());
          for (const p of B.particles) {
            if (p.flower === f && (p.type === "petal" || p.type === "heart" || p.type === "flowerCoreParticles" || p.type === "flowerRimParticles" || p.type === "bud" || p.type === "stem" || p.type === "leaf" || p.type === "stemLeafParticles")) {
              p.type = Math.random() < 0.45 ? "ash" : "smoke";
              p.color = B.colorFor(p.type);
              p.life = Math.min(p.life, 2.5 + Math.random() * 2.2);
              p.vel.add(B.randSphere(0.05).add(new THREE.Vector3(0, 0.035, 0)));
            }
          }
          B.state.ritualState = "ashes";
          B.state.reactionGlow = Math.max(B.state.reactionGlow, 0.8);
        }
      }
      if (f.state !== "dead" && !(B.state.ritualState === "landscapeInkMode" && B.state.landscapeBurning)) {
        emitFlower(f, dt);
        if (f.state === "blooming") emitPinkFlow(f, performance.now() * 0.001, 0.18);
      }
    }
  }

  function updateParticles(dt, time) {
    checkLandscapeReaction();
    if (B.state.ritualState === "landscapeInkMode") {
      B.state.landscapeProgress = Math.min(1, (B.state.landscapeProgress || 0) + dt * 1.55);
      if (B.state.landscapeBurning) {
        B.state.landscapeFireProgress = Math.min(1, (B.state.landscapeFireProgress || 0) + dt * 0.95);
        if (B.state.landscapeFireProgress >= 1) B.state.landscapeWhiteoutTime += dt;
        if (B.state.landscapeWhiteoutTime >= 4) B.state.landscapeDissolved = true;
      }
      checkLandscapeReaction();
    }
    const fireParticles = B.particles.filter(p => p.type === "fire" || p.type === "ember").slice(0, 80);
    for (let i = B.particles.length - 1; i >= 0; i--) {
      const p = B.particles[i];
      applyParticleRules(p, dt, time);
      if (fireParticles.length && p.type !== "fire" && p.type !== "ember" && p.type !== "spark" && p.type !== "smoke") {
        for (const flame of fireParticles) {
          const d = p.pos.distanceTo(flame.pos);
          if (d < 1.25 + B.state.brush * 0.42) {
            p.burnAmount = Math.min(1, (p.burnAmount || 0) + dt * (1.15 + (1 - d / (1.25 + B.state.brush * 0.42)) * 1.8));
            p.alpha = Math.max(0.08, 1 - p.burnAmount * 0.82);
            if (p.burnAmount > 0.72) {
              p.vel.add(p.pos.clone().sub(flame.pos).normalize().multiplyScalar(0.018));
              if (Math.random() < 0.03) B.addParticle("ash", p.pos.clone().add(B.randSphere(0.08)), B.randSphere(0.025).add(new THREE.Vector3(0, 0.018, 0)), 2.6, 0.035, null, Math.random());
            }
            break;
          }
        }
      }
      if (p.type === "fire") {
        let fed = false;
        for (const f of B.flowers) {
          if (f.state !== "dead" && p.pos.distanceTo(f.center) < f.radius + 1.8) {
            f.state = "burning";
            f.burn = Math.max(f.burn, 0.04);
            fed = true;
          }
        }
        if (!fed) p.life -= dt * 1.6;
      }
      if (p.type === "water" && Math.random() < 0.02) waterTouch(p.pos);
      if (B.state.ritualState === "landscapeInkMode" && B.state.landscapeFireProgress >= 1 && (p.targetPosition || p.flowerAnchor || p.flower)) {
        const vanish = THREE.MathUtils.clamp((B.state.landscapeWhiteoutTime || 0) / 4, 0, 1);
        p.alpha = Math.min(p.alpha ?? 1, 1 - vanish);
        p.life = Math.min(p.life, (1 - vanish) * 4 + 0.2);
        if (vanish >= 1) p.life = 0;
      }
      if (p.burnAmount >= 1 && p.type !== "ash") p.life -= dt * 2.4;
      if (p.life <= 0 || Math.abs(p.pos.x) > 44 || Math.abs(p.pos.y) > 30 || Math.abs(p.pos.z) > 40) B.particles.splice(i, 1);
    }
  }

  function applyParticleRules(p, dt, time) {
    const t = p.type;
    if (p.flowerAnchor && p.flower && p.flower.state !== "dead") {
      const spin = time * 0.18 + p.flower.seed * 0.0015;
      const anchored = p.flowerAnchor.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spin);
      anchored.y += Math.sin(time * 1.2 + p.shade * 7) * 0.035;
      const target = p.flower.center.clone().add(anchored);
      p.pos.lerp(target, 0.16);
      p.vel.multiplyScalar(0.62);
    }
    if (p.targetPosition) {
      const progress = B.state.landscapeProgress || 0;
      p.morphProgress = Math.min(1, (p.morphProgress || 0) + dt * (1.8 + progress * 2.2));
      const lerpRate = THREE.MathUtils.clamp(0.08 + progress * 0.12, 0.08, 0.22);
      p.pos.lerp(p.targetPosition, lerpRate);
      if (p.targetColor) p.color.lerp(p.targetColor, 0.08 + progress * 0.08);
    }
    if (p.landscapeTarget) {
      const progress = B.state.landscapeProgress || 0;
      const toTarget = p.landscapeTarget.clone().sub(p.pos);
      const dist = Math.max(0.001, toTarget.length());
      const pull = (t === "waterMistParticles" || t === "water") ? 0.014 : 0.028;
      p.vel.add(toTarget.normalize().multiplyScalar(pull * 1.45 * progress * Math.min(dist, 7.5)));
      if (t === "waterMistParticles" || t === "water") {
        p.vel.x += Math.sin(time * 0.7 + p.shade * 8) * 0.016;
        p.vel.z += Math.cos(time * 0.9 + p.pos.x * 0.28) * 0.02;
        p.vel.y += Math.sin(time * 1.15 + p.pos.z) * 0.006;
      } else {
        p.vel.y -= 0.004 * progress;
        p.vel.multiplyScalar(0.94);
      }
    }
    if (p.target) {
      const toCenter = p.target.clone().sub(p.pos);
      const distToCenter = Math.max(0.001, toCenter.length());
      const tangent = new THREE.Vector3(-toCenter.z, Math.sin(time * 1.6 + p.age) * 0.7, toCenter.x).normalize();
      const pull = t === "fire" && B.state.ritualState === "burning" ? -0.008 : t === "water" || t === "waterMistParticles" ? 0.008 + B.state.vortexStrength * 0.013 : t === "earth" || t === "earthRidgeParticles" || t === "earthShadowParticles" || t === "mossParticles" ? 0.009 + B.state.vortexStrength * 0.012 : 0.014 + B.state.vortexStrength * 0.022;
      const swirl = t === "wood" ? 0.078 : t === "fire" ? 0.04 : 0.13;
      p.vel.add(toCenter.normalize().multiplyScalar(pull * Math.min(distToCenter, 12.5)));
      p.vel.add(tangent.multiplyScalar(swirl * (1 + Math.sin(time * 2 + p.age) * 0.25)));
      if (t === "water" || t === "waterMistParticles") {
        p.vel.y += Math.sin(time * 1.2 + p.shade * 8) * 0.024;
        p.vel.z += Math.cos(time * 1.4 + p.shade * 6) * 0.018;
        p.vel.x += Math.sin(time * 0.9 + p.pos.y * 0.35) * 0.012;
      }
      if (t === "wood" || t === "earth") {
        p.vel.y += Math.sin(time * 0.85 + p.pos.x * 0.2) * 0.012;
        p.vel.z += Math.cos(time * 0.75 + p.pos.x * 0.18) * 0.018;
      }
      if (distToCenter < 1.2 && t === "wood") p.vel.y += 0.012;
    }
    if (t === "water" || t === "waterMistParticles") {
      p.vel.y += Math.sin(time * 2 + p.pos.x) * 0.006;
      p.vel.x += Math.sin(time * 1.4 + p.pos.z) * 0.006;
    } else if (t === "earth" || t === "earthRidgeParticles" || t === "earthShadowParticles" || t === "mossParticles") {
      p.vel.y -= 0.006;
      p.vel.x += Math.sin(time * 0.42 + p.pos.z * 0.6) * 0.0015;
      p.vel.z += Math.cos(time * 0.38 + p.pos.x * 0.45) * 0.0015;
      p.vel.multiplyScalar(0.976);
    } else if ((t === "wood" || t === "stem" || t === "leaf" || t === "stemLeafParticles") && !p.flowerAnchor) {
      p.vel.y += t === "wood" ? 0.002 : 0.004;
      p.vel.multiplyScalar(0.985);
    } else if (t === "pinkFlowParticles" || t === "pinkMistParticles") {
      const side = p.pos.x >= B.convergenceCenter.x ? 1 : -1;
      const n = softNoise(p.pos.x, p.pos.y, p.pos.z, time);
      p.vel.x += side * (0.006 + Math.abs(n) * 0.004);
      p.vel.y += Math.sin(time * 0.9 + p.pos.z * 0.28 + p.shade * 8) * 0.018 + n * 0.004;
      p.vel.z += Math.cos(time * 0.8 + p.pos.x * 0.18 + p.shade * 5) * 0.026;
      p.vel.multiplyScalar(t === "pinkFlowParticles" ? 0.988 : 0.982);
    } else if (t === "backgroundDustParticles") {
      p.vel.x += Math.sin(time * 0.28 + p.pos.z) * 0.0008;
      p.vel.z += Math.cos(time * 0.32 + p.pos.x) * 0.0008;
      p.vel.multiplyScalar(0.998);
    } else if (t === "fire" || t === "ember" || t === "smoke" || t === "spark") {
      p.vel.y += t === "smoke" ? 0.04 : 0.028;
      p.vel.x += Math.sin(time * 3 + p.pos.y) * 0.009;
    } else if ((t === "petal" || t === "heart" || t === "bud" || t === "flowerCoreParticles" || t === "flowerRimParticles") && !p.flowerAnchor) {
      const breathe = Math.sin(time * 1.3 + p.shade * 8) * 0.0028;
      p.vel.y += Math.sin(time + p.pos.x) * 0.002 + breathe;
      p.vel.x += Math.sin(time * 1.7 + p.pos.z) * 0.0045;
      p.vel.z += Math.cos(time * 1.5 + p.pos.x) * 0.0045;
      p.vel.multiplyScalar(0.986);
    } else if (t === "ash") {
      p.vel.y -= 0.008;
    }
    if (B.state.ritualState === "burning" && (t === "petal" || t === "heart" || t === "flowerCoreParticles" || t === "flowerRimParticles" || t === "stemLeafParticles" || t === "stem" || t === "leaf" || t === "bud" || t === "ember" || t === "smoke" || t === "pinkFlowParticles")) {
      const origin = p.flower ? p.flower.center : B.convergenceCenter;
      const dir = p.pos.clone().sub(origin);
      if (dir.lengthSq() > 0.0001) p.vel.add(dir.normalize().multiplyScalar(0.024 + Math.min(1, p.age * 0.035)));
      p.vel.x += Math.sin(time * 2.2 + p.pos.y * 0.8 + p.shade * 8) * 0.024;
      p.vel.z += Math.cos(time * 2.0 + p.pos.x * 0.7 + p.shade * 5) * 0.025;
      p.vel.y += 0.008 + Math.sin(time * 3 + p.shade * 12) * 0.015;
    }
    if (B.state.fieldPoint) {
      const d = p.pos.distanceTo(B.state.fieldPoint);
      if (d < B.state.brush * 2.8) {
        const dir = p.pos.clone().sub(B.state.fieldPoint).normalize().multiplyScalar(B.state.fieldMode * 0.036 * (1 - d / (B.state.brush * 2.8)));
        p.vel.add(dir);
      }
    }
    p.pos.addScaledVector(p.vel, dt * (p.targetPosition ? 12 : 18));
    p.vel.multiplyScalar(p.targetPosition ? 0.9 : t === "water" ? 0.955 : 0.968);
    p.life -= dt;
    p.age += dt;
  }

  window.BloomFields = { fields, spawn, updateFlowers, updateParticles, createBouquet };
})();
