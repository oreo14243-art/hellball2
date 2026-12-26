const assert = require("node:assert/strict");
const { Arena, STEP } = require("./game/sim.js");
const totals = {};
for (let i = 0; i < 9; i++) {
  let counts = {},
    g = new Arena((k) => (counts[k] = (counts[k] || 0) + 1)),
    keys = { move: 0 };
  for (let f = 0; f < 480 * 145 && !["won", "lost"].includes(g.stage); f++) {
    if (i && f % 24 === 0) {
      let b = g.ball,
        dx = b.x + b.vx * 0.09 - g.x - (i % 2 ? 1 : -1) * (0.65 + i * 0.1);
      keys.move = Math.abs(dx) > 0.35 ? Math.sign(dx) : 0;
      if (
        (b.y < -4.58 - i * 0.05 && b.vy < 0) ||
        g.shots.some((p) => !p.back && p.y < -4.8 && p.y > -5.4)
      )
        g.flip(0);
      if (b.y < 1) g.burst();
    }
    g.step(keys);
    assert.ok(Math.abs(g.ball.x) <= 4.756 && g.ball.y <= 7.056);
    assert.ok(Math.abs(g.x) <= 2.301);
    assert.ok(Number.isFinite(g.ball.y));
  }
  assert.equal(g.stage, i ? "won" : "lost");
  if (i) {
    assert.equal(counts.bell, 3);
    assert.equal(counts.eye, 1);
    assert.equal(counts.won, 1);
    assert.ok(counts.tilt && counts.burst && counts.rage);
  }
  for (const [k, v] of Object.entries(counts)) totals[k] = (totals[k] || 0) + v;
  console.log(i, g.stage, g.lives, g.t.toFixed(1));
}

assert.ok(totals.parry > 0);
function returnShot(move, d) {
  const a = new Arena();
  for (let n = 0; n < 60; n++) a.step({ move });
  a.flip(d);
  const f = a.bats.find((x) => x.d === d);
  Object.assign(a.ball, {
    wait: 0,
    x: f.x + 0.55 * f.dx,
    y: f.y + 0.55 * f.dy + 0.449,
    vy: -25,
  });
  a.step({ move });
  assert.ok(a.ball.vy > 0);
  return a.ball.vx;
}
for (let d of [-1, 1]) {
  const resting = returnShot(0, d);
  assert.ok(returnShot(-1, d) < resting - 4);
  assert.ok(returnShot(1, d) > resting + 4);
}
// 壁際、角度、乗り込み位置を変え、最高速の落下球を振り抜く。
for (let d of [-1, 1])
  for (let i = 0; i < 100; i++) {
    const a = new Arena();
    a.x = d * 2.3;
    const f = a.bats.find((x) => x.d === d);
    a.pose(f);
    Object.assign(a.ball, {
      wait: 0,
      x: f.x + (f.dx * i) / 100,
      y: f.y + 1.3,
      vy: -26,
    });
    let caught = false;
    for (let j = 0; j < 50; j++) {
      if (j === i % 23) a.flip(d);
      a.step({ move: d });
      if (a.ball.vy > 0) caught = true;
    }
    assert.ok(caught, "壁際でのすり抜け " + i);
  }
console.log("打ち分け、壁際200通り、火球反射、傾き、決着を確認");
