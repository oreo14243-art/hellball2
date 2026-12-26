const $ = (id) => document.getElementById(id),
  music = new Audio("game/night.mp3");
music.loop = true;
music.volume = 0.48;
let mode = "ready",
  muted = false,
  ac,
  best = 0,
  clock = 0,
  message = 0,
  last = performance.now(),
  acc = 0;
try {
  best = +localStorage.hb2stars || 0;
} catch {}
const keys = new Set();
let demoRun = false,
  watching = false,
  autoTick = 0,
  autoMove = 0;
function pilot() {
  const b = g.ball,
    dx = b.x + b.vx * 0.09 - g.x - 1.05;
  autoMove = Math.abs(dx) > 0.35 ? Math.sign(dx) : 0;
  if (
    (b.y < -4.78 && b.vy < 0) ||
    g.shots.some((p) => !p.back && p.y < -4.8 && p.y > -5.4)
  )
    g.flip(0);
  if (b.y < 1) g.burst();
}
function audio() {
  ac ??= new AudioContext();
  if (ac.state === "suspended") ac.resume();
  if (mode === "play" && !muted) music.play().catch(() => {});
  else music.pause();
  $("audio").textContent = muted ? "消音中" : "音あり";
}
function fx(a, b, d, v = 0.1, type = "sine", delay = 0) {
  if (muted || !ac) return;
  const o = ac.createOscillator(),
    gain = ac.createGain(),
    t = ac.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(a, t);
  o.frequency.exponentialRampToValueAtTime(b, t + d);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(v, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(gain);
  gain.connect(ac.destination);
  o.start(t);
  o.stop(t + d);
}
function cue(s, t = 0.8) {
  $("cue").textContent = s;
  message = t;
}
function eventFX(name, p) {
  switch (name) {
    case "flip":
      fx(260, 46, 0.08, 0.16, "triangle");
      break;
    case "launch":
      fx(98, 780, 0.25, 0.12, "triangle");
      break;
    case "bounce":
    case "wall":
      fx(320, 96, 0.086, 0.068);
      break;
    case "bell":
    case "won":
      for (let i = 0; i < 6; i++) {
        const hz =
          (name === "won" ? 332 : 250 + p.id * 68) *
          [1, 2, 2.73, 4.06, 5.43, 6.5][i];
        fx(
          hz,
          hz * 0.995,
          2.7 - i * 0.31,
          0.22 / (i + 1),
          "sine",
          name === "won" ? i * 0.105 : 0,
        );
      }
      spray(p, name === "won" ? 90 : 34, light);
      jolt = 0.085;
      break;
    case "spark":
      fx(760, 1150, 0.155);
      spray(p, 10, fire);
      break;
    case "smash":
    case "parry":
    case "burst":
      fx(75, 36, 0.2, 0.4);
      fx(420, name === "burst" ? 1680 : 908, 0.26, 0.09, "triangle");
      spray(p, 22, ice);
      if (name === "parry") cue("反　撃", 0.42);
      if (name === "burst") cue("星　撃", 0.45);
      break;
    case "wound":
    case "burn":
      fx(180, 27, 0.33, 0.16, "sawtooth");
      fx(68, 25, 0.5, 0.3);
      jolt = 0.12;
      spray(p, 28, fire);
      if (name === "burn") cue("被弾　星力減少", 0.48);
      break;
    case "wake":
    case "rage":
    case "eye":
      cue(
        { wake: "星喰い、目覚める", rage: "魔梟の逆鱗", eye: "魔眼にとどめを" }[
          name
        ],
        1.2,
      );
      fx(42, 116, 0.85, 0.14, "sawtooth");
      fx(68, 33, 1.3, 0.35);
      spray(p, 50, fire);
      break;
    case "warning":
    case "aim":
      cue(
        name === "warning"
          ? g.mark < 0
            ? "◀ 左に傾く"
            : "右に傾く ▶"
          : "火球を打ち返せ",
        0.73,
      );
      fx(286, 286, 0.25);
      fx(286, 286, 0.24, 0.1, "sine", 0.26);
      break;
    case "fire":
      fx(640, 76, 0.41, 0.07, "sawtooth");
      break;
    case "tilt":
      fx(115, 28, 1.25, 0.14, "triangle");
      break;
    case "rescue":
      cue("落球救済");
      fx(160, 580, 0.37);
      break;
    case "drop":
    case "lost":
      fx(330, 33, 0.64, 0.12, "triangle");
      break;
  }
}
let g = new Arena(eventFX);
function panel(title, action, hint) {
  $("panel").hidden = false;
  $("headline").textContent = title;
  $("start").textContent = action;
  $("hint").textContent = hint;
}
panel("星喰いの鐘楼", "開戦", "三つの鐘を鳴らし、魔梟を討て");
function start(demo = false) {
  if (mode === "play" || mode === "ending") return;
  if (mode !== "pause") {
    watching = demo;
    demoRun = demo;
    autoTick = 0;
    acc = 0;
    autoMove = 0;
    g = new Arena(eventFX);
    music.currentTime = 0;
    message = 0;
    death = 0;
  }
  mode = "play";
  $("watch").hidden = true;
  $("panel").hidden = true;
  $("pause").textContent = "休止";
  audio();
}
function pause() {
  keys.clear();
  if (mode === "pause") return start();
  if (mode !== "play") return;
  mode = "pause";
  $("watch").hidden = true;
  audio();
  $("pause").textContent = "再開";
  panel("一時停止", "再開", "移動しながら打つと球が横に飛ぶ");
}
function press(k) {
  if (keys.has(k)) return;
  keys.add(k);
  if (k === "KeyM") {
    muted = !muted;
    audio();
    return;
  }
  if (k === "KeyP" || k === "Escape") {
    pause();
    return;
  }
  if (mode !== "play") {
    if (["Space", "Enter"].includes(k)) start();
    return;
  }
  if (
    [
      "KeyC",
      "KeyZ",
      "KeyX",
      "Space",
      "ArrowLeft",
      "ArrowRight",
      "KeyA",
      "KeyD",
    ].includes(k)
  )
    watching = false;
  if (k === "KeyC") g.burst();
  if (k === "KeyZ" || k === "KeyX" || k === "Space")
    g.flip(k === "Space" ? 0 : k === "KeyZ" ? -1 : 1);
}
onkeydown = (e) => {
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  if (!e.repeat) press(e.code);
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => {
  keys.clear();
  if (mode === "play") pause();
};
$("audio").onclick = () => {
  muted = !muted;
  audio();
};
$("start").onclick = () => start();
$("watch").onclick = () => start(true);
$("pause").onclick = pause;
for (const el of document.querySelectorAll("[data-k]")) {
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    press(el.dataset.k);
  };
  el.onlostpointercapture = () => keys.delete(el.dataset.k);
}
function hud() {
  const n = g.bells.filter((x) => !x.on).length;
  $("mission").textContent = {
    bells: "封印の鐘　" + n + " / 3",
    fight: "魔梟ストラス",
    eye: "魔眼を砕け",
    won: "討伐成功",
    lost: "奈落に沈む",
  }[g.stage];
  $("hp").hidden = g.stage !== "fight";
  $("hp").value = g.boss.hp;
  $("score").textContent = String(g.points).padStart(7, "0");
  $("best").textContent = best;
  $("life").textContent = "◆".repeat(g.lives) + "◇".repeat(5 - g.lives);
  document
    .querySelector("[data-k=KeyC]")
    .classList.toggle("charged", g.power === 100);
  $("skill").textContent = g.power === 100 ? "星撃　発動可能" : "星撃";
  $("meter").value = g.power;
  $("cue").hidden = message <= 0 || mode !== "play";
  $("combo").textContent = watching
    ? "観賞中　操作で参加"
    : g.combo > 1 && mode === "play"
      ? g.combo + " 連撃"
      : "";
}
function frame(now) {
  let dt = Math.min(0.066, (now - last) * 0.001);
  last = now;
  if (mode !== "pause") {
    clock += dt;
    message -= dt;
    if (mode === "play") {
      const both = keys.has("Space");
      const input = {
        move:
          Number(keys.has("KeyD") || keys.has("ArrowRight")) -
          Number(keys.has("KeyA") || keys.has("ArrowLeft")),
        left: both || keys.has("KeyZ"),
        right: both || keys.has("KeyX"),
      };
      acc += dt;
      while (acc >= STEP) {
        if (watching) {
          if (autoTick++ % 24 === 0) pilot();
          input.move = autoMove;
        }
        g.step(input);
        acc -= STEP;
      }
      if (["won", "lost"].includes(g.stage)) {
        mode = "ending";
        message = g.stage === "won" ? 1.45 : 0.5;
        audio();
        keys.clear();
      }
    } else if (mode === "ending" && message <= 0) {
      mode = "end";
      $("watch").hidden = false;
      if (!demoRun) {
        best = Math.max(best, g.points);
        try {
          localStorage.hb2stars = best;
        } catch {}
      }
      panel(
        g.stage === "won" ? "鐘楼の夜明け" : "奈落に沈む",
        "再挑戦",
        "得点　" + g.points + "　　最高　" + best,
      );
    }
    hud();
    draw(g, clock, dt, mode === "ready");
  }
  if (mode === "pause" && dirty) draw(g, clock, 0, false);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
