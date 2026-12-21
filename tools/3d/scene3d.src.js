/*
 * EDDINO CREATIVE LAB - 3D (logo, pencil, play button)
 * Source file. It is bundled with three.js into assets/js/scene3d.js by tools/3d/build-3d.sh.
 *
 * Same look and behaviour as the 2025 site (camera, lights, positions per page,
 * pointer tilt, click bounce, light flare, slow float, pencil that turns with the mouse),
 * made light:
 *   - no "transmission" glass pass (it rendered the whole scene twice every frame)
 *   - models are compressed (meshopt) and loaded after the page is ready
 *   - frames are drawn only when something moves: 60 fps while you interact,
 *     30 fps for the slow idle float, and nothing at all when the logo is out of view
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, PointLight,
  MeshPhysicalMaterial, Group, Box3, Vector3, Vector2, Raycaster, PMREMGenerator,
  SRGBColorSpace, ACESFilmicToneMapping, Color, Sprite, SpriteMaterial, CanvasTexture,
  AdditiveBlending, LatheGeometry, ExtrudeGeometry, Shape, Mesh
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const REDUCE = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const LOW_END = (navigator.hardwareConcurrency || 8) <= 4;
const MAX_DPR = LOW_END ? 1.25 : 1.5;

function b64ToBuffer(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

function loadGLB(b64) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return new Promise((resolve, reject) => loader.parse(b64ToBuffer(b64), "", resolve, reject));
}

function makeRenderer(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  return renderer;
}

function roomEnv(renderer) {
  const pmrem = new PMREMGenerator(renderer);
  const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return tex;
}

/* A small scheduler: draws at 60 fps when "active", 30 fps when "idle", stops when "off" */
function frameLoop(step) {
  let raf = 0, running = false, last = 0, lastDraw = 0;
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const mode = step.mode(now);
    if (mode === "off") { running = false; return; }
    raf = requestAnimationFrame(tick);
    if (mode === "idle" && now - lastDraw < 31) { step.update(dt, now, false); return; }
    lastDraw = now;
    step.update(dt, now, true);
  }
  return {
    wake() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    },
    stop() { cancelAnimationFrame(raf); running = false; }
  };
}

/* ---------- flare textures (same as before) ---------- */
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.22, "rgba(255,255,255,0.6)");
  grd.addColorStop(0.55, "rgba(255,255,255,0.14)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
function streakTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 64;
  const g = c.getContext("2d");
  g.translate(256, 32);
  g.scale(1, 0.12);
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, 256);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.3, "rgba(255,255,255,0.35)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(-256, -256, 512, 512);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/* ---------- the big logo ---------- */
// Position, size and angle of the logo on each page (same values as the previous site)
const PRESETS = {
  home: { x: 2.05, y: 0.1, z: 0, s: 1.05, rotY: 0 },
  about: { x: 2.9, y: 0.9, z: -0.5, s: 0.5, rotY: 0 },
  services: { x: 3.1, y: 1.25, z: -0.6, s: 0.48, rotY: 0 },
  work: { x: 3.45, y: 0.95, z: -0.8, s: 0.42, rotY: 0 },
  contact: { x: 3.25, y: 0.75, z: -0.6, s: 0.46, rotY: 0 },
  blog: { x: 3.2, y: 0.9, z: -0.7, s: 0.44, rotY: 0 },
  post: { x: 3.45, y: 1.05, z: -0.9, s: 0.36, rotY: 0 },
  privacy: { x: 3.3, y: 1.0, z: -0.8, s: 0.4, rotY: 0 },
  notfound: { x: 2.4, y: 0.4, z: -0.3, s: 0.7, rotY: 0 }
};

export function createLogo(canvas, { glb, page = "home", theme = "light", onReady } = {}) {
  let renderer;
  try { renderer = makeRenderer(canvas); } catch (e) { return null; }

  const scene = new Scene();
  scene.environment = roomEnv(renderer);
  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 9.2);

  const hemi = new HemisphereLight(0xffffff, 0x2a0b33, 0.6);
  const key = new DirectionalLight(0xffffff, 1.3);
  key.position.set(3, 5, 6);
  const purple = new PointLight(0xb14bd0, 40, 25, 1.6);
  purple.position.set(-4, 2.5, 4);
  const gold = new PointLight(0xffb400, 30, 25, 1.6);
  gold.position.set(4, -2.5, 3);
  scene.add(hemi, key, purple, gold);

  const LIGHT = new Color(0.075, 0.006, 0.11);
  const DARK = new Color(0.11, 0.014, 0.17);
  const material = new MeshPhysicalMaterial({
    color: LIGHT.clone(), roughness: 0.14, metalness: 0,
    clearcoat: 0.7, clearcoatRoughness: 0.06, envMapIntensity: 0.75,
    sheen: 0.12, sheenColor: new Color(0.55, 0.1, 0.65), sheenRoughness: 0.5
  });

  const logo = new Group();      // position / scale / tilt
  const center = new Group();    // recentres the model
  const turn = new Group();      // model lies flat in Blender: stand it up
  turn.rotation.x = Math.PI / 2;
  logo.add(center);
  center.add(turn);
  const floatWrap = new Group(); // slow floating movement
  floatWrap.add(logo);
  scene.add(floatWrap);

  // Light flare that appears when the logo faces the camera
  const glowTex = glowTexture();
  const spriteMat = (map, color) => new SpriteMaterial({ map, color, blending: AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity: 0 });
  const glow = new Sprite(spriteMat(glowTex, 0xffffff));
  glow.scale.setScalar(0.9);
  const streak = new Sprite(spriteMat(streakTexture(), 0xe2c5ff));
  streak.scale.set(4.2, 0.4, 1);
  const ghosts = [{ k: 0.45, size: 0.34, color: 0xb14bd0 }, { k: 0.8, size: 0.52, color: 0x7fd7ff }, { k: 1.15, size: 0.22, color: 0xffb400 }]
    .map((g) => ({ ...g, sprite: new Sprite(spriteMat(glowTex, g.color)) }));
  ghosts.forEach((g) => g.sprite.scale.setScalar(g.size));
  logo.add(glow, streak, ...ghosts.map((g) => g.sprite));

  const state = {
    name: PRESETS[page] ? page : "home",
    goal: { ...PRESETS.home }, cur: { ...PRESETS.home },
    pointer: { x: 0, y: 0 }, lastMove: -10, tiltAmt: 0, rot: { x: 0, y: 0 },
    bounce: 0, bounceV: 0, paused: false, ready: false, t0: performance.now()
  };

  function presetFor(name) {
    const p = { ...(PRESETS[name] || PRESETS.home) };
    if (camera.aspect < 0.9) { p.x = 0; p.y = 1.2; p.s = name === "home" ? 0.6 : 0.4; }
    return p;
  }

  function setTheme(t) {
    const dark = t === "dark";
    material.color.copy(dark ? DARK : LIGHT);
    material.envMapIntensity = dark ? 1.1 : 0.75;
    hemi.intensity = dark ? 0.9 : 0.6;
    purple.intensity = dark ? 70 : 40;
    gold.intensity = dark ? 40 : 30;
    loop.wake();
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    state.goal = presetFor(state.name);
    loop.wake();
  }

  const fwd = new Vector3(), toCam = new Vector3();
  const loop = frameLoop({
    mode(now) {
      if (!state.ready) return "off";
      const t = now / 1000;
      const moving = !state.paused && t - state.lastMove < 1.6;
      const travelling = Math.abs(state.cur.x - state.goal.x) + Math.abs(state.cur.y - state.goal.y) + Math.abs(state.cur.s - state.goal.s) > 0.002;
      const bouncing = Math.abs(state.bounce) > 0.001 || Math.abs(state.bounceV) > 0.01;
      const settling = state.tiltAmt > 0.004 || Math.abs(state.rot.x) + Math.abs(state.rot.y) > 0.002;
      if (moving || travelling || bouncing || settling) return "active";
      if (!state.paused && !REDUCE) return "idle";
      return "off";
    },
    update(dt, now, draw) {
      const t = now / 1000;
      const k = 1 - Math.exp(-dt * 5);
      const want = !state.paused && t - state.lastMove < 1.4 && !REDUCE ? 1 : 0;
      state.tiltAmt += (want - state.tiltAmt) * (1 - Math.exp(-dt * (want ? 6 : 2.5)));
      const tx = -state.pointer.y * 0.14 * state.tiltAmt;
      const ty = state.pointer.x * 0.22 * state.tiltAmt;
      state.rot.x += (tx - state.rot.x) * (1 - Math.exp(-dt * 7));
      state.rot.y += (ty - state.rot.y) * (1 - Math.exp(-dt * 7));
      for (const key2 of ["x", "y", "z", "s", "rotY"]) state.cur[key2] += (state.goal[key2] - state.cur[key2]) * k;
      state.bounceV += (-state.bounce * 120 - state.bounceV * 14) * dt;
      state.bounce += state.bounceV * dt;
      if (!draw) return;

      // slow float (was logo-float.js)
      if (!REDUCE) {
        const ms = now - state.t0;
        floatWrap.position.y = Math.sin(ms * 0.00028) * 0.11;
        floatWrap.position.x = Math.sin(ms * 0.00028 * 0.7 + 1.3) * 0.05;
        floatWrap.rotation.z = Math.sin(ms * 0.00028 * 0.9 + 0.4) * 0.025;
      }

      fwd.set(0, 0, 1).applyQuaternion(logo.quaternion);
      toCam.copy(camera.position).sub(logo.position).normalize();
      const facing = Math.pow(Math.abs(fwd.dot(toCam)), 3);
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.9);
      const flare = facing * (0.3 + 0.7 * pulse * pulse);
      const fx = -0.55, fy = 0.5, fz = 0.6;
      glow.position.set(fx, fy, fz);
      streak.position.set(fx, fy, fz);
      glow.material.opacity = flare * (REDUCE ? 0.3 : 0.9);
      streak.material.opacity = flare * 0.55;
      ghosts.forEach((g) => { g.sprite.position.set(-fx * g.k, -fy * g.k, 0.2); g.sprite.material.opacity = flare * 0.22; });

      logo.position.set(state.cur.x, state.cur.y, state.cur.z);
      logo.scale.setScalar(state.cur.s * (1 + state.bounce * 0.12));
      logo.rotation.set(state.rot.x, state.cur.rotY + state.rot.y, 0);
      renderer.render(scene, camera);
    }
  });

  loadGLB(glb).then((gltf) => {
    gltf.scene.traverse((o) => { if (o.isMesh) o.material = material; });
    turn.add(gltf.scene);
    scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(gltf.scene);
    box.applyMatrix4(center.matrixWorld.clone().invert());
    center.position.copy(box.getCenter(new Vector3())).negate();
    state.goal = presetFor(state.name);
    state.cur = { ...state.goal };
    state.ready = true;
    loop.wake();
    if (onReady) onReady();
  }).catch((e) => console.error("3D logo could not load", e));

  window.addEventListener("pointermove", (e) => {
    state.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    state.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    state.lastMove = performance.now() / 1000;
    if (!state.paused) loop.wake();
  }, { passive: true });

  const ray = new Raycaster(), ndc = new Vector2();
  window.addEventListener("pointerdown", (e) => {
    if (!state.ready || state.paused) return;
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.intersectObject(logo, true).length) { state.bounceV += 6; loop.wake(); }
  });
  window.addEventListener("resize", resize);
  resize();
  setTheme(theme);

  return {
    setPreset(name) { state.name = PRESETS[name] ? name : "home"; state.goal = presetFor(state.name); loop.wake(); },
    setTheme,
    setPaused(p) { if (state.paused === p) return; state.paused = p; loop.wake(); }
  };
}

/* ---------- small 3D objects in boxes (pencil, play button) ---------- */
function objectStage(el, { cameraZ = 5.4, fov = 30, exposure = 1.1 } = {}) {
  let renderer;
  try { renderer = makeRenderer(); } catch (e) { return null; }
  const ac = new AbortController();
  renderer.toneMappingExposure = exposure;
  el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");
  const scene = new Scene();
  scene.environment = roomEnv(renderer);
  scene.add(new HemisphereLight(0xffffff, 0x6b5a70, 0.9));
  const key = new DirectionalLight(0xffffff, 1.5);
  key.position.set(3, 5, 6);
  scene.add(key);
  const camera = new PerspectiveCamera(fov, 1, 0.1, 100);
  camera.position.set(0, 0, cameraZ);
  function resize() {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize, { signal: ac.signal });
  resize();
  function dispose() {
    ac.abort();
    scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((m) => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }); } });
    if (scene.environment) scene.environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  return { renderer, scene, camera, resize, signal: ac.signal, dispose };
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// Long axis of the pencil (same method as before)
function longAxis(model) {
  const pts = [];
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    const v = new Vector3();
    for (let i = 0; i < pos.count; i += 2) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone());
  });
  const mean = new Vector3();
  pts.forEach((q) => mean.add(q));
  mean.divideScalar(Math.max(pts.length, 1));
  const c = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  pts.forEach((q) => {
    const d = [q.x - mean.x, q.y - mean.y, q.z - mean.z];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) c[r][k] += d[r] * d[k];
  });
  let a = [1, 1, 1];
  for (let it = 0; it < 60; it++) {
    const b = [0, 0, 0];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) b[r] += c[r][k] * a[k];
    const n = Math.hypot(b[0], b[1], b[2]) || 1;
    a = [b[0] / n, b[1] / n, b[2] / n];
  }
  return new Vector3(a[0], a[1], a[2]);
}

function visibility(el, onChange) {
  if (!("IntersectionObserver" in window)) { onChange(true); return { disconnect() {} }; }
  const io = new IntersectionObserver((entries) => onChange(entries[0].isIntersecting), { rootMargin: "80px" });
  io.observe(el);
  return io;
}

export function mountPencil(el, { glb } = {}) {
  const stage = objectStage(el, { cameraZ: 5.4, fov: 30, exposure: 1.1 });
  if (!stage) return null;
  const { renderer, scene, camera, signal } = stage;
  const pivot = new Group();
  scene.add(pivot);
  let spin = null, ready = false, visible = false, hovered = false, zoom = 0, lastMove = -10;
  const target = { yaw: 0, pitch: 0 }, cur = { yaw: 0, pitch: 0 };
  const REST_Z = 5.4, ZOOM_Z = 4.0, t0 = performance.now();

  el.addEventListener("pointerenter", () => { hovered = true; loop.wake(); }, { signal });
  el.addEventListener("pointerleave", () => { hovered = false; loop.wake(); }, { signal });
  window.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(r.width, 1);
    const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(r.height, 1);
    if (hovered) { target.yaw = -1.57 + clamp(dx * 0.3, -0.15, 0.15); target.pitch = clamp(-dy * 0.15, -0.1, 0.1); }
    else { target.yaw = clamp(dx * 1.6, -1.4, 1.4); target.pitch = clamp(-dy * 0.3, -0.25, 0.25); }
    lastMove = performance.now();
    if (visible) loop.wake();
  }, { passive: true, signal });

  const loop = frameLoop({
    mode(now) {
      if (!ready || !visible) return "off";
      const settling = Math.abs(target.yaw - cur.yaw) + Math.abs(target.pitch - cur.pitch) > 0.003 || Math.abs((hovered ? 1 : 0) - zoom) > 0.003;
      if (now - lastMove < 1200 || settling) return "active";
      return REDUCE ? "off" : "idle";
    },
    update(dt, now, draw) {
      const t = (now - t0) / 1000;
      const iy = REDUCE ? 0 : Math.sin(t * 0.8) * 0.05;
      const ip = REDUCE ? 0 : Math.sin(t * 0.6) * 0.03;
      const f = 1 - Math.pow(0.9, dt * 60);
      cur.yaw += (target.yaw + iy - cur.yaw) * f;
      cur.pitch += (target.pitch + ip - cur.pitch) * f;
      zoom += ((hovered ? 1 : 0) - zoom) * (1 - Math.pow(0.92, dt * 60));
      if (!draw) return;
      camera.position.z = REST_Z + (ZOOM_Z - REST_Z) * zoom;
      pivot.rotation.set(cur.pitch, 0, 0);
      if (spin) spin.rotation.y = cur.yaw + iy;
      renderer.render(scene, camera);
    }
  });

  loadGLB(glb).then((gltf) => {
    const model = gltf.scene;
    const box = new Box3().setFromObject(model);
    const size = box.getSize(new Vector3());
    model.position.sub(box.getCenter(new Vector3()));
    pivot.scale.setScalar(1.5 / Math.max(size.x, size.y, size.z));
    const axis = longAxis(model);
    const theta = Math.atan2(axis.x, axis.y);
    const phi = Math.atan2(-axis.z, Math.hypot(axis.x, axis.y));
    let parent = pivot;
    [["z", -theta], ["x", -phi], ["y", 0], ["x", phi], ["z", theta]].forEach(([ax, ang]) => {
      const g = new Group();
      g.rotation[ax] = ang;
      parent.add(g);
      parent = g;
      if (ax === "y") spin = g;
    });
    parent.add(model);
    if (signal.aborted) return;
    ready = true;
    el.classList.add("is-ready");
    loop.wake();
  }).catch((e) => console.error("3D pencil could not load", e));

  const io = visibility(el, (v) => { visible = v; if (v) loop.wake(); });
  return { dispose() { loop.stop(); io.disconnect(); stage.dispose(); el.classList.remove("is-ready"); } };
}

/* A glossy 3D play button, built in code (no file to download) */
export function mountPlay(el, { theme = "light" } = {}) {
  const stage = objectStage(el, { cameraZ: 6.2, fov: 30, exposure: 1.05 });
  if (!stage) return null;
  const { renderer, scene, camera, signal } = stage;
  const purple = new PointLight(0xb14bd0, 30, 20, 1.6);
  purple.position.set(-3, 2, 3);
  const gold = new PointLight(0xffb400, 22, 20, 1.6);
  gold.position.set(3, -2, 3);
  scene.add(purple, gold);

  // Disc with rounded edges (a profile turned around the axis)
  const R = 1.25, H = 0.34, r = 0.17, pts = [];
  pts.push(new Vector2(0, -H / 2));
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI; pts.push(new Vector2(R - r + Math.cos(a) * r, Math.sin(a) * (H / 2))); }
  pts.push(new Vector2(0, H / 2));
  const disc = new Mesh(new LatheGeometry(pts, 72), new MeshPhysicalMaterial({
    color: new Color(0.085, 0.007, 0.13), roughness: 0.15, clearcoat: 0.9, clearcoatRoughness: 0.05, envMapIntensity: 0.55
  }));
  disc.rotation.x = Math.PI / 2;

  // Rounded triangle
  const tri = new Shape();
  const s = 0.5, rr = 0.09;
  const P = [[-s * 0.75, s], [s, 0], [-s * 0.75, -s]];
  for (let i = 0; i < 3; i++) {
    const p = P[i], n = P[(i + 1) % 3], pr = P[(i + 2) % 3];
    const toPrev = new Vector2(pr[0] - p[0], pr[1] - p[1]).normalize().multiplyScalar(rr);
    const toNext = new Vector2(n[0] - p[0], n[1] - p[1]).normalize().multiplyScalar(rr);
    if (i === 0) tri.moveTo(p[0] + toPrev.x, p[1] + toPrev.y); else tri.lineTo(p[0] + toPrev.x, p[1] + toPrev.y);
    tri.quadraticCurveTo(p[0], p[1], p[0] + toNext.x, p[1] + toNext.y);
  }
  tri.closePath();
  const triGeo = new ExtrudeGeometry(tri, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4, curveSegments: 6 });
  triGeo.center();
  const play = new Mesh(triGeo, new MeshPhysicalMaterial({ color: 0xffb400, roughness: 0.2, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.9 }));
  play.position.set(0.08, 0, H / 2 + 0.1);

  const group = new Group();
  group.add(disc, play);
  scene.add(group);

  let visible = false, lastMove = -10, hovered = false, spinTarget = 0, spinA = 0;
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, t0 = performance.now();
  el.addEventListener("pointerenter", () => { hovered = true; spinTarget += Math.PI * 2; loop.wake(); }, { signal });
  el.addEventListener("pointerleave", () => { hovered = false; }, { signal });
  window.addEventListener("pointermove", (e) => {
    const b = el.getBoundingClientRect();
    target.y = clamp(((e.clientX - (b.left + b.width / 2)) / Math.max(b.width, 1)) * 0.5, -0.42, 0.42);
    target.x = clamp(((e.clientY - (b.top + b.height / 2)) / Math.max(b.height, 1)) * 0.4, -0.3, 0.3);
    lastMove = performance.now();
    if (visible) loop.wake();
  }, { passive: true, signal });

  const loop = frameLoop({
    mode(now) {
      if (!visible) return "off";
      if (now - lastMove < 1200 || Math.abs(spinTarget - spinA) > 0.002 || Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.003) return "active";
      return REDUCE ? "off" : "idle";
    },
    update(dt, now, draw) {
      const t = (now - t0) / 1000;
      const f = 1 - Math.pow(0.9, dt * 60);
      cur.x += (target.x - cur.x) * f;
      cur.y += (target.y - cur.y) * f;
      spinA += (spinTarget - spinA) * (1 - Math.exp(-dt * 3.2));
      if (!draw) return;
      const idle = REDUCE ? 0 : 1;
      group.rotation.set(-0.18 + cur.x + Math.sin(t * 0.7) * 0.05 * idle, 0.28 + cur.y + spinA + Math.sin(t * 0.5) * 0.08 * idle, Math.sin(t * 0.6) * 0.03 * idle);
      group.position.y = Math.sin(t * 0.9) * 0.06 * idle;
      renderer.render(scene, camera);
    }
  });
  el.classList.add("is-ready");
  const io = visibility(el, (v) => { visible = v; if (v) loop.wake(); });
  return { dispose() { loop.stop(); io.disconnect(); stage.dispose(); el.classList.remove("is-ready"); } };
}

/* Renders one still image of the logo (used to make the phone and no-WebGL picture) */
export function renderLogoStill(canvas, glb, size = 900) {
  const renderer = makeRenderer(canvas);
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  const scene = new Scene();
  scene.environment = roomEnv(renderer);
  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 9.2);
  const key = new DirectionalLight(0xffffff, 1.3); key.position.set(3, 5, 6);
  const purple = new PointLight(0xb14bd0, 40, 25, 1.6); purple.position.set(-4, 2.5, 4);
  const gold = new PointLight(0xffb400, 30, 25, 1.6); gold.position.set(4, -2.5, 3);
  scene.add(new HemisphereLight(0xffffff, 0x2a0b33, 0.6), key, purple, gold);
  const material = new MeshPhysicalMaterial({ color: new Color(0.075, 0.006, 0.11), roughness: 0.14, clearcoat: 0.7, clearcoatRoughness: 0.06, envMapIntensity: 0.75, sheen: 0.12, sheenColor: new Color(0.55, 0.1, 0.65), sheenRoughness: 0.5 });
  return loadGLB(glb).then((gltf) => {
    gltf.scene.traverse((o) => { if (o.isMesh) o.material = material; });
    const turn = new Group(); turn.rotation.x = Math.PI / 2; turn.add(gltf.scene);
    const center = new Group(); center.add(turn);
    const logo = new Group(); logo.add(center); scene.add(logo);
    scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(gltf.scene);
    box.applyMatrix4(center.matrixWorld.clone().invert());
    center.position.copy(box.getCenter(new Vector3())).negate();
    logo.scale.setScalar(1.55);
    logo.rotation.set(0.1, -0.18, 0);
    renderer.render(scene, camera);
  });
}
