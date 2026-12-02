const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const winMessage = document.getElementById("winMessage");
const playAgainButton = document.getElementById("playAgainButton");
const restartButton = document.getElementById("restartButton");
const pauseButton = document.getElementById("pauseButton");
const hintButton = document.getElementById("hintButton");
const hintText = document.getElementById("hintText");
const startMessage = document.getElementById("startMessage");
const startButton = document.getElementById("startButton");
const laserStatuses = [
  {
    container: document.getElementById("laserOneStatus"),
    state: document.getElementById("laserOneState"),
    timing: document.getElementById("laserOneTiming")
  },
  {
    container: document.getElementById("laserTwoStatus"),
    state: document.getElementById("laserTwoState"),
    timing: document.getElementById("laserTwoTiming")
  }
];
const doorStatus = {
  container: document.getElementById("doorStatus"),
  state: document.getElementById("doorState"),
  timing: document.getElementById("doorTiming")
};

const canvasWidth = canvas.width;
const canvasHeight = canvas.height;
const pathCenterX = canvasWidth / 2;
const pathHalfWidth = 32;
const playerStart = { x: pathCenterX - 24, y: 438 };
const player = { x: playerStart.x, y: playerStart.y, width: 48, height: 48, speed: 3.5 };
const exitDoor = { x: pathCenterX - 44, y: 18, width: 88, height: 52 };
const lasers = [
  { y: 375, dangerDuration: 3500, period: 12000, phaseOffset: 0 },
  { y: 250, dangerDuration: 4500, period: 15000, phaseOffset: 1500 }
];
const securityDoor = { y: 125, dangerDuration: 4000, period: 13000, phaseOffset: 1000 };
const keys = {};

let elapsed = 0;
let doorOpenProgress = 0;
let started = false;
let paused = false;
let completed = false;
let lastFrameTime = performance.now();
let messageUntil = 0;
let temporaryMessage = "";

function roundedRect(x, y, width, height, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawRoom() {
  ctx.fillStyle = "#fff3bd";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const colors = ["#f9d7e3", "#bee7f8", "#cfeec5", "#ffe3a3"];
  const tileSize = 65;
  for (let y = 0; y < canvasHeight; y += tileSize) {
    for (let x = 0; x < canvasWidth; x += tileSize) {
      ctx.fillStyle = colors[((x / tileSize + y / tileSize) % colors.length)];
      ctx.fillRect(x, y, tileSize, tileSize);
    }
  }

  ctx.lineWidth = 14;
  ctx.strokeStyle = "#7faad1";
  ctx.strokeRect(7, 7, canvasWidth - 14, canvasHeight - 14);

  ctx.fillStyle = "rgba(255,255,255,0.42)";
  ctx.fillRect(pathCenterX - 105, 34, 210, canvasHeight - 68);
  ctx.strokeStyle = "rgba(72,112,150,0.62)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 105, 34);
  ctx.lineTo(pathCenterX - 105, canvasHeight - 34);
  ctx.moveTo(pathCenterX + 105, 34);
  ctx.lineTo(pathCenterX + 105, canvasHeight - 34);
  ctx.stroke();

  drawRoute();
  drawWaitingZone(300, 330, "WAIT HERE");
  drawWaitingZone(175, 205, "WAIT HERE");
  drawExit();
  lasers.forEach(drawLaser);
  drawDoor();
  drawStartMarker();
}

function drawRoute() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(pathCenterX - 54, 34, 108, canvasHeight - 68);
  ctx.setLineDash([17, 14]);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.moveTo(pathCenterX, playerStart.y + player.height / 2);
  ctx.lineTo(pathCenterX, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();
}

function drawWaitingZone(top, bottom, label) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.fillRect(pathCenterX - 76, top, 152, bottom - top);
  ctx.strokeStyle = "rgba(67,133,101,0.58)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(pathCenterX - 71, top + 3, 142, bottom - top - 6);
  ctx.setLineDash([]);
  ctx.fillStyle = "#397451";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(label, pathCenterX, (top + bottom) / 2 + 4);
  ctx.restore();
}

function drawLaser(laser, index) {
  const safe = isLaserSafe(laser);
  const color = safe ? "#26a95a" : "#f04444";
  const pulse = (Math.sin(performance.now() / 300 + index) + 1) / 2;

  ctx.save();
  ctx.fillStyle = "#536b82";
  roundedRect(pathCenterX - 85, laser.y - 20, 16, 40, 5, "#536b82");
  roundedRect(pathCenterX + 69, laser.y - 20, 16, 40, 5, "#536b82");
  ctx.strokeStyle = safe ? "rgba(38,169,90,0.2)" : `rgba(240,68,68,${0.25 + pulse * 0.2})`;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 72, laser.y);
  ctx.lineTo(pathCenterX + 72, laser.y);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = safe ? 4 : 5 + pulse * 2;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 72, laser.y);
  ctx.lineTo(pathCenterX + 72, laser.y);
  ctx.stroke();
  drawObstacleLabel(`LASER ${index + 1}`, laser.y - 14);
  ctx.restore();
}

function drawDoor() {
  const open = isDoorOpen();
  const color = open ? "#26a95a" : "#f04444";
  const shift = doorOpenProgress * 38;

  ctx.save();
  ctx.fillStyle = "rgba(83,107,130,0.12)";
  ctx.fillRect(pathCenterX - 78, securityDoor.y - 24, 156, 48);
  roundedRect(pathCenterX - 76 - shift, securityDoor.y - 21, 64, 42, 5, open ? "#a8dbb8" : "#536b82");
  roundedRect(pathCenterX + 12 + shift, securityDoor.y - 21, 64, 42, 5, open ? "#a8dbb8" : "#536b82");
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(pathCenterX - 78, securityDoor.y - 24, 156, 48);
  drawObstacleLabel("AUTOMATIC DOOR", securityDoor.y - 32);
  ctx.restore();
}

function drawObstacleLabel(text, y) {
  ctx.fillStyle = "#243b53";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(text, pathCenterX, y);
}

function drawExit() {
  ctx.save();
  roundedRect(exitDoor.x, exitDoor.y, exitDoor.width, exitDoor.height, 12, "#45b96e");
  ctx.fillStyle = "#82dfa1";
  ctx.fillRect(exitDoor.x + 9, exitDoor.y + 8, exitDoor.width - 18, 8);
  ctx.fillStyle = "#fff4a3";
  ctx.beginPath();
  ctx.arc(exitDoor.x + exitDoor.width - 14, exitDoor.y + 32, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#267848";
  ctx.font = "bold 14px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", exitDoor.x + exitDoor.width / 2, exitDoor.y + exitDoor.height + 16);
  ctx.restore();
}

function drawStartMarker() {
  ctx.save();
  ctx.fillStyle = "#42678e";
  ctx.font = "bold 14px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("START", pathCenterX, playerStart.y + player.height + 20);
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.fillStyle = "rgba(67,92,113,0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 26, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5b3b2b";
  ctx.beginPath();
  ctx.arc(-7, -4, 3, 0, Math.PI * 2);
  ctx.arc(7, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#5b3b2b";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 2, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = "#4c88ca";
  ctx.beginPath();
  ctx.moveTo(-17, -19);
  ctx.quadraticCurveTo(0, -31, 17, -19);
  ctx.quadraticCurveTo(0, -25, -17, -19);
  ctx.fill();
  ctx.restore();
}

function isSafeDuringCycle(obstacle, time) {
  return ((time + obstacle.phaseOffset) % obstacle.period) >= obstacle.dangerDuration;
}

function isLaserSafe(laser) {
  return isSafeDuringCycle(laser, elapsed);
}

function isDoorOpen() {
  return isSafeDuringCycle(securityDoor, elapsed);
}

function cycleSecondsRemaining(obstacle, safe) {
  const phase = (elapsed + obstacle.phaseOffset) % obstacle.period;
  const remainingMs = safe
    ? obstacle.period - phase
    : obstacle.dangerDuration - phase;
  return Math.max(1, Math.ceil(remainingMs / 1000));
}

function updateObstacleStatus(status, safe, safeText, dangerText, safeTiming, dangerTiming) {
  status.container.classList.remove("ready");
  status.container.classList.toggle("safe", safe);
  status.container.classList.toggle("danger", !safe);
  status.state.textContent = safe ? safeText : dangerText;
  status.timing.textContent = safe ? safeTiming : dangerTiming;
}

function updateObstacleStatuses() {
  lasers.forEach((laser, index) => {
    const safe = isLaserSafe(laser);
    const seconds = cycleSecondsRemaining(laser, safe);
    updateObstacleStatus(
      laserStatuses[index],
      safe,
      "SAFE",
      "DANGER",
      `Safe for ${seconds}s`,
      `Safe in ${seconds}s`
    );
  });

  const open = isDoorOpen();
  const seconds = cycleSecondsRemaining(securityDoor, open);
  updateObstacleStatus(
    doorStatus,
    open,
    "OPEN",
    "CLOSED",
    `Open for ${seconds}s`,
    `Opens in ${seconds}s`
  );
}

function setReadyStatuses() {
  laserStatuses.forEach((status) => {
    status.container.classList.remove("safe", "danger");
    status.container.classList.add("ready");
    status.state.textContent = "READY";
    status.timing.textContent = "Watch countdown";
  });
  doorStatus.container.classList.remove("safe", "danger");
  doorStatus.container.classList.add("ready");
  doorStatus.state.textContent = "READY";
  doorStatus.timing.textContent = "Watch countdown";
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2200;
}

function resetAfterCollision(obstacle) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  const names = { laser1: "Laser 1", laser2: "Laser 2", door: "Automatic door" };
  setTemporaryMessage(`${names[obstacle]} was dangerous. Wait for its SAFE or OPEN countdown.`);
  clearKeys();
}

function collidingObstacle() {
  const firstLaserBox = { x: pathCenterX - 76, y: lasers[0].y - 7, width: 152, height: 14 };
  if (!isLaserSafe(lasers[0]) && spriteCollision(player, firstLaserBox)) return "laser1";

  const secondLaserBox = { x: pathCenterX - 76, y: lasers[1].y - 7, width: 152, height: 14 };
  if (!isLaserSafe(lasers[1]) && spriteCollision(player, secondLaserBox)) return "laser2";

  const doorBox = { x: pathCenterX - 78, y: securityDoor.y - 24, width: 156, height: 48 };
  if (!isDoorOpen() && spriteCollision(player, doorBox)) return "door";
  return null;
}

function spriteCollision(a, b) {
  return a.x < b.x + b.width &&
         a.x + a.width > b.x &&
         a.y < b.y + b.height &&
         a.y + a.height > b.y;
}

function updatePlayer(deltaScale) {
  if (completed) return;

  let dx = 0;
  let dy = 0;
  if (keys.ArrowLeft || keys.KeyA) dx -= 1;
  if (keys.ArrowRight || keys.KeyD) dx += 1;
  if (keys.ArrowUp || keys.KeyW) dy -= 1;
  if (keys.ArrowDown || keys.KeyS) dy += 1;
  if (dx !== 0 && dy !== 0) {
    dx *= Math.SQRT1_2;
    dy *= Math.SQRT1_2;
  }

  const minPlayerX = pathCenterX - pathHalfWidth - player.width / 2;
  const maxPlayerX = pathCenterX + pathHalfWidth - player.width / 2;
  player.x = Math.max(minPlayerX, Math.min(maxPlayerX, player.x + dx * player.speed * deltaScale));
  player.y = Math.max(28, Math.min(canvasHeight - player.height - 28, player.y + dy * player.speed * deltaScale));

  const obstacle = collidingObstacle();
  if (obstacle) {
    resetAfterCollision(obstacle);
    return;
  }

  if (spriteCollision(player, exitDoor)) {
    completed = true;
    winMessage.classList.add("visible");
    clearKeys();
  }
}

function drawCanvasMessage(now) {
  const message = paused ? "PAUSED" : (now < messageUntil ? temporaryMessage : "");
  if (!message) return;
  ctx.save();
  ctx.fillStyle = "rgba(24,49,83,0.84)";
  roundedRect(155, 28, 590, 48, 16, ctx.fillStyle);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 17px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(message, canvasWidth / 2, 58, 560);
  ctx.restore();
}

function gameLoop(now) {
  const delta = Math.min(now - lastFrameTime, 34);
  const deltaScale = delta / (1000 / 60);
  lastFrameTime = now;

  if (started && !paused && !completed) {
    elapsed += delta;
    updateObstacleStatuses();
    const doorTarget = isDoorOpen() ? 1 : 0;
    doorOpenProgress += (doorTarget - doorOpenProgress) * Math.min(1, delta / 300);
    updatePlayer(deltaScale);
  }

  drawRoom();
  drawPlayer();
  drawCanvasMessage(now);
  requestAnimationFrame(gameLoop);
}

function clearKeys() {
  Object.keys(keys).forEach((code) => { keys[code] = false; });
  document.querySelectorAll(".control-button").forEach((button) => button.classList.remove("pressed"));
}

function togglePause() {
  if (!started || completed) return;
  paused = !paused;
  pauseButton.textContent = paused ? "Resume" : "Pause";
  pauseButton.setAttribute("aria-pressed", String(paused));
  lastFrameTime = performance.now();
  clearKeys();
}

function restartGame() {
  player.x = playerStart.x;
  player.y = playerStart.y;
  elapsed = 0;
  doorOpenProgress = 0;
  started = false;
  paused = false;
  completed = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  setReadyStatuses();
  clearKeys();
}

function startGame() {
  if (started) return;
  started = true;
  lastFrameTime = performance.now();
  startMessage.classList.remove("visible");
  clearKeys();
  updateObstacleStatuses();
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code)) {
    event.preventDefault();
  }
  keys[event.code] = true;
});

window.addEventListener("keyup", (event) => {
  keys[event.code] = false;
});

document.querySelectorAll(".control-button").forEach((button) => {
  const directionKeys = {
    up: ["ArrowUp"],
    down: ["ArrowDown"],
    left: ["ArrowLeft"],
    right: ["ArrowRight"]
  };
  const setPressed = (pressed) => {
    directionKeys[button.dataset.direction].forEach((code) => { keys[code] = pressed; });
    button.classList.toggle("pressed", pressed);
  };
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    setPressed(true);
  });
  button.addEventListener("pointerup", () => setPressed(false));
  button.addEventListener("pointercancel", () => setPressed(false));
  button.addEventListener("pointerleave", (event) => {
    if (event.buttons === 0) setPressed(false);
  });
});

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", restartGame);
playAgainButton.addEventListener("click", restartGame);
pauseButton.addEventListener("click", togglePause);
hintButton.addEventListener("click", () => {
  const showing = hintText.hidden;
  hintText.hidden = !showing;
  hintButton.setAttribute("aria-expanded", String(showing));
  hintButton.textContent = showing ? "Hide Hint" : "Hint";
});

setReadyStatuses();
requestAnimationFrame(gameLoop);
