// 3×3×3 회전 큐브: 면을 끌어 한 층씩 돌린다
import { THREE, std, ui, hit, toScreen, toast, camera } from "./core.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const CY = 1.7, C0 = new THREE.Vector3(0, CY, 0);
const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
// 면 색: +x 빨강, −x 주황, +y 흰색, −y 노랑, +z 초록, −z 파랑
const FACE = [[0, 1, 0xd8363a], [0, -1, 0xff8a1e], [1, 1, 0xf4f4f4], [1, -1, 0xffd21e], [2, 1, 0x1fae5a], [2, -1, 0x2a6cf0]];
const NAMES = { U: [1, 1, -1], D: [1, -1, 1], R: [0, 1, -1], L: [0, -1, 1], F: [2, 1, -1], B: [2, -1, 1] };
let G, cubies = [], bodies = [], pivot, anim = null, queue = [], hist = [], moves = 0, done = true, drag = null, solving = false, scrambling = false;
let sMoves, sState, msg;
function build() {
  for (const c of cubies) G.remove(c.g); cubies = []; bodies = [];
  const body = new RoundedBoxGeometry(0.96, 0.96, 0.96, 3, 0.1), bm = std(0x121318, { roughness: 0.5 }), st = new RoundedBoxGeometry(0.8, 0.8, 0.04, 2, 0.02);
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (!x && !y && !z) continue;
    const g = new THREE.Group(), p = [x, y, z], b = new THREE.Mesh(body, bm); b.castShadow = true; g.add(b);
    for (const [k, s, col] of FACE) if (p[k] === s) {
      const m = new THREE.Mesh(st, std(col, { roughness: 0.28 })); const n = AX[k].clone().multiplyScalar(s);
      m.position.copy(n).multiplyScalar(0.49); m.lookAt(n.clone().multiplyScalar(2)); m.userData.n = n; m.userData.col = col; g.add(m);
    }
    g.position.set(x, y, z).add(C0); G.add(g); const c = { g, p: [x, y, z] }; b.userData.c = c; cubies.push(c); bodies.push(b);
  }
  hist = []; moves = 0; done = true; queue = []; anim = null;
}
// 한 층 돌리기: 축 k, 층 L(−1·0·1), s = +1 이면 +축 둘레로 +90°
function turn(k, L, s, rec = true) { queue.push({ k, L, s, rec }); }
function startTurn(m) {
  pivot.rotation.set(0, 0, 0); pivot.position.copy(C0); pivot.updateMatrixWorld();
  m.layer = cubies.filter((c) => c.p[m.k] === m.L); for (const c of m.layer) pivot.attach(c.g);
  m.t = 0; anim = m;
}
function endTurn(m) {
  pivot.rotation.set(0, 0, 0); pivot.rotation[["x", "y", "z"][m.k]] = (m.s * Math.PI) / 2; pivot.updateMatrixWorld();
  for (const c of m.layer) { G.attach(c.g); const v = c.g.position.clone().sub(C0); c.p = [Math.round(v.x), Math.round(v.y), Math.round(v.z)]; c.g.position.set(...c.p).add(C0);
    const M = new THREE.Matrix4().makeRotationFromQuaternion(c.g.quaternion); M.elements.forEach((v, i) => { M.elements[i] = Math.round(v); }); c.g.quaternion.setFromRotationMatrix(M); }
  pivot.rotation.set(0, 0, 0);
  if (m.rec) { const h = hist[hist.length - 1]; if (h && h.k === m.k && h.L === m.L && h.s === -m.s) hist.pop(); else hist.push({ k: m.k, L: m.L, s: m.s }); if (!scrambling) moves++; }
  anim = null; check();
}
function check() {
  const faces = {}; const n = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const c of cubies) { c.g.getWorldQuaternion(q); for (const m of c.g.children) if (m.userData.col) { n.copy(m.userData.n).applyQuaternion(q); const k = [Math.round(n.x), Math.round(n.y), Math.round(n.z)].join(); (faces[k] ||= new Set()).add(m.userData.col); } }
  const ok = Object.values(faces).every((s) => s.size === 1);
  sMoves(`${moves}번`); sState(ok ? "맞춰짐" : `되돌리면 ${hist.length}번`);
  if (ok && !done && !scrambling && !queue.length) { done = true; solving = false; msg(moves ? `완성! ${moves}번 돌려 맞췄습니다` : "맞춰져 있습니다"); if (moves) toast("🎉 큐브 완성!"); }
  if (!ok) done = false;
}
function scramble() {
  if (anim || queue.length) return; scrambling = true; solving = false; let last = -1;
  for (let i = 0; i < 22; i++) { let k; do { k = Math.floor(Math.random() * 3); } while (k === last); last = k; turn(k, [-1, 1][Math.floor(Math.random() * 2)], Math.random() < 0.5 ? 1 : -1); }
  queue.push({ end: true }); msg("섞는 중…");
}
function solveAll() { if (anim || queue.length) return; if (!hist.length) { msg("이미 맞춰져 있습니다"); return; } solving = true; for (let i = hist.length - 1; i >= 0; i--) { const h = hist[i]; queue.push({ k: h.k, L: h.L, s: -h.s, rec: true }); } msg("지금까지 돌린 것을 거꾸로 되돌립니다"); }
function step() { if (anim || queue.length) return; const h = hist[hist.length - 1]; if (!h) { msg("이미 맞춰져 있습니다"); return; } turn(h.k, h.L, -h.s); }

export default {
  id: "cube", name: "3×3×3 회전 큐브", icon: "🟥", color: "#ff7a5a", short: "여섯 면의 색을 맞추기", how: "면을 끌어 돌리기",
  info: `작은 정육면체 26개로 된 <b>회전 큐브</b>는 놓일 수 있는 상태가 <b>43,252,003,274,489,856,000가지</b>(약 4.3 × 10¹⁹)입니다. 돌리기는 차례를 바꾸면 결과가 달라지고(R 다음 U ≠ U 다음 R), 모든 돌리기는 되돌릴 수 있습니다. 이런 구조를 <b>군</b>이라 합니다. 2010년에 어떤 상태든 <b>20번 이하</b>로 맞출 수 있다는 것이 컴퓨터로 증명되었습니다('신의 수' 20).`,
  cam: [[5.2, 6.4, 7.4], [0, CY, 0]],
  init(g) {
    G = g; pivot = new THREE.Group(); G.add(pivot);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 0.16, 48), std(0x2a2c36, { metalness: 0.5, roughness: 0.4 })); stand.position.y = 0.08; stand.receiveShadow = true; G.add(stand);
    build();
    ui.note("큐브의 면을 <b>누르고 끌면</b> 끈 방향으로 그 층이 돕니다. 큐브 밖을 끌면 화면이 돌아갑니다.");
    ui.button("🔀 섞기", scramble, true); ui.button("처음 모양", () => { if (!anim && !queue.length) { build(); check(); msg("맞춰진 모양입니다"); } });
    for (const f of ["U", "D", "R", "L", "F", "B"]) ui.button(f, () => { const [k, L, s] = NAMES[f]; turn(k, L, s); });
    ui.br(); for (const f of ["U", "D", "R", "L", "F", "B"]) ui.button(f + "′", () => { const [k, L, s] = NAMES[f]; turn(k, L, -s); });
    sMoves = ui.stat("돌린 횟수"); sState = ui.stat("상태");
    msg = ui.msg();
    ui.button("💡 한 번 되돌리기", step); ui.button("끝까지 되돌리기", solveAll);
    ui.note("버튼 글자: U 위 · D 아래 · R 오른쪽 · L 왼쪽 · F 앞 · B 뒤, ′ 는 반대 방향. 키보드로도 됩니다(Shift = 반대). 되돌리기는 섞은 것과 돌린 것을 거꾸로 따라갑니다.");
    check(); msg("섞기를 눌러 시작하세요");
  },
  frame(dt) {
    if (!anim && queue.length) { const m = queue.shift(); if (m.end) { scrambling = false; moves = 0; check(); msg("섞었습니다. 면을 끌어 돌려 보세요"); } else startTurn(m); }
    if (!anim) return;
    anim.t = Math.min(1, anim.t + dt * (scrambling ? 9 : solving ? 5 : 4.2));
    const e = anim.t < 0.5 ? 2 * anim.t * anim.t : 1 - (-2 * anim.t + 2) ** 2 / 2;
    pivot.rotation.set(0, 0, 0); pivot.rotation[["x", "y", "z"][anim.k]] = (anim.s * Math.PI / 2) * e;
    if (anim.t >= 1) endTurn(anim);
  },
  hover(e) { return hit(e, bodies) ? "grab" : ""; },
  down(e) {
    if (anim || queue.length) return false;
    const h = hit(e, bodies); if (!h) return false;
    const v = h.point.clone().sub(C0), a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)], k = a.indexOf(Math.max(...a));
    const n = AX[k].clone().multiplyScalar(Math.sign(v.getComponent(k)));
    drag = { c: h.object.userData.c, n, x: e.clientX, y: e.clientY, pt: h.point.clone(), did: false }; return true;
  },
  move(e) {
    if (!drag || drag.did) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) < 14) return;
    // 면 위의 두 방향 가운데 화면에서 끈 쪽과 가장 비슷한 방향 t
    const s0 = toScreen(drag.pt); let best = null;
    for (const t of AX) { if (Math.abs(t.dot(drag.n)) > 0.5) continue; const s1 = toScreen(drag.pt.clone().add(t)), px = s1.x - s0.x, py = s1.y - s0.y, L = Math.hypot(px, py) || 1, d = (px * dx + py * dy) / L;
      if (!best || Math.abs(d) > Math.abs(best.d)) best = { t, d }; }
    const A = new THREE.Vector3().crossVectors(drag.n, best.t.clone().multiplyScalar(Math.sign(best.d)));
    const k = [Math.abs(A.x), Math.abs(A.y), Math.abs(A.z)].findIndex((v) => v > 0.5);
    drag.did = true; solving = false; turn(k, drag.c.p[k], Math.sign(A.getComponent(k)));
  },
  up() { drag = null; },
  key(e) { const f = e.key.toUpperCase(); if (!NAMES[f]) return false; const [k, L, s] = NAMES[f]; turn(k, L, e.shiftKey ? -s : s); return true; },
  test: { get done() { return done; }, get busy() { return !!anim || queue.length > 0; }, get hist() { return hist.length; }, scramble, solveAll, face: (x, y, z) => toScreen(new THREE.Vector3(x, y, z).add(C0)) },
};
