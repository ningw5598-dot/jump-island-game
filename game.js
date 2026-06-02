const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const bestEl = document.querySelector("#best");
const restartBtn = document.querySelector("#restart");
const holdButton = document.querySelector("#holdButton");
const hintEl = document.querySelector("#hint");

const state = {
  width: 0,
  height: 0,
  dpr: 1,
  cameraX: 0,
  cameraY: 0,
  score: 0,
  best: Number(localStorage.getItem("jump-island-best") || 0),
  platforms: [],
  player: null,
  charging: false,
  charge: 0,
  running: false,
  jumping: false,
  gameOver: false,
  lastTime: 0,
  clouds: [],
};

const palette = ["#2f9a87", "#f2b84b", "#5f79d6", "#d9696a", "#587c58", "#8c68ad"];

function resize() {
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  canvas.style.width = `${state.width}px`;
  canvas.style.height = `${state.height}px`;
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  if (!state.player) resetGame();
  draw(performance.now());
}

function resetGame() {
  const baseY = Math.max(330, state.height * 0.63);
  state.cameraX = 0;
  state.cameraY = 0;
  state.score = 0;
  state.platforms = [
    makePlatform(170, baseY, 98, 72, 0),
    makePlatform(380, baseY - 42, 88, 68, 1),
  ];
  state.player = {
    x: state.platforms[0].x,
    y: state.platforms[0].y - state.platforms[0].h - 28,
    r: 22,
    vx: 0,
    vy: 0,
    squash: 0,
    angle: 0,
  };
  state.clouds = Array.from({ length: 7 }, (_, index) => ({
    x: Math.random() * state.width + index * 120,
    y: 80 + Math.random() * state.height * 0.35,
    s: 0.65 + Math.random() * 0.8,
    speed: 6 + Math.random() * 10,
  }));
  state.charging = false;
  state.charge = 0;
  state.running = true;
  state.jumping = false;
  state.gameOver = false;
  state.lastTime = performance.now();
  updateLabels();
  hintEl.textContent = "长按任意位置蓄力，松开跳跃";
  requestAnimationFrame(loop);
}

function makePlatform(x, y, w, h, index) {
  return {
    x,
    y,
    w,
    h,
    color: palette[index % palette.length],
    bob: Math.random() * Math.PI * 2,
  };
}

function addPlatform() {
  const last = state.platforms[state.platforms.length - 1];
  const distance = 165 + Math.random() * 155;
  const lift = -90 + Math.random() * 160;
  const w = 64 + Math.random() * 52;
  const h = 58 + Math.random() * 28;
  const y = clamp(last.y + lift, state.height * 0.35, state.height * 0.75);
  state.platforms.push(makePlatform(last.x + distance, y, w, h, state.platforms.length));
  if (state.platforms.length > 8) state.platforms.shift();
}

function startCharge() {
  if (!state.running || state.jumping || state.gameOver || state.charging) return;
  state.charging = true;
  state.charge = 0;
  hintEl.textContent = "松开起跳";
}

function releaseCharge() {
  if (!state.charging || state.jumping || state.gameOver) return;
  state.charging = false;
  state.jumping = true;
  const power = Math.max(0.08, state.charge);
  state.player.vx = 220 + power * 480;
  state.player.vy = -360 - power * 360;
  state.player.squash = 0;
  hintEl.textContent = "飞行中...";
}

function loop(now) {
  if (!state.running) return;
  const dt = Math.min((now - state.lastTime) / 1000, 0.033);
  state.lastTime = now;
  update(dt);
  draw(now);
  requestAnimationFrame(loop);
}

function update(dt) {
  for (const cloud of state.clouds) {
    cloud.x -= cloud.speed * dt;
    if (cloud.x < state.cameraX - 180) cloud.x += state.width + 360;
  }

  if (state.charging) {
    state.charge = Math.min(1, state.charge + dt * 0.78);
    state.player.squash = state.charge;
  }

  if (state.jumping) {
    const p = state.player;
    p.vy += 760 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += dt * 8;

    if (p.vy > 0) {
      const landed = state.platforms.find((platform) => isLandingOn(platform, p));
      if (landed) landOn(landed);
    }

    if (p.y > state.height + state.cameraY + 180) endGame();
  }

  const targetCameraX = Math.max(0, state.player.x - state.width * 0.34);
  const targetCameraY = clamp(state.player.y - state.height * 0.48, -120, 160);
  state.cameraX += (targetCameraX - state.cameraX) * 0.08;
  state.cameraY += (targetCameraY - state.cameraY) * 0.06;
}

function isLandingOn(platform, player) {
  const top = platform.y - platform.h;
  const wasAbove = player.y + player.r <= top + player.vy * -0.016 + 16;
  const withinX = player.x >= platform.x - platform.w / 2 && player.x <= platform.x + platform.w / 2;
  const withinY = player.y + player.r >= top - 2 && player.y + player.r <= top + 28;
  return wasAbove && withinX && withinY;
}

function landOn(platform) {
  const p = state.player;
  const top = platform.y - platform.h;
  p.y = top - p.r;
  p.vx = 0;
  p.vy = 0;
  p.angle = 0;
  p.squash = 0;
  state.jumping = false;

  const index = state.platforms.indexOf(platform);
  const centerOffset = Math.abs(p.x - platform.x);
  const bonus = centerOffset < platform.w * 0.13 ? 2 : 1;
  if (index > 0) {
    state.score += bonus;
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem("jump-island-best", String(state.best));
    }
    updateLabels();
    if (index === state.platforms.length - 1) addPlatform();
  }

  hintEl.textContent = bonus === 2 ? "完美落点 +2" : "继续蓄力";
}

function endGame() {
  state.running = false;
  state.gameOver = true;
  state.charging = false;
  state.jumping = false;
  hintEl.textContent = "落空了，点 ↻ 重新开始";
  draw(performance.now());
}

function updateLabels() {
  scoreEl.textContent = state.score;
  bestEl.textContent = state.best;
}

function draw(now) {
  ctx.clearRect(0, 0, state.width, state.height);
  drawBackground(now);
  ctx.save();
  ctx.translate(-state.cameraX, -state.cameraY);
  drawWorld(now);
  ctx.restore();
  drawChargeBar();
  if (state.gameOver) drawGameOver();
}

function drawBackground(now) {
  const sky = ctx.createLinearGradient(0, 0, 0, state.height);
  sky.addColorStop(0, "#d9f1ff");
  sky.addColorStop(0.58, "#fff5dc");
  sky.addColorStop(1, "#f2d6b5");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, state.width, state.height);

  ctx.fillStyle = "rgba(255,255,255,0.72)";
  for (const cloud of state.clouds) {
    const x = cloud.x - state.cameraX * 0.22;
    drawCloud(x, cloud.y, cloud.s);
  }

  ctx.fillStyle = "rgba(47, 154, 135, 0.12)";
  for (let i = 0; i < 5; i += 1) {
    const y = state.height * (0.78 + i * 0.08);
    ctx.beginPath();
    ctx.ellipse(state.width * 0.5, y, state.width * (0.45 + i * 0.08), 40, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCloud(x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 42 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 26 * s, y - 8 * s, 27 * s, 22 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 28 * s, y - 5 * s, 28 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWorld(now) {
  for (const platform of state.platforms) drawPlatform(platform, now);
  drawPlayer();
}

function drawPlatform(platform, now) {
  const wave = Math.sin(now / 760 + platform.bob) * 2.5;
  const x = platform.x;
  const y = platform.y + wave;
  const top = y - platform.h;

  ctx.save();
  ctx.fillStyle = "rgba(45, 55, 72, 0.15)";
  ctx.beginPath();
  ctx.ellipse(x + 14, y + 14, platform.w * 0.62, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = shade(platform.color, -28);
  roundedRect(x - platform.w / 2, top + 14, platform.w, platform.h, 10);
  ctx.fill();

  ctx.fillStyle = platform.color;
  roundedRect(x - platform.w / 2, top, platform.w, 26, 10);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.34)";
  ctx.beginPath();
  ctx.ellipse(x - platform.w * 0.18, top + 8, platform.w * 0.18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 7, top + 9);
  ctx.lineTo(x + 7, top + 9);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer() {
  const p = state.player;
  const squashX = 1 + p.squash * 0.22;
  const squashY = 1 - p.squash * 0.28;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.scale(squashX, squashY);
  ctx.fillStyle = "rgba(29,36,51,0.16)";
  ctx.beginPath();
  ctx.ellipse(7, p.r + 9, 23, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createLinearGradient(-p.r, -p.r, p.r, p.r);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(1, "#ffcf62");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, p.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1d2433";
  ctx.beginPath();
  ctx.arc(-7, -3, 2.8, 0, Math.PI * 2);
  ctx.arc(8, -3, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#1d2433";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 3, 8, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawChargeBar() {
  if (!state.charging) return;
  const w = Math.min(280, state.width - 42);
  const x = (state.width - w) / 2;
  const y = state.height - 96;
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  roundedRect(x, y, w, 12, 8);
  ctx.fill();
  ctx.fillStyle = state.charge > 0.78 ? "#e5524f" : "#2f9a87";
  roundedRect(x, y, w * state.charge, 12, 8);
  ctx.fill();
}

function drawGameOver() {
  ctx.save();
  ctx.fillStyle = "rgba(29,36,51,0.18)";
  ctx.fillRect(0, 0, state.width, state.height);
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  const panelW = Math.min(340, state.width - 42);
  const panelH = 156;
  const x = (state.width - panelW) / 2;
  const y = state.height * 0.34;
  roundedRect(x, y, panelW, panelH, 8);
  ctx.fill();
  ctx.fillStyle = "#1d2433";
  ctx.font = "700 28px Microsoft YaHei, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("再来一跳", state.width / 2, y + 54);
  ctx.font = "16px Microsoft YaHei, sans-serif";
  ctx.fillStyle = "#6c7586";
  ctx.fillText(`本局分数 ${state.score} · 最佳 ${state.best}`, state.width / 2, y + 90);
  ctx.fillText("点击右上角 ↻ 重新开始", state.width / 2, y + 122);
  ctx.restore();
}

function roundedRect(x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function shade(hex, amount) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = clamp(((value >> 16) & 255) + amount, 0, 255);
  const g = clamp(((value >> 8) & 255) + amount, 0, 255);
  const b = clamp((value & 255) + amount, 0, 255);
  return `rgb(${r}, ${g}, ${b})`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

window.addEventListener("resize", resize);
restartBtn.addEventListener("click", resetGame);

for (const target of [canvas, holdButton]) {
  target.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    startCharge();
  });
  target.addEventListener("pointerup", (event) => {
    event.preventDefault();
    releaseCharge();
  });
  target.addEventListener("pointercancel", releaseCharge);
  target.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") releaseCharge();
  });
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    startCharge();
  }
});

window.addEventListener("keyup", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    releaseCharge();
  }
});

resize();
