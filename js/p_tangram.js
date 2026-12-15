// 칠교판: 일곱 조각을 끌고 돌리고 뒤집어 그림자 모양을 채운다
// 평면 좌표 (x, y) 는 정사각형 조각의 한 변을 1 로 둔 단위. 화면에서는 X = x·S, Z = −y·S.
import { THREE, std, ui, hit, floorHit, toScreen, GOLD, toast, toastOff } from "./core.js";

const S = 1.25, H = 0.32, R = Math.SQRT1_2; // R = √2 / 2
const BASE = { L: [[0, 0], [2, 0], [0, 2]], M: [[0, 0], [2, 0], [1, 1]], S: [[0, 0], [1, 0], [0, 1]], Q: [[0, 0], [1, 0], [1, 1], [0, 1]], P: [[0, 0], [1, 0], [2, 1], [1, 1]] };
const KINDS = [["L", 0xff8f8f], ["L", 0x8fd0ff], ["M", 0xffd98a], ["S", 0x8be8b0], ["S", 0xc9b0ff], ["Q", 0xff9f7a], ["P", 0xe8ecff]];
const NAME = { L: "큰 삼각형", M: "중간 삼각형", S: "작은 삼각형", Q: "정사각형", P: "평행사변형" };
// [이름, 테두리, 풀이 하나 [종류, 90°×r, 뒤집기, x, y]] — 풀이는 미리 컴퓨터로 찾아 확인했다.
// 고양이 · 주전자 · 똑바른 정사각형 · 산은 45° 기울어진 조각이 꼭 들어가는 모양으로, 조각을 맞대어 만든 뒤 스스로 풀기 탐색으로 풀이를 확인했다(√2/2 가 든 좌표).
// 장화부터 사과까지는 조각 7개를 변끼리 맞대어 무작위로 이어 붙인 실루엣 가운데 무엇처럼 보이는 것을 골랐다.
const TARGETS = [["정사각형",[[2,0],[4,2],[2,4],[0,2]],[["L",2,0,2,2],["L",1,0,2,2],["P",1,1,3,2],["S",3,0,2,2],["Q",0,0,2,2],["S",0,0,2,3],["M",3,0,3,3]]],["큰 삼각형",[[0,0],[4,0],[0,4]],[["L",1,0,2,0],["P",1,1,1,2],["S",3,0,0,2],["Q",0,0,0,2],["S",0,0,0,3],["M",3,0,1,3],["L",0,0,2,0]]],["평행사변형",[[0,0],[4,0],[6,2],[2,2]],[["L",1,0,2,0],["L",0,0,2,0],["P",0,1,4,1],["M",2,0,5,1],["S",2,0,4,2],["Q",0,0,4,1],["S",3,0,5,2]]],["사다리꼴",[[0,0],[6,0],[4,2],[2,2]],[["L",1,0,2,0],["Q",0,0,2,0],["P",0,0,2,1],["S",3,0,2,2],["S",0,0,3,0],["M",1,0,4,0],["L",0,0,4,0]]],["집",[[0,0],[2,0],[2,2],[3,2],[1,4],[-1,2],[0,2]],[["L",1,0,1,2],["L",1,0,2,0],["S",3,0,0,1],["Q",0,0,0,1],["P",1,1,2,3],["M",3,0,1,4],["S",0,0,2,2]]],["직사각형",[[0,0],[4,0],[4,2],[0,2]],[["L",0,0,0,0],["L",2,0,2,2],["Q",0,0,2,0],["P",0,0,2,1],["S",3,0,2,2],["S",0,0,3,0],["M",1,0,4,0]]],["화살표",[[1,0],[3,0],[3,-1],[5,1],[3,3],[3,2],[1,2]],[["L",0,0,1,0],["L",2,0,3,2],["P",1,1,4,1],["S",3,0,3,1],["Q",0,0,3,1],["S",0,0,3,2],["M",3,0,4,2]]],["로켓",[[-1,0],[3,0],[2,1],[2,3],[1,4],[0,3],[0,1]],[["L",1,0,1,0],["L",3,0,0,3],["M",0,0,0,3],["Q",0,0,1,0],["S",1,0,2,1],["P",1,1,2,3],["S",0,0,2,0]]],["돛단배",[[0,0],[3,0],[4,1],[2,3],[0,1],[-1,1]],[["P",0,1,1,0],["S",2,0,1,1],["L",1,0,2,1],["Q",0,0,1,0],["S",0,0,2,0],["M",2,0,4,1],["L",0,0,2,1]]],["고양이",[[0, 0],[2, 0],[3, 1],[3, 2],[2, 1],[2, 2],[1, 3],[1, 3 + 2 * R],[1 - R, 3 + R],[1 - 2 * R, 3 + 2 * R],[1 - 2 * R, 3],[1 - R, 3 - R],[0, 2]],[]],["주전자",[[1, 1],[3, 1],[3, 1.5],[4, 2.5],[4, 3.5],[3, 2.5],[3, 4],[2 + R, 3 + R],[2, 3 + 2 * R],[2 - R, 3 + R],[1, 4],[1, 3],[0, 2]],[]],["똑바른 정사각형",[[2 * R, 2 * R],[2 * R, 6 * R],[-2 * R, 6 * R],[-2 * R, 2 * R]],[]],["산 (큰 삼각형)",[[0, 0],[-4 * R, -4 * R],[4 * R, -4 * R]],[]],["장화",[[-1, -4],[-1 + 4 * R, -4],[-1 + 2 * R, -4 + 2 * R],[1, -2],[1, 0],[-1, 0]],[]],["다리미",[[3, 0],[2, 1],[2, 2],[3, 3],[1, 3],[1, 2],[0, 2],[-2, 0]],[]],["의자",[[0, 1],[-1, 2],[-1, 0],[-2, 0],[-3, -1],[-4, -1],[-4, -2],[0, -2]],[]],["망치",[[-1, 0],[-1, -1],[0, -2],[1, -1],[3, -1],[3, 0],[1, 0],[0, 1],[-2, 1],[-2, -1]],[]],["새총",[[0, 0],[0, -3],[1, -3],[1, 0],[3, 2],[1, 2],[1 - 1.5 * R, 2 - 1.5 * R],[-1.5 * R, 3 - 1.5 * R],[-1.5 * R, 1 - 1.5 * R],[-1, 0]],[]],["사과",[[1, 2],[0, 1],[0, 0],[1, -1],[2, -1],[3, 0],[3, 3],[2, 2]],[]]];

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
function setTarget(i) { ti = i; tgt = TARGETS[i][1]; plan = null; layout(); scatter(); }
// ── 스스로 풀기 ── 바르게 놓인 조각은 어떤 풀이로 맞춰 가던 것이든(45° 돌린 것도) 그대로 두고, 남은 자리를 나머지 조각으로 채운다.
// 방법: 아직 빈 자리의 '가장 아래 · 가장 왼쪽 모서리'를 찾는다. 그 모서리를 덮는 조각은 꼭짓점이 거기 있고 한 변이 빈 자리의 변을 따라가야 하므로,
// 조각 · 45° 방향 8가지 · 뒤집기 · 꼭짓점을 맞춰 보며 들어가는 것만 넣는다. 막히면 되돌아간다(백트래킹).
const TILTED = new Set(["고양이", "주전자", "똑바른 정사각형", "산 (큰 삼각형)", "장화"]);
let plan = null;
const NEED = { L: 2, M: 1, S: 2, Q: 1, P: 1 };
const area = (vs) => vs.reduce((s, v, i) => { const w = vs[(i + 1) % vs.length]; return s + v[0] * w[1] - w[0] * v[1]; }, 0) / 2;
const dirOf = (dx, dy) => (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
const vkey = (vs) => vs.map((v) => Math.round(v[0] * 1e4) + ":" + Math.round(v[1] * 1e4)).sort().join("|");
// 조각마다: 방향 8 × 뒤집기 2 (같은 모양은 하나로), 꼭짓점마다 '나가는 변의 방향'
const ORI = {};
for (const k of Object.keys(BASE)) { ORI[k] = []; const seen = new Set();
  for (let m = 0; m < 8; m++) for (let f = 0; f < 2; f++) {
    let vs = verts({ k, a: (m * Math.PI) / 4, f: !!f, t: [0, 0] }); const key = vkey(vs); if (seen.has(key)) continue; seen.add(key);
    const st = { a: (m * Math.PI) / 4, f: !!f }; if (area(vs) < 0) vs = [...vs].reverse();
    vs.forEach((v, i) => { const w = vs[(i + 1) % vs.length]; ORI[k].push({ st, vs, v, d: dirOf(w[0] - v[0], w[1] - v[1]) }); });
  } }
// 조각 안쪽을 고루 찍은 점들 (겹침 검사용)
function dense(vs) {
  const c = cen(vs), out = [c];
  vs.forEach((v, i) => { const w = vs[(i + 1) % vs.length], mid = [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2];
    for (const s of [0.35, 0.7, 0.93]) for (const q of [v, mid, [(2 * v[0] + w[0]) / 3, (2 * v[1] + w[1]) / 3], [(v[0] + 2 * w[0]) / 3, (v[1] + 2 * w[1]) / 3]]) out.push([c[0] + s * (q[0] - c[0]), c[1] + s * (q[1] - c[1])]); });
  return out;
}
const shrink = (vs, s) => { const c = cen(vs); return vs.map((v) => [c[0] + s * (v[0] - c[0]), c[1] + s * (v[1] - c[1])]); };
function search(T, placed, need, limit, onSol) {
  let nodes = 0; const out = [];
  const free = (q) => inPoly(q, T) && !placed.some((vs) => inPoly(q, vs));
  const corner = () => {
    let best = null;
    for (const V of [T, ...placed].flat()) {
      const open = []; for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; open.push(free([V[0] + 1e-4 * Math.cos(a), V[1] + 1e-4 * Math.sin(a)])); }
      if (!open.some(Boolean)) continue;
      if (!best || V[1] < best.V[1] - 1e-7 || (Math.abs(V[1] - best.V[1]) < 1e-7 && V[0] < best.V[0] - 1e-7)) {
        let d = -1; for (let k = 0; k < 8; k++) if (open[k] && !open[(k + 7) % 8]) { d = k; break; } if (d >= 0) best = { V, d }; }
    }
    return best;
  };
  const ok = (vs) => {
    if (!dense(vs).every(free)) return false;
    const sh = shrink(vs, 0.995); for (const w of [T, ...placed].flat()) if (inPoly(w, sh)) return false;
    for (const o of placed) for (const w of o) if (inPoly(w, sh)) return false;
    return true;
  };
  const rec = () => {
    if (++nodes > limit) throw 0;
    if (!Object.values(need).some(Boolean)) { if (onSol) { onSol(out.map((o) => ({ k: o.k, st: { ...o.st, t: [...o.st.t] } }))); return false; } return true; }
    const c = corner(); if (!c) return false;
    for (const k in need) { if (!need[k]) continue; const tried = new Set();
      for (const o of ORI[k]) { if (o.d !== c.d) continue;
        const t = [c.V[0] - o.v[0], c.V[1] - o.v[1]], vs = o.vs.map((v) => [v[0] + t[0], v[1] + t[1]]), key = vkey(vs); if (tried.has(key)) continue; tried.add(key);
        if (!ok(vs)) continue;
        placed.push(vs); need[k]--; out.push({ k, st: { a: o.st.a, f: o.st.f, t } });
        if (rec()) return true; placed.pop(); need[k]++; out.pop(); } }
    return false;
  };
  try { return rec() ? out : null; } catch (e) { return undefined; }
}
const tpoly = () => tgt.map((v) => [v[0] + off[0], v[1] + off[1]]);
const sig = () => parts.map((p) => [p.a.toFixed(3), +p.f, p.t[0].toFixed(3), p.t[1].toFixed(3)].join()).join("|");
// 바르게 놓인 조각 가운데 가장 많이 남길 수 있는 묶음 + 나머지 자리
function makePlan() {
  const T = tpoly(), okP = parts.filter((p) => p.ok);
  const subs = [...Array(1 << okP.length).keys()].sort((a, b) => pop(b) - pop(a));
  for (const m of subs) {
    const keep = okP.filter((_, i) => (m >> i) & 1), need = { ...NEED }; keep.forEach((p) => need[p.k]--);
    const sol = search(T, keep.map((p) => verts(p)), need, 4e4); if (!sol) continue;
    const ks = new Set(keep), freeP = parts.filter((p) => !ks.has(p));
    const place = sol.map((P) => { const p = freeP.splice(freeP.findIndex((q) => q.k === P.k), 1)[0]; return { p, st: P.st }; });
    return { keepSet: ks, keep: keep.length, out: okP.filter((p) => !ks.has(p)), place };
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
    // 모든 풀이를 찾아 보니 45° 기울어진 조각이 꼭 들어가는 모양은 이 다섯뿐이고, 나머지 모양의 풀이에는 45° 조각이 하나도 없다
    const no45 = !TILTED.has(TARGETS[ti][0]), odd = !no45 ? [] : plan.out.filter((p) => ((Math.round(p.a / (Math.PI / 4)) % 2) + 2) % 2).map((p) => NAME[p.k]);
    msg(plan.out.length ? `${kept}${plan.out.length}조각을 빼야 채울 수 있습니다${odd.length ? ` — ${odd.join(", ")}처럼 45° 기울어진 조각은 이 모양의 어떤 풀이에도 들어가지 않습니다` : ""}` : `${kept}나머지 ${plan.place.length}조각으로 채웁니다`);
  }
  if (plan.out.length) { const o = plan.out.shift(); aside(o); moves++; sel = o; check(); plan.sig = sig(); return true; }
  const nx = plan.place.shift(); if (!nx) return false; const { p, st } = nx;
  const g = { a: st.a + 2 * Math.PI * Math.round((p.a - st.a) / (2 * Math.PI)), f: st.f, t: st.t };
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
    ui.note("<b>스스로 풀기</b>는 그림자 안에 바르게 놓인 조각을 — 어떤 풀이로 맞춰 가던 것이든 — 그대로 두고, 남은 자리를 나머지 조각으로 채우는 방법을 찾습니다. 빈 자리의 가장 아래 · 왼쪽 모서리에 맞는 조각을 45° 방향 8가지와 뒤집기로 모두 끼워 보는 백트래킹입니다. 남은 자리를 채울 수 없으면 가장 적게 빼고 풉니다.");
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
  test: { allSols: () => { const res = []; search(tpoly(), [], { ...NEED }, 3e6, (x) => res.push(x)); return res; }, check, off: () => off, sols: () => TARGETS[ti][2], scramble, get plan() { return plan; }, makePlan, aside, setTarget, get queue() { return queue; }, get parts() { return parts; }, hint, get done() { return done; }, scr: (i) => { const c = cen(verts(parts[i])); return toScreen(W(c[0], c[1]).setY(0.3)); }, poly: () => tgt.map((v) => [v[0] + off[0], v[1] + off[1]]), W },
};
