(() => {
  const B = window.Bloom;
  const F = window.BloomFields;
  const C = window.BloomCamera;
  const statusEl = document.querySelector("#status");
  const brushInput = document.querySelector("#brush");
  const biasInput = document.querySelector("#bias");
  const glowInput = document.querySelector("#glow");
  const video = document.querySelector("#camera");
  const handCanvas = document.querySelector("#handCanvas");
  const handCtx = handCanvas.getContext("2d");
  const cameraPanel = document.querySelector("#cameraPanel");
  const resizeHandle = document.querySelector("#resizeHandle");
  let leftHand = null;
  let rightHand = null;
  let lastSpawn = 0;
  let dragging = false;
  let prev = performance.now();

  function setActive(type) {
    B.state.activeType = type;
    document.querySelector(".element.active")?.classList.remove("active");
    document.querySelector(`.element[data-type="${type}"]`)?.classList.add("active");
  }

  function cycleElement(dir) {
    const i = B.ORDER.indexOf(B.state.activeType);
    setActive(B.ORDER[(i + dir + B.ORDER.length) % B.ORDER.length]);
  }

  function dist(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = (a.z || 0) - (b.z || 0);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  function analyzeHand(landmarks, label) {
    const wrist = landmarks[0];
    const palmScale = dist(landmarks[0], landmarks[9]) || 0.1;
    const tips = [4, 8, 12, 16, 20].map(i => landmarks[i]);
    const opennessRaw = tips.reduce((sum, tip) => sum + dist(tip, wrist), 0) / (5 * palmScale);
    const thumbIndex = dist(landmarks[4], landmarks[8]) / palmScale;
    const thumbFingerAverage = [8, 12, 16, 20].reduce((sum, i) => sum + dist(landmarks[4], landmarks[i]), 0) / (4 * palmScale);
    return {
      label,
      x: landmarks[9].x,
      y: landmarks[9].y,
      z: landmarks[9].z || 0,
      openness: THREE.MathUtils.clamp((opennessRaw - 1.15) / 1.5, 0, 1),
      pinch: thumbIndex < 0.44,
      fist: opennessRaw < 1.52 || thumbFingerAverage < 0.72
    };
  }

  function updateHands(results) {
    leftHand = null;
    rightHand = null;
    const marks = results.multiHandLandmarks || [];
    const handed = results.multiHandedness || [];
    for (let i = 0; i < marks.length; i++) {
      const label = handed[i]?.label || (marks[i][9].x < 0.5 ? "Right" : "Left");
      const hand = analyzeHand(marks[i], label);
      if (label === "Left") leftHand = hand;
      else rightHand = hand;
    }

    const now = performance.now();
    if (leftHand) {
      B.state.bias = THREE.MathUtils.clamp((0.5 - leftHand.y) * 2, -1, 1);
      biasInput.value = Math.round(B.state.bias * 100);
      C.setOrbitFromLeftHand(leftHand);
      C.setDistanceFromHand(leftHand);
    }

    if (rightHand) {
      const center = C.handToWorld(rightHand.x, rightHand.y, rightHand.z);
      if (rightHand.pinch && now - lastSpawn > 36) {
        F.spawn(B.state.activeType, center, Math.floor(12 + B.state.brush * 18), 1.0 + Math.abs(B.state.bias) * 0.35);
        lastSpawn = now;
        B.state.fieldPoint = null;
      } else if (rightHand.openness > 0.68) {
        B.state.fieldPoint = center;
        B.state.fieldMode = B.state.bias < 0 ? -1 : 1;
      } else {
        B.state.fieldPoint = null;
      }
    }
  }

  function drawHands(results) {
    const w = handCanvas.width = handCanvas.clientWidth * devicePixelRatio;
    const h = handCanvas.height = handCanvas.clientHeight * devicePixelRatio;
    handCtx.clearRect(0, 0, w, h);
    if (!results.multiHandLandmarks?.length) return;
    handCtx.save();
    handCtx.scale(devicePixelRatio, devicePixelRatio);
    for (const marks of results.multiHandLandmarks) {
      if (window.drawConnectors) drawConnectors(handCtx, marks, HAND_CONNECTIONS, { color: "#7bd7ff", lineWidth: 2 });
      if (window.drawLandmarks) drawLandmarks(handCtx, marks, { color: "#fff06a", lineWidth: 1, radius: 2 });
    }
    handCtx.restore();
  }

  async function initHands() {
    if (!window.Hands || !window.Camera) return;
    const hands = new Hands({ locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
    hands.setOptions({ maxNumHands: 2, modelComplexity: 1, minDetectionConfidence: 0.66, minTrackingConfidence: 0.62 });
    hands.onResults(results => {
      drawHands(results);
      updateHands(results);
    });
    try {
      const cam = new Camera(video, { onFrame: async () => hands.send({ image: video }), width: 640, height: 480 });
      await cam.start();
    } catch {
      statusEl.textContent = "摄像头未启用，可用鼠标拖动/点击预览。";
    }
  }

  function pointerWorld(e) {
    return C.screenToWorld(e.clientX / innerWidth, e.clientY / innerHeight, 0);
  }

  addEventListener("pointerdown", e => {
    if (e.target.closest("button, input, .camera-panel")) return;
    dragging = true;
    F.spawn(B.state.activeType, pointerWorld(e), Math.floor(40 + B.state.brush * 32), 1.1);
  });
  addEventListener("pointermove", e => {
    if (!dragging || e.target.closest("button, input, .camera-panel")) return;
    F.spawn(B.state.activeType, pointerWorld(e), Math.floor(4 + B.state.brush * 7), 0.8);
  });
  addEventListener("pointerup", () => {
    dragging = false;
  });
  addEventListener("wheel", e => {
    C.cam.targetDistance = THREE.MathUtils.clamp(C.cam.targetDistance + e.deltaY * 0.012, C.cam.minDistance, C.cam.maxDistance);
  }, { passive: true });

  document.querySelectorAll(".element").forEach(btn => btn.addEventListener("click", () => setActive(btn.dataset.type)));
  brushInput.addEventListener("input", () => {
    B.state.brush = Number(brushInput.value);
  });
  biasInput.addEventListener("input", () => {
    B.state.bias = Number(biasInput.value) / 100;
  });
  glowInput.addEventListener("input", () => {
    B.state.glow = Number(glowInput.value);
  });
  document.querySelector("#clear").addEventListener("click", B.clear);

  resizeHandle.addEventListener("pointerdown", e => {
    e.preventDefault();
    resizeHandle.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = cameraPanel.getBoundingClientRect();
    const move = ev => {
      cameraPanel.style.width = `${Math.max(150, Math.min(innerWidth * 0.42, rect.width + ev.clientX - startX))}px`;
      cameraPanel.style.height = `${Math.max(104, Math.min(innerHeight * 0.36, rect.height + ev.clientY - startY))}px`;
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  });

  function animate(now) {
    const dt = Math.min((now - prev) / 1000, 0.033);
    prev = now;
    const time = now * 0.001;
    F.updateFlowers(dt);
    F.updateParticles(dt, time);
    B.writeBuffers(time);
    C.update(dt);
    B.material.uniforms.glow.value = (B.state.reactionGlow + Math.abs(Math.sin(time * 1.4)) * 0.18) * B.state.glow;
    B.haloMaterial.uniforms.glow.value = B.material.uniforms.glow.value;
    B.state.reactionGlow *= 0.9;
    B.render();
    const modeText = B.state.ritualState === "landscapeInkMode"
      ? `当前模式：山水反应 / landscapeInkMode ${(B.state.landscapeProgress * 100 || 0).toFixed(0)}%${B.state.landscapeBurning ? ` | 白化 ${(B.state.landscapeFireProgress * 100 || 0).toFixed(0)}%` : ""}`
      : `${B.LABELS[B.state.activeType]} | 刷子 ${B.state.brush.toFixed(1)} | ${B.state.bias > 0.08 ? "热 / 轻 / 助燃" : B.state.bias < -0.08 ? "冷 / 重 / 生长" : "平衡"} | 花 ${B.flowers.filter(f => f.state !== "dead").length}`;
    statusEl.textContent = modeText;
    requestAnimationFrame(animate);
  }

  initHands();
  animate(performance.now());
})();

