// 盤面の単位は横幅の 1/10。右・奥を正とする。
const STEP = 1 / 480,
  R = 0.245,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function aim(a, b, s) {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  a.vx = s * Math.cos(angle);
  a.vy = s * Math.sin(angle);
}
class Arena {
  constructor(out = () => {}) {
    this.out = out;
    this.bells = [
      [-3.2, 1.7],
      [0, 3.65],
      [3.2, 1.7],
    ].map(([x, y], id) => ({ x, y, id, on: true, r: 0.72 }));
    this.bumpers = [-1, 1].map((d) => ({
      x: d * 3.32,
      y: -1.85,
      r: 0.57,
      lit: 0,
    }));
    this.bats = [-1, 1].map((d) => ({ d, kick: 0, lift: 0 }));
    this.boss = { x: 0, y: 4.75, hp: 72, flash: 0 };
    this.stage = "bells";
    this.lives = 5;
    this.t = 0;
    this.points = 0;
    this.power = 35;
    this.combo =
      this.freeze =
      this.streak =
      this.round =
      this.tilt =
      this.save =
      this.rush =
      this.wake =
        0;
    this.serve();
  }
  serve() {
    this.x = this.v = 0;
    this.ball = { x: 0, y: -4.85, vx: 0, vy: 0, wait: 0.94, hot: 0, lock: 0 };
    this.shots = [];
    this.attack = 2.2;
    this.lean = 0;
    this.tilt = 0;
    this.rush = 0;
    this.save = 0;
    for (const f of this.bats) {
      f.kick = f.lift = 0;
      this.pose(f);
    }
  }
  pose(f) {
    const a = 0.43 - f.lift * 1.02;
    f.x = this.x + f.d * 2.35;
    f.y = -5.75;
    f.dx = -f.d * 2.08 * Math.cos(a);
    f.dy = -2.08 * Math.sin(a);
  }
  flip(d) {
    for (const f of this.bats)
      if ((!d || f.d === d) && f.lift < 0.55 && f.kick <= 0) {
        f.kick = 0.13;
        this.out("flip", f);
      }
  }
  target() {
    return (
      this.bells
        .filter((a) => a.on)
        .sort((a, b) => distance(this.ball, a) - distance(this.ball, b))[0] ||
      this.boss
    );
  }
  burst() {
    if (
      this.power < 100 ||
      this.ball.wait > 0 ||
      this.ball.y < -7.45 ||
      this.wake > 0
    )
      return;
    this.power = 0;
    this.rush = 1.1;
    this.shots = [];
    this.ball.lock = 0;
    this.out("burst", this.ball);
  }
  reward(n, p) {
    this.streak = 3;
    this.combo++;
    this.points += n * Math.min(10, this.combo);
    this.power = Math.min(100, this.power + p);
  }
  hit(n, p) {
    const boss = this.boss;
    if (this.stage === "eye") {
      this.stage = "won";
      this.points += this.lives * 2000;
      this.out("won", boss);
      return;
    }
    if (this.stage !== "fight") return;
    boss.hp = Math.max(0, boss.hp - n);
    boss.flash = 0.18;
    this.reward(200 * n, 13);
    this.freeze = 0.052;
    this.out("wound", p);
    if (!boss.hp) {
      this.stage = "eye";
      this.shots = [];
      this.lean = this.tilt = 0;
      this.power = 100;
      this.out("eye", boss);
    } else if (boss.hp <= 36 && boss.hp + n > 36) this.out("rage", boss);
  }
  // 回転する羽根の線分上で接触点を求め、台座の実速度を打球に加える。
  touch(f, p, enemy) {
    const u = clamp(
      ((p.x - f.x) * f.dx + (p.y - f.y) * f.dy) / 2.08 ** 2,
      0,
      1,
    );
    const x = f.x + u * f.dx,
      y = f.y + u * f.dy;
    const r = R + 0.26 - 0.105 * u;
    if (Math.hypot(p.x - x, p.y - y) > r) return;
    if (enemy) {
      if (f.kick > 0) {
        p.back = true;
        this.reward(450, 20);
        this.out("parry", p);
      } else {
        p.dead = true;
        this.power = Math.max(0, this.power - 22);
        this.v = 9 * Math.sign(this.x - p.x);
        this.out("burn", p);
      }
      return;
    }
    if (p.lock > 0 || p.y < y - 0.12 || p.vy > 0) return;
    const strong = f.kick > 0.043;
    p.lock = 0.09;
    p.y = y + r + 0.01;
    p.vx = clamp(f.d * (u - 0.56) * 14 + this.v * 0.67 + p.vx * 0.17, -14, 14);
    p.vy = strong ? 23 : f.kick > 0 ? 20 : Math.max(12.5, Math.abs(p.vy) * 0.7);
    if (strong) {
      this.reward(150, 14);
      p.hot = 1;
    }
    this.out(strong ? "smash" : "bounce", p);
  }
  reflect(a, r, k) {
    const p = this.ball,
      dist = distance(p, a);
    if (dist >= r) return false;
    const x = dist ? (p.x - a.x) / dist : 0,
      y = dist ? (p.y - a.y) / dist : -1;
    p.x = a.x + r * x;
    p.y = a.y + r * y;
    const dot = x * p.vx + y * p.vy;
    if (dot >= 0) return false;
    p.vx += x * (k - 2 * dot);
    p.vy += y * (k - 2 * dot);
    return true;
  }
  assault(dt) {
    const boss = this.boss,
      angry = boss.hp <= 36;
    if (this.attack > 0.75 && this.attack - dt <= 0.75) {
      this.mark = this.x;
      this.out(this.round % 2 ? "warning" : "aim", boss);
    }
    if ((this.attack -= dt) <= 0) {
      if (this.round % 2) {
        this.lean = this.mark < 0 ? -1 : 1;
        this.tilt = 1.45;
        this.save = 1.95;
        this.out("tilt", boss);
      } else {
        for (const off of angry ? [-2.6, 0, 2.6] : [-1.15, 1.15]) {
          const p = { x: boss.x, y: boss.y };
          aim(p, { x: this.mark + off, y: -5.7 }, angry ? 9.8 : 8.5);
          this.shots.push(p);
        }
        this.out("fire", boss);
      }
      this.attack = angry ? 1.95 : 2.55;
      this.round++;
    }
    for (const p of this.shots) {
      if (p.back) aim(p, boss, 22);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.back && distance(p, boss) < 1.4) {
        p.dead = true;
        this.hit(5, p);
        if (this.stage !== "fight") break;
      } else if (!p.back) {
        if (distance(p, this.ball) < 0.48) {
          p.dead = true;
          this.reward(200, 9);
          this.out("spark", p);
        } else
          for (const f of this.bats)
            if (!p.dead && !p.back) this.touch(f, p, true);
      }
    }
    this.shots = this.shots.filter(
      (p) => !p.dead && p.y > -8 && Math.abs(p.x) < 6,
    );
  }
  step(keys, dt = STEP) {
    if (this.stage === "won" || this.stage === "lost") return;
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.t += dt;
    this.save -= dt;
    this.tilt -= dt;
    this.wake -= dt;
    if (this.tilt <= 0) this.lean = 0;
    if ((this.streak -= dt) <= 0) this.combo = 0;
    const b = this.ball,
      boss = this.boss;
    this.v += (keys.move * 13 - this.v) * dt * 26;
    this.x = clamp(this.x + this.v * dt, -2.3, 2.3);
    if (Math.abs(this.x) === 2.3 && this.v * this.x > 0) this.v = 0;
    for (const f of this.bats) {
      f.kick -= dt;
      const up = f.kick > 0.067 || (f.d < 0 ? keys.left : keys.right);
      f.lift = clamp(f.lift + dt * (up ? 16 : -10), 0, 1);
      this.pose(f);
    }
    boss.flash -= dt;
    if (this.stage === "fight" && this.wake <= 0) {
      boss.x = 1.65 * Math.sin(this.t * 1.73);
      boss.y = 4.48 + 0.43 * Math.sin(this.t * 2.4);
    }
    if (b.wait > 0) {
      b.x = this.x;
      b.wait = Math.max(0, b.wait - dt);
      if (!b.wait) {
        b.vx = this.v * 0.6;
        b.vy = 22;
        this.out("launch", b);
      }
      return;
    }
    if (this.stage === "fight" && this.wake <= 0) this.assault(dt);
    b.lock -= dt;
    b.hot -= dt;
    this.rush -= dt;
    if (this.rush > 0) aim(b, this.target(), 26);
    else {
      b.vy -= 18 * dt;
      b.vx += this.lean * 12 * dt;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (Math.abs(b.x) > 5 - R) {
      b.x = Math.sign(b.x) * (5 - R);
      b.vx *= -1;
      this.out("wall", b);
    }
    if (b.y > 7.3 - R) {
      b.y = 7.3 - R;
      b.vy = -Math.abs(b.vy);
      this.out("wall", b);
    }
    if (this.stage === "bells") {
      for (const a of this.bells)
        if (a.on && this.reflect(a, a.r + R, 2)) {
          a.on = false;
          this.rush = 0;
          this.reward(1200, 32);
          this.freeze = 0.06;
          this.out("bell", a);
          if (this.bells.every((x) => !x.on)) {
            this.stage = "fight";
            this.wake = 0.85;
            this.out("wake", boss);
          }
          break;
        }
    } else if (
      this.wake <= 0 &&
      this.reflect(boss, (this.stage === "eye" ? 0.73 : 1.53) + R, 1)
    ) {
      this.hit(this.rush > 0 ? 13 : b.hot > 0 ? 7 : 3, b);
      b.hot = this.rush = 0;
      if (this.stage === "won") return;
    }
    for (const a of this.bumpers)
      if (this.rush <= 0 && this.reflect(a, a.r + R, 4)) {
        a.lit = this.t + 0.16;
        this.reward(200, 11);
        this.out("spark", b);
      }
    for (const f of this.bats) this.touch(f, b, false);
    const cap = Math.min(1, 26 / Math.hypot(b.vx, b.vy));
    b.vx *= cap;
    b.vy *= cap;
    if (b.y < -8) {
      if (this.save > 0) {
        this.save = 0;
        this.out("rescue", b);
      } else if (--this.lives === 0) {
        this.stage = "lost";
        this.out("lost", b);
        return;
      } else this.out("drop", b);
      this.serve();
    }
  }
}
if (typeof module !== "undefined") module.exports = { Arena, STEP };
