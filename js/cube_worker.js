// 회전 큐브 풀이기 (Kociemba 두 단계 알고리즘, cubejs 라이브러리). 표를 만드는 데 몇 초 걸리므로 따로 돌린다.
importScripts("https://cdn.jsdelivr.net/npm/cubejs@1.3.2/lib/cube.js", "https://cdn.jsdelivr.net/npm/cubejs@1.3.2/lib/solve.js");
const t0 = performance.now();
Cube.initSolver();
postMessage({ ready: true, ms: Math.round(performance.now() - t0) });
onmessage = (e) => {
  try { const t = performance.now(), sol = Cube.fromString(e.data.s).solve(); postMessage({ id: e.data.id, sol, ms: Math.round(performance.now() - t) }); }
  catch (err) { postMessage({ id: e.data.id, err: String(err) }); }
};
