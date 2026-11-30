/* Dapur 3D — Labs (flag kitchen3d). Geometri fiktif; status hanya dari data demo 2D.
   Dimuat lazy dari app.js, jadi 0 KB di perangkat yang tidak membuka 3D.
   Pola yang dipakai (bukan rewrite): OrbitControls + Raycaster dari three.js
   contoh resmi. Atribusi di WORKLOG-dapur-3d-bedah.md § Sumber GitHub. */
import * as THREE from "./assets/vendor/three.module.js";
import { OrbitControls } from "./assets/vendor/OrbitControls.js";

const H = 1.4;
const ZONES = [
  { id: "terima",  label: "Penerimaan",  x: -7, z: -4, w: 4, d: 5 },
  { id: "simpan",  label: "Penyimpanan", x: -7, z:  3, w: 4, d: 4 },
  { id: "prep",    label: "Persiapan",   x: -1, z: -4, w: 5, d: 4 },
  { id: "masak",   label: "Masak",       x: -1, z:  2, w: 5, d: 5 },
  { id: "plating", label: "Plating",     x:  6, z: -3, w: 4, d: 4 },
  { id: "kirim",   label: "Pengiriman",  x:  6, z:  3, w: 4, d: 4 }
];
/* DESIGN.md §2.1: ok #34D399, warn #FBBF24, alert #F87171, none/offline #94A3B8 */
const TONE = { none: 0x94a3b8, ok: 0x34d399, pass: 0x34d399, warn: 0xfbbf24, danger: 0xf87171, alert: 0xf87171 };
/* Label bracketed per tone; zona tanpa data tetap abu + "Simulasi · geometri fiktif". */
const TONE_LABEL = { ok: "[OK]", pass: "[OK]", warn: "[WARN]", danger: "[ALERT]", alert: "[ALERT]" };
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function mount(root, opts = {}) {
  const status = opts.status || {};
  const onZone = opts.onZone || (() => {});
  const onClose = opts.onClose || (() => {});

  root.innerHTML = `
    <div class="k3d-bar">
      <span class="chip warn"><svg class="ic"><use href="#info"/></svg>Simulasi · geometri fiktif</span>
      <span class="hint">Seret memutar, klik zona. Hanya Pengiriman yang punya data di demo ini.</span>
      <button class="btn ghost small" data-k3d-close>Tutup</button>
    </div>
    <div class="k3d-stage"><div class="k3d-canvas"></div><div class="k3d-labels"></div></div>
    <ul class="k3d-zones">${ZONES.map(z => `<li><button class="btn ghost small" data-zone="${z.id}">${
      z.label}${status[z.id] ? " · ada data" : ""}</button></li>`).join("")}</ul>`;

  const stage = root.querySelector(".k3d-stage");
  const canvasBox = root.querySelector(".k3d-canvas");
  const labelBox = root.querySelector(".k3d-labels");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.set(16, 14, 18);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  canvasBox.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.8, 0);
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 40;
  controls.maxPolarAngle = 1.45;
  controls.autoRotate = !reduce;
  controls.autoRotateSpeed = 0.5;
  controls.enableDamping = true;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.1);
  sun.position.set(8, 16, 10);
  scene.add(sun);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 16),
    new THREE.MeshLambertMaterial({ color: 0x1e293b }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  scene.add(floor);
  scene.add(new THREE.GridHelper(22, 11, 0x334155, 0x1e293b));

  const zoneMeshes = [];
  const labels = [];
  for (const z of ZONES) {
    const geo = new THREE.BoxGeometry(z.w, H, z.d);
    const st = status[z.id];
    const toneKey = st && st.tone ? String(st.tone).toLowerCase() : "none";
    const toneHex = TONE[toneKey] || TONE.none;
    /* Zona tanpa data (tone none) tidak boleh diberi tag bracketed: tanpa status
       berarti tanpa kesimpulan. Hanya tone ok/warn/alert yang punya tag.
       TONE_LABEL tidak punya kunci "none", jadi undefined (bukan "[WARN]"). */
    const tag = toneKey === "none" ? null : (TONE_LABEL[toneKey] || null);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
      color: toneHex
    }));
    mesh.position.set(z.x, H / 2, z.z);
    mesh.userData.zone = z;
    scene.add(mesh);
    scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.45 }))
      .translateX(z.x).translateY(H / 2).translateZ(z.z));
    zoneMeshes.push(mesh);

    const el = document.createElement("span");
    el.className = "k3d-label";
    el.dataset.tone = toneKey;
    el.textContent = tag ? `${z.label} ${tag}` : z.label;
    labelBox.appendChild(el);
    labels.push({ el, at: new THREE.Vector3(z.x, H + 0.7, z.z) });
  }

  const resize = () => {
    const w = stage.clientWidth || 640;
    const h = stage.clientHeight || 420;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let down = null;
  renderer.domElement.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener("pointerup", e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    down = null;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(zoneMeshes, false)[0];
    if (hit) onZone(hit.object.userData.zone);
  });

  const pick = id => {
    const z = ZONES.find(zone => zone.id === id);
    if (z) onZone(z);
  };
  root.querySelectorAll("[data-zone]").forEach(b =>
    b.addEventListener("click", () => pick(b.dataset.zone)));
  root.querySelector("[data-k3d-close]").addEventListener("click", onClose);

  const v = new THREE.Vector3();
  const loop = () => {
    controls.update();
    for (const l of labels) {
      v.copy(l.at).project(camera);
      const hidden = v.z > 1;
      l.el.style.visibility = hidden ? "hidden" : "visible";
      if (!hidden) {
        l.el.style.left = `${(v.x * 0.5 + 0.5) * stage.clientWidth}px`;
        l.el.style.top = `${(-v.y * 0.5 + 0.5) * stage.clientHeight}px`;
      }
    }
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(loop);

  return function close() {
    renderer.setAnimationLoop(null);
    ro.disconnect();
    controls.dispose();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
    root.innerHTML = "";
  };
}
