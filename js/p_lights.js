// 라이트 아웃: 칸을 누르면 그 칸과 상하좌우가 뒤집힌다. 모두 끄기
import { THREE, std, ui, hit, toScreen, toast, toastOff } from "./core.js";

const T = 1.15;
let G, n = 5, on = [], meshes = [], frame = null, presses = 0, done = false, plan = null, queue = 0, qT = 0, showPlan = false;
let sOn, sPress, sMin, msg;
const pos = (r, c) => new THREE.Vector3((c - (n - 1) / 2) * T, 0, (r - (n - 1) / 2) * T);
const ON = new THREE.Color(0xffd36a), OFF = new THREE.Color(0x343a58);
function press(r, c, count = true) {
  for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = r + dr, b = c + dc; if (a >= 0 && b >= 0 && a < n && b < n) on[a * n + b] ^= 1; }
  meshes[r * n + c].userData.kick = 1;
  if (count) presses++; plan = solve(); show();
}
// 2를 법으로 하는 연립방정식 (가우스 소거). 눌러야 할 칸의 모음 x: A x = on
function solve() {
  const N = n * n, A = [];
  for (let i = 0; i < N; i++) { const row = new Uint8Array(N + 1), r = Math.floor(i / n), c = i % n;
    for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = r + dr, b = c + dc; if (a >= 0 && b >= 0 && a < n && b < n) row[a * n + b] = 1; }
    row[N] = on[i]; A.push(row); }
  const piv = []; let rk = 0;
  for (let col = 0; col < N && rk < N; col++) {
    let p = -1; for (let i = rk; i < N; i++) if (A[i][col]) { p = i; break; } if (p < 0) continue;
    [A[rk], A[p]] = [A[p], A[rk]];
    for (let i = 0; i < N; i++) if (i !== rk && A[i][col]) for (let j = col; j <= N; j++) A[i][j] ^= A[rk][j];
    piv.push(col); rk++;
  }
  for (let i = rk; i < N; i++) if (A[i][N]) return null;
  // 자유 변수를 모두 바꿔 보며 가장 적게 누르는 풀이를 고른다 (5×5 는 자유 변수 2개)
  const freeV = [...Array(N).keys()].filter((c) => !piv.includes(c)); let best = null;
  for (let m = 0; m < 1 << freeV.length; m++) {
    const x = new Uint8Array(N); freeV.forEach((f, k) => { x[f] = (m >> k) & 1; });
    for (let i = rk - 1; i >= 0; i--) { const c = piv[i]; let v = A[i][N]; for (let j = c + 1; j < N; j++) if (A[i][j]) v ^= x[j]; x[c] = v; }
    if (!best || x.reduce((s, v) => s + v, 0) < best.reduce((s, v) => s + v, 0)) best = x;
  }
  return best;
}
function show() {
  const k = on.reduce((s, v) => s + v, 0); sOn(`${k}개`); sPress(`${presses}번`);
  sMin(plan ? `${plan.reduce((s, v) => s + v, 0)}번 더` : "풀 수 없음");
  if (!k && !done && presses) { done = true; queue = 0; msg(`완성! ${presses}번 눌러 모두 껐습니다`); toast("🎉 불을 모두 껐습니다!"); }
  if (k) done = false;
}
function build() {
  for (const m of meshes) { G.remove(m); m.material.dispose(); } if (frame) G.remove(frame);
  meshes = []; on = new Array(n * n).fill(0);
  frame = new THREE.Mesh(new THREE.BoxGeometry(n * T + 0.5, 0.3, n * T + 0.5), std(0x22242f, { roughness: 0.6, metalness: 0.3 })); frame.position.y = 0.05; frame.receiveShadow = true; G.add(frame);
  const geo = new THREE.BoxGeometry(T * 0.86, 0.34, T * 0.86);
  for (let i = 0; i < n * n; i++) { const m = new THREE.Mesh(geo, std(0x1b1e30, { roughness: 0.3, metalness: 0.1 })); m.position.copy(pos(Math.floor(i / n), i % n)).setY(0.36); m.castShadow = m.receiveShadow = true; m.userData = { i, kick: 0, v: 0 }; G.add(m); meshes.push(m); }
}
function newGame() {
  toastOff(); build(); presses = 0; done = false; queue = 0;
  // 무작위로 눌러 만든 판이므로 언제나 풀 수 있다
  do { for (let i = 0; i < n * n; i++) if (Math.random() < 0.45) press(Math.floor(i / n), i % n, false); } while (!on.some((v) => v));
  presses = 0; plan = solve(); show(); msg("칸을 눌러 불을 모두 꺼 보세요");
}
function hint() { if (!plan) { msg("이 판은 풀 수 없습니다"); return false; } const i = plan.findIndex((v) => v); if (i < 0) return false; press(Math.floor(i / n), i % n); return true; }
const cellAt = (e) => { const h = hit(e, meshes); return h ? h.object.userData.i : -1; };

export default {
  id: "lights", name: "라이트 아웃", icon: "💡", color: "#ffd36a", short: "불을 모두 끄기", how: "칸 누르기",
  info: `칸을 누르면 그 칸과 상하좌우 칸이 뒤집힙니다. 같은 칸을 두 번 누르면 원래대로이고, 누르는 <b>순서는 상관없습니다</b>. 그래서 '어느 칸을 누를까(0 또는 1)'만 정하면 되고, 이것은 <b>2를 법으로 하는 연립일차방정식</b> A x = b 입니다. 5 × 5 판은 행렬 A 의 계수가 23 이라 켜진 모양의 <b>4분의 1만</b> 풀 수 있고, 풀 수 있으면 풀이가 4가지입니다.`,
  cam: [[0, 9.5, 6.2], [0, 0, 0.4]],
  init(g) {
    G = g;
    ui.select("판 크기", [[3, "3 × 3"], [4, "4 × 4"], [5, "5 × 5"], [6, "6 × 6"], [7, "7 × 7"]], 5, (v) => { n = +v; newGame(); });
    ui.note("칸을 <b>누르면</b> 그 칸과 상하좌우가 켜짐 ↔ 꺼짐으로 바뀝니다.");
    ui.button("🔀 섞기", newGame, true); ui.button("모두 끄고 시작", () => { build(); presses = 0; plan = solve(); show(); msg("빈 판입니다. 눌러서 무늬를 만들어 보세요"); });
    sOn = ui.stat("켜진 칸"); sPress = ui.stat("누른 횟수"); sMin = ui.stat("가장 적게 누르면");
    msg = ui.msg();
    ui.button("💡 다음 한 칸", () => { queue = 0; hint(); }); ui.button("🤖 스스로 풀기", () => { queue = 1; qT = 0.4; });
    ui.button("👁 누를 칸 보기", (b) => { showPlan = !showPlan; b.classList.toggle("on", showPlan); });
    ui.note("'누를 칸 보기'를 켜면 연립방정식의 풀이(눌러야 할 칸)에 파란 테가 보입니다. 한 칸 누를 때마다 다시 풉니다.");
    newGame();
  },
  frame(dt, t) {
    if (queue) { qT += dt; if (qT > 0.45) { qT = 0; if (!hint()) queue = 0; } }
    const k = 1 - Math.exp(-dt * 10);
    for (const m of meshes) { const u = m.userData; u.v += (on[u.i] - u.v) * k; u.kick = Math.max(0, u.kick - dt * 5);
      m.material.color.copy(OFF).lerp(ON, u.v); m.material.emissive.copy(ON).multiplyScalar(u.v * (0.55 + (done ? 0 : 0.08 * Math.sin(t * 4 + u.i))));
      if (showPlan && plan && plan[u.i]) m.material.emissive.add(new THREE.Color(0x2050ff).multiplyScalar(0.35 + 0.15 * Math.sin(t * 6)));
      m.position.y = 0.36 - 0.12 * Math.sin(u.kick * Math.PI); }
  },
  hover(e) { return cellAt(e) >= 0 ? "pointer" : ""; },
  click(e) { const i = cellAt(e); if (i >= 0) { queue = 0; press(Math.floor(i / n), i % n); } },
  test: { newGame, get queue() { return queue; }, get on() { return on; }, get done() { return done; }, scr: (i) => toScreen(meshes[i].position.clone().setY(0.55)), get plan() { return plan; } },
};
