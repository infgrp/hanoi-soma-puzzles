// 펜토미노: 열두 조각으로 직사각형 판을 빈틈없이 채운다
import { THREE, std, ui, hit, floorHit, toScreen, textSprite, toast, toastOff, camera, controls, shuffle } from "./core.js";

const PCS = [
  ["F", 0xff8f8f, [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]]], ["I", 0x8fd0ff, [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]],
  ["L", 0xffd98a, [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]]], ["N", 0x8be8b0, [[1, 0], [1, 1], [0, 2], [1, 2], [0, 3]]],
  ["P", 0xc9b0ff, [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]]], ["T", 0xff9f7a, [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]]],
  ["U", 0x7fe0e0, [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]]], ["V", 0xf0a0e0, [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]]],
  ["W", 0xb8e07f, [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]]], ["X", 0xffb35c, [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]],
  ["Y", 0x9fb0ff, [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]]], ["Z", 0xe8ecff, [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]]],
];
const BOARDS = [["6 × 10", 10, 6, []], ["5 × 12", 12, 5, []], ["4 × 15", 15, 4, []], ["3 × 20", 20, 3, []], ["8 × 8 (가운데 2 × 2 구멍)", 8, 8, [[3, 3], [4, 3], [3, 4], [4, 4]]],
  ["8 × 8 (네 귀퉁이 구멍)", 8, 8, [[0, 0], [7, 0], [0, 7], [7, 7]]], ["8 × 8 (변마다 한 칸 구멍)", 8, 8, [[3, 0], [4, 7], [0, 4], [7, 3]]],
  ["8 × 8 (대각선 네 구멍)", 8, 8, [[2, 2], [5, 2], [2, 5], [5, 5]]], ["7 × 9 (가운데 세 칸 구멍)", 9, 7, [[4, 2], [4, 3], [4, 4]]],
  ["5 × 6 판 두 개", 11, 6, [0, 1, 2, 3, 4, 5].map((y) => [5, y])]];
// 서로 다른 풀이 수 (판을 돌리거나 뒤집어 같은 것은 하나로). 5번부터는 모든 풀이를 컴퓨터로 세어 판의 대칭 수로 나눈 값
const SOLS = { 0: 2339, 1: 1010, 2: 368, 3: 2, 4: 65, 5: 2170, 6: 64, 7: 21, 8: 360, 9: 16 };
let G, bi = 0, BW, BH, holes, onBoard, parts = [], meshes = [], sel = null, hov = null, drag = null, moves = 0, done = false, boardObj = null, queue = 0, qT = 0;
let sSel, sFill, sMoves, msg, sSols, sPlan;
const key = (x, y) => x + "," + y;
const tf = (c, r, f) => { let [x, y] = c; if (f) x = -x; for (let k = 0; k < r; k++) [x, y] = [-y, x]; return [x, y]; };
const cellsOf = (p, st = p) => p.base.map((c) => { const [x, y] = tf(c, st.r, st.f); return [x + st.x, y + st.y]; });
const W = (x, y) => new THREE.Vector3(x - BW / 2 + 0.5, 0, y - BH / 2 + 0.5);
function occOf(skip) { const o = new Map(); for (const q of parts) if (q !== skip) for (const c of cellsOf(q)) o.set(key(...c), q); return o; }
const free = (cells, occ) => cells.every((c) => !occ.has(key(...c)) && !holes.has(key(...c)));
function check() {
  let n = 0; for (const p of parts) for (const c of cellsOf(p)) if (onBoard(c)) n++;
  sFill(`${n} / 60칸`); sMoves(`${moves}번`); sSel(sel ? `${sel.n} 조각` : "없음");
  if (n === 60 && !done) { done = true; queue = 0; msg(`완성! ${BOARDS[bi][0]} 판을 채웠습니다`); toast("🎉 펜토미노 완성!"); }
  if (n < 60) done = false;
}
function home(p, k) {
  const top = k < 6, i = k % 6, gap = Math.max(4.2, (BW + 6) / 6), x = Math.round((i - 2.5) * gap + BW / 2 - 1), y = top ? -5 : BH + 2;
  const occ = occOf(p);
  for (let d = 0; d < 12; d++) for (const [dx, dy] of [[0, 0], [d, 0], [-d, 0], [0, top ? -d : d]]) { const st = { r: p.r, f: p.f, x: x + dx, y: y + dy }; if (free(cellsOf(p, st), occ) && cellsOf(p, st).every((c) => !onBoard(c))) { Object.assign(p, st); return; } }
}
function setBoard(i) {
  toastOff(); bi = i; [, BW, BH] = BOARDS[i]; holes = new Set(BOARDS[i][3].map((c) => key(...c)));
  onBoard = (c) => c[0] >= 0 && c[1] >= 0 && c[0] < BW && c[1] < BH && !holes.has(key(...c));
  if (boardObj) { G.remove(boardObj); boardObj.traverse((m) => m.geometry?.dispose()); }
  boardObj = new THREE.Group();
  const fr = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.4, 0.16, BH + 0.4), std(0x3a2c1c, { roughness: 0.7 })); fr.position.y = -0.06; fr.receiveShadow = true; boardObj.add(fr);
  const cellG = new THREE.PlaneGeometry(0.92, 0.92), cellM = new THREE.MeshStandardMaterial({ color: 0x1d1a14, roughness: 0.9 });
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (onBoard([x, y])) { const m = new THREE.Mesh(cellG, cellM); m.rotation.x = -Math.PI / 2; m.position.copy(W(x, y)).setY(0.025); m.receiveShadow = true; boardObj.add(m); }
  // 구멍 칸: 검게 파고 테두리를 둘러 눈에 띄게
  const holeM = new THREE.MeshBasicMaterial({ color: 0x000000 }), ringM = new THREE.LineBasicMaterial({ color: 0x9a7a3c });
  const ringG = new THREE.BufferGeometry().setFromPoints([[-0.44, -0.44], [0.44, -0.44], [0.44, 0.44], [-0.44, 0.44], [-0.44, -0.44]].map(([a, b]) => new THREE.Vector3(a, 0, b)));
  for (const k of holes) { const [x, y] = k.split(",").map(Number); const m = new THREE.Mesh(cellG, holeM); m.rotation.x = -Math.PI / 2; m.position.copy(W(x, y)).setY(0.03); boardObj.add(m); const r = new THREE.Line(ringG, ringM); r.position.copy(W(x, y)).setY(0.035); boardObj.add(r); }
  G.add(boardObj);
  for (const p of parts) { p.x = 1000 + p.i * 10; p.y = 1000; }
  parts.forEach((p, k) => { p.r = 0; p.f = false; home(p, k); });
  moves = 0; done = false; sel = null; queue = 0; plan = null; if (sPlan) showPlan(); check(); sSols(`${SOLS[i]}가지`);
  msg("조각을 끌어 판을 빈틈없이 채워 보세요");
  const D = Math.max(BW, BH * 1.6); camera.position.set(0, D * 1.45 + 11, D * 0.8 + 10); controls.target.set(0, 0, 0.8);
}
function reject(p, t) { p.shake = 0.35; msg(t); }
function turn(p, dr, flip = false) {
  if (!p) { msg("먼저 조각을 눌러 고르세요"); return; }
  const piv = cellsOf(p)[p.pv], st = { r: (p.r + dr + 4) % 4, f: flip ? !p.f : p.f, x: 0, y: 0 };
  if (flip) st.r = (4 - p.r) % 4;
  const c0 = tf(p.base[p.pv], st.r, st.f); st.x = piv[0] - c0[0]; st.y = piv[1] - c0[1];
  const occ = occOf(p);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const s2 = { ...st, x: st.x + dx, y: st.y + dy }; if (free(cellsOf(p, s2), occ)) { Object.assign(p, s2); moves++; check(); return; } }
  reject(p, "여기서는 돌릴 자리가 없습니다");
}
// ── 스스로 풀기 ── 판에 다 올라간 조각은 되도록 그대로 두고, 그것으로 안 되면 가장 적게 빼고 나머지로 채운다
const norm = (cs, colMajor) => { const mx = Math.min(...cs.map((c) => c[0])), my = Math.min(...cs.map((c) => c[1])); return cs.map(([x, y]) => [x - mx, y - my]).sort(colMajor ? (a, b) => a[0] - b[0] || a[1] - b[1] : (a, b) => a[1] - b[1] || a[0] - b[0]); };
const ORI = PCS.map(([, , cells]) => { const seen = new Set(), out = []; for (let f = 0; f < 2; f++) for (let r = 0; r < 4; r++) { const cs = cells.map((c) => tf(c, r, !!f)), n = norm(cs, false), k = n.map((c) => c.join()).join(";"); if (!seen.has(k)) { seen.add(k); out.push({ n, nc: norm(cs, true) }); } } return out; });
// 빈칸 하나를 골라(긴 판은 세로줄부터) 그 칸을 덮는 조각을 차례로 넣어 보는 백트래킹. 빈 영역이 5의 배수가 아니면 바로 되돌아간다
function solve(fixed, used, limit = 6e5) {
  const N = BW * BH, F = new Uint8Array(N), col = BW > BH, res = {}; let nodes = 0;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (!onBoard([x, y])) F[y * BW + x] = 1;
  for (const k of fixed) { const [x, y] = k.split(",").map(Number); F[y * BW + x] = 1; }
  const order = shuffle([...Array(12).keys()]), seen = new Uint8Array(N), st = [];
  const empty = () => { if (col) { for (let x = 0; x < BW; x++) for (let y = 0; y < BH; y++) if (!F[y * BW + x]) return [x, y]; } else for (let i = 0; i < N; i++) if (!F[i]) return [i % BW, Math.floor(i / BW)]; return null; };
  const regionsOk = () => {
    seen.fill(0);
    for (let i = 0; i < N; i++) { if (F[i] || seen[i]) continue; let cnt = 0; st.length = 0; st.push(i); seen[i] = 1;
      while (st.length) { const j = st.pop(), x = j % BW; cnt++;
        for (const k of [x > 0 ? j - 1 : -1, x < BW - 1 ? j + 1 : -1, j - BW, j + BW]) if (k >= 0 && k < N && !F[k] && !seen[k]) { seen[k] = 1; st.push(k); } }
      if (cnt % 5) return false; }
    return true;
  };
  const rec = () => {
    if (++nodes > limit) throw 0; const e = empty(); if (!e) return true;
    for (const pi of order) { if (used.has(pi)) continue; for (const o of ORI[pi]) {
      const sh = col ? o.nc : o.n, dx = e[0] - sh[0][0], dy = e[1] - sh[0][1], cs = sh.map(([x, y]) => [x + dx, y + dy]);
      if (!cs.every(([x, y]) => x >= 0 && y >= 0 && x < BW && y < BH && !F[y * BW + x])) continue;
      cs.forEach(([x, y]) => { F[y * BW + x] = 1; }); used.add(pi); res[pi] = cs;
      if (regionsOk() && rec()) return true; cs.forEach(([x, y]) => { F[y * BW + x] = 0; }); used.delete(pi); delete res[pi]; } }
    return false;
  };
  if (!regionsOk()) return null;
  try { return rec() ? res : null; } catch (x) { return undefined; }
}
let plan = null;
const sig = () => parts.map((p) => [p.r, +p.f, p.x, p.y].join()).join("|");
// 판에 다 올라간 조각 가운데 가장 많이 남길 수 있는 묶음을 찾는다 (풀이가 있는 가장 큰 부분집합)
function makePlan() {
  const on = parts.filter((p) => cellsOf(p).every(onBoard));
  const subs = []; for (let m = 0; m < 1 << on.length; m++) subs.push(m);
  subs.sort((a, b) => bits(b) - bits(a));
  for (const m of subs) {
    const keep = on.filter((_, k) => (m >> k) & 1), fixed = keep.flatMap((p) => cellsOf(p).map((c) => key(...c)));
    for (let t = 0; t < (m ? 1 : 4); t++) {
      const sol = solve(fixed, new Set(keep.map((p) => p.i)), m ? 6e5 : 3e6);
      if (sol) { const ks = new Set(keep); return { out: on.filter((p) => !ks.has(p)), sol, keep: keep.length }; }
      if (sol === null) break;
    }
  }
  return null;
}
const bits = (m) => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
function showPlan() {
  if (!plan) { sPlan("–"); return; }
  const n = Object.keys(plan.sol).length; if (!n && !plan.out.length) { sPlan("다 놓음"); return; } sPlan(plan.out.length ? `${plan.out.length}개 빼고 ${n}개 놓기` : `${n}개 놓기`);
}
function hint() {
  if (done) { msg("이미 완성했습니다"); return false; }
  if (!plan || plan.sig !== sig()) { plan = makePlan(); if (!plan) { queue = 0; msg("풀이를 찾지 못했습니다. 다시 눌러 보세요"); showPlan(); return false; }
    if (plan.out.length) msg(`지금 놓인 조각으로는 채울 수 없어 ${plan.out.map((p) => p.n).join(", ")} 조각을 빼고 풉니다`); }
  if (plan.out.length) { const p = plan.out.shift(), k = parts.indexOf(p); p.x = 1000; p.y = 1000 + k; home(p, k); moves++; sel = p; check(); plan.sig = sig(); showPlan(); return true; }
  // 맨 앞 빈칸을 덮는 조각부터
  const col = BW > BH; let best = null;
  for (const pi in plan.sol) { const m = Math.min(...plan.sol[pi].map(([x, y]) => (col ? x * 100 + y : y * 100 + x))); if (!best || m < best[1]) best = [+pi, m]; }
  if (!best) return false;
  const p = parts[best[0]], tg = plan.sol[best[0]], tk = new Set(tg.map((c) => key(...c)));
  for (let f = 0; f < 2; f++) for (let r = 0; r < 4; r++) {
    const c0 = tf(p.base[0], r, !!f);
    for (const t of tg) { const s2 = { r, f: !!f, x: t[0] - c0[0], y: t[1] - c0[1] }; if (cellsOf(p, s2).every((c) => tk.has(key(...c)))) {
      parts.forEach((o, k) => { if (o !== p && cellsOf(o).some((c) => tk.has(key(...c)))) { o.x = 1000; o.y = 1000 + k; home(o, k); } });
      Object.assign(p, s2); moves++; sel = p; delete plan.sol[best[0]]; check(); plan.sig = sig(); showPlan();
      if (!done) msg(`${p.n} 조각을 놓았습니다 · 남은 ${Object.keys(plan.sol).length}개`); return true; } }
  }
  return false;
}
// 섞기: 조각마다 아무렇게나 돌리고 뒤집고, 두세 개는 판 위 아무 데나 놓는다
function scramble() {
  setBoard(bi);
  parts.forEach((p) => { p.r = Math.floor(Math.random() * 4); p.f = Math.random() < 0.5; p.x = 1000 + p.i * 10; p.y = 1000; });
  parts.forEach((p, k) => home(p, k));
  const pick = shuffle([...parts]).slice(0, 2 + Math.floor(Math.random() * 3));
  for (const p of pick) for (let t = 0; t < 300; t++) {
    const st = { r: Math.floor(Math.random() * 4), f: Math.random() < 0.5, x: Math.floor(Math.random() * BW), y: Math.floor(Math.random() * BH) };
    const cs = cellsOf(p, st); if (cs.every(onBoard) && free(cs, occOf(p))) { Object.assign(p, st); break; }
  }
  moves = 0; plan = null; showPlan(); check(); msg("섞었습니다. 판을 빈틈없이 채워 보세요");
}
const partAt = (e) => { const h = hit(e, meshes); return h ? h.object.userData.part : null; };

export default {
  id: "pento", name: "펜토미노", icon: "🧩", color: "#8be8b0", short: "열두 조각으로 직사각형 채우기", how: "끌기 · 돌리기 · 뒤집기",
  info: `정사각형 다섯 개를 변끼리 붙인 모양을 <b>펜토미노</b>라 하고, 돌리거나 뒤집어 같은 것을 하나로 세면 꼭 <b>12가지</b>입니다(1953년 골롬이 이름 붙임). 12 × 5 = 60칸이라 6 × 10, 5 × 12, 4 × 15, 3 × 20 판을 채울 수 있고, 풀이 수는 각각 <b>2339 · 1010 · 368 · 2가지</b>입니다. 3 × 20 판은 풀이가 단 두 가지뿐이라 가장 어렵습니다.`,
  cam: [[0, 15, 12], [0, 0, 0.5]],
  init(g) {
    G = g;
    const box = new THREE.BoxGeometry(0.94, 0.42, 0.94), edge = new THREE.EdgesGeometry(box), em = new THREE.LineBasicMaterial({ color: 0, transparent: true, opacity: 0.3 });
    parts = PCS.map(([nm, col, cells], i) => {
      const cx = cells.reduce((s, c) => s + c[0], 0) / 5, cy = cells.reduce((s, c) => s + c[1], 0) / 5;
      let pv = 0; cells.forEach((c, k) => { if (Math.hypot(c[0] - cx, c[1] - cy) < Math.hypot(cells[pv][0] - cx, cells[pv][1] - cy)) pv = k; });
      const base = cells.map((c) => [c[0] - cells[pv][0], c[1] - cells[pv][1]]);
      const grp = new THREE.Group(), flip = new THREE.Group(), mat = std(col, { roughness: 0.38 }); grp.add(flip); G.add(grp);
      const p = { i, n: nm, col, base, pv, r: 0, f: false, x: 0, y: 0, g: grp, flip, mat, vr: 0, vf: 1, shake: 0, bad: false };
      for (const c of base) { const m = new THREE.Mesh(box, mat); m.position.set(c[0], 0.21, c[1]); m.castShadow = m.receiveShadow = true; m.userData.part = p; flip.add(m); const e = new THREE.LineSegments(edge, em); e.position.copy(m.position); flip.add(e); }
      p.lb = textSprite(nm, "#ffffff", 0.55); G.add(p.lb); return p;
    });
    meshes = parts.flatMap((p) => p.flip.children.filter((m) => m.isMesh));
    ui.select("판", BOARDS.map((b, i) => [i, b[0]]), 0, (v) => setBoard(+v));
    ui.note("조각을 <b>끌어</b> 칸에 맞춰 놓습니다. 다른 조각과 겹치면 빨갛게 보이고, 놓으면 제자리로 돌아갑니다. 끄는 동안 <b>휠</b> 또는 <b>두 번 누르기</b>로 돕니다.");
    ui.button("⟲ 돌리기 R", () => turn(sel, 1), true); ui.button("⇋ 뒤집기 F", () => turn(sel, 0, true));
    sSel = ui.stat("고른 조각"); sFill = ui.stat("채운 칸"); sMoves = ui.stat("움직인 횟수"); sSols = ui.stat("이 판의 서로 다른 풀이");
    msg = ui.msg();
    ui.button("💡 다음 한 조각", () => { queue = 0; hint(); }); ui.button("🤖 스스로 풀기", () => { queue = 1; qT = 0.5; });
    sPlan = ui.stat("풀이");
    ui.button("🔀 섞기", scramble); ui.button("모두 꺼내기", () => setBoard(bi));
    ui.note("<b>스스로 풀기</b>는 판에 다 올라간 조각을 되도록 그대로 둡니다. 그 조각들로 채울 수 없으면 가장 적게 빼고, 나머지는 백트래킹(맨 앞 빈칸을 덮는 조각을 차례로 넣어 보기)으로 찾아 하나씩 놓습니다. 빈 영역이 5의 배수가 아니면 바로 되돌아가 빨리 찾습니다.");
    setBoard(0);
  },
  enter() { const D = Math.max(BW, BH * 1.6); camera.position.set(0, D * 1.45 + 11, D * 0.8 + 10); controls.target.set(0, 0, 0.8); },
  frame(dt, t) {
    if (queue) { qT += dt; if (qT > 0.55) { qT = 0; if (!hint()) queue = 0; } }
    const k = 1 - Math.exp(-dt * 14);
    for (const p of parts) {
      const tg = W(p.x, p.y); if (p === sel && drag) tg.y = 0.3;
      if (p.shake > 0) { p.shake = Math.max(0, p.shake - dt); tg.x += Math.sin(p.shake * 60) * 0.06; }
      p.g.position.lerp(tg, k);
      const tr = -p.r * Math.PI / 2; let d = tr - p.vr; d = Math.atan2(Math.sin(d), Math.cos(d)); p.vr += d * k; p.g.rotation.y = p.vr;
      p.vf += ((p.f ? -1 : 1) - p.vf) * k; p.flip.scale.x = Math.abs(p.vf) < 0.02 ? 0.02 : p.vf;
      p.mat.emissive.setHex(p.bad ? 0xff2020 : p.col).multiplyScalar(p.bad ? 0.5 : p === sel ? 0.3 : p === hov ? 0.14 : done ? 0.1 + 0.08 * Math.sin(t * 5) : 0);
      p.lb.position.copy(p.g.position).setY(p.g.position.y + 1.1); p.lb.visible = !done;
    }
  },
  hover(e) { hov = partAt(e); return hov ? "grab" : ""; },
  down(e) {
    const p = partAt(e); if (!p) return false; const q = floorHit(e, 0.42); if (!q) return false;
    sel = p; const w = W(p.x, p.y); drag = { p, dx: q.x - w.x, dz: q.z - w.z, from: { r: p.r, f: p.f, x: p.x, y: p.y }, moved: false }; check(); return true;
  },
  move(e) {
    if (!drag) return; const q = floorHit(e, 0.42); if (!q) return; const p = drag.p;
    const x = Math.round(q.x - drag.dx + BW / 2 - 0.5), y = Math.round(q.z - drag.dz + BH / 2 - 0.5);
    if (x !== p.x || y !== p.y) { p.x = x; p.y = y; drag.moved = true; p.bad = !free(cellsOf(p), occOf(p)); check(); }
  },
  up() {
    if (!drag) return; const { p, from, moved } = drag; drag = null;
    if (p.bad) { Object.assign(p, from); p.bad = false; reject(p, "다른 조각과 겹치는 자리입니다"); }
    else if (moved) moves++;
    check();
  },
  click(e) { if (!partAt(e)) { sel = null; check(); } },
  wheel(e) { if (drag) { const p = drag.p; turn(p, e.deltaY > 0 ? 3 : 1); p.bad = !free(cellsOf(p), occOf(p)); } return true; },
  dbl(e) { const p = partAt(e); if (p) { sel = p; turn(p, 1); } },
  key(e) {
    const K = e.key.toLowerCase();
    if (K === "r") turn(sel, 1); else if (K === "f") turn(sel, 0, true); else if (K === "escape") { sel = null; check(); } else return false; return true;
  },
  test: { scramble, get queue() { return queue; }, get plan() { return plan; }, setBoard, get parts() { return parts; }, hint, get done() { return done; }, scr: (i) => { const c = cellsOf(parts[i])[0]; return toScreen(W(c[0], c[1]).setY(0.42)); }, cell: (x, y) => toScreen(W(x, y).setY(0.42)) },
};
