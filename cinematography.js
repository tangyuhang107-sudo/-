(() => {
  const B = window.Bloom;
  const raycaster = new THREE.Raycaster();
  const interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const projectedPoint = new THREE.Vector3();
  const cam = {
    distance: 23,
    targetDistance: 23,
    yaw: -0.2,
    targetYaw: -0.2,
    pitch: 0.22,
    targetPitch: 0.22,
    focus: new THREE.Vector3(0, -0.7, 0),
    minDistance: 11,
    maxDistance: 42
  };

  const sequences = Array.from({ length: 15 }, (_, i) => ({
    id: i,
    yawSpeed: 0.04 + i * 0.002,
    pitchAmp: 0.02 + i * 0.003
  }));

  function updatePose() {
    const cp = Math.cos(cam.pitch);
    B.camera.position.set(Math.sin(cam.yaw) * cp * cam.distance, Math.sin(cam.pitch) * cam.distance, Math.cos(cam.yaw) * cp * cam.distance);
    B.camera.lookAt(cam.focus);
    B.camera.updateMatrixWorld();
  }

  function update(dt) {
    if (B.state.ritualState === "landscapeInkMode") {
      cam.focus.lerp(new THREE.Vector3(0, 0.15, 0), 0.035);
      cam.targetDistance = THREE.MathUtils.clamp(cam.targetDistance, 15, 24);
    }
    cam.distance += (cam.targetDistance - cam.distance) * 0.055;
    cam.yaw += (cam.targetYaw - cam.yaw) * 0.04;
    cam.pitch += (cam.targetPitch - cam.pitch) * 0.04;
    updatePose();
    B.stars.rotation.y += dt * 0.008;
    B.stars.rotation.x += dt * 0.003;
  }

  function fitDistance(radius) {
    const fov = THREE.MathUtils.degToRad(B.camera.fov);
    return THREE.MathUtils.clamp(radius / Math.tan(fov / 2), cam.minDistance, cam.maxDistance);
  }

  function screenToWorld(x, y, z = 0) {
    const ndc = new THREE.Vector2(x * 2 - 1, -(y * 2 - 1));
    interactionPlane.constant = -z;
    B.camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, B.camera);
    if (raycaster.ray.intersectPlane(interactionPlane, projectedPoint)) return projectedPoint.clone();
    return new THREE.Vector3((x - 0.5) * 26, (0.5 - y) * 15, z);
  }

  function handToWorld(x, y, z = 0) {
    return screenToWorld(1 - x, y, THREE.MathUtils.clamp(z * 4, -2.2, 2.2));
  }

  function setOrbitFromLeftHand(hand) {
    cam.targetYaw = (0.5 - hand.x) * Math.PI * 2;
    cam.targetPitch = THREE.MathUtils.clamp(0.16 + (0.5 - hand.y) * 0.3, -0.15, 0.65);
  }

  function setDistanceFromHand(hand) {
    cam.targetDistance = THREE.MathUtils.clamp(23 + hand.z * 58, cam.minDistance, cam.maxDistance);
  }

  updatePose();
  window.BloomCamera = { cam, sequences, update, updatePose, fitDistance, screenToWorld, handToWorld, setOrbitFromLeftHand, setDistanceFromHand };
})();
