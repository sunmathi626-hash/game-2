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
const cameraStatuses = [
  {
    container: document.getElementById("cameraOneStatus"),
    state: document.getElementById("cameraOneState"),
    direction: document.getElementById("cameraOneDirection"),
    countdown: document.getElementById("cameraOneCountdown")
  },
  {
    container: document.getElementById("cameraTwoStatus"),
    state: document.getElementById("cameraTwoState"),
    direction: document.getElementById("cameraTwoDirection"),
    countdown: document.getElementById("cameraTwoCountdown")
  }
];

const corridor = { left: 220, right: 680 };
const crossingX = 450;
const routeHalfWidth = 10;
const playerStart = { x: crossingX - 26, y: 414 };
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 52,
  height: 52,
  speed: 3.5
};
const cameraHalfCycle = 10000;
const cameraCycle = cameraHalfCycle * 2;
const cameraSweepHalfRange = 0.95;
const cameraHalfAngle = 0.38;
const secondCameraInitialAngle = Math.PI + 0.25;
const cameras = [
  {
    x: 280,
    y: 390,
    targetAngle: 0,
    minAngle: -cameraSweepHalfRange,
    maxAngle: cameraSweepHalfRange,
    angle: cameraSweepHalfRange,
    range: 185,
    halfAngle: cameraHalfAngle,
    phaseOffset: cameraHalfCycle,
    zonePassedY: 320,
    safe: true,
    sweepingIncreasing: false
  },
  {
    x: 620,
    y: 155,
    targetAngle: Math.PI,
    minAngle: Math.PI - cameraSweepHalfRange,
    maxAngle: Math.PI + cameraSweepHalfRange,
    angle: secondCameraInitialAngle,
    range: 185,
    halfAngle: cameraHalfAngle,
    phaseOffset: cameraHalfCycle +
      (Math.PI + cameraSweepHalfRange - secondCameraInitialAngle) /
      (cameraSweepHalfRange * 2) * cameraHalfCycle,
    zonePassedY: 93,
    safe: false,
    sweepingIncreasing: false
  }
];
const exitDoor = { x: crossingX - 40, y: 16, width: 80, height: 54 };
const keys = {};

let elapsed = 0;
let started = false;
let paused = false;
let completed = false;
let passedFirstCamera = false;
let passedSecondCamera = false;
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

  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(corridor.left, 32, corridor.right - corridor.left, canvas.height - 64);
  ctx.strokeStyle = "rgba(72, 112, 150, 0.62)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(corridor.left, 32);
  ctx.lineTo(corridor.left, canvas.height - 32);
  ctx.moveTo(corridor.right, 32);
  ctx.lineTo(corridor.right, canvas.height - 32);
  ctx.stroke();

  drawZone(corridor.left, 292, corridor.right - corridor.left, 166, "#fff2ce", "ZONE 1 - CAMERA 1");
  drawZone(corridor.left, 68, corridor.right - corridor.left, 192, "#e5f4ff", "ZONE 2 - CAMERA 2");
  drawWaitingArea();
  drawRoute();
  drawExit();
  cameras.forEach(drawCamera);
  drawStartMarker();
}

function drawZone(x, y, width, height, color, label) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.38;
  ctx.fillRect(x, y, width, height);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(76, 106, 136, 0.3)";
  ctx.lineWidth = 2;
  ctx.setLineDash([9, 8]);
  ctx.strokeRect(x + 5, y + 5, width - 10, height - 10);
  ctx.setLineDash([]);
  ctx.fillStyle = "#4d6380";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 12, y + 22);
  ctx.restore();
}

function drawWaitingArea() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillRect(corridor.left + 12, 262, corridor.right - corridor.left - 24, 28);
  ctx.fillStyle = "#52677e";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("WAIT HERE FOR CAMERA 2", crossingX, 280);
  ctx.restore();
}

function drawRoute() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillRect(crossingX - 54, 32, 108, canvas.height - 64);
  ctx.setLineDash([17, 14]);
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(255,255,255,0.96)";
  ctx.beginPath();
  ctx.moveTo(crossingX, playerStart.y + player.height / 2);
  ctx.lineTo(crossingX, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();
}

function drawCamera(camera, index) {
  const tipX = camera.x + Math.cos(camera.angle) * camera.range;
  const tipY = camera.y + Math.sin(camera.angle) * camera.range;
  const color = camera.safe ? "rgba(39, 169, 91, 0.2)" : "rgba(239, 76, 62, 0.3)";

  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.arc(camera.x, camera.y, camera.range, camera.angle - camera.halfAngle, camera.angle + camera.halfAngle);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = camera.safe ? "rgba(35, 150, 81, 0.75)" : "rgba(202, 53, 48, 0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.fillStyle = "#536b82";
  ctx.beginPath();
  ctx.arc(camera.x, camera.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(camera.x, camera.y);
  ctx.rotate(camera.angle);
  ctx.shadowColor = "rgba(35, 57, 78, 0.3)";
  ctx.shadowBlur = 9;
  roundedRect(-24, -15, 48, 30, 8, "#344b63");
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#9be7f3";
  ctx.beginPath();
  ctx.arc(15, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#20384e";
  ctx.beginPath();
  ctx.arc(17, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#243b53";
  ctx.font = "bold 14px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(`CAMERA ${index + 1}`, camera.x, camera.y - 28);
  ctx.restore();
}

function drawExit() {
  ctx.save();
  roundedRect(exitDoor.x, exitDoor.y, exitDoor.width, exitDoor.height, 12, "#45b96e");
  ctx.fillStyle = "#82dfa1";
  ctx.fillRect(exitDoor.x + 10, exitDoor.y + 10, exitDoor.width - 20, 10);
  ctx.fillStyle = "#fff4a3";
  ctx.beginPath();
  ctx.arc(exitDoor.x + exitDoor.width - 17, exitDoor.y + 34, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#267848";
  ctx.font = "bold 15px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", exitDoor.x + exitDoor.width / 2, exitDoor.y + exitDoor.height + 21);
  ctx.restore();
}

function drawStartMarker() {
  ctx.save();
  ctx.fillStyle = "#42678e";
  ctx.font = "bold 15px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("START", crossingX, playerStart.y + player.height + 20);
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.fillStyle = "rgba(67, 92, 113, 0.20)";
  ctx.beginPath();
  ctx.ellipse(0, 29, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5b3b2b";
  ctx.beginPath();
  ctx.arc(-8, -4, 3.2, 0, Math.PI * 2);
  ctx.arc(8, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#5b3b2b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 2, 9, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = "#4c88ca";
  ctx.beginPath();
  ctx.moveTo(-18, -20);
  ctx.quadraticCurveTo(0, -35, 18, -20);
  ctx.quadraticCurveTo(0, -27, -18, -20);
  ctx.fill();
  ctx.restore();
}

function spriteCollision(a, b) {
  return a.x < b.x + b.width &&
         a.x + a.width > b.x &&
         a.y < b.y + b.height &&
         a.y + a.height > b.y;
}

function normalizedAngleDifference(angleA, angleB) {
  return Math.atan2(Math.sin(angleA - angleB), Math.cos(angleA - angleB));
}

function pointInCameraView(camera) {
  const playerX = player.x + player.width / 2;
  const playerY = player.y + player.height / 2;
  const dx = playerX - camera.x;
  const dy = playerY - camera.y;
  if (Math.hypot(dx, dy) > camera.range) return false;
  return Math.abs(normalizedAngleDifference(Math.atan2(dy, dx), camera.angle)) <= camera.halfAngle;
}

function cameraSafeChangeCountdown(camera, angularSpeed, safeLow, safeHigh) {
  let time;
  if (camera.sweepingIncreasing) {
    if (camera.safe && camera.angle < safeLow) {
      time = (safeLow - camera.angle) / angularSpeed;
    } else if (!camera.safe) {
      time = (safeHigh - camera.angle) / angularSpeed;
    } else {
      time = (camera.maxAngle - camera.angle + camera.maxAngle - safeHigh) / angularSpeed;
    }
  } else if (camera.safe && camera.angle > safeHigh) {
    time = (camera.angle - safeHigh) / angularSpeed;
  } else if (!camera.safe) {
    time = (camera.angle - safeLow) / angularSpeed;
  } else {
    time = (camera.angle - camera.minAngle + safeLow - camera.minAngle) / angularSpeed;
  }
  return Math.max(1, Math.ceil(time / 1000));
}

function updateCamera(camera, index) {
  const cyclePosition = (elapsed + camera.phaseOffset) % cameraCycle;
  camera.sweepingIncreasing = cyclePosition < cameraHalfCycle;
  const progress = camera.sweepingIncreasing
    ? cyclePosition / cameraHalfCycle
    : (cyclePosition - cameraHalfCycle) / cameraHalfCycle;
  const range = camera.maxAngle - camera.minAngle;
  const angularSpeed = range / cameraHalfCycle;
  camera.angle = camera.sweepingIncreasing
    ? camera.minAngle + progress * range
    : camera.maxAngle - progress * range;

  const safeLow = camera.targetAngle - camera.halfAngle;
  const safeHigh = camera.targetAngle + camera.halfAngle;
  camera.safe = camera.angle < safeLow || camera.angle > safeHigh;
  camera.secondsToChange = cameraSafeChangeCountdown(camera, angularSpeed, safeLow, safeHigh);

  const status = cameraStatuses[index];
  status.container.classList.toggle("safe", camera.safe);
  status.container.classList.toggle("danger", !camera.safe);
  status.container.classList.remove("ready");
  status.state.textContent = camera.safe ? "SAFE" : "DANGER";
  status.direction.textContent = camera.sweepingIncreasing ? "SWEEPING DOWN" : "SWEEPING UP";
  status.countdown.textContent = camera.safe
    ? `Danger in ${camera.secondsToChange}s`
    : `Safe in ${camera.secondsToChange}s`;
}

function updateCycles() {
  cameras.forEach(updateCamera);
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2000;
}

function resetPlayer(message) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  passedFirstCamera = false;
  passedSecondCamera = false;
  setTemporaryMessage(message);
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

  const minPlayerX = crossingX - routeHalfWidth - player.width / 2;
  const maxPlayerX = crossingX + routeHalfWidth - player.width / 2;
  player.x = Math.max(minPlayerX, Math.min(maxPlayerX, player.x + dx * player.speed * deltaScale));
  player.y = Math.max(28, Math.min(canvas.height - player.height - 28, player.y + dy * player.speed * deltaScale));

  for (let index = 0; index < cameras.length; index += 1) {
    if (pointInCameraView(cameras[index])) {
      resetPlayer(`Camera ${index + 1} spotted you. Wait for SAFE and try again!`);
      return;
    }
  }

  const playerCenterY = player.y + player.height / 2;
  if (playerCenterY < cameras[0].zonePassedY) passedFirstCamera = true;
  if (passedFirstCamera && playerCenterY < cameras[1].zonePassedY) {
    passedSecondCamera = true;
  }

  if (spriteCollision(player, exitDoor)) {
    if (passedFirstCamera && passedSecondCamera) {
      completed = true;
      winMessage.classList.add("visible");
      clearKeys();
    } else {
      resetPlayer("Wait for each camera to look away before passing its zone.");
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
    updateCycles();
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
  cameras[0].angle = cameras[0].maxAngle;
  cameras[1].angle = secondCameraInitialAngle;
  started = false;
  paused = false;
  completed = false;
  passedFirstCamera = false;
  passedSecondCamera = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  cameras.forEach((camera, index) => {
    camera.safe = index === 0;
    cameraStatusReset(index);
  });
  clearKeys();
}

function cameraStatusReset(index) {
  const status = cameraStatuses[index];
  status.container.classList.remove("safe", "danger");
  status.container.classList.add("ready");
  status.state.textContent = "READY";
  status.direction.textContent = "Start when ready";
  status.countdown.textContent = "Start when ready";
}

function startGame() {
  if (started) return;
  started = true;
  lastFrameTime = performance.now();
  startMessage.classList.remove("visible");
  clearKeys();
  updateCycles();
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

cameras.forEach((_, index) => cameraStatusReset(index));
requestAnimationFrame(gameLoop);
