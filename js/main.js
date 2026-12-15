// 퍼즐 방: 메뉴 · 퍼즐 전환 · 마우스 나눠 주기 · 그리기 고리
import { THREE, canvas, renderer, scene, camera, controls, panel, ui, toastOff } from "./core.js";
import hanoi from "./p_hanoi.js";
import soma from "./p_soma.js";
import tangram from "./p_tangram.js";
import fifteen from "./p_fifteen.js";
import pento from "./p_pento.js";
import lights from "./p_lights.js";
import queens from "./p_queens.js";
import cube from "./p_cube.js";

const PUZ = [hanoi, soma, tangram, fifteen, pento, lights, queens, cube];
let cur = null;

// ── 조절판 머리: 퍼즐 고르기 ──
const top = document.createElement("div"); panel.appendChild(top); ui.root = top;
ui.head("퍼즐 고르기");
const pick = ui.select("퍼즐", PUZ.map((p) => [p.id, `${p.icon} ${p.name}`]), "", (v) => open(v));
ui.button("☰ 퍼즐 목록", () => showMenu(true));

// ── 메뉴 카드 ──
const menu = document.getElementById("menu"), cards = document.getElementById("cards");
for (const p of PUZ) {
  const c = document.createElement("button"); c.className = "pcard"; c.style.setProperty("--c", p.color);
  c.innerHTML = `<span class="ic">${p.icon}</span><b>${p.name}</b><span>${p.short}</span><i>${p.how}</i>`;
  c.onclick = () => open(p.id); cards.appendChild(c);
}
function showMenu(on) { menu.classList.toggle("on", on); document.body.classList.toggle("menuOn", on); }
document.getElementById("menuClose").onclick = () => { if (cur) showMenu(false); };

// ── 정보 카드 ──
const infoEl = document.getElementById("info"), infoT = infoEl.querySelector("h3 span"), infoB = infoEl.querySelector("div");
infoEl.querySelector("h3").onclick = () => infoEl.classList.toggle("min");
if (innerWidth < 760) { infoEl.classList.add("min"); panel.classList.add("min"); }

function open(id) {
  const p = PUZ.find((q) => q.id === id); if (!p) return;
  if (cur && cur !== p) { cur.leave?.(); cur.group.visible = false; cur.sec.style.display = "none"; }
  if (!p.group) { p.group = new THREE.Group(); scene.add(p.group); p.sec = document.createElement("div"); panel.appendChild(p.sec); ui.root = p.sec; ui.head(`${p.icon} ${p.name}`); p.init(p.group); }
  toastOff(); cur = p; p.group.visible = true; p.sec.style.display = ""; pick.set(id);
  infoT.textContent = `ⓘ ${p.name} 속의 수학`; infoB.innerHTML = p.info;
  camera.position.set(...p.cam[0]); controls.target.set(...p.cam[1]); refit(true); viewShift();
  controls.enabled = true; drag = false; canvas.style.cursor = "";
  p.enter?.(); showMenu(false);
  history.replaceState(null, "", "#" + id);
}

// ── 화면 크기 ──
let fitK = 1;
function refit(fresh) {
  if (fresh) fitK = 1;
  const k = Math.max(1, Math.min(2.3, 0.95 / camera.aspect)), d = camera.position.clone().sub(controls.target).multiplyScalar(k / fitK);
  camera.position.copy(controls.target).add(d); fitK = k;
}
function viewShift() {
  const o = innerWidth < 760 && !panel.classList.contains("min");
  if (o) camera.setViewOffset(innerWidth, innerHeight, 0, Math.round(panel.offsetHeight * 0.42), innerWidth, innerHeight); else camera.clearViewOffset();
}
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); refit(); viewShift(); });
document.getElementById("panelBtn").onclick = () => { panel.classList.toggle("min"); viewShift(); };

// ── 마우스: 퍼즐이 잡겠다고 하면(down → true) 화면 돌리기를 멈춘다 ──
let drag = false, dn = null;
canvas.addEventListener("pointerdown", (e) => {
  dn = [e.clientX, e.clientY]; if (!cur || e.button !== 0) return;
  if (cur.down?.(e)) { drag = true; controls.enabled = false; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} }
}, { capture: true });
canvas.addEventListener("pointermove", (e) => {
  if (!cur) return;
  if (drag) { cur.move?.(e); return; }
  if (e.buttons) return; const c = cur.hover?.(e); canvas.style.cursor = c || "";
});
const moved = (e) => dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 7;
canvas.addEventListener("pointerup", (e) => {
  if (!cur) return;
  if (drag) { drag = false; controls.enabled = true; cur.up?.(e, moved(e)); }
  else if (e.button === 0 && !moved(e)) cur.click?.(e);
  dn = null;
});
canvas.addEventListener("pointercancel", (e) => { if (drag) { drag = false; controls.enabled = true; cur.up?.(e, false); } });
canvas.addEventListener("wheel", (e) => { if (drag && cur.wheel?.(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
canvas.addEventListener("dblclick", (e) => cur?.dbl?.(e));
canvas.addEventListener("contextmenu", (e) => { if (drag) e.preventDefault(); });
addEventListener("keydown", (e) => {
  if (!cur || menu.classList.contains("on") || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  if (cur.key?.(e)) e.preventDefault();
});

// ── 그리기 고리 ──
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  if (cur) cur.frame?.(dt, t);
  controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop);
}
const start = PUZ.find((p) => "#" + p.id === location.hash);
if (start) open(start.id); else { open("soma"); showMenu(true); }
window.__lab = { open, PUZ, get cur() { return cur; }, showMenu };
loop();
