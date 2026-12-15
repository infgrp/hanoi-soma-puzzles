// N 퀸: 서로 잡을 수 없게 퀸 N 개를 판에 놓는다
import { THREE, std, ui, hit, floorHit, toScreen, toast, toastOff, camera, controls } from "./core.js";

const COUNT = { 4: 2, 5: 10, 6: 4, 7: 40, 8: 92, 9: 352, 10: 724 };
let G, n = 8, Q = [], meshes = [], board = null, cells = [], drag = null, hov = null, moves = 0, done = false, found = new Set(), lines = null, queue = 0, qT = 0;
let sPlaced, sClash, sFound, msg;
const W = (r, c) => new THREE.Vector3(c - (n - 1) / 2, 0, r - (n - 1) / 2);
const onB = (q) => q.r >= 0;
const clash = (a, b) => a.r === b.r || a.c === b.c || Math.abs(a.r - b.r) === Math.abs(a.c - b.c);
// 퀸 모양: 돌림체(받침 · 허리 · 왕관)
const queenGeo = (() => {
  const P = [[0, 0], [0.36, 0], [0.36, 0.08], [0.28, 0.14], [0.17, 0.24], [0.13, 0.5], [0.11, 0.66], [0.22, 0.72], [0.14, 0.78], [0.2, 0.92], [0.06, 0.98], [0.08, 1.04], [0, 1.08]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(P, 32);
})();
function trayPos(i) { const side = i % 2 ? 1 : -1, k = Math.floor(i / 2); return new THREE.Vector3(side * ((n - 1) / 2 + 2.2), 0, (k - (Math.ceil(n / 2) - 1) / 2) * 1.1); }
function show() {
  const on = Q.filter(onB); let bad = 0;
  for (const q of on) q.bad = on.some((o) => o !== q && clash(o, q)); bad = on.filter((q) => q.bad).length;
  sPlaced(`${on.length} / ${n}개`); sClash(bad ? `${bad}개가 서로 잡힘` : "없음");
  if (on.length === n && !bad) {
    const k = [...on].sort((a, b) => a.r - b.r).map((q) => q.c).join(",");
    if (!done) { done = true; queue = 0; const nw = !found.has(k); found.add(k); msg(nw ? `완성! 새 풀이를 찾았습니다 (${found.size}가지째)` : "완성! 이미 찾은 풀이입니다"); toast(nw ? `🎉 ${found.size}번째 풀이!` : "🎉 완성!"); }
  } else done = false;
  sFound(`${found.size} / ${COUNT[n]}가지`);
}
function build() {
  for (const m of [...meshes, ...cells]) { G.remove(m); } if (board) G.remove(board); meshes = []; cells = []; found = new Set();
  board = new THREE.Mesh(new THREE.BoxGeometry(n + 0.6, 0.24, n + 0.6), std(0x3a2c1c, { roughness: 0.7 })); board.position.y = -0.1; board.receiveShadow = true; G.add(board);
  const cg = new THREE.BoxGeometry(0.98, 0.06, 0.98);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const m = new THREE.Mesh(cg, std((r + c) % 2 ? 0x6b4a2c : 0xe8d2aa, { roughness: 0.6 })); m.position.copy(W(r, c)).setY(0.03); m.receiveShadow = true; m.userData = { r, c }; G.add(m); cells.push(m); }
  Q = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(queenGeo, std(0xf4f1ea, { roughness: 0.25, metalness: 0.1 })); m.castShadow = true; const q = { r: -1, c: -1, i, m, bad: false }; m.userData.q = q; m.position.copy(trayPos(i)); G.add(m); meshes.push(m); Q.push(q); }
  toastOff(); moves = 0; done = false; queue = 0; show(); msg("퀸을 끌어 판에 놓아 보세요. 같은 줄 · 같은 칸 · 대각선에 둘이 있으면 안 됩니다");
  const D = n + 4; camera.position.set(0, D * 1.05, D * 0.75); controls.target.set(0, 0, 0.3);
}
// 모든 풀이를 백트래킹으로 미리 구해 두고(10 × 10 도 724가지), 지금 판과 가장 많이 겹치는 풀이를 고른다
const SOLS = {};
function allSols() {
  if (SOLS[n]) return SOLS[n]; const out = [], cols = [];
  const rec = (r) => { if (r === n) { out.push([...cols]); return; } for (let c = 0; c < n; c++) { let ok = true; for (let i = 0; i < r; i++) if (cols[i] === c || Math.abs(cols[i] - c) === r - i) { ok = false; break; } if (ok) { cols[r] = c; rec(r + 1); } } };
  rec(0); return (SOLS[n] = out);
}
function best() {
  const on = Q.filter(onB); let top = -1, pick = [];
  for (const s of allSols()) { const k = on.filter((q) => s[q.r] === q.c).length; if (k > top) { top = k; pick = [s]; } else if (k === top) pick.push(s); }
  return { sol: pick[Math.floor(Math.random() * pick.length)], keep: top };
}
// 한 번에 퀸 하나: 풀이와 어긋난 퀸은 비어 있는 풀이 칸으로 옮기고, 그다음 판 밖의 퀸을 놓는다
function hint() {
  const on = Q.filter(onB); if (on.length === n && !on.some((q) => q.bad)) { msg("이미 완성했습니다"); return false; }
  const { sol, keep } = best();
  const miss = sol.map((c, r) => [r, c]).filter(([r, c]) => !on.some((q) => q.r === r && q.c === c));
  const wrong = on.filter((q) => sol[q.r] !== q.c).sort((a, b) => b.bad - a.bad);
  const q = wrong[0] || Q.find((x) => !onB(x)), [r, c] = miss[0];
  const from = onB(q) ? `${q.r + 1}번째 줄의 퀸을 ` : "";
  place(q, r, c); if (!done) msg(`${from}${r + 1}번째 줄 ${c + 1}번째 칸에 놓았습니다 · 그대로 둔 퀸 ${keep}개, 남은 ${miss.length - 1}번`); return true;
}
// 섞기: 퀸 절반 이상을 판에 아무렇게나 (서로 잡혀도 된다)
function scramble() {
  toastOff();
  Q.forEach((q) => { q.r = q.c = -1; }); const cells = [...Array(n * n).keys()].sort(() => Math.random() - 0.5);
  const k = Math.ceil(n / 2) + Math.floor(Math.random() * (n - Math.ceil(n / 2) + 1));
  for (let i = 0; i < k; i++) { Q[i].r = Math.floor(cells[i] / n); Q[i].c = cells[i] % n; }
  moves = 0; done = false; queue = 0; show(); if (done) { scramble(); return; } msg("섞었습니다. 서로 잡히는 퀸을 옮겨 풀어 보세요");
}
function place(q, r, c) { q.r = r; q.c = c; moves++; show(); }
function attackLines(q, r, c) {
  if (lines) { G.remove(lines); lines.geometry.dispose(); lines = null; } if (r < 0) return;
  const pts = []; const add = (dr, dc) => { let a = r, b = c; while (a + dr >= 0 && a + dr < n && b + dc >= 0 && b + dc < n) { a += dr; b += dc; } pts.push(W(r, c).setY(0.08), W(a, b).setY(0.08)); };
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) add(dr, dc);
  lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xff6a5a, transparent: true, opacity: 0.8 })); G.add(lines);
}
const queenAt = (e) => { const h = hit(e, meshes); return h ? h.object.userData.q : null; };
const cellOf = (p) => { const c = Math.round(p.x + (n - 1) / 2), r = Math.round(p.z + (n - 1) / 2); return r >= 0 && c >= 0 && r < n && c < n ? [r, c] : null; };

export default {
  id: "queens", name: "여덟 퀸", icon: "♛", color: "#f4f1ea", short: "서로 잡지 않게 퀸 놓기", how: "퀸 끌어 놓기",
  info: `체스의 <b>퀸</b>은 가로 · 세로 · 대각선으로 몇 칸이든 갈 수 있습니다. 8 × 8 판에 퀸 8개를 서로 잡지 않게 놓는 방법은 <b>92가지</b>이고, 돌리거나 뒤집어 같은 것을 하나로 세면 12가지입니다. 1848년에 처음 나온 문제로 가우스도 풀어 보았습니다. 한 줄에 하나씩 놓아 보다가 막히면 되돌아가는 방법을 <b>백트래킹</b>이라 합니다.`,
  cam: [[0, 12, 9], [0, 0, 0.3]],
  init(g) {
    G = g;
    ui.select("판 크기", Object.keys(COUNT).map((k) => [k, `${k} × ${k} (풀이 ${COUNT[k]}가지)`]), 8, (v) => { n = +v; build(); });
    ui.note("퀸을 <b>끌어</b> 칸에 놓습니다. 끄는 동안 그 퀸이 잡는 길이 빨간 선으로 보이고, 서로 잡히는 퀸은 빨갛게 빛납니다. 판 밖에 놓으면 빠집니다.");
    sPlaced = ui.stat("놓은 퀸"); sClash = ui.stat("서로 잡힘"); sFound = ui.stat("찾은 풀이");
    msg = ui.msg();
    ui.button("💡 다음 한 개", () => { queue = 0; hint(); }, true); ui.button("🤖 스스로 풀기", () => { queue = 1; qT = 0.4; });
    ui.button("🔀 섞기", scramble); ui.button("모두 빼기", () => { Q.forEach((q) => { q.r = q.c = -1; }); done = false; show(); });
    ui.note("<b>스스로 풀기</b>는 백트래킹으로 모든 풀이를 구해 두고, 지금 판의 퀸과 <b>가장 많이 겹치는 풀이</b>를 골라 어긋난 퀸만 옮깁니다. 그래서 옮기는 횟수가 가장 적습니다.");
    build();
  },
  enter() { const D = n + 4; camera.position.set(0, D * 1.05, D * 0.75); controls.target.set(0, 0, 0.3); },
  frame(dt, t) {
    if (queue) { qT += dt; if (qT > 0.45) { qT = 0; if (!hint()) queue = 0; } }
    const k = 1 - Math.exp(-dt * 14);
    for (const q of Q) {
      if (drag && drag.q === q) continue;
      const tg = onB(q) ? W(q.r, q.c).setY(0.06) : trayPos(q.i); q.m.position.lerp(tg, k);
      q.m.material.emissive.setHex(q.bad ? 0xff2a1a : done ? 0xffc84a : q === hov ? 0x555555 : 0).multiplyScalar(q.bad ? 0.45 + 0.2 * Math.sin(t * 8) : done ? 0.25 : 1);
    }
  },
  hover(e) { hov = queenAt(e); return hov ? "grab" : ""; },
  down(e) { const q = queenAt(e); if (!q) return false; drag = { q, from: [q.r, q.c] }; q.m.material.emissive.setHex(0x333333); return true; },
  move(e) {
    if (!drag) return; const p = floorHit(e, 0.4); if (!p) return;
    drag.q.m.position.set(p.x, 0.45, p.z); const rc = cellOf(p); attackLines(drag.q, rc ? rc[0] : -1, rc ? rc[1] : -1);
  },
  up(e, moved) {
    if (!drag) return; const q = drag.q; drag = null; attackLines(null, -1);
    if (!moved) return; const rc = cellOf(q.m.position);
    if (!rc) { place(q, -1, -1); return; }
    const other = Q.find((o) => o !== q && o.r === rc[0] && o.c === rc[1]); if (other) { other.r = q.r; other.c = q.c; }
    place(q, rc[0], rc[1]);
  },
  test: { scramble, hint, get queue() { return queue; }, get Q() { return Q; }, get done() { return done; }, scr: (i) => toScreen(Q[i].m.position.clone().setY(0.6)), cell: (r, c) => toScreen(W(r, c).setY(0.1)), get found() { return found.size; } },
};
