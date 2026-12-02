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
    countdown: document.getElementById("laserOneCountdown")
  },
  {
    container: document.getElementById("laserTwoStatus"),
    state: document.getElementById("laserTwoState"),
    countdown: document.getElementById("laserTwoCountdown")
  },
  {
    container: document.getElementById("laserThreeStatus"),
    state: document.getElementById("laserThreeState"),
    countdown: document.getElementById("laserThreeCountdown")
  }
];

const corridor = { left: 220, right: 680 };
const pathCenterX = 450;
const pathHalfWidth = 36;
const playerStart = { x: pathCenterX - 26, y: 414 };
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 52,
  height: 52,
  speed: 3.5
};
const lasers = [
  { y: 385, x: 290, width: 320, dangerDuration: 8000, safeDuration: 10000, phaseOffset: 9000, safe: false },
  { y: 255, x: 290, width: 320, dangerDuration: 10000, safeDuration: 12000, phaseOffset: 4000, safe: false },
  { y: 125, x: 290, width: 320, dangerDuration: 12000, safeDuration: 14000, phaseOffset: 9000, safe: false }
];
lasers.forEach((laser) => {
  laser.cycleDuration = laser.dangerDuration + laser.safeDuration;
});

const exitDoor = { x: pathCenterX - 40, y: 16, width: 80, height: 52 };
const passedLasers = [false, false, false];
const keys = {};

let elapsed = 0;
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
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const colors = ["#f9d7e3", "#bee7f8", "#cfeec5", "#ffe3a3"];
  const tileSize = 65;
  for (let y = 0; y < canvas.height; y += tileSize) {
    for (let x = 0; x < canvas.width; x += tileSize) {
      ctx.fillStyle = colors[((x / tileSize + y / tileSize) % colors.length)];
      ctx.fillRect(x, y, tileSize, tileSize);
    }
  }

  ctx.lineWidth = 14;
  ctx.strokeStyle = "#7faad1";
  ctx.strokeRect(7, 7, canvas.width - 14, canvas.height - 14);

  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.fillRect(corridor.left, 34, corridor.right - corridor.left, canvas.height - 68);
  ctx.strokeStyle = "rgba(72, 112, 150, 0.62)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(corridor.left, 34);
  ctx.lineTo(corridor.left, canvas.height - 34);
  ctx.moveTo(corridor.right, 34);
  ctx.lineTo(corridor.right, canvas.height - 34);
  ctx.stroke();

  drawWaitingZone(275, 355, "WAIT SAFELY FOR LASER 2");
  drawWaitingZone(145, 225, "WAIT SAFELY FOR LASER 3");
  drawRoute();
  drawExit();
  lasers.forEach(drawLaser);
  drawStartMarker();
}

function drawWaitingZone(top, bottom, label) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.52)";
  ctx.fillRect(corridor.left + 18, top, corridor.right - corridor.left - 36, bottom - top);
  ctx.strokeStyle = "rgba(67, 133, 101, 0.5)";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.strokeRect(corridor.left + 22, top + 4, corridor.right - corridor.left - 44, bottom - top - 8);
  ctx.setLineDash([]);
  ctx.fillStyle = "#397451";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(label, pathCenterX, (top + bottom) / 2 + 4);
  ctx.restore();
}

function drawRoute() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.36)";
  ctx.fillRect(pathCenterX - 72, 34, 144, canvas.height - 68);
  ctx.setLineDash([17, 14]);
  ctx.lineWidth = 7;
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.moveTo(pathCenterX, playerStart.y + player.height / 2);
  ctx.lineTo(pathCenterX, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();
}

function drawLaser(laser, index) {
  const color = laser.safe ? "#26c96b" : "#f04444";
  const beamColor = laser.safe ? "rgba(42, 207, 108, 0.32)" : "rgba(246, 55, 55, 0.38)";
  const pulse = (Math.sin(performance.now() / 360 + index) + 1) / 2;

  ctx.save();
  ctx.fillStyle = "#536b82";
  roundedRect(laser.x - 12, laser.y - 20, 18, 40, 6, "#536b82");
  roundedRect(laser.x + laser.width - 6, laser.y - 20, 18, 40, 6, "#536b82");

  ctx.strokeStyle = beamColor;
  ctx.lineWidth = laser.safe ? 14 : 18;
  ctx.beginPath();
  ctx.moveTo(laser.x, laser.y);
  ctx.lineTo(laser.x + laser.width, laser.y);
  ctx.stroke();

  ctx.shadowColor = color;
  ctx.shadowBlur = 9 + pulse * 10;
  ctx.strokeStyle = color;
  ctx.lineWidth = laser.safe ? 4 : 6;
  ctx.beginPath();
  ctx.moveTo(laser.x, laser.y);
  ctx.lineTo(laser.x + laser.width, laser.y);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(laser.x, laser.y, 7, 0, Math.PI * 2);
  ctx.arc(laser.x + laser.width, laser.y, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#243b53";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "left";
  ctx.fillText(`LASER ${index + 1}`, laser.x + 10, laser.y - 13);
  ctx.restore();
}

function drawExit() {
  ctx.save();
  roundedRect(exitDoor.x, exitDoor.y, exitDoor.width, exitDoor.height, 12, "#45b96e");
  ctx.fillStyle = "#82dfa1";
  ctx.fillRect(exitDoor.x + 10, exitDoor.y + 9, exitDoor.width - 20, 9);
  ctx.fillStyle = "#fff4a3";
  ctx.beginPath();
  ctx.arc(exitDoor.x + exitDoor.width - 16, exitDoor.y + 32, 4, 0, Math.PI * 2);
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
  ctx.fillStyle = "rgba(67, 92, 113, 0.20)";
  ctx.beginPath();
  ctx.ellipse(0, 28, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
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

function spriteCollision(a, b) {
  return a.x < b.x + b.width &&
         a.x + a.width > b.x &&
         a.y < b.y + b.height &&
         a.y + a.height > b.y;
}

function updateLaser(laser, index) {
  const phase = (elapsed + laser.phaseOffset) % laser.cycleDuration;
  laser.safe = phase >= laser.dangerDuration;
  const remaining = laser.safe
    ? laser.cycleDuration - phase
    : laser.dangerDuration - phase;
  const status = laserStatuses[index];

  status.container.classList.toggle("safe", laser.safe);
  status.container.classList.toggle("danger", !laser.safe);
  status.container.classList.remove("ready");
  status.state.textContent = laser.safe ? "SAFE" : "DANGER";
  status.countdown.textContent = laser.safe
    ? `Danger in ${Math.max(1, Math.ceil(remaining / 1000))}s`
    : `Safe in ${Math.max(1, Math.ceil(remaining / 1000))}s`;
}

function updateLasers() {
  lasers.forEach(updateLaser);
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2200;
}

function resetAtLaser(index) {
  if (index === 0) {
    player.x = playerStart.x;
    player.y = playerStart.y;
    passedLasers[0] = false;
    passedLasers[1] = false;
    passedLasers[2] = false;
  } else {
    player.x = playerStart.x;
    player.y = lasers[index].y + 32;
    passedLasers[index] = false;
    for (let laterIndex = index + 1; laterIndex < passedLasers.length; laterIndex += 1) {
      passedLasers[laterIndex] = false;
    }
  }
  setTemporaryMessage(`Laser ${index + 1} was DANGER. Wait for SAFE and try again!`);
  clearKeys();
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
  player.y = Math.max(28, Math.min(canvas.height - player.height - 28, player.y + dy * player.speed * deltaScale));

  for (let index = 0; index < lasers.length; index += 1) {
    const laser = lasers[index];
    const beam = { x: laser.x, y: laser.y - 4, width: laser.width, height: 8 };
    if (!laser.safe && spriteCollision(player, beam)) {
      resetAtLaser(index);
      return;
    }
  }

  const playerCenterY = player.y + player.height / 2;
  lasers.forEach((laser, index) => {
    if (playerCenterY < laser.y - player.height / 2 - 5) {
      passedLasers[index] = true;
    }
  });

  if (spriteCollision(player, exitDoor)) {
    if (passedLasers.every(Boolean)) {
      completed = true;
      winMessage.classList.add("visible");
      clearKeys();
    } else {
      const firstUnpassed = passedLasers.findIndex((passed) => !passed);
      resetAtLaser(Math.max(0, firstUnpassed));
    }
  }
}

function drawCanvasMessage(now) {
  const message = paused ? "PAUSED" : (now < messageUntil ? temporaryMessage : "");
  if (!message) return;
  ctx.save();
  ctx.fillStyle = "rgba(24, 49, 83, 0.82)";
  roundedRect(190, 28, 520, 48, 16, ctx.fillStyle);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(message, canvas.width / 2, 59, 490);
  ctx.restore();
}

function gameLoop(now) {
  const delta = Math.min(now - lastFrameTime, 34);
  const deltaScale = delta / (1000 / 60);
  lastFrameTime = now;

  if (started && !paused && !completed) {
    elapsed += delta;
    updateLasers();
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

function setLaserReadyStatus(index) {
  const status = laserStatuses[index];
  status.container.classList.remove("safe", "danger");
  status.container.classList.add("ready");
  status.state.textContent = "READY";
  status.countdown.textContent = "Start when ready";
}

function restartGame() {
  player.x = playerStart.x;
  player.y = playerStart.y;
  elapsed = 0;
  started = false;
  paused = false;
  completed = false;
  passedLasers.fill(false);
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  laserStatuses.forEach((_, index) => setLaserReadyStatus(index));
  clearKeys();
}

function startGame() {
  if (started) return;
  started = true;
  lastFrameTime = performance.now();
  startMessage.classList.remove("visible");
  clearKeys();
  updateLasers();
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(event.code)) {
    event.preventDefault();
  }
  if (event.code === "Space" && !event.repeat && !completed) togglePause();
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

laserStatuses.forEach((_, index) => setLaserReadyStatus(index));
requestAnimationFrame(gameLoop);
