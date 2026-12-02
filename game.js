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
const scannerStatus = {
  container: document.getElementById("scannerStatus"),
  state: document.getElementById("scannerState"),
  direction: document.getElementById("scannerDirection"),
  timing: document.getElementById("scannerTiming")
};
const cameraStatus = {
  container: document.getElementById("cameraStatus"),
  state: document.getElementById("cameraState"),
  direction: document.getElementById("cameraDirection"),
  timing: document.getElementById("cameraTiming")
};

const corridor = { left: 220, right: 680 };
const pathCenterX = 450;
const pathHalfWidth = 36;
const playerStart = { x: pathCenterX - 24, y: 440 };
const cameraWaitY = 280;
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 48,
  height: 48,
  speed: 3
};
const scanner = {
  y: 365,
  trackLeft: 280,
  trackRight: 620,
  halfWidth: 43,
  bandHeight: 66,
  period: 12000,
  centerX: pathCenterX
};
const camera = {
  x: pathCenterX,
  y: 145,
  range: 140,
  halfAngle: 0.3,
  safeAngle: 0.62,
  sweepAngle: 1.05,
  period: 16000,
  angle: 0
};
const exitDoor = { x: pathCenterX - 40, y: 16, width: 80, height: 52 };
const keys = {};

let elapsed = 0;
let scannerPassed = false;
let cameraPassed = false;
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

  drawWaitingZone();
  drawRoute();
  drawExit();
  drawScanner();
  drawCamera();
  drawStartMarker();
}

function drawWaitingZone() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.58)";
  ctx.fillRect(corridor.left + 18, 245, corridor.right - corridor.left - 36, 78);
  ctx.strokeStyle = "rgba(67, 133, 101, 0.58)";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.strokeRect(corridor.left + 22, 249, corridor.right - corridor.left - 44, 70);
  ctx.setLineDash([]);
  ctx.fillStyle = "#397451";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("SAFE WAITING ZONE — OUTSIDE CAMERA VIEW", pathCenterX, 293);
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

function drawScanner() {
  const box = getScannerBox();
  const clear = isScannerClear();
  const color = clear ? "#26a95a" : "#f04444";

  ctx.save();
  ctx.strokeStyle = "#627b90";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(scanner.trackLeft, scanner.y);
  ctx.lineTo(scanner.trackRight, scanner.y);
  ctx.stroke();

  ctx.fillStyle = clear ? "rgba(38, 169, 90, 0.22)" : "rgba(240, 68, 68, 0.28)";
  ctx.fillRect(box.x, box.y, box.width, box.height);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(box.x, box.y, box.width, box.height);

  roundedRect(scanner.centerX - 19, scanner.y - 17, 38, 34, 8, "#526b82");
  roundedRect(scanner.centerX - 11, scanner.y - 10, 22, 20, 6, color);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(scanner.centerX, scanner.y, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#243b53";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("MOVING FLOOR SCANNER", pathCenterX, scanner.y + 52);
  ctx.restore();
}

function drawCamera() {
  const clear = isCameraSafe();
  const color = clear ? "#26a95a" : "#f04444";
  const leftAngle = camera.angle - camera.halfAngle;
  const rightAngle = camera.angle + camera.halfAngle;
  const leftX = camera.x + Math.sin(leftAngle) * camera.range;
  const leftY = camera.y + Math.cos(leftAngle) * camera.range;
  const rightX = camera.x + Math.sin(rightAngle) * camera.range;
  const rightY = camera.y + Math.cos(rightAngle) * camera.range;

  ctx.save();
  ctx.fillStyle = clear ? "rgba(38, 169, 90, 0.14)" : "rgba(240, 68, 68, 0.18)";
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
  roundedRect(camera.x - 24, camera.y - 27, 48, 34, 9, "#536b82");
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(camera.x + Math.sin(camera.angle) * 13, camera.y - 10 + Math.cos(camera.angle) * 2, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#243b53";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("ROTATING SECURITY CAMERA", pathCenterX, camera.y - 37);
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

function getScannerBox() {
  return {
    x: scanner.centerX - scanner.halfWidth,
    y: scanner.y - scanner.bandHeight / 2,
    width: scanner.halfWidth * 2,
    height: scanner.bandHeight
  };
}

function getScannerX(time) {
  return pathCenterX + ((scanner.trackRight - scanner.trackLeft) / 2) *
    Math.sin((time / scanner.period) * Math.PI * 2);
}

function isScannerClearAt(time) {
  const boxCenter = getScannerX(time);
  const boxLeft = boxCenter - scanner.halfWidth;
  const boxRight = boxCenter + scanner.halfWidth;
  const playerLaneLeft = pathCenterX - pathHalfWidth - player.width / 2;
  const playerLaneRight = pathCenterX + pathHalfWidth + player.width / 2;
  return boxRight < playerLaneLeft || boxLeft > playerLaneRight;
}

function getCameraAngle(time) {
  return camera.sweepAngle * Math.sin((time / camera.period) * Math.PI * 2);
}

function isCameraSafeAt(time) {
  return Math.abs(getCameraAngle(time)) >= camera.safeAngle;
}

function secondsUntilChange(isSafeAt, currentlySafe, cycleDuration) {
  for (let offset = 100; offset <= cycleDuration; offset += 100) {
    if (isSafeAt(elapsed + offset) !== currentlySafe) {
      return Math.max(1, Math.ceil(offset / 1000));
    }
  }
  return Math.max(1, Math.ceil(cycleDuration / 1000));
}

function updateStatus(status, safe, direction, timing) {
  status.container.classList.remove("ready");
  status.container.classList.toggle("safe", safe);
  status.container.classList.toggle("danger", !safe);
  status.state.textContent = safe ? "SAFE" : "DANGER";
  status.direction.textContent = direction;
  status.timing.textContent = timing;
}

function updateObstacleStatuses() {
  const scannerClear = isScannerClear();
  const scannerDirection = Math.cos((elapsed / scanner.period) * Math.PI * 2) >= 0
    ? "Moving right →"
    : "Moving left ←";
  const scannerSeconds = secondsUntilChange(isScannerClearAt, scannerClear, scanner.period);
  updateStatus(
    scannerStatus,
    scannerClear,
    scannerDirection,
    scannerClear ? `Clear for ${scannerSeconds}s` : `Clear in ${scannerSeconds}s`
  );

  const cameraSafe = isCameraSafe();
  const cameraDirection = Math.cos((elapsed / camera.period) * Math.PI * 2) >= 0
    ? "Turning right ↗"
    : "Turning left ↖";
  const cameraSeconds = secondsUntilChange(isCameraSafeAt, cameraSafe, camera.period);
  updateStatus(
    cameraStatus,
    cameraSafe,
    cameraDirection,
    cameraSafe ? `Watching in ${cameraSeconds}s` : `Looks away in ${cameraSeconds}s`
  );
}

function isScannerClear() {
  return isScannerClearAt(elapsed);
}

function isCameraSafe() {
  return isCameraSafeAt(elapsed);
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2400;
}

function resetAfterCollision(obstacle) {
  if (obstacle === "scanner") {
    player.x = playerStart.x;
    player.y = playerStart.y;
    scannerPassed = false;
    cameraPassed = false;
    setTemporaryMessage("Scanner caught you! Wait until its scanning area clears the route.");
  } else {
    player.x = playerStart.x;
    player.y = cameraWaitY;
    cameraPassed = false;
    setTemporaryMessage("The camera spotted you! Wait here until it looks away.");
  }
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

  if (spriteCollision(player, getScannerBox())) {
    resetAfterCollision("scanner");
    return;
  }

  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  const distanceToCamera = Math.hypot(playerCenterX - camera.x, playerCenterY - camera.y);
  const angleToPlayer = Math.atan2(playerCenterX - camera.x, playerCenterY - camera.y);
  const angleDifference = Math.atan2(
    Math.sin(angleToPlayer - camera.angle),
    Math.cos(angleToPlayer - camera.angle)
  );
  if (distanceToCamera <= camera.range && Math.abs(angleDifference) < camera.halfAngle) {
    resetAfterCollision("camera");
    return;
  }

  if (player.y + player.height < scanner.y - scanner.bandHeight / 2) {
    scannerPassed = true;
  }
  if (playerCenterY < camera.y - 25) {
    cameraPassed = true;
  }

  if (spriteCollision(player, exitDoor)) {
    if (scannerPassed && cameraPassed) {
      completed = true;
      winMessage.classList.add("visible");
      clearKeys();
    } else if (!scannerPassed) {
      resetAfterCollision("scanner");
    } else {
      resetAfterCollision("camera");
    }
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
  ctx.fillText(message, canvas.width / 2, 59, 560);
  ctx.restore();
}

function gameLoop(now) {
  const delta = Math.min(now - lastFrameTime, 34);
  const deltaScale = delta / (1000 / 60);
  lastFrameTime = now;

  if (started && !paused && !completed) {
    elapsed += delta;
    scanner.centerX = getScannerX(elapsed);
    camera.angle = getCameraAngle(elapsed);
    updateObstacleStatuses();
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

function setReadyStatus(status, name) {
  status.container.classList.remove("safe", "danger");
  status.container.classList.add("ready");
  status.state.textContent = "READY";
  status.direction.textContent = name;
  status.timing.textContent = "Start when ready";
}

function restartGame() {
  player.x = playerStart.x;
  player.y = playerStart.y;
  elapsed = 0;
  scanner.centerX = getScannerX(0);
  camera.angle = getCameraAngle(0);
  scannerPassed = false;
  cameraPassed = false;
  started = false;
  paused = false;
  completed = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  setReadyStatus(scannerStatus, "Moving pattern");
  setReadyStatus(cameraStatus, "Turning pattern");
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

scanner.centerX = getScannerX(0);
camera.angle = getCameraAngle(0);
setReadyStatus(scannerStatus, "Moving pattern");
setReadyStatus(cameraStatus, "Turning pattern");
requestAnimationFrame(gameLoop);
