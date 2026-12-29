import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;

function phase(value, from, to) {
  return smooth(value, from, to);
}

function keyframe(values, progress) {
  const scaled = clamp(progress, 0, 1) * (values.length - 1);
  const index = Math.min(values.length - 2, Math.floor(scaled));
  return lerp(values[index], values[index + 1], scaled - index);
}

function makeBox(width, height, depth, material) {
  return new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
}

function makeParcelLabelTexture(renderer) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 310;
  const context = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  function drawLabel() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#f1f2e9";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#14776e";
    context.fillRect(0, 0, 21, canvas.height);

    context.fillStyle = "#082f2b";
    context.font = '760 95px "Onest", Arial, sans-serif';
    context.textBaseline = "alphabetic";
    context.fillText("АЙАН", 46, 141);

    context.fillStyle = "#14776e";
    context.font = '650 22px "Onest", Arial, sans-serif';
    context.fillText("БЕРЕЖНО В ПУТИ", 49, 193);

    context.strokeStyle = "#88a49e";
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(49, 249);
    context.lineTo(458, 249);
    context.stroke();
    [49, 254, 458].forEach((x, index) => {
      context.beginPath();
      context.fillStyle = index === 1 ? "#f1f2e9" : "#14776e";
      context.strokeStyle = "#14776e";
      context.lineWidth = 4;
      context.arc(x, 249, index === 1 ? 8 : 10, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    });
    texture.needsUpdate = true;
  }

  drawLabel();
  document.fonts
    ?.load('760 95px "Onest"')
    .then(drawLabel)
    .catch(() => {});
  return texture;
}

export function createCargoScene(canvas, { reducedMotion = false } = {}) {
  if (!canvas || !window.WebGLRenderingContext) return null;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x061a19, 0.055);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 90);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x061a19, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const ambient = new THREE.HemisphereLight(0xb5fff8, 0x071312, 1.15);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0xffe2bb, 3.2);
  key.position.set(-3, 7, 7);
  scene.add(key);
  const routeLight = new THREE.PointLight(0x25dac9, 32, 18, 2);
  scene.add(routeLight);
  const arrivalLight = new THREE.PointLight(0x9eeeff, 0, 22, 2);
  scene.add(arrivalLight);

  const world = new THREE.Group();
  scene.add(world);

  const routePoints = [
    new THREE.Vector3(0, -0.3, 1.5),
    new THREE.Vector3(1.7, 0.15, 0),
    new THREE.Vector3(0.35, 0.35, -2.1),
    new THREE.Vector3(2.2, -0.15, -4.15),
    new THREE.Vector3(0.6, 0.45, -6.15),
    new THREE.Vector3(1.45, -0.1, -8.2),
  ];
  const route = new THREE.CatmullRomCurve3(
    routePoints,
    false,
    "catmullrom",
    0.38,
  );
  const routeMaterial = new THREE.MeshBasicMaterial({
    color: 0x23cbbb,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
  });
  const routeTube = new THREE.Mesh(
    new THREE.TubeGeometry(route, 180, 0.035, 8, false),
    routeMaterial,
  );
  world.add(routeTube);
  const routeHaloMaterial = new THREE.MeshBasicMaterial({
    color: 0x22c5b5,
    transparent: true,
    opacity: 0.025,
    blending: THREE.AdditiveBlending,
  });
  const routeHalo = new THREE.Mesh(
    new THREE.TubeGeometry(route, 150, 0.15, 8, false),
    routeHaloMaterial,
  );
  world.add(routeHalo);

  const routeNodes = new THREE.Group();
  [0.08, 0.25, 0.47, 0.71, 0.96].forEach((t) => {
    const node = new THREE.Group();
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x8dfff4 }),
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.018, 8, 32),
      new THREE.MeshBasicMaterial({
        color: 0x31d8c8,
        transparent: true,
        opacity: 0.62,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    node.add(dot, ring);
    node.position.copy(route.getPointAt(t));
    routeNodes.add(node);
  });
  world.add(routeNodes);

  const parcel = new THREE.Group();
  const kraft = new THREE.MeshStandardMaterial({
    color: 0xbd7b39,
    roughness: 0.78,
    metalness: 0.01,
  });
  const cardboard = new THREE.Mesh(
    new RoundedBoxGeometry(2.35, 1.5, 1.68, 3, 0.055),
    kraft,
  );
  parcel.add(cardboard);
  parcel.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(cardboard.geometry),
      new THREE.LineBasicMaterial({
        color: 0xf2c38a,
        transparent: true,
        opacity: 0.42,
      }),
    ),
  );
  const tape = new THREE.MeshStandardMaterial({
    color: 0x23645d,
    roughness: 0.56,
  });
  parcel.add(makeBox(0.34, 1.53, 1.71, tape));
  parcel.add(makeBox(2.38, 1.53, 0.22, tape));
  const labelTexture = makeParcelLabelTexture(renderer);
  const labelMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: labelTexture,
    roughness: 0.8,
    emissive: 0x0f665e,
    emissiveIntensity: 0,
  });
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 0.68),
    labelMaterial,
  );
  label.position.set(0.42, 0.04, 0.858);
  parcel.add(label);
  world.add(parcel);

  const contactShadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.18, 48),
    contactShadowMaterial,
  );
  contactShadow.rotation.x = -Math.PI / 2;
  world.add(contactShadow);

  const scanGroup = new THREE.Group();
  const scanShell = makeBox(
    2.82,
    2.08,
    2.18,
    new THREE.MeshBasicMaterial({
      color: 0x31e0d0,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    }),
  );
  scanGroup.add(scanShell);
  const scanPlaneMaterial = new THREE.MeshBasicMaterial({
    color: 0x5dfff0,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 3; i += 1) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.35, 2.4),
      scanPlaneMaterial.clone(),
    );
    plane.rotation.y = Math.PI / 2;
    plane.userData.offset = i / 3;
    scanGroup.add(plane);
  }
  scanGroup.visible = false;
  world.add(scanGroup);

  const tunnelGroup = new THREE.Group();
  const tunnelMaterial = new THREE.MeshBasicMaterial({
    color: 0x2bcfc0,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 15; i += 1) {
    const t = 0.16 + i * 0.055;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.45 + (i % 3) * 0.16, 0.012, 6, 64),
      tunnelMaterial.clone(),
    );
    ring.position.copy(route.getPointAt(clamp(t, 0, 0.98)));
    const tangent = route.getTangentAt(clamp(t, 0, 0.98));
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    tunnelGroup.add(ring);
  }
  world.add(tunnelGroup);

  const streakCount = window.innerWidth < 720 ? 80 : 180;
  const streakPositions = new Float32Array(streakCount * 6);
  for (let i = 0; i < streakCount; i += 1) {
    const x = (Math.random() - 0.5) * 8;
    const y = (Math.random() - 0.5) * 5;
    const z = -Math.random() * 16 + 4;
    streakPositions[i * 6] = x;
    streakPositions[i * 6 + 1] = y;
    streakPositions[i * 6 + 2] = z;
    streakPositions[i * 6 + 3] = x;
    streakPositions[i * 6 + 4] = y;
    streakPositions[i * 6 + 5] = z - (0.15 + Math.random() * 0.65);
  }
  const streakGeometry = new THREE.BufferGeometry();
  streakGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(streakPositions, 3),
  );
  const streakMaterial = new THREE.LineBasicMaterial({
    color: 0x84fff3,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
  });
  const streaks = new THREE.LineSegments(streakGeometry, streakMaterial);
  scene.add(streaks);

  const destination = new THREE.Group();
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(2.25, 2.45, 0.18, 72),
    new THREE.MeshStandardMaterial({
      color: 0x0d3d39,
      roughness: 0.7,
      metalness: 0.12,
    }),
  );
  platform.position.y = -1.18;
  destination.add(platform);
  const platformRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.08, 0.026, 8, 80),
    new THREE.MeshBasicMaterial({
      color: 0x56f1e2,
      transparent: true,
      opacity: 0.75,
    }),
  );
  platformRing.rotation.x = Math.PI / 2;
  platformRing.position.y = -1.08;
  destination.add(platformRing);
  const arrivalBeacon = new THREE.Group();
  for (let index = 0; index < 3; index += 1) {
    const beaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.4 + index * 0.55, 0.018, 8, 96),
      new THREE.MeshBasicMaterial({
        color: 0x5ff7e8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      }),
    );
    beaconRing.rotation.x = Math.PI / 2;
    beaconRing.position.y = -1.05 + index * 0.025;
    beaconRing.userData.delay = index * 0.12;
    arrivalBeacon.add(beaconRing);
  }
  destination.add(arrivalBeacon);
  const frameMaterial = new THREE.MeshBasicMaterial({
    color: 0x65d8cf,
    transparent: true,
    opacity: 0.22,
    wireframe: true,
  });
  for (let i = -2; i <= 2; i += 1) {
    const frame = makeBox(0.9, 2.2 + Math.abs(i) * 0.2, 1.5, frameMaterial);
    frame.position.set(i * 1.12, 0, -2.2 - Math.abs(i) * 0.22);
    destination.add(frame);
  }
  destination.visible = false;
  world.add(destination);

  const floor = new THREE.GridHelper(30, 30, 0x1e746d, 0x153d39);
  floor.position.y = -1.35;
  floor.material.transparent = true;
  floor.material.opacity = 0.16;
  world.add(floor);

  const dustCount = window.innerWidth < 720 ? 200 : 520;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 22;
    dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 11;
    dustPositions[i * 3 + 2] = -Math.random() * 24 + 6;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(dustPositions, 3),
  );
  const dustMaterial = new THREE.PointsMaterial({
    color: 0x81ddd5,
    size: 0.025,
    transparent: true,
    opacity: 0.26,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  scene.add(dust);

  let targetProgress = 0;
  let currentProgress = 0;
  let running = true;
  let animationFrame = 0;
  let pointerX = 0;
  let pointerY = 0;
  let currentPointerX = 0;
  let currentPointerY = 0;
  let isMobile = false;
  let previousTime = 0;
  let qualityScale = 1;
  let sampledTime = 0;
  let sampledFrames = 0;

  function layout() {
    const rect = canvas.getBoundingClientRect();
    isMobile = rect.width < 720;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isMobile ? 1.2 : 1.55) *
        qualityScale,
    );
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / Math.max(rect.height, 1);
    camera.fov = isMobile ? 52 : 42;
    camera.updateProjectionMatrix();
    world.scale.setScalar(isMobile ? 0.76 : 1);
    world.position.x = isMobile ? -0.35 : 2.15;
    world.position.y = isMobile ? 1.35 : 0;
  }

  function setVisualState(progress, time, delta) {
    const scanIn =
      phase(progress, 0.18, 0.28) * (1 - phase(progress, 0.4, 0.48));
    const transit =
      phase(progress, 0.37, 0.49) * (1 - phase(progress, 0.74, 0.82));
    const arrival = phase(progress, 0.72, 0.88);
    const routeProgress =
      progress < 0.16
        ? 0.08
        : progress < 0.82
          ? lerp(0.08, 0.9, phase(progress, 0.16, 0.82))
          : lerp(0.9, 0.96, phase(progress, 0.82, 0.96));
    const point = route.getPointAt(routeProgress);
    const tangent = route.getTangentAt(routeProgress);
    parcel.position.copy(point);
    parcel.position.y += Math.sin(time * 0.0017) * (0.05 * (1 - arrival));
    const routeRotation = Math.atan2(tangent.x, tangent.z) + Math.PI / 2;
    parcel.rotation.y = lerp(routeRotation, 0, arrival);
    parcel.rotation.x = transit * Math.sin(time * 0.002) * 0.08;
    parcel.rotation.z = lerp(Math.sin(time * 0.0007) * 0.035, 0, arrival);
    const parcelScale = keyframe([0.9, 1.05, 0.8, 0.68, 1.04], progress);
    parcel.scale.setScalar(parcelScale * (isMobile ? 0.9 : 1));
    label.scale.setScalar(1 + arrival * 0.13);
    label.position.z = 0.858 + arrival * 0.018;
    labelMaterial.emissiveIntensity = arrival * 0.34;
    contactShadow.position.set(point.x, point.y - 0.86, point.z);
    contactShadow.scale.set(1 + arrival * 0.3, 0.54 + arrival * 0.22, 1);
    contactShadowMaterial.opacity = 0.2 + scanIn * 0.14 + arrival * 0.12;

    scanGroup.position.copy(point);
    scanGroup.rotation.y = parcel.rotation.y;
    scanGroup.visible = scanIn > 0.02;
    scanGroup.scale.setScalar(0.75 + scanIn * 0.25);
    scanGroup.children.forEach((child, index) => {
      if (index === 0) child.material.opacity = 0.3 * scanIn;
      else {
        child.material.opacity = 0.32 * scanIn;
        child.position.x =
          (((time * 0.00035 + child.userData.offset) % 1) - 0.5) * 3.2;
      }
    });

    routeMaterial.opacity = lerp(0.12, 0.88, transit) * (1 - arrival * 0.45);
    routeHaloMaterial.opacity = 0.025 + transit * 0.13;
    const routeReveal = 0.07 + phase(progress, 0.1, 0.82) * 0.93;
    const routeIndexCount = routeTube.geometry.index.count;
    const haloIndexCount = routeHalo.geometry.index.count;
    routeTube.geometry.setDrawRange(
      0,
      Math.floor((routeIndexCount * routeReveal) / 3) * 3,
    );
    routeHalo.geometry.setDrawRange(
      0,
      Math.floor((haloIndexCount * routeReveal) / 3) * 3,
    );
    tunnelGroup.children.forEach((ring, index) => {
      ring.material.opacity = transit * (0.08 + (index % 4) * 0.035);
      ring.scale.setScalar(
        1 + transit * Math.sin(time * 0.0018 + index) * 0.06,
      );
    });
    streakMaterial.opacity = transit * 0.42;
    streaks.position.z = ((time * 0.004) % 1.2) - 0.6;

    destination.visible = arrival > 0.01;
    destination.position.copy(route.getPointAt(0.96));
    destination.position.y -= 0.08;
    destination.scale.setScalar(0.62 + arrival * 0.38);
    destination.children.forEach((child, index) => {
      if (child.material?.opacity !== undefined && index > 1) {
        child.material.opacity = arrival * 0.22;
      }
    });
    platformRing.material.opacity =
      arrival * (0.58 + Math.sin(time * 0.002) * 0.18);
    arrivalBeacon.children.forEach((ring, index) => {
      const wave = phase(arrival, 0.12 + index * 0.08, 0.72 + index * 0.07);
      ring.material.opacity = wave * (0.22 - index * 0.045);
      ring.scale.setScalar(0.72 + wave * 0.42);
    });

    const worldPoint = point.clone();
    world.localToWorld(worldPoint);
    const cameraDistance = keyframe([9.6, 6.4, 8.6, 7.6, 6.35], progress);
    const cameraHeight = keyframe([2.5, 1.65, 1.9, 2.3, 1.7], progress);
    const composition = isMobile
      ? 0
      : keyframe([-1.65, -1.45, 1.5, -1.35, 1.55], progress);
    const pointerDamping = 1 - Math.exp(-5 * delta);
    currentPointerX += (pointerX - currentPointerX) * pointerDamping;
    currentPointerY += (pointerY - currentPointerY) * pointerDamping;
    camera.position.set(
      worldPoint.x + currentPointerX * 0.28,
      worldPoint.y + cameraHeight + currentPointerY * 0.18,
      worldPoint.z + cameraDistance,
    );
    camera.lookAt(
      worldPoint.x + composition,
      worldPoint.y - 0.05,
      worldPoint.z - 0.8,
    );
    camera.rotation.z += transit * Math.sin(time * 0.003) * 0.0025;

    routeLight.position.copy(worldPoint).add(new THREE.Vector3(1.5, 2, 2.5));
    routeLight.intensity = 20 + transit * 30 + scanIn * 18;
    arrivalLight.position.copy(worldPoint).add(new THREE.Vector3(-1, 3, 1));
    arrivalLight.intensity = arrival * 42;
    key.intensity = 3.2 - transit * 1.6;
    ambient.intensity = 1.05 + arrival * 0.65;
    dustMaterial.color.setHex(arrival > 0.45 ? 0xd7fbff : 0x81ddd5);
    dustMaterial.opacity = 0.24 + arrival * 0.28;
    dust.rotation.y = time * 0.000018;
    dust.position.y = Math.sin(time * 0.00018) * 0.3;
    routeNodes.children.forEach((node, index) => {
      const passed = routeProgress >= [0.08, 0.25, 0.47, 0.71, 0.96][index];
      const pulse = 1 + Math.sin(time * 0.003 + index) * 0.18;
      node.scale.setScalar(passed ? pulse : 0.64);
      node.children[0].material.color.setHex(passed ? 0xbafff8 : 0x235a55);
    });
    floor.material.opacity = 0.06 + scanIn * 0.2 + arrival * 0.12;
    scene.fog.density = 0.055 + transit * 0.018 - arrival * 0.015;
    renderer.toneMappingExposure = 1.02 + scanIn * 0.14 + arrival * 0.12;
  }

  function render(time = 0) {
    if (!running) return;
    const delta = previousTime
      ? Math.min(0.05, Math.max(0.001, (time - previousTime) / 1000))
      : 1 / 60;
    previousTime = time;
    const damping = reducedMotion ? 1 : 1 - Math.exp(-15 * delta);
    currentProgress += (targetProgress - currentProgress) * damping;
    setVisualState(currentProgress, time, delta);
    renderer.render(scene, camera);
    if (!reducedMotion && qualityScale === 1) {
      sampledTime += delta;
      sampledFrames += 1;
      if (sampledFrames >= 120) {
        if (sampledTime / sampledFrames > 0.026) {
          qualityScale = 0.78;
          layout();
        }
        sampledTime = 0;
        sampledFrames = 0;
      }
    }
    if (!reducedMotion) animationFrame = requestAnimationFrame(render);
  }

  function onPointer(event) {
    pointerX = (event.clientX / innerWidth - 0.5) * 2;
    pointerY = (event.clientY / innerHeight - 0.5) * 2;
  }

  layout();
  scanGroup.visible = true;
  destination.visible = true;
  renderer.compile(scene, camera);
  scanGroup.visible = false;
  destination.visible = false;
  addEventListener("resize", layout, { passive: true });
  addEventListener("pointermove", onPointer, { passive: true });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    running = false;
    cancelAnimationFrame(animationFrame);
    document.body.classList.add("no-webgl");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    document.body.classList.remove("no-webgl");
    running = true;
    previousTime = 0;
    animationFrame = requestAnimationFrame(render);
  });
  animationFrame = requestAnimationFrame(render);

  return {
    setProgress(value) {
      targetProgress = clamp(value, 0, 1);
      if (reducedMotion) animationFrame = requestAnimationFrame(render);
    },
    pause() {
      running = false;
      cancelAnimationFrame(animationFrame);
    },
    resume() {
      if (!running) {
        running = true;
        previousTime = 0;
        animationFrame = requestAnimationFrame(render);
      }
    },
    destroy() {
      running = false;
      cancelAnimationFrame(animationFrame);
      removeEventListener("resize", layout);
      removeEventListener("pointermove", onPointer);
      labelTexture.dispose();
      renderer.dispose();
    },
  };
}
