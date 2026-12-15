// 소마 큐브: 조각 7개를 끌고 돌려 3×3×3 정육면체로
import { THREE, std, textSprite, ui, hit, floorHit, toScreen, GOLD, toast, shuffle, camera } from "./core.js";

const PIECES = [
  { n: "V", c: 0xffd98a, cells: [[0, 0, 0], [1, 0, 0], [0, 1, 0]] },
  { n: "L", c: 0x8fd0ff, cells: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 1, 0]] },
  { n: "T", c: 0xff8fb8, cells: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [1, 1, 0]] },
  { n: "Z", c: 0x8be8b0, cells: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [2, 1, 0]] },
  { n: "A", c: 0xc9b0ff, cells: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: "B", c: 0xff9f7a, cells: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [1, 1, 0]] },
  { n: "P", c: 0xe8ecff, cells: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]] },
];
// 정육면체 안의 모든 놓임 (풀이 찾기용)
const ROTS = [];
for (const p of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) for (let s = 0; s < 8; s++) {
  const sg = [s & 1 ? -1 : 1, s & 2 ? -1 : 1, s & 4 ? -1 : 1], par = (p[0] === 0 && p[1] === 1) || (p[0] === 1 && p[1] === 2) || (p[0] === 2 && p[1] === 0) ? 1 : -1;
  if (par * sg[0] * sg[1] * sg[2] === 1) ROTS.push((c) => [sg[0] * c[p[0]], sg[1] * c[p[1]], sg[2] * c[p[2]]]);
}
const PLACE = PIECES.map((pc) => {
  const seen = new Set(), out = [];
  for (const R of ROTS) {
    const cs = pc.cells.map(R), mn = [0, 1, 2].map((k) => Math.min(...cs.map((c) => c[k]))), base = cs.map((c) => c.map((v, k) => v - mn[k])), mx = [0, 1, 2].map((k) => Math.max(...base.map((c) => c[k])));
    for (let x = 0; x < 3 - mx[0]; x++) for (let y = 0; y < 3 - mx[1]; y++) for (let z = 0; z < 3 - mx[2]; z++) {
      const cells = base.map((c) => [c[0] + x, c[1] + y, c[2] + z]); let mask = 0; for (const c of cells) mask |= 1 << (c[0] + 3 * c[1] + 9 * c[2]);
      if (!seen.has(mask)) { seen.add(mask); out.push({ mask, cells, low: mask & -mask }); }
    }
  }
  return out;
});
function solveSoma(m0 = 0, u0 = 0) {
  const res = new Array(7), order = shuffle([0, 1, 2, 3, 4, 5, 6]), lists = PLACE.map((l) => shuffle([...l]));
  const rec = (mask, used) => {
    if (mask === (1 << 27) - 1) return true; const low = ~mask & (mask + 1);
    for (const p of order) { if (used & (1 << p)) continue; for (const pl of lists[p]) if (pl.low === low && !(pl.mask & mask)) { res[p] = pl; if (rec(mask | pl.mask, used | (1 << p))) return true; } }
    return false;
  };
  return rec(m0, u0) ? res : null;
}

// 격자 칸 (i, j, k): j 가 높이. 목표 정육면체는 0 ≤ i, j, k ≤ 2
const G2W = (c) => new THREE.Vector3(c[0] - 1, c[1] + 0.5, c[2] - 1);
const key = (c) => c[0] + "," + c[1] + "," + c[2];
const inBox = (c) => c[0] >= 0 && c[0] < 3 && c[1] >= 0 && c[1] < 3 && c[2] >= 0 && c[2] < 3;
const QR = [];
{ const seen = new Set(), st = [new THREE.Quaternion()], ax = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  while (st.length) { const q = st.pop(), m = new THREE.Matrix4().makeRotationFromQuaternion(q).elements.map((v) => Math.round(v) + 0).join(); if (seen.has(m)) continue; seen.add(m); QR.push(q);
    for (const a of ax) st.push(new THREE.Quaternion().setFromAxisAngle(a, Math.PI / 2).multiply(q).normalize()); } }
const rotC = (c, q) => { const v = new THREE.Vector3(c[0], c[1], c[2]).applyQuaternion(q); return [Math.round(v.x) + 0, Math.round(v.y) + 0, Math.round(v.z) + 0]; };
const HOME = [[-4, -3], [0, -5], [4, -3], [5, 1], [3, 5], [-1, 5], [-5, 2]];
const boxG = new THREE.BoxGeometry(0.95, 0.95, 0.95), edgeG = new THREE.EdgesGeometry(boxG), edgeM = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 });
const axY = new THREE.Vector3(0, 1, 0);
let parts = [], meshes = [], sel = null, hov = null, moves = 0, done = false, queue = 0, qT = 0, drag = null;
let sSel, sFill, sMoves, msg;

const cellsOf = (p, rot = p.rot, off = p.off) => p.base.map((c) => { const r = rotC(c, rot); return [r[0] + off[0], r[1] + off[1], r[2] + off[2]]; });
const occOf = (skip) => { const o = new Set(); for (const q of parts) if (q !== skip) for (const c of cellsOf(q)) o.add(key(c)); return o; };
const fits = (cells, occ) => cells.every((c) => c[1] >= 0 && Math.abs(c[0] - 1) <= 9 && Math.abs(c[2] - 1) <= 9 && !occ.has(key(c)));
// (x, z) 에서 들어갈 수 있는 가장 낮은 자리 — 조각은 늘 바닥이나 다른 조각 위에 내려앉는다
function lowest(p, rot, x, z, occ = occOf(p)) { for (let y = -3; y <= 12; y++) { const off = [x, y, z]; if (fits(cellsOf(p, rot, off), occ)) return off; } return null; }
// auto 가 아니면(사람이 움직이면) 찾아 둔 풀이는 버린다
function pose(p, rot, off, auto = false) { const ch = !p.rot.equals(rot) || key(p.off) !== key(off); p.rot = rot.clone(); p.off = off; if (ch) moves++; if (ch && !auto) { plan = null; showPlan(); } check(); }
function check() {
  let n = 0; for (const p of parts) for (const c of cellsOf(p)) if (inBox(c)) n++;
  sFill(`${n} / 27칸`); sMoves(`${moves}번`); sSel(sel ? `${PIECES[sel.pi].n} 조각` : "없음");
  if (n === 27 && !done) { done = true; queue = 0; msg(`완성! ${moves}번 움직여 3 × 3 × 3 정육면체를 만들었습니다`); toast("🎉 소마 큐브 완성!"); parts.forEach((p) => (p.shake = 0.6)); }
  if (n < 27) done = false;
}
function reset() {
  sel = null; moves = 0; done = false; queue = 0; plan = null; showPlan();
  for (const p of parts) p.off = [100 + p.pi * 10, 0, 100];
  parts.forEach((p, k) => { const [x, z] = HOME[k], rot = QR[(k * 5) % 24].clone(); p.rot = rot; p.off = lowest(p, rot, x + 1, z + 1) || p.off; });
  check(); msg("조각을 끌어 가운데 금색 칸으로 옮겨 보세요");
}
const reject = (p, t) => { p.shake = 0.35; msg(t); };
function camAxes() {
  const f = new THREE.Vector3(); camera.getWorldDirection(f); f.y = 0;
  const fw = Math.abs(f.x) > Math.abs(f.z) ? new THREE.Vector3(Math.sign(f.x), 0, 0) : new THREE.Vector3(0, 0, Math.sign(f.z));
  return { fw, rt: new THREE.Vector3().crossVectors(fw, axY) };
}
function rotate(axis, p = sel) {
  if (!p) { msg("먼저 조각을 눌러 고르세요"); return; }
  const rot = new THREE.Quaternion().setFromAxisAngle(axis, Math.PI / 2).multiply(p.rot).normalize(), occ = occOf(p);
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const off = lowest(p, rot, p.off[0] + dx, p.off[2] + dz, occ); if (off) { pose(p, rot, off); return; } }
  reject(p, "여기서는 돌릴 자리가 없습니다 — 빈 곳으로 옮긴 뒤 돌려 보세요");
}
function shift(dx, dy, dz, p = sel) {
  if (!p) { msg("먼저 조각을 눌러 고르세요"); return; }
  const occ = occOf(p);
  if (dy) { const off = [p.off[0], p.off[1] + dy, p.off[2]]; if (fits(cellsOf(p, p.rot, off), occ)) pose(p, p.rot, off); else reject(p, dy > 0 ? "더 올릴 수 없습니다" : "아래가 막혀 있습니다"); return; }
  const off = lowest(p, p.rot, p.off[0] + dx, p.off[2] + dz, occ); if (off) pose(p, p.rot, off); else reject(p, "그쪽은 막혀 있습니다");
}
// ── 스스로 풀기 ──
// 정육면체 안에 다 들어간 조각 가운데 '그대로 두어도 풀이가 있는' 가장 많은 묶음을 찾는다.
// 나머지는 빼내고, 풀이대로 아래층부터 한 조각씩 끼운다.
let plan = null, planAt = 0, planEl, sPlan;
const bitsOf = (cells) => cells.reduce((m, c) => m | (1 << (c[0] + 3 * c[1] + 9 * c[2])), 0);
const pop = (m) => { let n = 0; for (; m; m &= m - 1) n++; return n; };
function goHome(o) { const [x, z] = HOME[o.pi]; o.off = [100, 50, 100 + o.pi]; o.off = lowest(o, o.rot, x + 1, z + 1) || o.off; }
function makePlan() {
  const inbox = parts.filter((p) => cellsOf(p).every(inBox)), subs = [...Array(1 << inbox.length).keys()].sort((a, b) => pop(b) - pop(a));
  for (const m of subs) {
    const keep = inbox.filter((_, i) => (m >> i) & 1); let mask = 0, used = 0;
    for (const p of keep) { used |= 1 << p.pi; mask |= bitsOf(cellsOf(p)); }
    const sol = solveSoma(mask, used); if (!sol) continue;
    const acts = inbox.filter((p) => !keep.includes(p)).map((p) => ({ t: "out", p }));
    const low = (pi) => Math.min(...sol[pi].cells.map((c) => c[1] * 9 + c[2] * 3 + c[0]));
    for (const p of parts.filter((p) => !((used >> p.pi) & 1)).sort((a, b) => low(a.pi) - low(b.pi))) acts.push({ t: "in", p, cells: sol[p.pi].cells });
    return { acts, kept: keep.length };
  }
  return null;
}
function place(p, tg) {
  const tkey = new Set(tg.map(key)), tmin = [0, 1, 2].map((k) => Math.min(...tg.map((c) => c[k])));
  for (const q of QR) { const rc = cellsOf(p, q, [0, 0, 0]), rmin = [0, 1, 2].map((k) => Math.min(...rc.map((c) => c[k]))), off = tmin.map((v, k) => v - rmin[k]);
    if (!cellsOf(p, q, off).every((c) => tkey.has(key(c)))) continue;
    // 그 자리에 걸쳐 있는 조각은 비켜 놓는다
    for (const o of parts) if (o !== p && cellsOf(o).some((c) => tkey.has(key(c)))) goHome(o);
    pose(p, q, off, true); return true; }
  return false;
}
function showPlan() {
  if (!planEl) return;
  if (!plan) { planEl.innerHTML = ""; sPlan("–"); return; }
  const outs = plan.acts.filter((a) => a.t === "out").length;
  sPlan(`${outs ? `${outs}개 빼고 ` : ""}${plan.acts.length - outs}개 끼우기`);
  planEl.innerHTML = "풀이: " + plan.acts.map((a, i) => `<span style="${i < planAt ? "opacity:.35" : i === planAt ? "color:#ffd98a;font-weight:700" : ""}">${a.t === "out" ? "빼기 " : ""}${PIECES[a.p.pi].n}</span>`).join(" → ");
}
function hint() {
  if (done) { msg("이미 완성했습니다"); return false; }
  if (!plan || planAt >= plan.acts.length) {
    plan = makePlan(); planAt = 0;
    if (!plan) { queue = 0; msg("풀이를 찾지 못했습니다"); showPlan(); return false; }
  }
  const a = plan.acts[planAt++];
  if (a.t === "out") { goHome(a.p); moves++; check(); msg(`${PIECES[a.p.pi].n} 조각은 이 자리로는 풀이가 없어 빼냈습니다`); }
  else { place(a.p, a.cells); sel = a.p; check(); if (!done) msg(`${PIECES[a.p.pi].n} 조각을 끼웠습니다`); }
  showPlan(); return true;
}
// 섞기: 모두 아무렇게나 돌리고, 몇 개는 정육면체 자리에 아무렇게나 떨어뜨린다
function scramble() {
  reset();
  const order = shuffle([...parts]), k = 2 + Math.floor(Math.random() * 3);
  order.forEach((p, i) => {
    const rot = QR[Math.floor(Math.random() * 24)].clone();
    if (i < k) { for (let t = 0; t < 20; t++) { const off = lowest(p, rot, Math.floor(Math.random() * 3), Math.floor(Math.random() * 3)); if (off && off[1] <= 2) { p.rot = rot; p.off = off; break; } } }
    else { p.rot = rot; const [x, z] = HOME[p.pi]; p.off = [100, 50, 100 + p.pi]; p.off = lowest(p, rot, x + 1, z + 1) || p.off; }
  });
  moves = 0; check(); msg("섞었습니다. 직접 맞추거나 스스로 풀기를 눌러 보세요");
}
const partAt = (e) => { const h = hit(e, meshes); return h ? { p: h.object.userData.part, pt: h.point } : null; };

export default {
  id: "soma", name: "소마 큐브", icon: "🧊", color: "#c9b0ff", short: "조각 7개로 3×3×3 정육면체", how: "조각 끌기 · 돌리기",
  info: `<b>소마 큐브</b>는 1933년 덴마크의 피트 헤인이 양자역학 강의를 듣다 떠올렸습니다. 작은 정육면체 3~4개를 붙여 만든 조각 가운데 <b>꺾인 것만</b> 모으면 꼭 7개이고, 합치면 3 × 3 × 3 = 27칸이 됩니다(3 + 4 × 6 = 27). 만드는 방법은 돌리거나 뒤집어 같은 것을 하나로 세면 <b>240가지</b>입니다. A 와 B 는 서로 거울에 비친 모양이라 돌려서는 겹쳐지지 않습니다.`,
  cam: [[7, 11, 14], [0, 0.8, 0]],
  init(G) {
    const fr = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3, 3, 3)), new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.45 })); fr.position.set(0, 1.5, 0); G.add(fr);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.1, depthWrite: false })); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.004; G.add(pad);
    const gh = new THREE.GridHelper(3, 3, GOLD, GOLD); gh.material.transparent = true; gh.material.opacity = 0.5; gh.position.y = 0.006; G.add(gh);
    parts = PIECES.map((pc, pi) => {
      const cen = [0, 1, 2].map((k) => pc.cells.reduce((s, c) => s + c[k], 0) / pc.cells.length);
      const pv = pc.cells.reduce((b, c) => (Math.hypot(c[0] - cen[0], c[1] - cen[1], c[2] - cen[2]) < Math.hypot(b[0] - cen[0], b[1] - cen[1], b[2] - cen[2]) ? c : b));
      const base = pc.cells.map((c) => [c[0] - pv[0], c[1] - pv[1], c[2] - pv[2]]);
      const g = new THREE.Group(), mat = std(pc.c, { roughness: 0.38 }), p = { pi, base, rot: new THREE.Quaternion(), off: [0, 0, 0], g, mat, shake: 0 };
      for (const c of base) { const m = new THREE.Mesh(boxG, mat); m.position.set(...c); m.castShadow = m.receiveShadow = true; m.userData.part = p; g.add(m); const e = new THREE.LineSegments(edgeG, edgeM); e.position.set(...c); g.add(e); }
      p.lb = textSprite(pc.n, "#ffffff", 0.5); G.add(p.lb); G.add(g); return p;
    });
    meshes = parts.flatMap((p) => p.g.children.filter((m) => m.isMesh));
    ui.note("조각을 <b>끌면</b> 옮겨지고, 놓은 칸에서 가장 낮은 곳에 내려앉습니다. 조각을 누른 채 <b>휠</b>을 굴리거나 <b>두 번 누르면</b> 세로축으로 돕니다.");
    ui.button("⟳ 세로축으로 돌리기 R", () => rotate(axY), true);
    ui.button("⤵ 앞으로 굴리기 F", () => rotate(camAxes().rt)); ui.button("↪ 옆으로 굴리기 G", () => rotate(camAxes().fw));
    ui.button("▲ 한 칸 올리기", () => shift(0, 1, 0)); ui.button("▼ 한 칸 내리기", () => shift(0, -1, 0));
    sSel = ui.stat("고른 조각"); sFill = ui.stat("채운 칸"); sMoves = ui.stat("움직인 횟수");
    msg = ui.msg();
    ui.button("💡 다음 한 조각", () => { queue = 0; hint(); }, true); ui.button("🤖 스스로 풀기", () => { queue = 1; qT = 0.6; });
    sPlan = ui.stat("풀이"); planEl = ui.note("");
    ui.button("🔀 섞기", scramble); ui.button("모두 꺼내기", reset);
    ui.note("키보드: 방향키로 한 칸씩 옮기기 · Shift+↑↓ 올리기·내리기 · R F G 돌리기 · Esc 고르기 취소. 빈 곳을 끌면 화면이 돌아갑니다.");
    ui.note("<b>스스로 풀기</b>는 어떤 상태에서든 시작합니다. 정육면체 안에 들어간 조각 가운데 그대로 두어도 풀이가 있는 가장 많은 묶음을 남기고, 걸리는 조각은 빼낸 뒤, 남은 칸을 <b>백트래킹</b>으로 채워 아래층부터 끼웁니다. 중간에 직접 움직이면 풀이를 다시 찾습니다.");
    reset();
  },
  frame(dt) {
    if (queue) { qT += dt; if (qT > 0.75) { qT = 0; if (!hint()) queue = 0; } }
    const k = 1 - Math.exp(-dt * 12);
    for (const p of parts) {
      const tgt = G2W(p.off); if (p === sel && drag) tgt.y += 0.18;
      if (p.shake > 0) { p.shake = Math.max(0, p.shake - dt); if (!done) tgt.x += Math.sin(p.shake * 60) * 0.06 * p.shake / 0.35; else tgt.y += Math.sin(p.shake * 9) * 0.25 * p.shake; }
      p.g.position.lerp(tgt, k); p.g.quaternion.slerp(p.rot, k);
      p.mat.emissive.setHex(PIECES[p.pi].c).multiplyScalar(p === sel ? 0.32 : p === hov ? 0.14 : done ? 0.12 : 0);
      let t = -9; for (const c of cellsOf(p)) t = Math.max(t, c[1]); p.lb.position.set(p.g.position.x, t + 1.45, p.g.position.z); p.lb.visible = !done;
    }
  },
  hover(e) { const h = partAt(e); hov = h ? h.p : null; return h ? "grab" : ""; },
  down(e) {
    const h = partAt(e); if (!h) return false;
    sel = h.p; check(); const w = G2W(h.p.off);
    drag = { p: h.p, y: h.pt.y, dx: h.pt.x - w.x, dz: h.pt.z - w.z }; return true;
  },
  move(e) {
    if (!drag) return; const q = floorHit(e, drag.y); if (!q) return;
    const p = drag.p, x = Math.round(q.x - drag.dx + 1), z = Math.round(q.z - drag.dz + 1);
    if (x === p.off[0] && z === p.off[2]) return;
    const off = lowest(p, p.rot, x, z); if (off) pose(p, p.rot, off);
  },
  up() { drag = null; },
  click(e) { if (!partAt(e)) { sel = null; check(); } },
  wheel() { rotate(axY); return true; },
  dbl(e) { const h = partAt(e); if (h) rotate(axY, h.p); },
  key(e) {
    const { fw, rt } = camAxes(), K = e.key.toLowerCase();
    if (K === "r") rotate(axY); else if (K === "f") rotate(rt); else if (K === "g") rotate(fw);
    else if (K === "arrowup" && !e.shiftKey) shift(fw.x, 0, fw.z); else if (K === "arrowdown" && !e.shiftKey) shift(-fw.x, 0, -fw.z);
    else if (K === "arrowright") shift(rt.x, 0, rt.z); else if (K === "arrowleft") shift(-rt.x, 0, -rt.z);
    else if (K === "pageup" || (e.shiftKey && K === "arrowup")) shift(0, 1, 0); else if (K === "pagedown" || (e.shiftKey && K === "arrowdown")) shift(0, -1, 0);
    else if (K === "escape") { sel = null; check(); } else return false;
    return true;
  },
  test: { get parts() { return parts; }, hint, scramble, get plan() { return plan; }, get queue() { return queue; }, get done() { return done; }, scr: (i) => toScreen(parts[i].g.children[0].getWorldPosition(new THREE.Vector3())) },
};
