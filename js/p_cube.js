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
function turn(k, L, s, rec = true, pl = false, nc = false) { queue.push({ k, L, s, rec, pl, nc }); }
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
  // 풀이에 없는 돌리기를 하면 찾아 둔 풀이는 버린다
  if (!m.pl && plan.length) { plan = []; planAt = 0; showPlan(); }
  if (m.rec) { const h = hist[hist.length - 1]; if (h && h.k === m.k && h.L === m.L && h.s === -m.s) hist.pop(); else hist.push({ k: m.k, L: m.L, s: m.s }); if (!scrambling && !m.nc) moves++; }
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
// ── 스스로 풀기: 지금 상태를 54칸 글자로 바꿔 풀이기(작업자)에 보낸다 ──
// 칸 순서는 U R F D L B 면, 각 면은 그 면을 바깥에서 볼 때 왼쪽 위부터 (U 는 뒤가 위, D 는 앞이 위)
const COLOR2F = { 0xf4f4f4: "U", 0xd8363a: "R", 0x1fae5a: "F", 0xffd21e: "D", 0xff8a1e: "L", 0x2a6cf0: "B" };
const L3 = [-1, 0, 1], R3 = [1, 0, -1];
const FACELETS = [
  ["U", [0, 1, 0], (i, j) => [L3[j], 1, L3[i]]], ["R", [1, 0, 0], (i, j) => [1, R3[i], R3[j]]], ["F", [0, 0, 1], (i, j) => [L3[j], R3[i], 1]],
  ["D", [0, -1, 0], (i, j) => [L3[j], -1, R3[i]]], ["L", [-1, 0, 0], (i, j) => [-1, R3[i], L3[j]]], ["B", [0, 0, -1], (i, j) => [R3[j], R3[i], -1]],
];
function facelets() {
  const map = new Map(), n = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const c of cubies) { c.g.getWorldQuaternion(q); for (const m of c.g.children) if (m.userData.col) { n.copy(m.userData.n).applyQuaternion(q); map.set(c.p.join() + "|" + [Math.round(n.x), Math.round(n.y), Math.round(n.z)].join(), COLOR2F[m.userData.col]); } }
  let s = ""; for (const [, nv, at] of FACELETS) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += map.get(at(i, j).join() + "|" + nv.join());
  return s;
}
let worker = null, ready = false, reqId = 0, pending = null, plan = [], planAt = 0, sSolver, planEl;
function startWorker() {
  if (worker) return; sSolver("준비하는 중… (처음 한 번, 몇 초)");
  worker = new Worker(new URL("./cube_worker.js", import.meta.url));
  worker.onmessage = (e) => {
    const d = e.data;
    if (d.ready) { ready = true; sSolver(`준비됨 (표 만들기 ${(d.ms / 1000).toFixed(1)}초)`); if (pending) { const p = pending; pending = null; ask(p); } return; }
    if (d.id !== reqId) return; d.all = allOf[d.id];
    if (d.err) { msg("풀이를 찾지 못했습니다: " + d.err); return; }
    const toks = d.sol.trim() ? d.sol.trim().split(/\s+/) : [];
    plan = toks; planAt = 0; showPlan(); sSolver(`풀이 ${toks.length}수 (${d.ms}ms)`);
    if (!toks.length) { msg("이미 맞춰져 있습니다"); return; }
    if (d.all) { solving = true; for (const t of toks) pushTok(t); planAt = toks.length; showPlan(); msg(`${toks.length}수 만에 맞춥니다`); }
    else { pushTok(toks[0]); planAt = 1; showPlan(); msg(`다음 한 수: ${toks[0].replace("'", "′")} (남은 풀이 ${toks.length - 1}수)`); }
  };
  worker.onerror = () => { sSolver("불러오지 못함 (인터넷 연결을 확인하세요)"); };
}
function pushTok(t) { const [k, L, s] = NAMES[t[0]], sg = t[1] === "'" ? -s : s; turn(k, L, sg, true, true); if (t[1] === "2") turn(k, L, sg, true, true, true); }
function ask(all) { reqId++; const id = reqId; if (!ready) { pending = all; msg("풀이기를 준비하는 중입니다…"); return; } allOf[id] = all; worker.postMessage({ id, s: facelets() }); }
const allOf = {};
function solveMe(all) {
  if (anim || queue.length) return; startWorker();
  // 찾아 둔 풀이가 아직 맞으면 그대로 이어 간다
  if (plan.length && planAt < plan.length) {
    if (all) { solving = true; for (let i = planAt; i < plan.length; i++) pushTok(plan[i]); msg(`남은 ${plan.length - planAt}수로 맞춥니다`); planAt = plan.length; }
    else { const t = plan[planAt++]; pushTok(t); msg(`다음 한 수: ${t.replace("'", "′")} (남은 풀이 ${plan.length - planAt}수)`); }
    showPlan(); return;
  }
  ask(all);
}
function showPlan() { planEl.innerHTML = plan.length ? "풀이: " + plan.map((t, i) => `<span style="${i < planAt ? "opacity:.35" : i === planAt ? "color:#ffd98a;font-weight:700" : ""}">${t.replace("'", "′")}</span>`).join(" ") : ""; }
function step() { if (anim || queue.length) return; const h = hist[hist.length - 1]; if (!h) { msg("이미 맞춰져 있습니다"); return; } turn(h.k, h.L, -h.s); }

export default {
  id: "cube", name: "3×3×3 회전 큐브", icon: "🟥", color: "#ff7a5a", short: "여섯 면의 색을 맞추기", how: "면을 끌어 돌리기",
  info: `작은 정육면체 26개로 된 <b>회전 큐브</b>는 놓일 수 있는 상태가 <b>43,252,003,274,489,856,000가지</b>(약 4.3 × 10¹⁹)입니다. 돌리기는 차례를 바꾸면 결과가 달라지고(R 다음 U ≠ U 다음 R), 모든 돌리기는 되돌릴 수 있습니다. 이런 구조를 <b>군</b>이라 합니다. 2010년에 어떤 상태든 <b>20번 이하</b>로 맞출 수 있다는 것이 컴퓨터로 증명되었습니다('신의 수' 20). 이 방의 스스로 풀기는 1992년 코시엠바가 만든 <b>두 단계 알고리즘</b>을 씁니다. 먼저 큐브를 '위·아래 면 돌리기와 나머지 면 두 번 돌리기만으로 풀 수 있는 모양'으로 만들고, 그다음 그 돌리기들만으로 마저 맞춥니다.`,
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
    ui.button("💡 다음 한 수", () => solveMe(false), true); ui.button("🤖 스스로 풀기", () => solveMe(true));
    sSolver = ui.stat("풀이기"); sSolver("누르면 준비합니다");
    planEl = ui.note("");
    ui.button("↶ 한 번 되돌리기", step); ui.button("끝까지 되돌리기", solveAll);
    ui.note("<b>스스로 풀기</b>는 지금 큐브의 54칸 색을 읽어 <b>코시엠바의 두 단계 알고리즘</b>으로 풀이를 찾습니다. 섞은 과정을 모르고도 보통 20수 남짓으로 맞춥니다. 되돌리기는 돌린 것을 거꾸로 따라갑니다.");
    ui.note("버튼 글자: U 위 · D 아래 · R 오른쪽 · L 왼쪽 · F 앞 · B 뒤, ′ 는 반대 방향, 2 는 두 번. 키보드로도 됩니다(Shift = 반대).");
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
  enter() { startWorker(); },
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
  test: { facelets, solveMe, turn, get busy2() { return !!anim || queue.length > 0; }, get plan() { return plan; }, get ready() { return ready; }, get done() { return done; }, get busy() { return !!anim || queue.length > 0; }, get hist() { return hist.length; }, scramble, solveAll, face: (x, y, z) => toScreen(new THREE.Vector3(x, y, z).add(C0)) },
};
