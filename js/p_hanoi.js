// 하노이 탑: 맨 위 원판을 끌어 다른 기둥에 놓는다
import { THREE, std, textSprite, ui, hit, planeHit, toScreen, GOLD, toast, toastOff } from "./core.js";

const PX = [-3.7, 0, 3.7], DH = 0.36, TOP = 4.6, BASE = 0.3;
let G, N = 4, pegs = [[], [], []], discs = [], moves = 0, queue = [], anim = null, speed = 1, pegHits = [], dragS = null, sel = -1;
let sMoves, sMin, msg, MIN = 15;
const discY = (k) => BASE + DH * (k + 0.5);
const top = (p) => pegs[p][pegs[p].length - 1];
const pegOf = (d) => pegs.findIndex((p) => p.includes(d));
const legal = (a, b) => b >= 0 && b !== a && pegs[a].length > 0 && (!pegs[b].length || top(b) > top(a));
const nearPeg = (x) => { let b = -1, bd = 1.85; PX.forEach((px, i) => { const d = Math.abs(x - px); if (d < bd) { bd = d; b = i; } }); return b; };
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

function reset() {
  for (const d of discs) { G.remove(d); d.geometry.dispose(); d.material.dispose(); }
  toastOff(); discs = []; pegs = [[], [], []]; moves = 0; queue = []; anim = null; sel = -1;
  for (let i = 0; i < N; i++) {
    const r = 0.5 + 1.05 * (N > 1 ? i / (N - 1) : 0) * Math.min(1, N / 5 + 0.2);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, DH * 0.92, 40), std(new THREE.Color().setHSL(0.08 + 0.58 * (i / Math.max(1, N - 1)), 0.72, 0.6), { roughness: 0.35 }));
    d.castShadow = d.receiveShadow = true; G.add(d); discs.push(d);
  }
  for (let i = N - 1; i >= 0; i--) { pegs[0].push(i); discs[i].position.set(PX[0], discY(N - 1 - i), 0); }
  MIN = 2 ** N - 1; show(); msg("맨 위 원판을 끌어 다른 기둥에 놓으세요 (기둥을 눌러 집고 놓아도 됩니다)");
}
function show() { sMoves(`${moves}번`); sMin(MIN === 2 ** N - 1 ? `2^${N} − 1 = ${MIN}번` : `이 배치에서 ${MIN}번`); }
function startMove(a, b, from, k = 1) {
  const d = pegs[a].pop(), m = discs[d], y = discY(pegs[b].length); pegs[b].push(d); moves++; show();
  const pts = [m.position.clone()]; if (!from) pts.push(new THREE.Vector3(PX[a], TOP, 0));
  pts.push(new THREE.Vector3(PX[b], TOP, 0), new THREE.Vector3(PX[b], y, 0));
  anim = { m, pts, seg: 0, u: 0, k };
}
function back(a, m) { anim = { m, pts: [m.position.clone(), new THREE.Vector3(PX[a], TOP, 0), new THREE.Vector3(PX[a], discY(pegs[a].length - 1), 0)], seg: 0, u: 0, k: 2.2 }; }
function clickPeg(i) {
  if (anim || queue.length) return;
  if (sel < 0) { if (!pegs[i].length) return; sel = i; discs[top(i)].position.y = TOP; msg(`${"ABC"[i]} 기둥의 원판을 집었습니다`); return; }
  if (i === sel) { discs[top(i)].position.y = discY(pegs[i].length - 1); sel = -1; msg("원판을 다시 내려놓았습니다"); return; }
  if (!legal(sel, i)) { msg("큰 원판은 작은 원판 위에 놓을 수 없습니다"); return; }
  const a = sel; sel = -1; startMove(a, i, true); msg(`${"ABC"[a]} → ${"ABC"[i]}`);
}
// 어떤 배치에서든: 가장 큰 원판부터, 제자리가 아니면 그 위를 다른 기둥으로 치우고 옮긴다 (가장 적은 횟수)
function plan() {
  if (sel >= 0) { discs[top(sel)].position.y = discY(pegs[sel].length - 1); sel = -1; }
  const pos = []; pegs.forEach((p, i) => p.forEach((d) => { pos[d] = i; })); const out = [];
  const mv = (n, t) => { if (n < 0) return; if (pos[n] === t) { mv(n - 1, t); return; } const o = 3 - pos[n] - t; mv(n - 1, o); out.push([pos[n], t]); pos[n] = t; mv(n - 1, t); };
  mv(N - 1, 2); return out;
}
function solve() {
  if (anim || queue.length) return; const out = plan(); queue = out;
  msg(out.length ? `지금 자리에서 ${out.length}번 더 옮기면 끝납니다 — 스스로 풉니다` : "이미 다 옮겼습니다");
}
function next() {
  if (anim || queue.length) return; const out = plan();
  if (!out.length) { msg("이미 다 옮겼습니다"); return; }
  queue = [out[0]]; msg(`${"ABC"[out[0][0]]} → ${"ABC"[out[0][1]]} · 남은 횟수 ${out.length - 1}번`);
}
// 섞기: 원판마다 기둥을 아무렇게나 고르고, 기둥 안에서는 큰 것부터 쌓는다 (규칙에 맞는 배치)
function scramble() {
  reset(); let ok = false;
  while (!ok) { pegs = [[], [], []]; for (let i = N - 1; i >= 0; i--) pegs[Math.floor(Math.random() * 3)].push(i); ok = pegs[2].length < N && plan().length >= Math.ceil((2 ** N - 1) / 3); }
  pegs.forEach((p, k) => p.forEach((d, j) => discs[d].position.set(PX[k], discY(j), 0)));
  moves = 0; MIN = plan().length; show(); msg(`섞었습니다. 모두 C 기둥으로 옮겨 보세요 (가장 적게는 ${MIN}번)`);
}
function pegGlow(a = -1, b = -1) { pegHits.forEach((h, i) => { const on = i === b && b !== a; h.material.color.setHex(on && legal(a, b) ? GOLD : 0xff5a5a); h.material.opacity = on ? 0.07 : 0; }); }
const discAt = (e) => { const h = hit(e, discs); return h ? discs.indexOf(h.object) : -1; };

export default {
  id: "hanoi", name: "하노이 탑", icon: "🗼", color: "#ffb35c", short: "원판을 모두 다른 기둥으로", how: "원판 끌기",
  info: `<b>하노이 탑</b>은 1883년 프랑스 수학자 뤼카가 만든 퍼즐입니다. 원판 n 개를 옮기려면 위의 n − 1 개를 먼저 옆으로 치우고, 가장 큰 원판을 옮긴 뒤, 치워 둔 n − 1 개를 다시 올려야 합니다. 그래서 횟수는 a(n) = 2a(n − 1) + 1 이고 풀면 <b>2ⁿ − 1</b> 입니다. 원판 64개를 1초에 하나씩 옮기면 약 5800억 년이 걸립니다.`,
  cam: [[0, 6.2, 12], [0, 1.6, 0]],
  init(g) {
    G = g;
    const b = new THREE.Mesh(new THREE.BoxGeometry(12, BASE, 4), std(0x3a2c1c, { roughness: 0.7 })); b.position.y = BASE / 2; b.receiveShadow = b.castShadow = true; G.add(b);
    pegHits = PX.map((x, i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.7, 20), std(0xb08a4a, { metalness: 0.6, roughness: 0.3 })); m.position.set(x, BASE + 1.85, 0); m.castShadow = true; G.add(m);
      const lb = textSprite("ABC"[i], "#ffd98a", 0.55); lb.position.set(x, 0.45, 2.45); G.add(lb);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 4.6, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); h.position.set(x, 2.3, 0); h.userData.peg = i; G.add(h);
      return h;
    });
    ui.slider("원판 수", 1, 8, 1, N, (v) => v + "개", (v) => { N = v; reset(); });
    ui.slider("옮기는 빠르기", 0.3, 6, 0.1, speed, (v) => v.toFixed(1) + "배", (v) => { speed = v; });
    ui.button("💡 다음 한 수", next, true); ui.button("🤖 스스로 풀기", solve);
    ui.button("🔀 섞기", scramble); ui.button("처음부터", reset);
    sMoves = ui.stat("옮긴 횟수"); sMin = ui.stat("가장 적은 횟수");
    msg = ui.msg();
    ui.note("원판을 <b>끌어서</b> 옮깁니다. 놓을 수 있는 기둥은 금색, 놓을 수 없는 기둥은 빨간색으로 비칩니다.");
    ui.note("<b>섞기</b>는 원판을 세 기둥에 규칙에 맞게 아무렇게나 흩어 놓습니다. <b>스스로 풀기</b>는 가장 큰 원판부터 보며, 제자리가 아니면 그 위 원판들을 남은 기둥으로 치운 뒤 옮깁니다 — 어떤 배치에서든 가장 적은 횟수입니다.");
    ui.note("규칙은 둘뿐입니다. 한 번에 원판 하나만 옮기고, 큰 원판을 작은 원판 위에 놓지 않습니다. 원판이 하나 늘 때마다 가장 적은 횟수는 <b>두 배보다 1 많아집니다</b>.");
    reset();
  },
  frame(dt) {
    if (!anim && queue.length) { const [a, b] = queue.shift(); startMove(a, b, false); }
    if (!anim) return;
    let left = dt * 9 * speed * (anim.k || 1);
    while (anim && left > 0) {
      const p = anim.pts[anim.seg], q = anim.pts[anim.seg + 1], L = p.distanceTo(q) || 1e-6, step = Math.min(left, (1 - anim.u) * L);
      anim.u += step / L; left -= step; anim.m.position.lerpVectors(p, q, anim.u);
      if (anim.u >= 0.9999) { anim.seg++; anim.u = 0; if (anim.seg >= anim.pts.length - 1) { anim.m.position.copy(q); anim = null;
        if (pegs[2].length === N && !queue.length) { const best = moves === MIN; msg(best ? `완성! 가장 적은 횟수 ${moves}번으로 옮겼습니다` : `완성! ${moves}번 걸렸습니다 (가장 적게는 ${MIN}번)`); toast(best ? "🎉 완성! 가장 적은 횟수" : "🎉 완성!"); } } }
    }
  },
  hover(e) { if (anim || queue.length) return ""; const d = discAt(e); return d >= 0 && d === top(pegOf(d)) ? "grab" : ""; },
  down(e) {
    if (anim || queue.length) return false;
    const d = discAt(e); if (d < 0) return false; const a = pegOf(d);
    if (d !== top(a)) { msg("맨 위 원판만 옮길 수 있습니다"); return false; }
    dragS = { d, a, x: e.clientX, y: e.clientY, on: false }; return true;
  },
  move(e) {
    if (!dragS) return;
    if (!dragS.on) { if (Math.hypot(e.clientX - dragS.x, e.clientY - dragS.y) < 7) return; dragS.on = true;
      if (sel >= 0 && sel !== dragS.a) discs[top(sel)].position.y = discY(pegs[sel].length - 1); sel = -1; }
    const p = planeHit(e, plane); if (!p) return;
    const m = discs[dragS.d]; m.position.set(Math.max(-6, Math.min(6, p.x)), Math.max(BASE + DH, Math.min(TOP + 1.6, p.y)), 0);
    pegGlow(dragS.a, nearPeg(m.position.x));
  },
  up(e) {
    const s = dragS; dragS = null; pegGlow(); if (!s) return;
    if (!s.on) { clickPeg(s.a); return; }
    const m = discs[s.d], b = nearPeg(m.position.x);
    if (legal(s.a, b)) { startMove(s.a, b, true, 2.2); msg(`${"ABC"[s.a]} → ${"ABC"[b]}`); return; }
    if (b >= 0 && b !== s.a) msg("큰 원판은 작은 원판 위에 놓을 수 없습니다");
    back(s.a, m);
  },
  click(e) { const h = hit(e, pegHits); if (h) clickPeg(h.object.userData.peg); },
  test: { scramble, next, solve, get pegs() { return pegs; }, get moves() { return moves; }, get busy() { return !!anim || queue.length > 0; }, disc: (i) => toScreen(discs[i].getWorldPosition(new THREE.Vector3())), peg: (i) => toScreen(new THREE.Vector3(PX[i], 1.2, 0)) },
};
