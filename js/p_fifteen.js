// 15 퍼즐: 빈칸 쪽으로 타일을 밀어 차례대로 놓는다
import { THREE, std, ui, hit, floorHit, toScreen, labelTex, toast, toastOff } from "./core.js";

const T = 1.12;
let G, n = 4, grid = [], tiles = {}, meshes = [], blank = [0, 0], moves = 0, done = false, broken = false, queue = 0, qT = 0, drag = null, frame = null;
let sMoves, sPar, msg, sPlan;
const pos = (r, c) => new THREE.Vector3((c - (n - 1) / 2) * T, 0.25, (r - (n - 1) / 2) * T);
function find(v) { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (grid[r][c] === v) return [r, c]; }
// 풀 수 있는지: 뒤바뀐 쌍의 수(+ 짝수 판이면 빈칸의 줄)의 홀짝
function solvable() {
  const a = grid.flat().filter((v) => v); let inv = 0;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) inv++;
  return n % 2 ? inv % 2 === 0 : (inv + (n - 1 - blank[0])) % 2 === 0;
}
function show() {
  sMoves(`${moves}번`); sPar(solvable() ? "풀 수 있음 (짝)" : "풀 수 없음 (홀)");
  const ok = grid.flat().every((v, i) => v === (i + 1) % (n * n));
  if (ok && !done && moves) { done = true; queue = 0; msg(`완성! ${moves}번 밀었습니다`); toast("🎉 15 퍼즐 완성!"); }
  if (!ok) done = false;
}
function build() {
  for (const m of meshes) { G.remove(m); m.geometry.dispose(); m.material.forEach?.((x) => { x.map?.dispose(); x.dispose(); }); }
  if (frame) { G.remove(frame); frame.geometry.dispose(); }
  toastOff(); meshes = []; tiles = {}; grid = [];
  for (let r = 0; r < n; r++) { grid.push([]); for (let c = 0; c < n; c++) grid[r].push((r * n + c + 1) % (n * n)); }
  blank = [n - 1, n - 1]; moves = 0; done = false; broken = false; queue = 0;
  frame = new THREE.Mesh(new THREE.BoxGeometry(n * T + 0.5, 0.3, n * T + 0.5), std(0x3a2c1c, { roughness: 0.7 })); frame.position.y = 0.05; frame.receiveShadow = true; G.add(frame);
  const geo = new THREE.BoxGeometry(T * 0.94, 0.4, T * 0.94);
  for (let v = 1; v < n * n; v++) {
    const hue = (Math.floor((v - 1) / n) / n) * 0.7, col = new THREE.Color().setHSL(0.08 + hue, 0.65, 0.62);
    const side = std(col, { roughness: 0.4 }), topM = std(0xffffff, { roughness: 0.4, map: labelTex(String(v), "#" + col.getHexString(), "#17140a", 256, `800 ${v > 9 ? 128 : 150}px 'Noto Sans KR', sans-serif`) });
    const m = new THREE.Mesh(geo, [side, side, topM, side, side, side]); m.castShadow = m.receiveShadow = true; m.userData.v = v;
    const [r, c] = find(v); m.position.copy(pos(r, c)); G.add(m); meshes.push(m); tiles[v] = m;
  }
  plan = null; if (sPlan) sPlan("–"); show(); msg("빈칸 옆 타일을 누르거나 빈칸 쪽으로 끌어 보세요");
}
// 타일 (r, c) 가 빈칸과 같은 줄이면 그 사이 타일을 모두 민다
function slide(r, c) {
  const [br, bc] = blank; if (r !== br && c !== bc) return false; if (r === br && c === bc) return false;
  const dr = Math.sign(r - br), dc = Math.sign(c - bc);
  while (blank[0] !== r || blank[1] !== c) {
    const nr = blank[0] + dr, nc = blank[1] + dc; grid[blank[0]][blank[1]] = grid[nr][nc]; grid[nr][nc] = 0;
    blank = [nr, nc]; moves++;
  }
  show(); return true;
}
function shuffleB() {
  build(); let prev = null;
  for (let k = 0; k < n * n * 10; k++) {
    const opts = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => [blank[0] + a, blank[1] + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !(prev && a === prev[0] && b === prev[1]));
    const [a, b] = opts[Math.floor(Math.random() * opts.length)]; prev = [...blank]; slide(a, b);
  }
  moves = 0; done = false; plan = null; show(); msg("섞었습니다. 1부터 차례대로 맞춰 보세요");
}
// ── 스스로 풀기 ── 사람이 푸는 차례대로: 위의 줄부터 맞추고, 아래 두 줄은 왼쪽 세로 두 칸씩, 마지막 2 × 3 은 한꺼번에.
// 단계마다 '이번에 맞출 타일들 + 빈칸' 의 자리만 상태로 보고 너비 우선 탐색(BFS)으로 가장 짧은 길을 찾는다. 이미 맞춘 칸은 건드리지 않는다.
function stages() {
  const out = [];
  for (let r = 0; r < n - 2; r++) { const row = [...Array(n).keys()].map((c) => r * n + c), g = []; let i = n; while (i > 0) { const k = i >= 2 ? 2 : 1; g.unshift(row.slice(i - k, i)); i -= k; } out.push(...g); }
  for (let c = 0; c < n - 3; c++) out.push([(n - 2) * n + c, (n - 1) * n + c]);
  const last = []; for (let r = n - 2; r < n; r++) for (let c = n - 3; c < n; c++) if (r * n + c !== n * n - 1) last.push(r * n + c); out.push(last);
  return out;
}
function stagePath(g, bl, fixed, grp) {
  const N = n * n, at = new Map(); g.forEach((v, i) => at.set(v, i));
  const p0 = grp.map((cell) => at.get(cell + 1)), enc = (b, p) => p.reduce((k, v) => k * N + v, b);
  if (p0.every((v, j) => v === grp[j])) return [];
  const prev = new Map([[enc(bl, p0), null]]); let fr = [[bl, p0]];
  while (fr.length) { const nx = [];
    for (const [b, p] of fr) { const r = Math.floor(b / n), c = b % n;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = r + dr, d = c + dc; if (a < 0 || d < 0 || a >= n || d >= n) continue; const nb = a * n + d; if (fixed.has(nb)) continue;
        const q = p.map((v) => (v === nb ? b : v)), k = enc(nb, q); if (prev.has(k)) continue; prev.set(k, [enc(b, p), nb]);
        if (q.every((v, j) => v === grp[j])) { const path = []; let x = k; while (prev.get(x)) { const [pk, cell] = prev.get(x); path.unshift(cell); x = pk; } return path; }
        nx.push([nb, q]); } }
    fr = nx; }
  return null;
}
let plan = null, planKey = "";
function makePlan() {
  const g = grid.flat(); let bl = g.indexOf(0); const fixed = new Set(), path = [];
  for (const grp of stages()) {
    const ph = stagePath(g, bl, fixed, grp); if (!ph) return null;
    for (const cell of ph) { g[bl] = g[cell]; g[cell] = 0; bl = cell; } path.push(...ph); grp.forEach((c) => fixed.add(c));
  }
  return path;
}
function hint() {
  if (done) { msg("이미 맞춰져 있습니다"); return false; }
  if (!solvable()) { queue = 0; msg("홀짝이 맞지 않아 풀 수 없는 배치입니다 — 다시 섞어 보세요"); return false; }
  if (!plan || planKey !== grid.flat().join()) { plan = makePlan(); if (!plan) { queue = 0; msg("풀이를 찾지 못했습니다"); return false; } }
  if (!plan.length) return false;
  const cell = plan.shift(); slide(Math.floor(cell / n), cell % n); planKey = grid.flat().join(); sPlan(`${plan.length}번 더`);
  return true;
}
function breakIt() {
  const cells = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (grid[r][c]) cells.push([r, c]);
  const a = find(n * n - 2), b = find(n * n - 1); [grid[a[0]][a[1]], grid[b[0]][b[1]]] = [grid[b[0]][b[1]], grid[a[0]][a[1]]];
  broken = true; queue = 0; plan = null; show(); msg(`${n * n - 2} 과 ${n * n - 1} 을 바꿨습니다. 이제 아무리 밀어도 풀리지 않습니다`);
}
const tileAt = (e) => { const h = hit(e, meshes); return h ? h.object : null; };

export default {
  id: "fifteen", name: "15 퍼즐", icon: "🔢", color: "#ffd98a", short: "숫자 타일을 차례대로", how: "타일 밀기",
  info: `<b>15 퍼즐</b>은 1880년 미국에서 크게 유행했습니다. 타일 두 개를 바꿔 놓은 판은 <b>절대 풀 수 없습니다</b>. 타일을 한 번 밀 때마다 '거꾸로 놓인 쌍의 수 + 빈칸의 줄'의 <b>홀짝</b>이 바뀌지 않기 때문입니다(4×4 판). 그래서 가능한 배치의 꼭 절반만 풀 수 있습니다. 4 × 4 판은 어떤 배치든 <b>80번 이하</b>로 풀 수 있다는 것이 컴퓨터로 확인되었습니다.`,
  cam: [[0, 9.5, 6.5], [0, 0, 0.4]],
  init(g) {
    G = g;
    ui.select("판 크기", [[3, "3 × 3 (8 퍼즐)"], [4, "4 × 4 (15 퍼즐)"], [5, "5 × 5 (24 퍼즐)"]], 4, (v) => { n = +v; shuffleB(); });
    ui.note("빈칸과 같은 줄의 타일을 <b>누르거나</b> 빈칸 쪽으로 <b>끌면</b> 그 사이 타일이 한꺼번에 밀립니다.");
    ui.button("🔀 섞기", shuffleB, true); ui.button("처음 모양", () => { build(); });
    sMoves = ui.stat("민 횟수"); sPar = ui.stat("홀짝 검사");
    msg = ui.msg();
    ui.button("💡 다음 한 칸", () => { queue = 0; hint(); }); ui.button("🤖 스스로 풀기", () => { queue = 1; qT = 0.3; });
    sPlan = ui.stat("남은 풀이");
    ui.button("🙃 두 타일 바꾸기", breakIt);
    ui.note("'두 타일 바꾸기'를 누르면 풀 수 없는 판이 됩니다. 홀짝 검사가 어떻게 바뀌는지 보세요. <b>스스로 풀기</b>는 사람이 푸는 차례대로 윗줄부터 맞추고, 아래 두 줄은 왼쪽부터 세로 두 칸씩, 마지막 2 × 3 은 한꺼번에 맞춥니다. 단계마다 너비 우선 탐색으로 가장 짧은 길을 찾습니다.");
    shuffleB();
  },
  frame(dt) {
    if (queue) { qT += dt; if (qT > 0.06) { qT = 0; if (!hint()) queue = 0; } }
    const k = 1 - Math.exp(-dt * 16);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const v = grid[r][c]; if (v) tiles[v].position.lerp(pos(r, c), k); }
    for (const m of meshes) m.material[0].emissive.setHex(done ? 0x332a10 : 0);
  },
  hover(e) { const m = tileAt(e); if (!m) return ""; const [r, c] = find(m.userData.v); return r === blank[0] || c === blank[1] ? "pointer" : "not-allowed"; },
  down(e) { const m = tileAt(e); if (!m) return false; const q = floorHit(e, 0.45); drag = { v: m.userData.v, q, did: false }; return true; },
  move(e) {
    if (!drag || drag.did || !drag.q) return; const q = floorHit(e, 0.45); if (!q) return;
    const [r, c] = find(drag.v), dx = q.x - drag.q.x, dz = q.z - drag.q.z;
    // 빈칸 쪽으로 타일 반 칸 넘게 끌면 민다
    const tow = r === blank[0] ? Math.sign(blank[1] - c) * dx : c === blank[1] ? Math.sign(blank[0] - r) * dz : 0;
    if (tow > T * 0.4) { drag.did = true; if (broken) queue = 0; slide(r, c); }
  },
  up(e, moved) { if (drag && !drag.did && !moved) { const [r, c] = find(drag.v); if (!slide(r, c)) msg("빈칸과 같은 줄에 있는 타일만 밀 수 있습니다"); } drag = null; },
  key(e) {
    const K = e.key; const [br, bc] = blank, m = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, 1], ArrowRight: [0, -1] }[K];
    if (!m) return false; const r = br + m[0], c = bc + m[1]; if (r >= 0 && c >= 0 && r < n && c < n) slide(r, c); return true;
  },
  test: { shuffleB, get queue() { return queue; }, get plan() { return plan; }, get grid() { return grid; }, get done() { return done; }, scr: (v) => toScreen(tiles[v].position.clone().setY(0.45)), get blank() { return blank; } },
};
