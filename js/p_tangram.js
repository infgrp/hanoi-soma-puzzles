// 칠교판: 일곱 조각을 끌고 돌리고 뒤집어 그림자 모양을 채운다
// 평면 좌표 (x, y) 는 정사각형 조각의 한 변을 1 로 둔 단위. 화면에서는 X = x·S, Z = −y·S.
import { THREE, std, ui, hit, floorHit, toScreen, GOLD, toast, toastOff } from "./core.js";

const S = 1.25, H = 0.32;
const BASE = { L: [[0, 0], [2, 0], [0, 2]], M: [[0, 0], [2, 0], [1, 1]], S: [[0, 0], [1, 0], [0, 1]], Q: [[0, 0], [1, 0], [1, 1], [0, 1]], P: [[0, 0], [1, 0], [2, 1], [1, 1]] };
const KINDS = [["L", 0xff8f8f], ["L", 0x8fd0ff], ["M", 0xffd98a], ["S", 0x8be8b0], ["S", 0xc9b0ff], ["Q", 0xff9f7a], ["P", 0xe8ecff]];
const NAME = { L: "큰 삼각형", M: "중간 삼각형", S: "작은 삼각형", Q: "정사각형", P: "평행사변형" };
// [이름, 테두리, 풀이 하나 [종류, 90°×r, 뒤집기, x, y]] — 풀이는 미리 컴퓨터로 찾아 확인했다
const TARGETS = [["정사각형",[[2,0],[4,2],[2,4],[0,2]],[["L",2,0,2,2],["L",1,0,2,2],["P",1,1,3,2],["S",3,0,2,2],["Q",0,0,2,2],["S",0,0,2,3],["M",3,0,3,3]]],["큰 삼각형",[[0,0],[4,0],[0,4]],[["L",1,0,2,0],["P",1,1,1,2],["S",3,0,0,2],["Q",0,0,0,2],["S",0,0,0,3],["M",3,0,1,3],["L",0,0,2,0]]],["평행사변형",[[0,0],[4,0],[6,2],[2,2]],[["L",1,0,2,0],["L",0,0,2,0],["P",0,1,4,1],["M",2,0,5,1],["S",2,0,4,2],["Q",0,0,4,1],["S",3,0,5,2]]],["사다리꼴",[[0,0],[6,0],[4,2],[2,2]],[["L",1,0,2,0],["Q",0,0,2,0],["P",0,0,2,1],["S",3,0,2,2],["S",0,0,3,0],["M",1,0,4,0],["L",0,0,4,0]]],["집",[[0,0],[2,0],[2,2],[3,2],[1,4],[-1,2],[0,2]],[["L",1,0,1,2],["L",1,0,2,0],["S",3,0,0,1],["Q",0,0,0,1],["P",1,1,2,3],["M",3,0,1,4],["S",0,0,2,2]]],["직사각형",[[0,0],[4,0],[4,2],[0,2]],[["L",0,0,0,0],["L",2,0,2,2],["Q",0,0,2,0],["P",0,0,2,1],["S",3,0,2,2],["S",0,0,3,0],["M",1,0,4,0]]],["화살표",[[1,0],[3,0],[3,-1],[5,1],[3,3],[3,2],[1,2]],[["L",0,0,1,0],["L",2,0,3,2],["P",1,1,4,1],["S",3,0,3,1],["Q",0,0,3,1],["S",0,0,3,2],["M",3,0,4,2]]],["로켓",[[-1,0],[3,0],[2,1],[2,3],[1,4],[0,3],[0,1]],[["L",1,0,1,0],["L",3,0,0,3],["M",0,0,0,3],["Q",0,0,1,0],["S",1,0,2,1],["P",1,1,2,3],["S",0,0,2,0]]],["돛단배",[[0,0],[3,0],[4,1],[2,3],[0,1],[-1,1]],[["P",0,1,1,0],["S",2,0,1,1],["L",1,0,2,1],["Q",0,0,1,0],["S",0,0,2,0],["M",2,0,4,1],["L",0,0,2,1]]]];

let G, ti = 0, tgt, off = [0, 0], parts = [], meshes = [], sel = null, hov = null, drag = null, moves = 0, done = false, tgtObj = null, queue = 0, qT = 0;
let sName, sOk, sMoves, msg, selT;
const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
// 조각 꼭짓점: 뒤집고(x → −x) 돌린 뒤 옮긴다
const verts = (p, st = p) => BASE[p.k].map((v) => { const r = rot([st.f ? -v[0] : v[0], v[1]], st.a); return [r[0] + st.t[0], r[1] + st.t[1]]; });
const cen = (vs) => [vs.reduce((s, v) => s + v[0], 0) / vs.length, vs.reduce((s, v) => s + v[1], 0) / vs.length];
function inPoly(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [x1, y1] = poly[i], [x2, y2] = poly[j]; if ((y1 > pt[1]) !== (y2 > pt[1]) && pt[0] < x1 + (pt[1] - y1) * (x2 - x1) / (y2 - y1)) c = !c; } return c; }
const W = (x, y) => new THREE.Vector3(x * S, 0, -y * S);
function samples(vs) { const c = cen(vs), out = [c]; vs.forEach((v, i) => { const w = vs[(i + 1) % vs.length]; out.push([c[0] + 0.85 * (v[0] - c[0]), c[1] + 0.85 * (v[1] - c[1])], [c[0] + 0.85 * ((v[0] + w[0]) / 2 - c[0]), c[1] + 0.85 * ((v[1] + w[1]) / 2 - c[1])]); }); return out; }
function check() {
  const poly = tgt.map((v) => [v[0] + off[0], v[1] + off[1]]), V = parts.map((p) => verts(p));
  let ok = 0;
  parts.forEach((p, i) => { p.ok = samples(V[i]).every((s) => inPoly(s, poly) && V.every((o, j) => j === i || !inPoly(s, o))); if (p.ok) ok++; });
  sOk(`${ok} / 7조각`); sMoves(`${moves}번`); sName(TARGETS[ti][0]); selT(sel ? NAME[sel.k] : "없음");
  if (ok === 7 && !done) { done = true; queue = 0; msg(`완성! ${TARGETS[ti][0]} 모양을 만들었습니다`); toast(`🎉 ${TARGETS[ti][0]} 완성!`); }
  if (ok < 7) done = false;
}
function setState(p, st, count = true) { if (count) moves++; p.a = st.a; p.f = st.f; p.t = st.t; check(); }
// 놓을 때: 가까운 꼭짓점끼리(0.35 안) 딱 붙인다
function snap(p) {
  const vs = verts(p), cands = tgt.map((v) => [v[0] + off[0], v[1] + off[1]]);
  for (const o of parts) if (o !== p) cands.push(...verts(o));
  let best = null, bd = 0.35;
  for (const v of vs) for (const c of cands) { const d = Math.hypot(v[0] - c[0], v[1] - c[1]); if (d < bd) { bd = d; best = [c[0] - v[0], c[1] - v[1]]; } }
  if (best) p.t = [p.t[0] + best[0], p.t[1] + best[1]];
}
// 무게중심을 축으로 돌리기·뒤집기
function turn(p, da, flip = false) {
  if (!p) { msg("먼저 조각을 눌러 고르세요"); return; }
  const c0 = cen(verts(p)), st = { a: p.a + da, f: flip ? !p.f : p.f, t: p.t };
  if (flip) st.a = -p.a;
  const c1 = cen(verts(p, st)); st.t = [p.t[0] + c0[0] - c1[0], p.t[1] + c0[1] - c1[1]];
  setState(p, st); snap(p); check();
}
function layout() {
  const xs = tgt.map((v) => v[0]), ys = tgt.map((v) => v[1]);
  off = [-(Math.min(...xs) + Math.max(...xs)) / 2, -(Math.min(...ys) + Math.max(...ys)) / 2];
  if (tgtObj) { G.remove(tgtObj); tgtObj.traverse((m) => { m.geometry?.dispose(); }); }
  tgtObj = new THREE.Group();
  const sh = new THREE.Shape(tgt.map((v) => new THREE.Vector2((v[0] + off[0]) * S, (v[1] + off[1]) * S)));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; m.receiveShadow = true; tgtObj.add(m);
  const pts = tgt.map((v) => W(v[0] + off[0], v[1] + off[1]).setY(0.02)); pts.push(pts[0].clone());
  tgtObj.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: GOLD })));
  G.add(tgtObj);
}
const HOMES = [[-7.2, 2.2], [-7.6, -2.4], [6.4, 2.6], [7.2, -0.6], [5.6, -3.2], [-4.6, -4.4], [3.8, 4.6]];
function scatter() {
  toastOff(); moves = 0; done = false; sel = null; queue = 0;
  parts.forEach((p, i) => { p.a = (((i * 3) % 8) * Math.PI) / 4; p.f = false; const c0 = cen(verts({ k: p.k, a: p.a, f: false, t: [0, 0] })); p.t = [HOMES[i][0] - c0[0], HOMES[i][1] - c0[1]]; });
  check(); msg("조각을 끌어 가운데 검은 그림자를 채워 보세요");
}
// 섞기: 아무렇게나 돌리고 뒤집어, 두세 조각은 그림자 위에 겹쳐 놓고 나머지는 둘레에 흩는다
function scramble() {
  toastOff(); moves = 0; done = false; sel = null; queue = 0;
  const inside = new Set([...Array(7).keys()].sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2)));
  const ang = [...Array(7).keys()].map((i) => (i / 7) * Math.PI * 2 + Math.random() * 0.5).sort(() => Math.random() - 0.5);
  parts.forEach((p, i) => {
    p.a = (Math.floor(Math.random() * 8) * Math.PI) / 4; p.f = Math.random() < 0.5;
    const c0 = cen(verts({ k: p.k, a: p.a, f: p.f, t: [0, 0] }));
    const at = inside.has(i) ? [(Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 1.6] : [Math.cos(ang[i]) * 6.6, Math.sin(ang[i]) * 3.9];
    p.t = [at[0] - c0[0], at[1] - c0[1]];
  });
  check(); msg("섞었습니다. 조각을 돌리고 뒤집어 그림자를 채워 보세요");
}
function setTarget(i) { ti = i; tgt = TARGETS[i][1]; grid = null; plan = null; layout(); scatter(); }
// ── 스스로 풀기 ── 바르게 놓인 조각은 어떤 풀이로 맞춰 가던 것이든 그대로 두고, 남은 자리를 나머지 조각으로 채운다.
// 정사각형 한 칸을 대각선으로 4등분한 작은 삼각형(1/4칸)을 단위로 삼아, 남은 1/4칸들을 조각 자리로 빈틈없이 덮는 경우를 백트래킹으로 찾는다.
const AREA = { L: 8, M: 4, S: 2, Q: 4, P: 4 }; // 1/4칸 개수
const qc = (i, j, q) => [[i + 0.5, j + 1 / 6], [i + 5 / 6, j + 0.5], [i + 0.5, j + 5 / 6], [i + 1 / 6, j + 0.5]][q];
const vkey = (vs) => vs.map((v) => Math.round(v[0] * 1e4) + ":" + Math.round(v[1] * 1e4)).sort().join("|");
let grid = null, plan = null;
function quarters(vs, idx) {
  const xs = vs.map((v) => v[0]), ys = vs.map((v) => v[1]), out = [];
  for (let i = Math.floor(Math.min(...xs) + 1e-6); i < Math.ceil(Math.max(...xs) - 1e-6); i++) for (let j = Math.floor(Math.min(...ys) + 1e-6); j < Math.ceil(Math.max(...ys) - 1e-6); j++)
    for (let q = 0; q < 4; q++) { const c = qc(i, j, q); if (inPoly(c, vs)) { const k = idx.get(i + "," + j + "," + q); if (k === undefined) return null; out.push(k); } }
  return out;
}
// 목표 모양 안의 1/4칸과, 조각마다 놓일 수 있는 자리(90° 돌리기 · 뒤집기 · 정수 칸 옮기기)를 미리 모두 만든다
function buildGrid() {
  const idx = new Map(); let n = 0; const xs = tgt.map((v) => v[0]), ys = tgt.map((v) => v[1]);
  const X0 = Math.floor(Math.min(...xs)), X1 = Math.ceil(Math.max(...xs)), Y0 = Math.floor(Math.min(...ys)), Y1 = Math.ceil(Math.max(...ys));
  for (let i = X0; i < X1; i++) for (let j = Y0; j < Y1; j++) for (let q = 0; q < 4; q++) if (inPoly(qc(i, j, q), tgt)) idx.set(i + "," + j + "," + q, n++);
  const pl = {}, byQ = {}, byKey = {};
  for (const k of Object.keys(BASE)) { pl[k] = []; byQ[k] = Array.from({ length: n }, () => []); byKey[k] = new Map();
    for (let r = 0; r < 4; r++) for (let f = 0; f < 2; f++) for (let x = X0 - 2; x <= X1 + 2; x++) for (let y = Y0 - 2; y <= Y1 + 2; y++) {
      const st = { a: (r * Math.PI) / 2, f: !!f, t: [x, y] }, vs = verts({ k, ...st }), key = vkey(vs); if (byKey[k].has(key)) continue;
      const qs = quarters(vs, idx); if (!qs || qs.length !== AREA[k]) continue;
      const P = { k, st, qs }; pl[k].push(P); byKey[k].set(key, P); qs.forEach((q) => byQ[k][q].push(P)); } }
  grid = { n, pl, byQ, byKey };
}
function cover(filled, need) {
  const out = [];
  const rec = () => {
    let e = -1; for (let i = 0; i < grid.n; i++) if (!filled[i]) { e = i; break; } if (e < 0) return true;
    for (const k in need) { if (!need[k]) continue; for (const P of grid.byQ[k][e]) {
      if (P.qs.some((q) => filled[q])) continue; P.qs.forEach((q) => { filled[q] = 1; }); need[k]--; out.push(P);
      if (rec()) return true; P.qs.forEach((q) => { filled[q] = 0; }); need[k]++; out.pop(); } }
    return false;
  };
  return rec() ? out : null;
}
const local = (p) => verts(p).map((v) => [v[0] - off[0], v[1] - off[1]]);
const sig = () => parts.map((p) => [p.a.toFixed(3), +p.f, p.t[0].toFixed(3), p.t[1].toFixed(3)].join()).join("|");
// 바르게 놓인 조각 가운데 가장 많이 남길 수 있는 묶음 + 나머지 자리
function makePlan() {
  if (!grid) buildGrid();
  const okP = parts.filter((p) => p.ok).map((p) => ({ p, P: grid.byKey[p.k].get(vkey(local(p))) })).filter((o) => o.P);
  const subs = [...Array(1 << okP.length).keys()].sort((a, b) => pop(b) - pop(a));
  for (const m of subs) {
    const keep = okP.filter((_, i) => (m >> i) & 1), filled = new Uint8Array(grid.n), need = { L: 2, M: 1, S: 2, Q: 1, P: 1 };
    keep.forEach((o) => { o.P.qs.forEach((q) => { filled[q] = 1; }); need[o.p.k]--; });
    const sol = cover(filled, need); if (!sol) continue;
    const ks = new Set(keep.map((o) => o.p)), freeP = parts.filter((p) => !ks.has(p));
    const place = sol.map((P) => { const p = freeP.splice(freeP.findIndex((q) => q.k === P.k), 1)[0]; return { p, st: P.st }; });
    return { keepSet: ks, keep: keep.length, out: parts.filter((p) => p.ok && !ks.has(p)), place };
  }
  return null;
}
const pop = (m) => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
function aside(o) { const i = parts.indexOf(o), c0 = cen(verts({ k: o.k, a: o.a, f: o.f, t: [0, 0] })); o.t = [HOMES[i][0] - c0[0], HOMES[i][1] - c0[1]]; }
function hint() {
  if (done) { msg("이미 완성했습니다"); return false; }
  if (!plan || plan.sig !== sig()) {
    plan = makePlan(); if (!plan) { queue = 0; msg("풀이를 찾지 못했습니다"); return false; }
    const kept = plan.keep ? `바르게 놓인 ${plan.keep}조각은 그대로 두고 ` : "";
    msg(plan.out.length ? `${kept}${plan.out.length}조각을 빼야 채울 수 있습니다` : `${kept}나머지 ${plan.place.length}조각으로 채웁니다`);
  }
  if (plan.out.length) { const o = plan.out.shift(); aside(o); moves++; sel = o; check(); plan.sig = sig(); return true; }
  const nx = plan.place.shift(); if (!nx) return false; const { p, st } = nx;
  const g = { a: st.a + 2 * Math.PI * Math.round((p.a - st.a) / (2 * Math.PI)), f: st.f, t: [st.t[0] + off[0], st.t[1] + off[1]] };
  // 그 자리를 막고 있는 조각은 옆으로 비킨다
  const dst = verts(p, g);
  parts.forEach((o) => { if (o !== p && !plan.keepSet.has(o) && samples(verts(o)).some((q) => inPoly(q, dst))) aside(o); });
  setState(p, g); sel = p; check(); plan.sig = sig();
  if (!done) msg(`${NAME[p.k]}을(를) 놓았습니다 · 남은 조각 ${plan.place.length}개`); return true;
}
const partAt = (e) => { const h = hit(e, meshes); return h ? h.object.userData.part : null; };

export default {
  id: "tangram", name: "칠교판", icon: "🔷", color: "#8fd0ff", short: "일곱 조각으로 그림자 채우기", how: "끌기 · 돌리기 · 뒤집기",
  info: `<b>칠교판</b>은 정사각형을 일곱 조각으로 나눈 옛 퍼즐입니다. 큰 삼각형 2, 중간 삼각형 1, 작은 삼각형 2, 정사각형 1, 평행사변형 1 — 작은 삼각형의 넓이를 1 로 두면 넓이는 4 · 4 · 2 · 1 · 1 · 2 · 2 = <b>16</b> 입니다. 어떤 모양을 만들어도 조각을 겹치지 않고 모두 쓰므로 <b>넓이는 늘 같습니다</b>. 볼록한 모양은 꼭 13가지만 만들 수 있다는 것이 1942년에 증명되었습니다.`,
  cam: [[0, 21, 12], [0, 0, 0.8]],
  init(g) {
    G = g;
    parts = KINDS.map(([k, c], i) => {
      const grp = new THREE.Group(), sh = new THREE.Shape(BASE[k].map((v) => new THREE.Vector2(v[0] * S, v[1] * S)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
      const mat = std(c, { roughness: 0.35, side: THREE.DoubleSide }), m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = true;
      const flipper = new THREE.Group(); flipper.add(m); grp.add(flipper); G.add(grp);
      const p = { k, c, g: grp, flipper, mat, a: 0, f: false, t: [0, 0], va: 0, vf: 1, ok: false }; m.userData.part = p; return p;
    });
    meshes = parts.map((p) => p.flipper.children[0]);
    ui.select("만들 모양", TARGETS.map((t, i) => [i, t[0]]), 0, (v) => setTarget(+v));
    ui.note("조각을 <b>끌어</b> 옮기면 가까운 꼭짓점에 딱 붙습니다. 끄는 동안 <b>휠</b>, 또는 <b>두 번 누르기</b>로 45° 씩 돕니다.");
    ui.button("⟲ 45° 돌리기 R", () => turn(sel, Math.PI / 4), true); ui.button("⟳ 반대로 E", () => turn(sel, -Math.PI / 4));
    ui.button("⇋ 뒤집기 F", () => turn(sel, 0, true));
    selT = ui.stat("고른 조각"); sName = ui.stat("모양"); sOk = ui.stat("제자리 조각"); sMoves = ui.stat("움직인 횟수");
    msg = ui.msg();
    ui.button("💡 다음 한 조각", () => { queue = 0; hint(); }); ui.button("🤖 스스로 풀기", () => { queue = 1; qT = 0.6; });
    ui.button("🔀 섞기", scramble); ui.button("가지런히 놓기", scatter);
    ui.note("<b>스스로 풀기</b>는 그림자 안에 바르게 놓인 조각을 — 어떤 풀이로 맞춰 가던 것이든 — 그대로 두고, 남은 자리를 나머지 조각으로 채우는 방법을 찾습니다. 정사각형 한 칸을 대각선으로 4등분한 작은 삼각형을 단위로 삼아 백트래킹합니다. 남은 자리를 채울 수 없으면 가장 적게 빼고 풉니다.");
    ui.note("평행사변형만은 뒤집어야 맞는 모양이 있습니다. 나머지 조각은 뒤집어도 돌린 것과 같습니다.");
    setTarget(0);
  },
  frame(dt, t) {
    if (queue) { qT += dt; if (qT > 0.7) { qT = 0; if (!hint()) queue = 0; } }
    const k = 1 - Math.exp(-dt * 14);
    for (const p of parts) {
      const tg = W(p.t[0], p.t[1]); tg.y = p === sel && drag ? 0.35 : 0;
      p.g.position.lerp(tg, k);
      let da = p.a - p.va; p.va += da * k; p.g.rotation.y = p.va;
      p.vf += ((p.f ? -1 : 1) - p.vf) * k; p.flipper.scale.x = Math.abs(p.vf) < 0.02 ? 0.02 : p.vf;
      p.mat.emissive.setHex(p.c).multiplyScalar(p === sel ? 0.3 : p === hov ? 0.14 : done ? 0.1 + 0.08 * Math.sin(t * 5) : 0);
    }
  },
  hover(e) { hov = partAt(e); return hov ? "grab" : ""; },
  down(e) {
    const p = partAt(e); if (!p) return false;
    const q = floorHit(e, 0.35); if (!q) return false;
    sel = p; drag = { p, dx: q.x / S - p.t[0], dy: -q.z / S - p.t[1], moved: false }; check(); return true;
  },
  move(e) {
    if (!drag) return; const q = floorHit(e, 0.35); if (!q) return;
    drag.p.t = [q.x / S - drag.dx, -q.z / S - drag.dy]; drag.moved = true;
  },
  up() { if (!drag) return; const p = drag.p, m = drag.moved; drag = null; if (m) { moves++; snap(p); } check(); },
  click(e) { if (!partAt(e)) { sel = null; check(); } },
  wheel(e) { if (drag) { const p = drag.p, c0 = cen(verts(p)); p.a += (e.deltaY > 0 ? -1 : 1) * Math.PI / 4; const c1 = cen(verts(p)); p.t = [p.t[0] + c0[0] - c1[0], p.t[1] + c0[1] - c1[1]]; } return true; },
  dbl(e) { const p = partAt(e); if (p) { sel = p; turn(p, Math.PI / 4); } },
  key(e) {
    const K = e.key.toLowerCase();
    if (K === "r") turn(sel, Math.PI / 4); else if (K === "e") turn(sel, -Math.PI / 4); else if (K === "f") turn(sel, 0, true);
    else if (K === "escape") { sel = null; check(); } else return false; return true;
  },
  test: { pl: () => { if (!grid) buildGrid(); return grid.pl; }, allSols: () => { if (!grid) buildGrid(); const out = [], f = new Uint8Array(grid.n), need = { L: 2, M: 1, S: 2, Q: 1, P: 1 }, cur = [];
    const rec = () => { let e = -1; for (let i = 0; i < grid.n; i++) if (!f[i]) { e = i; break; } if (e < 0) { out.push(cur.map((P) => ({ k: P.k, a: P.st.a, f: P.st.f, t: P.st.t }))); return; }
      for (const k in need) { if (!need[k]) continue; for (const P of grid.byQ[k][e]) { if (P.qs.some((q) => f[q])) continue; P.qs.forEach((q) => { f[q] = 1; }); need[k]--; cur.push(P); rec(); P.qs.forEach((q) => { f[q] = 0; }); need[k]++; cur.pop(); } } };
    rec(); return out; }, check, off: () => off, sols: () => TARGETS[ti][2], scramble, get plan() { return plan; }, makePlan, aside, setTarget, get queue() { return queue; }, get parts() { return parts; }, hint, get done() { return done; }, scr: (i) => { const c = cen(verts(parts[i])); return toScreen(W(c[0], c[1]).setY(0.3)); }, poly: () => tgt.map((v) => [v[0] + off[0], v[1] + off[1]]), W },
};
