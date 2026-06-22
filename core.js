window.Bloom = (() => {
  const canvas = document.querySelector("#scene");
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000006, 0.036);

  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 260);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.68;

  const root = new THREE.Group();
  scene.add(root);

  const TYPES = {
    water: { color: "#2f9cff", alt: "#d7fbff" },
    wood: { color: "#79df45", alt: "#d8ff72" },
    earth: { color: "#5a3b24", alt: "#c6a45d" },
    fire: { color: "#ff4a1a", alt: "#ffd35b" },
    earthRidgeParticles: { color: "#c6a45d", alt: "#e6d2a1" },
    earthShadowParticles: { color: "#101010", alt: "#5a3b24" },
    mossParticles: { color: "#556b3a", alt: "#c6a45d" },
    waterMistParticles: { color: "#1aa6b8", alt: "#9dfaff" },
    stem: { color: "#7a8f18", alt: "#ffd44e" },
    leaf: { color: "#426f16", alt: "#d4df43" },
    bud: { color: "#8f1434", alt: "#ff9bb8" },
    petal: { color: "#9b113d", alt: "#ff7da8" },
    heart: { color: "#ffe46a", alt: "#ff517b" },
    flowerCoreParticles: { color: "#e83285", alt: "#ffd2eb" },
    flowerRimParticles: { color: "#ff6fb0", alt: "#ffe2f3" },
    stemLeafParticles: { color: "#9ac51e", alt: "#ffe66a" },
    pinkFlowParticles: { color: "#b80c4c", alt: "#ffb7dc" },
    pinkMistParticles: { color: "#4e0627", alt: "#ff4a9a" },
    backgroundDustParticles: { color: "#26385e", alt: "#783452" },
    ember: { color: "#ff5b21", alt: "#ffd25a" },
    smoke: { color: "#b8a5a2", alt: "#4f4a52" },
    ash: { color: "#8f8a83", alt: "#d6cabf" },
    spark: { color: "#ffffff", alt: "#ff3df2" }
  };

  const ORDER = ["wood", "water", "earth", "fire"];
  const LABELS = { water: "水", wood: "木", earth: "土", fire: "火" };
  const MAX_PARTICLES = 220000;
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const colors = new Float32Array(MAX_PARTICLES * 3);
  const sizes = new Float32Array(MAX_PARTICLES);
  const particles = [];
  const flowers = [];
  const ashes = [];
  const convergenceCenter = new THREE.Vector3(0, -1.55, 0);

  const state = {
    activeType: "wood",
    brush: Number(document.querySelector("#brush").value),
    bias: Number(document.querySelector("#bias").value) / 100,
      fieldPoint: null,
      fieldMode: 0,
      elementMemory: { water: false, earth: false, wood: false, fire: false },
      glow: Number(document.querySelector("#glow")?.value || 0.62),
    reactionGlow: 0,
      ritualState: "idle",
      landscapeProgress: 0,
      landscapeFireProgress: 0,
      landscapeWhiteoutTime: 0,
      landscapeDissolved: false,
      vortexStrength: 0
  };

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setDrawRange(0, 0);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: {
      pixelRatio: { value: Math.min(devicePixelRatio, 2) },
      glow: { value: 0 }
    },
    vertexShader: `
      attribute float size;
      varying vec3 vColor;
      uniform float pixelRatio;
      uniform float glow;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * pixelRatio * (276.0 / -mv.z) * (1.0 + glow * 0.16);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        float core = smoothstep(0.5, 0.0, d);
      float halo = smoothstep(0.5, 0.12, d) * 0.36;
      float rim = smoothstep(0.5, 0.34, d) * 0.08;
      gl_FragColor = vec4(vColor * (core * 1.08 + halo + rim), core * 0.84);
      }
    `
  });
  root.add(new THREE.Points(geometry, material));

  const haloMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: {
      pixelRatio: { value: Math.min(devicePixelRatio, 2) },
      glow: { value: 0 }
    },
    vertexShader: `
      attribute float size;
      varying vec3 vColor;
      uniform float pixelRatio;
      uniform float glow;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * pixelRatio * (560.0 / -mv.z) * (1.0 + glow * 0.22);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        float halo = smoothstep(0.5, 0.0, d);
        float soft = smoothstep(0.5, 0.22, d) * 0.18;
        gl_FragColor = vec4(vColor * (halo * 0.08 + soft), halo * 0.16);
      }
    `
  });
  root.add(new THREE.Points(geometry, haloMaterial));

  const starGeo = new THREE.BufferGeometry();
  const starCount = 3200;
  const starPos = new Float32Array(starCount * 3);
  const starColor = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 32 + Math.random() * 104;
    const a = Math.random() * Math.PI * 2;
    starPos[i * 3] = Math.cos(a) * r;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 72;
    starPos[i * 3 + 2] = Math.sin(a) * r - 35;
    const c = new THREE.Color().setHSL(Math.random(), 0.75, 0.5 + Math.random() * 0.28);
    starColor.set([c.r, c.g, c.b], i * 3);
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(starColor, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: 0.1,
    transparent: true,
    opacity: 0.66,
    vertexColors: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  scene.add(stars);

  let composer = null;
  function initComposer() {
    if (!THREE.EffectComposer || !THREE.RenderPass || !THREE.UnrealBloomPass) return;
    composer = new THREE.EffectComposer(renderer);
    composer.addPass(new THREE.RenderPass(scene, camera));
    if (THREE.AfterimagePass) {
      const afterimage = new THREE.AfterimagePass(0.83);
      composer.addPass(afterimage);
    }
    const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.46, 0.34, 0.9);
    composer.addPass(bloom);
  }

  function colorFor(type, mix = Math.random(), shade = Math.random()) {
    const t = TYPES[type] || TYPES.spark;
    const c = new THREE.Color(t.color).lerp(new THREE.Color(t.alt), mix);
    const plant = type === "petal" || type === "leaf" || type === "stem" || type === "stemLeafParticles" || type === "flowerCoreParticles" || type === "flowerRimParticles";
    const earthLike = type === "earth" || type === "earthRidgeParticles" || type === "earthShadowParticles" || type === "mossParticles";
    const depth = plant ? (shade - 0.58) * 0.42 : earthLike ? (shade - 0.52) * 0.3 : (shade - 0.56) * 0.2;
    return c.offsetHSL((Math.random() - 0.5) * 0.035, 0.03, depth);
  }

  function randSphere(radius) {
    const a = Math.random() * Math.PI * 2;
    const z = Math.random() * 2 - 1;
    const s = Math.sqrt(1 - z * z);
    return new THREE.Vector3(Math.cos(a) * s * radius, z * radius, Math.sin(a) * s * radius);
  }

  function addParticle(type, pos, vel, life = 8, size = 0.075, flower = null, shade = Math.random()) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    const color = colorFor(type, Math.random(), shade);
    const particle = {
      type,
      pos: pos.clone(),
      vel: vel.clone(),
      life,
      maxLife: life,
      size,
      color,
      originalColor: color.clone(),
      targetColor: color.clone(),
      burnAmount: 0,
      alpha: 1,
      elementType: type,
      landscapeRole: null,
      targetPosition: null,
      morphProgress: 0,
      flower,
      flowerAnchor: flower && (type === "petal" || type === "heart" || type === "flowerCoreParticles" || type === "flowerRimParticles" || type === "bud" || type === "stem" || type === "leaf" || type === "stemLeafParticles")
        ? pos.clone().sub(flower.center)
        : null,
      age: 0,
      shade
    };
    particles.push(particle);
    return particle;
  }

  function writeBuffers(time) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const fade = Math.max(0, Math.min(1, p.life / p.maxLife));
      const burn = p.burnAmount || 0;
      const birth = Math.max(0, 1 - p.age * 1.15);
      const hotType = p.type === "flowerCoreParticles" || p.type === "flowerRimParticles" || p.type === "pinkFlowParticles" || p.type === "ember" || p.type === "spark";
      const eventGlow = birth * (hotType || p.type === "petal" || p.type === "leaf" || p.type === "stem" || p.type === "smoke" ? 1.05 : 0.62);
      const flicker = p.type === "fire" || p.type === "ember" || p.type === "spark"
        ? 0.92 + Math.sin(time * 23 + i) * 0.24
        : 0.76 + Math.sin(time * 4 + i + p.shade * 8) * 0.16;
      const roleGain = p.landscapeRole === "ridge" ? 1.0
        : p.landscapeRole === "mountainBody" ? 0.82
        : p.landscapeRole === "flowLine" ? 1.1
        : p.landscapeRole === "waterMist" ? 0.86
        : p.landscapeRole === "shadow" ? 0.48
        : 1;
      const typeGain = p.type === "water" || p.type === "waterMistParticles" ? 0.92
        : p.type === "earthRidgeParticles" ? 0.98
        : p.type === "earth" || p.type === "earthShadowParticles" || p.type === "mossParticles" ? 0.62
        : p.type === "leaf" || p.type === "stem" || p.type === "stemLeafParticles" ? 0.94
        : p.type === "pinkMistParticles" || p.type === "backgroundDustParticles" ? 0.62
        : p.type === "flowerRimParticles" ? 0.92
        : p.type === "flowerCoreParticles" ? 0.82
        : p.type === "pinkFlowParticles" ? 0.46
        : 1;
      const intensity = (0.34 + fade * 0.58 + eventGlow * 0.32) * typeGain * roleGain * state.glow * (1 - burn * 0.76) * (p.alpha ?? 1);
      const landscapeWhiteout = state.ritualState === "landscapeInkMode" ? (state.landscapeFireProgress || 0) : 0;
      const ash = landscapeWhiteout > 0 ? new THREE.Color("#f2eee4") : new THREE.Color(burn > 0.72 ? "#181818" : burn > 0.45 ? "#69645f" : "#b8afa2");
      if (p.targetColor && burn < 0.01) p.color.lerp(p.targetColor, 0.04);
      const drawColor = (p.originalColor || p.color).clone().lerp(p.color, Math.min(1, p.morphProgress || 0)).lerp(ash, Math.max(burn, landscapeWhiteout));
      colors[i * 3] = drawColor.r * flicker * intensity;
      colors[i * 3 + 1] = drawColor.g * flicker * intensity;
      colors[i * 3 + 2] = drawColor.b * flicker * intensity;
      positions[i * 3] = p.pos.x;
      positions[i * 3 + 1] = p.pos.y;
      positions[i * 3 + 2] = p.pos.z;
      const bloomScale = p.landscapeRole === "ridge" ? 1.22
        : p.landscapeRole === "flowLine" ? 1.35
        : p.type === "flowerRimParticles" ? 1.34
        : p.type === "flowerCoreParticles" ? 1.18
        : p.type === "pinkFlowParticles" ? 1.08
        : p.type === "petal" ? 1.18
        : 1;
      sizes[i] = p.size * (0.62 + fade * 0.6 + birth * 0.28) * bloomScale * (1 - burn * 0.42);
    }
    geometry.setDrawRange(0, particles.length);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    geometry.attributes.size.needsUpdate = true;
  }

  function clear() {
      particles.length = 0;
    flowers.length = 0;
    ashes.length = 0;
    state.ritualState = "idle";
      state.landscapeProgress = 0;
      state.landscapeFireProgress = 0;
      state.landscapeWhiteoutTime = 0;
      state.landscapeBurning = false;
      state.landscapeDissolved = false;
      state.elementMemory = { water: false, earth: false, wood: false, fire: false };
    state.vortexStrength = 0;
  }

  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (composer) composer.setSize(innerWidth, innerHeight);
    material.uniforms.pixelRatio.value = Math.min(devicePixelRatio, 2);
    haloMaterial.uniforms.pixelRatio.value = Math.min(devicePixelRatio, 2);
  });

  function render() {
    if (!composer) initComposer();
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  return { canvas, scene, camera, renderer, material, haloMaterial, stars, particles, flowers, ashes, state, ORDER, LABELS, convergenceCenter, addParticle, randSphere, colorFor, writeBuffers, clear, render };
})();


