import * as THREE from 'three';

export function createCameraController(camera) {
  const camPos = new THREE.Vector3();
  const camAt = new THREE.Vector3();
  const wantPos = new THREE.Vector3();
  const wantAt = new THREE.Vector3();
  let snap = true;
  let shake = 0;

  return {
    snapNext() { snap = true; },
    addShake(amount) { shake = amount; },
    update(dt, clock, mode, introTime, activeCrew) {
      if (activeCrew.area === 'exterior') {
        camera.fov = 45;
        const dist = 10.8 * Math.max(1, 1.35 / camera.aspect);
        const x = THREE.MathUtils.clamp(activeCrew.x, -6.5, 7.5);
        const y = THREE.MathUtils.clamp(activeCrew.y, -0.6, 2.6);
        wantPos.set(x, y + 0.3, dist);
        wantAt.set(x, y, -1);
      } else {
        // Top-down 2.5D Among Us-style oblique camera for ship interiors
        camera.fov = 38;
        const zoom = Math.max(1, 1.25 / camera.aspect);
        const x = THREE.MathUtils.clamp(activeCrew.x * 0.85, -3.6, 3.6);
        const z = THREE.MathUtils.clamp(activeCrew.z, -0.4, 3.0);
        wantPos.set(x, 10.2 * zoom, z + 7.4 * zoom);
        wantAt.set(x, 0.65, z - 0.35);
      }

      if (mode === 'title') {
        camera.fov = 40;
        wantPos.set(Math.sin(clock * 0.12) * 0.5, 2.5, 4.6);
        wantAt.set(0, 2.45, -3);
      }
      if (mode === 'intro' && introTime < 7.5) {
        camera.fov = 40;
        const u = THREE.MathUtils.smoothstep(introTime, 0, 4.4);
        wantPos.set(0, 2.5, 3.6 + u * 2.8);
        wantAt.set(0, 2.4, -3);
        snap = true;
      }

      const k = snap ? 1 : 1 - Math.exp(-dt * 4);
      snap = false;
      camPos.lerp(wantPos, k);
      camAt.lerp(wantAt, k);
      camera.position.copy(camPos);

      if (shake > 0.01) {
        camera.position.x += (Math.random() - 0.5) * shake * 0.35;
        camera.position.y += (Math.random() - 0.5) * shake * 0.35;
        shake *= Math.exp(-dt * 1.8);
      }
      camera.lookAt(camAt);
      camera.updateProjectionMatrix();
    },
  };
}
