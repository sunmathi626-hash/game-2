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
const controls = {
  laser: {
    button: document.getElementById("laserControlButton"),
    label: document.getElementById("laserControlLabel"),
    detail: document.getElementById("laserControlDetail")
  },
  camera: {
    button: document.getElementById("cameraControlButton"),
    label: document.getElementById("cameraControlLabel"),
    detail: document.getElementById("cameraControlDetail")
  },
  door: {
    button: document.getElementById("doorControlButton"),
    label: document.getElementById("doorControlLabel"),
    detail: document.getElementById("doorControlDetail")
  }
};
const obstacleStatuses = {
  laser: {
    container: document.getElementById("laserStatus"),
    state: document.getElementById("laserState"),
    detail: document.getElementById("laserDetail")
  },
  camera: {
    container: document.getElementById("cameraStatus"),
    state: document.getElementById("cameraState"),
    detail: document.getElementById("cameraDetail")
  },
  door: {
    container: document.getElementById("doorStatus"),
    state: document.getElementById("doorState"),
    detail: document.getElementById("doorDetail")
  }
};

const canvasWidth = canvas.width;
const canvasHeight = canvas.height;
const pathCenterX = canvasWidth / 2;
const pathHalfWidth = 30;
const playerStart = { x: pathCenterX - 24, y: 438 };
const player = { x: playerStart.x, y: playerStart.y, width: 48, height: 48, speed: 3 };
const exitDoor = { x: pathCenterX - 45, y: 16, width: 90, height: 52 };
const laser = { y: 370 };
const camera = { x: pathCenterX, y: 250, range: 82, halfAngle: 0.52, angle: 0 };
const securityDoor = { x: pathCenterX, y: 130 };
const keys = {};

let laserDisabled = false;
let cameraAway = false;
let doorOpen = false;
let laserGlow = 1;
let doorOpenProgress = 0;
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

  ctx.fillStyle = "rgba(255,255,255,0.34)";
  ctx.fillRect(220, 34, 460, canvasHeight - 68);
  ctx.fillStyle = "rgba(255,255,255,0.52)";
  ctx.fillRect(pathCenterX - 76, 35, 152, canvasHeight - 70);
  ctx.strokeStyle = "rgba(72, 112, 150, 0.62)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(220, 34);
  ctx.lineTo(220, canvasHeight - 34);
  ctx.moveTo(680, 34);
  ctx.lineTo(680, canvasHeight - 34);
  ctx.stroke();

  drawWaitingZone(334, 360, "LOWER WAITING BAY");
  drawWaitingZone(172, 214, "UPPER WAITING BAY");
  drawRoute();
  drawExit();
  drawLaser();
  drawCamera();
  drawDoor();
  drawStartMarker();
}

function drawWaitingZone(top, bottom, label) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillRect(pathCenterX - 63, top, 126, bottom - top);
  ctx.strokeStyle = "rgba(67, 133, 101, 0.55)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(pathCenterX - 59, top + 3, 118, bottom - top - 6);
  ctx.setLineDash([]);
  ctx.fillStyle = "#397451";
  ctx.font = "bold 11px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(label, pathCenterX, (top + bottom) / 2 + 4);
  ctx.restore();
}

function drawRoute() {
  ctx.save();
  ctx.setLineDash([15, 13]);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.moveTo(pathCenterX, playerStart.y + player.height / 2);
  ctx.lineTo(pathCenterX, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#243b53";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("CONTROL ROOM ROUTE", pathCenterX, 65);
  ctx.restore();
}

function drawLaser() {
  const color = laserDisabled ? "#26a95a" : "#f04444";
  const pulse = (Math.sin(performance.now() / 280) + 1) / 2;
  ctx.save();
  ctx.fillStyle = "#536b82";
  roundedRect(pathCenterX - 83, laser.y - 20, 16, 40, 5, "#536b82");
  roundedRect(pathCenterX + 67, laser.y - 20, 16, 40, 5, "#536b82");
  ctx.globalAlpha = laserDisabled ? Math.max(0.12, laserGlow) : 0.6 + pulse * 0.4;
  ctx.strokeStyle = laserDisabled ? "rgba(38,169,90,0.2)" : `rgba(240,68,68,${0.25 + pulse * 0.2})`;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 70, laser.y);
  ctx.lineTo(pathCenterX + 70, laser.y);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = laserDisabled ? 3 : 5 + pulse * 2;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 70, laser.y);
  ctx.lineTo(pathCenterX + 70, laser.y);
  ctx.stroke();
  ctx.globalAlpha = 1;
  drawObstacleLabel("LASER", laser.y - 25);
  ctx.restore();
}

function drawCamera() {
  const color = cameraAway ? "#26a95a" : "#f04444";
  const leftAngle = camera.angle - camera.halfAngle;
  const rightAngle = camera.angle + camera.halfAngle;
  const leftX = camera.x + Math.sin(leftAngle) * camera.range;
  const leftY = camera.y + Math.cos(leftAngle) * camera.range;
  const rightX = camera.x + Math.sin(rightAngle) * camera.range;
  const rightY = camera.y + Math.cos(rightAngle) * camera.range;

  ctx.save();
  ctx.fillStyle = cameraAway ? "rgba(38,169,90,0.12)" : "rgba(240,68,68,0.18)";
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(leftX, leftY);
  ctx.lineTo(rightX, rightY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(leftX, leftY);
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(rightX, rightY);
  ctx.stroke();

  ctx.fillStyle = "#536b82";
  roundedRect(camera.x - 26, camera.y - 33, 52, 34, 8, "#536b82");
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(camera.x + Math.sin(camera.angle) * 13, camera.y - 17, 8, 0, Math.PI * 2);
  ctx.fill();
  drawObstacleLabel("SECURITY CAMERA", camera.y - 38);
  ctx.restore();
}

function drawDoor() {
  const color = doorOpen ? "#26a95a" : "#f04444";
  const shift = doorOpenProgress * 38;
  ctx.save();
  ctx.fillStyle = "rgba(83,107,130,0.12)";
  ctx.fillRect(pathCenterX - 86, securityDoor.y - 25, 172, 50);
  roundedRect(pathCenterX - 82 - shift, securityDoor.y - 22, 42, 44, 5, doorOpen ? "#a8dbb8" : "#536b82");
  roundedRect(pathCenterX + 40 + shift, securityDoor.y - 22, 42, 44, 5, doorOpen ? "#a8dbb8" : "#536b82");
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(pathCenterX - 86, securityDoor.y - 25, 172, 50);
  drawObstacleLabel("AUTOMATIC DOOR", securityDoor.y - 34);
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

function spriteCollision(a, b) {
  return a.x < b.x + b.width &&
         a.x + a.width > b.x &&
         a.y < b.y + b.height &&
         a.y + a.height > b.y;
}

function setObstacleStatus(obstacle, safe, safeText, dangerText) {
  const status = obstacleStatuses[obstacle];
  status.container.classList.remove("ready");
  status.container.classList.toggle("safe", safe);
  status.container.classList.toggle("danger", !safe);
  status.state.textContent = safe ? safeText : dangerText;
  status.detail.textContent = safe ? "Route is clear" : "Use its control button";
}

function updateObstacleStatuses() {
  setObstacleStatus("laser", laserDisabled, "SAFE", "ACTIVE");
  setObstacleStatus("camera", cameraAway, "LOOKING AWAY", "WATCHING");
  setObstacleStatus("door", doorOpen, "OPEN", "CLOSED");
}

function updateControlPanel() {
  controls.laser.button.classList.toggle("active", laserDisabled);
  controls.laser.button.setAttribute("aria-pressed", String(laserDisabled));
  controls.laser.label.textContent = laserDisabled ? "Enable Laser" : "Disable Laser";
  controls.laser.detail.textContent = laserDisabled ? "Beam is OFF" : "Beam is ACTIVE";

  controls.camera.button.classList.toggle("active", cameraAway);
  controls.camera.button.setAttribute("aria-pressed", String(cameraAway));
  controls.camera.label.textContent = cameraAway ? "Face Route" : "Turn Camera Away";
  controls.camera.detail.textContent = cameraAway ? "Camera is looking away" : "Camera is WATCHING";

  controls.door.button.classList.toggle("active", doorOpen);
  controls.door.button.setAttribute("aria-pressed", String(doorOpen));
  controls.door.label.textContent = doorOpen ? "Close Door" : "Open Door";
  controls.door.detail.textContent = doorOpen ? "Door is OPEN" : "Door is CLOSED";
}

function updateAnimations(delta) {
  const blend = Math.min(1, delta / 300);
  const laserTarget = laserDisabled ? 0.12 : 1;
  laserGlow += (laserTarget - laserGlow) * blend;
  const cameraTarget = cameraAway ? -1.05 : Math.sin(elapsed / 800) * 0.08;
  camera.angle += (cameraTarget - camera.angle) * blend;
  const doorTarget = doorOpen ? 1 : 0;
  doorOpenProgress += (doorTarget - doorOpenProgress) * blend;
}

function isCameraCollision() {
  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  const distance = Math.hypot(playerCenterX - camera.x, playerCenterY - camera.y);
  const angleToPlayer = Math.atan2(playerCenterX - camera.x, playerCenterY - camera.y);
  const angleDifference = Math.atan2(
    Math.sin(angleToPlayer - camera.angle),
    Math.cos(angleToPlayer - camera.angle)
  );
  return !cameraAway &&
    distance <= camera.range &&
    Math.abs(angleDifference) < camera.halfAngle;
}

function collidingObstacle() {
  if (!laserDisabled && spriteCollision(player, {
    x: pathCenterX - 76,
    y: laser.y - 6,
    width: 152,
    height: 12
  })) return "laser";

  if (isCameraCollision()) return "camera";

  if (!doorOpen && spriteCollision(player, {
    x: pathCenterX - 86,
    y: securityDoor.y - 25,
    width: 172,
    height: 50
  })) return "door";

  return null;
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2400;
}

function resetAfterCollision(obstacle) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  clearKeys();
  const names = { laser: "Laser", camera: "Camera", door: "Door" };
  setTemporaryMessage(`${names[obstacle]} blocked the route. Use its control button and try again.`);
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
  ctx.fillStyle = "rgba(24, 49, 83, 0.82)";
  roundedRect(155, 28, 590, 48, 16, ctx.fillStyle);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(message, canvasWidth / 2, 59, 560);
  ctx.restore();
}

function gameLoop(now) {
  const delta = Math.min(now - lastFrameTime, 34);
  const deltaScale = delta / (1000 / 60);
  lastFrameTime = now;

  const gameActive = started && !paused && !completed;
  if (gameActive) {
    elapsed += delta;
  }
  if (!paused && !completed) {
    updateAnimations(delta);
  }
  if (gameActive) {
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

function resetControls() {
  laserDisabled = false;
  cameraAway = false;
  doorOpen = false;
  laserGlow = 1;
  doorOpenProgress = 0;
  camera.angle = 0;
  updateControlPanel();
  updateObstacleStatuses();
}

function restartGame() {
  player.x = playerStart.x;
  player.y = playerStart.y;
  elapsed = 0;
  started = false;
  paused = false;
  completed = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  resetControls();
  clearKeys();
}

function startGame() {
  if (started) return;
  started = true;
  lastFrameTime = performance.now();
  startMessage.classList.remove("visible");
  clearKeys();
}

controls.laser.button.addEventListener("click", () => {
  laserDisabled = !laserDisabled;
  updateControlPanel();
  updateObstacleStatuses();
  setTemporaryMessage(laserDisabled ? "Laser disabled. Move through the lower gate." : "Laser active. Use the button to disable it before crossing.");
});
controls.camera.button.addEventListener("click", () => {
  cameraAway = !cameraAway;
  updateControlPanel();
  updateObstacleStatuses();
  setTemporaryMessage(cameraAway ? "Camera turned away. Move through its view." : "Camera is watching the route. Turn it away before crossing.");
});
controls.door.button.addEventListener("click", () => {
  doorOpen = !doorOpen;
  updateControlPanel();
  updateObstacleStatuses();
  setTemporaryMessage(doorOpen ? "Door opened. Continue to the exit." : "Door closed. Open it before crossing.");
});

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

resetControls();
requestAnimationFrame(gameLoop);
