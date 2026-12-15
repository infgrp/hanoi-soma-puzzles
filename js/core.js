// 공용 틀: 장면 · 조명 · 카메라 · 조절판 · 마우스 도우미
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
export { THREE };

export const canvas = document.getElementById("c");
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
export const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c13);
export const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.05, 400);
export const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = 0.08;
scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2b2a33, 1.15));
const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(6, 12, 9); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 }); sun.shadow.bias = -0.0004;
scene.add(sun); scene.add(sun.target);
const fill = new THREE.PointLight(0xffc98a, 30, 60, 1.6); fill.position.set(-8, 6, -6); scene.add(fill);

export const GOLD = 0xffd98a;
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.15, ...o });
{
  const f = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), std(0x15161d, { roughness: 0.9 }));
  f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f);
  const g = new THREE.GridHelper(60, 60, 0x5a4c36, 0x24252f); g.position.y = 0.002; scene.add(g);
}
export function textSprite(text, color = "#eef0f8", h = 0.5) {
  const cv = document.createElement("canvas"), g = cv.getContext("2d"), F = '700 64px "Noto Sans KR", sans-serif';
  g.font = F; cv.width = Math.ceil(g.measureText(text).width) + 24; cv.height = 84;
  g.font = F; g.fillStyle = color; g.textBaseline = "middle"; g.textAlign = "center"; g.fillText(text, cv.width / 2, 44);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(h * cv.width / cv.height, h, 1); return s;
}
// 글자를 그린 정사각 텍스처 (타일 윗면용)
export function labelTex(text, bg, fg = "#17140a", size = 256, font = "800 150px 'Noto Sans KR', sans-serif") {
  const cv = document.createElement("canvas"); cv.width = cv.height = size; const g = cv.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, size, size); g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, size / 2, size / 2 + size * 0.04);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// 마우스 광선
export const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
export function setRay(e) { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return ray; }
export function hit(e, objs) { setRay(e); return ray.intersectObjects(objs, false)[0] || null; }
const tmpPlane = new THREE.Plane();
// 높이 y 인 수평면과 만나는 점
export function floorHit(e, y = 0) { setRay(e); tmpPlane.set(new THREE.Vector3(0, 1, 0), -y); const p = new THREE.Vector3(); return ray.ray.intersectPlane(tmpPlane, p) ? p : null; }
export function planeHit(e, plane) { setRay(e); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null; }
export function toScreen(v) { const p = v.clone().project(camera), r = canvas.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; }

// 조절판: ui.root 안에 차례로 붙인다
export const panel = document.getElementById("panel");
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
let btnRow = null;
export const ui = {
  root: panel,
  head(t) { btnRow = null; ui.root.appendChild(el("h2", "", t)); },
  slider(label, min, max, step, val, fmt, fn) {
    btnRow = null; const r = el("div", "row"), lb = el("label", "", `<span>${label}</span><b></b>`), inp = el("input");
    Object.assign(inp, { type: "range", min, max, step, value: val }); r.append(lb, inp); ui.root.appendChild(r);
    const show = () => { lb.lastChild.textContent = fmt(+inp.value); };
    inp.addEventListener("input", () => { show(); fn(+inp.value); }); show();
    return { get: () => +inp.value, set(v, fire = false) { inp.value = v; show(); if (fire) fn(+inp.value); }, row: r };
  },
  select(label, opts, val, fn) {
    btnRow = null; const r = el("div", "row"), s = el("select");
    r.appendChild(el("label", "", `<span>${label}</span>`));
    for (const [v, t] of opts) { const o = el("option", "", t); o.value = v; s.appendChild(o); }
    s.value = val; s.addEventListener("change", () => fn(s.value)); r.appendChild(s); ui.root.appendChild(r);
    return { get: () => s.value, set(v) { s.value = v; } };
  },
  button(label, fn, pri = false) {
    if (!btnRow) { btnRow = el("div", "btns"); ui.root.appendChild(btnRow); }
    const b = el("button", "b" + (pri ? " pri" : ""), label); b.addEventListener("click", () => fn(b)); btnRow.appendChild(b); return b;
  },
  br() { btnRow = null; },
  stat(label) { btnRow = null; const s = el("div", "stat", `<span>${label}</span><b>–</b>`); ui.root.appendChild(s); return (t) => { s.lastChild.textContent = t; }; },
  note(html) { btnRow = null; const n = el("p", "note", html); ui.root.appendChild(n); return n; },
  // 굵은 금색 알림 한 줄
  msg() { const n = ui.note(""); return (t) => { n.innerHTML = "<b>" + t + "</b>"; }; },
};

// 완성 축하: 화면 가운데 잠깐 뜨는 글
const toastEl = document.getElementById("toast");
let toastT = 0;
export function toastOff() { clearTimeout(toastT); toastEl.classList.remove("on"); }
export function toast(t) { toastEl.textContent = t; toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 2600); }

export const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const damp = (dt, k = 10) => 1 - Math.exp(-dt * k);
