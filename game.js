const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const winMessage = document.getElementById("winMessage");
const playAgainButton = document.getElementById("playAgainButton");
const mainMenuButton = document.getElementById("mainMenuButton");
const restartButton = document.getElementById("restartButton");
const pauseButton = document.getElementById("pauseButton");
const hintButton = document.getElementById("hintButton");
const hintText = document.getElementById("hintText");
const startMessage = document.getElementById("startMessage");
const startButton = document.getElementById("startButton");
const obstacleStatuses = {
  scanner: {
    container: document.getElementById("scannerStatus"),
    state: document.getElementById("scannerState"),
    timing: document.getElementById("scannerTiming")
  },
  camera: {
    container: document.getElementById("cameraStatus"),
    state: document.getElementById("cameraState"),
    timing: document.getElementById("cameraTiming")
  },
  door: {
    container: document.getElementById("doorStatus"),
    state: document.getElementById("doorState"),
    timing: document.getElementById("doorTiming")
  },
  laser: {
    container: document.getElementById("laserStatus"),
    state: document.getElementById("laserState"),
    timing: document.getElementById("laserTiming")
  }
};

const canvasWidth = canvas.width;
const canvasHeight = canvas.height;
const pathCenterX = canvasWidth / 2;
const pathHalfWidth = 78;
const playerStart = { x: pathCenterX - 24, y: 444 };
const player = { x: playerStart.x, y: playerStart.y, width: 48, height: 48, speed: 3.2 };
const exitDoor = { x: pathCenterX - 45, y: 12, width: 90, height: 42 };
const scanner = { y: 400, period: 16000, phaseOffset: 0, amplitude: 78, clearThreshold: 0.72, width: 46, height: 38 };
const camera = {
  x: pathCenterX + 100,
  y: 290,
  period: 18000,
  phaseOffset: 9000,
  range: 190,
  visualRange: 190,
  coneAngle: 0.42,
  safeAngle: 1.75
};
const automaticDoor = { y: 180, period: 17000, closedDuration: 5500, phaseOffset: 0 };
const laser = { y: 80, period: 16000, dangerDuration: 5000, phaseOffset: 0 };
const keys = {};
const fullTurn = Math.PI * 2;

let elapsed = 0;
let doorOpenProgress = 0;
let started = false;
let paused = false;
let completed = false;
let lastFrameTime = performance.now();
let lastStatusSecond = -1;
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

  ctx.fillStyle = "rgba(255,255,255,0.42)";
  ctx.fillRect(pathCenterX - 142, 12, 284, canvasHeight - 24);
  ctx.fillStyle = "rgba(255,255,255,0.34)";
  ctx.fillRect(pathCenterX - 104, 12, 208, canvasHeight - 24);
  ctx.strokeStyle = "#7faad1";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, canvasWidth - 14, canvasHeight - 14);
  ctx.strokeStyle = "rgba(72,112,150,0.62)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 142, 16);
  ctx.lineTo(pathCenterX - 142, canvasHeight - 16);
  ctx.moveTo(pathCenterX + 142, 16);
  ctx.lineTo(pathCenterX + 142, canvasHeight - 16);
  ctx.stroke();

  drawRoute();
  drawWaitingZone(311, 331);
  drawWaitingZone(201, 221);
  drawWaitingZone(96, 116);
  drawExit();
  drawScanner();
  drawCamera();
  drawAutomaticDoor();
  drawLaser();
  drawStartMarker();
}

function drawRoute() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.30)";
  ctx.fillRect(pathCenterX - 74, 16, 148, canvasHeight - 32);
  ctx.setLineDash([17, 14]);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.moveTo(pathCenterX, playerStart.y + player.height / 2);
  ctx.lineTo(pathCenterX, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();
}

function drawWaitingZone(top, bottom) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.fillRect(pathCenterX - 82, top, 164, bottom - top);
  ctx.strokeStyle = "rgba(67,133,101,0.65)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(pathCenterX - 77, top + 3, 154, bottom - top - 6);
  ctx.setLineDash([]);
  ctx.fillStyle = "#397451";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("WAITING BAY", pathCenterX, (top + bottom) / 2 + 4);
  ctx.restore();
}

function drawScanner() {
  const x = scannerPosition(elapsed);
  const clear = isScannerClear(elapsed);
  const color = clear ? "#26a95a" : "#f04444";
  const direction = scannerDirection(elapsed);

  ctx.save();
  ctx.strokeStyle = "#8296a8";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 100, scanner.y);
  ctx.lineTo(pathCenterX + 100, scanner.y);
  ctx.stroke();

  ctx.fillStyle = clear ? "rgba(38,169,90,0.16)" : "rgba(240,68,68,0.22)";
  ctx.beginPath();
  ctx.ellipse(x, scanner.y, 36, 34, 0, 0, fullTurn);
  ctx.fill();

  roundedRect(x - 24, scanner.y - 15, 48, 30, 8, color);
  roundedRect(x - 15, scanner.y - 9, 30, 6, 3, "#fff");
  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(direction === "turning" ? "TURN" : direction.toUpperCase(), x, scanner.y + 31);
  drawObstacleLabel("MOVING FLOOR SCANNER", scanner.y - 27);
  ctx.restore();
}

function drawCamera() {
  const angle = cameraAngle(elapsed);
  const watching = isCameraWatching(elapsed);
  const color = watching ? "#f04444" : "#26a95a";
  const leftAngle = angle - camera.coneAngle;
  const rightAngle = angle + camera.coneAngle;

  ctx.save();
  ctx.fillStyle = watching ? "rgba(240,68,68,0.18)" : "rgba(38,169,90,0.14)";
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(
    camera.x + Math.cos(leftAngle) * camera.visualRange,
    camera.y + Math.sin(leftAngle) * camera.visualRange
  );
  ctx.lineTo(
    camera.x + Math.cos(rightAngle) * camera.visualRange,
    camera.y + Math.sin(rightAngle) * camera.visualRange
  );
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(
    camera.x + Math.cos(angle) * 70,
    camera.y + Math.sin(angle) * 70
  );
  ctx.stroke();

  roundedRect(camera.x - 19, camera.y - 13, 38, 26, 7, "#536b82");
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(camera.x, camera.y, 7, 0, fullTurn);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.stroke();
  drawObstacleLabel("ROTATING CAMERA", camera.y - 24);
  ctx.restore();
}

function drawAutomaticDoor() {
  const open = isDoorOpen(elapsed);
  const color = open ? "#26a95a" : "#f04444";
  const shift = doorOpenProgress * 42;

  ctx.save();
  ctx.fillStyle = "rgba(83,107,130,0.12)";
  ctx.fillRect(pathCenterX - 92, automaticDoor.y - 23, 184, 46);
  roundedRect(
    pathCenterX - 84 - shift,
    automaticDoor.y - 19,
    76,
    38,
    5,
    open ? "#a8dbb8" : "#536b82"
  );
  roundedRect(
    pathCenterX + 8 + shift,
    automaticDoor.y - 19,
    76,
    38,
    5,
    open ? "#a8dbb8" : "#536b82"
  );
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(pathCenterX - 92, automaticDoor.y - 23, 184, 46);
  drawObstacleLabel("AUTOMATIC DOOR", automaticDoor.y - 29);
  ctx.restore();
}

function drawLaser() {
  const safe = isLaserSafe(elapsed);
  const color = safe ? "#26a95a" : "#f04444";
  const pulse = (Math.sin(performance.now() / 300) + 1) / 2;

  ctx.save();
  roundedRect(pathCenterX - 91, laser.y - 21, 18, 42, 5, "#536b82");
  roundedRect(pathCenterX + 73, laser.y - 21, 18, 42, 5, "#536b82");
  ctx.strokeStyle = safe ? "rgba(38,169,90,0.2)" : `rgba(240,68,68,${0.25 + pulse * 0.2})`;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 80, laser.y);
  ctx.lineTo(pathCenterX + 80, laser.y);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = safe ? 4 : 5 + pulse * 2;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 80, laser.y);
  ctx.lineTo(pathCenterX + 80, laser.y);
  ctx.stroke();
  drawObstacleLabel("LASER BARRIER", laser.y - 35);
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
  ctx.arc(exitDoor.x + exitDoor.width - 14, exitDoor.y + 31, 4, 0, fullTurn);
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
  ctx.ellipse(0, 26, 22, 7, 0, 0, fullTurn);
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, fullTurn);
  ctx.fill();
  ctx.fillStyle = "#5b3b2b";
  ctx.beginPath();
  ctx.arc(-7, -4, 3, 0, fullTurn);
  ctx.arc(7, -4, 3, 0, fullTurn);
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

function scannerPosition(time) {
  return pathCenterX + scanner.amplitude * Math.sin(fullTurn * (time + scanner.phaseOffset) / scanner.period);
}

function isScannerClear(time) {
  const offset = (scannerPosition(time) - pathCenterX) / scanner.amplitude;
  return Math.abs(offset) >= scanner.clearThreshold;
}

function scannerDirection(time) {
  const speed = Math.cos(fullTurn * (time + scanner.phaseOffset) / scanner.period);
  if (Math.abs(speed) < 0.08) return "turning";
  return speed > 0 ? "right" : "left";
}

function cameraAngle(time) {
  return (fullTurn * (time + camera.phaseOffset) / camera.period) % fullTurn;
}

function angleDistance(a, b) {
  const difference = Math.abs(a - b) % fullTurn;
  return Math.min(difference, fullTurn - difference);
}

function isCameraWatching(time) {
  return angleDistance(cameraAngle(time), Math.PI) < camera.safeAngle;
}

function cameraFacing(time) {
  const directions = ["right", "down", "left", "up"];
  const index = Math.round(cameraAngle(time) / (Math.PI / 2)) % directions.length;
  return directions[index];
}

function isLaserSafe(time) {
  const phase = ((time + laser.phaseOffset) % laser.period + laser.period) % laser.period;
  return phase >= laser.dangerDuration;
}

function isDoorOpen(time) {
  const phase = ((time + automaticDoor.phaseOffset) % automaticDoor.period + automaticDoor.period) % automaticDoor.period;
  return phase >= automaticDoor.closedDuration;
}

function secondsUntilChange(isSafeAtTime, current, period) {
  const step = 100;
  for (let offset = step; offset <= period + step; offset += step) {
    if (isSafeAtTime(elapsed + offset) !== current) {
      return Math.max(1, Math.ceil(offset / 1000));
    }
  }
  return Math.max(1, Math.ceil(period / 1000));
}

function setObstacleStatus(status, safe, label, timing) {
  status.container.classList.toggle("safe", safe);
  status.container.classList.toggle("danger", !safe);
  status.container.classList.remove("ready");
  if (status.state.textContent !== label) status.state.textContent = label;
  if (status.timing.textContent !== timing) status.timing.textContent = timing;
}

function updateObstacleStatuses() {
  const scannerClear = isScannerClear(elapsed);
  const scannerSeconds = secondsUntilChange(isScannerClear, scannerClear, scanner.period);
  const scannerDirectionText = scannerDirection(elapsed);
  setObstacleStatus(
    obstacleStatuses.scanner,
    scannerClear,
    scannerClear ? "CLEAR" : "SCANNING",
    scannerClear
      ? `Clear for ${scannerSeconds}s - ${scannerDirectionText}`
      : `Clear in ${scannerSeconds}s - moving ${scannerDirectionText}`
  );

  const cameraWatching = isCameraWatching(elapsed);
  const cameraSafe = !cameraWatching;
  const cameraSeconds = secondsUntilChange((time) => !isCameraWatching(time), cameraSafe, camera.period);
  setObstacleStatus(
    obstacleStatuses.camera,
    cameraSafe,
    cameraSafe ? "LOOKING AWAY" : "WATCHING",
    cameraSafe
      ? `Away for ${cameraSeconds}s - facing ${cameraFacing(elapsed)}`
      : `Looks away in ${cameraSeconds}s - facing ${cameraFacing(elapsed)}`
  );

  const laserSafe = isLaserSafe(elapsed);
  const laserSeconds = secondsUntilChange(isLaserSafe, laserSafe, laser.period);
  setObstacleStatus(
    obstacleStatuses.laser,
    laserSafe,
    laserSafe ? "SAFE" : "DANGER",
    laserSafe ? `Safe for ${laserSeconds}s` : `Safe in ${laserSeconds}s`
  );

  const doorOpen = isDoorOpen(elapsed);
  const doorSeconds = secondsUntilChange(isDoorOpen, doorOpen, automaticDoor.period);
  setObstacleStatus(
    obstacleStatuses.door,
    doorOpen,
    doorOpen ? "OPEN" : "CLOSED",
    doorOpen ? `Open for ${doorSeconds}s` : `Opens in ${doorSeconds}s`
  );
}

function setReadyStatuses() {
  Object.values(obstacleStatuses).forEach((status) => {
    status.container.classList.remove("safe", "danger");
    status.container.classList.add("ready");
    status.state.textContent = "READY";
    status.timing.textContent = "Start to begin";
  });
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2400;
}

function spriteCollision(a, b) {
  return a.x < b.x + b.width &&
         a.x + a.width > b.x &&
         a.y < b.y + b.height &&
         a.y + a.height > b.y;
}

function cameraSeesPlayer() {
  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  const dx = playerCenterX - camera.x;
  const dy = playerCenterY - camera.y;
  const distance = Math.hypot(dx, dy);
  const targetAngle = Math.atan2(dy, dx);
  return Math.abs(dy) <= 40 &&
    distance <= camera.range &&
    angleDistance(cameraAngle(elapsed), targetAngle) <= camera.coneAngle + 0.18;
}

function collidingObstacle() {
  const scannerBox = {
    x: scannerPosition(elapsed) - scanner.width / 2,
    y: scanner.y - scanner.height / 2,
    width: scanner.width,
    height: scanner.height
  };
  if (!isScannerClear(elapsed) && spriteCollision(player, scannerBox)) return "scanner";

  if (isCameraWatching(elapsed) && cameraSeesPlayer()) return "camera";

  const doorBox = {
    x: pathCenterX - 86,
    y: automaticDoor.y - 18,
    width: 172,
    height: 36
  };
  if (!isDoorOpen(elapsed) && spriteCollision(player, doorBox)) return "door";

  const laserBox = {
    x: pathCenterX - 84,
    y: laser.y - 7,
    width: 168,
    height: 14
  };
  if (!isLaserSafe(elapsed) && spriteCollision(player, laserBox)) return "laser";
  return null;
}

function resetAfterCollision(obstacle) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  const names = {
    scanner: "The moving scanner",
    camera: "The camera",
    door: "The automatic door",
    laser: "The laser"
  };
  setTemporaryMessage(`Oops! ${names[obstacle]} caught you. Wait for its green window and try again!`);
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
  player.y = Math.max(20, Math.min(canvasHeight - player.height - 18, player.y + dy * player.speed * deltaScale));

  const obstacle = collidingObstacle();
  if (obstacle) {
    resetAfterCollision(obstacle);
    return;
  }

  const clearOfLaser = player.y + player.height <= laser.y - 7;
  if (clearOfLaser && spriteCollision(player, exitDoor)) {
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
    const doorTarget = isDoorOpen(elapsed) ? 1 : 0;
    doorOpenProgress += (doorTarget - doorOpenProgress) * Math.min(1, delta / 350);
    const statusSecond = Math.floor(elapsed / 1000);
    if (statusSecond !== lastStatusSecond) {
      lastStatusSecond = statusSecond;
      updateObstacleStatuses();
    }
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
  lastStatusSecond = -1;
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
  lastStatusSecond = 0;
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
playAgainButton.addEventListener("click", () => {
  restartGame();
  startGame();
});
mainMenuButton.addEventListener("click", restartGame);
pauseButton.addEventListener("click", togglePause);
hintButton.addEventListener("click", () => {
  const showing = hintText.hidden;
  hintText.hidden = !showing;
  hintButton.setAttribute("aria-expanded", String(showing));
  hintButton.textContent = showing ? "Hide Hint" : "Hint";
});

setReadyStatuses();
requestAnimationFrame(gameLoop);
