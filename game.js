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
const cameraStatus = {
  container: document.getElementById("cameraStatus"),
  state: document.getElementById("cameraState"),
  timing: document.getElementById("cameraTiming")
};

const canvasWidth = canvas.width;
const canvasHeight = canvas.height;
const pathCenterY = 320;
const playerStart = { x: 105, y: 420 };
const player = { x: playerStart.x, y: playerStart.y, width: 40, height: 40, speed: 3.5 };
const exitDoor = { x: 400, y: 30, width: 70, height: 54 };
const corridors = [
  { x: 70, y: 390, width: 370, height: 96 },
  { x: 350, y: 310, width: 90, height: 176 },
  { x: 350, y: 275, width: 390, height: 90 },
  { x: 650, y: 145, width: 90, height: 180 },
  { x: 425, y: 145, width: 315, height: 90 },
  { x: 390, y: 40, width: 90, height: 175 }
];
const lasers = [
  { x: 255, y: 440, orientation: "vertical", dangerDuration: 3800, safeDuration: 5200, period: 9000, phaseOffset: 0 },
  { x: 395, y: 360, orientation: "horizontal", dangerDuration: 3600, safeDuration: 6400, period: 11000, phaseOffset: 1000 }
];
const camera = {
  x: 690,
  y: pathCenterY,
  dangerZone: { x: 625, y: 275, width: 120, height: 90 },
  sweepAngle: 1.15,
  safeAngle: 0.68,
  period: 16000
};
const keys = {};
const hintSteps = [
  { direction: "RIGHT", text: "Move RIGHT along the lower corridor. Wait for Laser 1 to turn SAFE before crossing it.", complete: () => player.x + player.width / 2 >= 370 },
  { direction: "UP", text: "Turn UP at the first corner. Cross Laser 2 only when its status is SAFE.", complete: () => player.y + player.height / 2 <= 330 },
  { direction: "RIGHT", text: "Move RIGHT along the middle corridor. Stop before the camera zone if it is WATCHING.", complete: () => player.x + player.width / 2 >= 670 },
  { direction: "UP", text: "Turn UP at the second corner. Wait until the camera status says SAFE.", complete: () => player.y + player.height / 2 <= 205 },
  { direction: "LEFT", text: "Turn LEFT along the upper corridor toward the exit passage.", complete: () => player.x + player.width / 2 <= 455 },
  { direction: "UP", text: "Turn UP and follow the final passage to the green exit.", complete: () => player.y + player.height / 2 <= 78 }
];

let elapsed = 0;
let routeStep = 0;
let hintVisible = false;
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
  ctx.fillStyle = "#344e68";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const wallColors = ["#3c5874", "#405d79", "#38536f"];
  const tileSize = 64;
  for (let y = 0; y < canvasHeight; y += tileSize) {
    for (let x = 0; x < canvasWidth; x += tileSize) {
      ctx.fillStyle = wallColors[((x / tileSize + y / tileSize) % wallColors.length)];
      ctx.fillRect(x, y, tileSize, tileSize);
    }
  }

  ctx.lineWidth = 12;
  ctx.strokeStyle = "#8ab4d4";
  ctx.strokeRect(6, 6, canvasWidth - 12, canvasHeight - 12);

  drawMazePaths();
  drawExit();
  drawLaser(lasers[0], 0);
  drawLaser(lasers[1], 1);
  drawCamera();
  drawStartMarker();
}

function drawMazePaths() {
  ctx.save();
  corridors.forEach((corridor) => {
    ctx.fillStyle = "#e9f4f8";
    ctx.fillRect(corridor.x, corridor.y, corridor.width, corridor.height);
    ctx.strokeStyle = "#8eb2c7";
    ctx.lineWidth = 3;
    ctx.strokeRect(corridor.x, corridor.y, corridor.width, corridor.height);
  });

  ctx.setLineDash([14, 12]);
  ctx.strokeStyle = "rgba(102, 157, 184, 0.55)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(105, pathCenterY + 120);
  ctx.lineTo(395, pathCenterY + 120);
  ctx.moveTo(395, pathCenterY + 120);
  ctx.lineTo(395, pathCenterY);
  ctx.moveTo(395, pathCenterY);
  ctx.lineTo(695, pathCenterY);
  ctx.moveTo(695, pathCenterY);
  ctx.lineTo(695, 190);
  ctx.moveTo(695, 190);
  ctx.lineTo(435, 190);
  ctx.moveTo(435, 190);
  ctx.lineTo(435, 65);
  ctx.stroke();
  ctx.setLineDash([]);

  drawSafeWaitingPad(177, 440, "WAIT FOR LASER 1");
  drawSafeWaitingPad(395, 400, "WAIT FOR LASER 2");
  drawSafeWaitingPad(590, 320, "WAIT FOR CAMERA");

  ctx.restore();
}

function drawSafeWaitingPad(x, y, label) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillRect(x - 40, y - 22, 80, 44);
  ctx.strokeStyle = "rgba(67,133,101,0.7)";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(x - 37, y - 19, 74, 38);
  ctx.setLineDash([]);
  ctx.fillStyle = "#397451";
  ctx.font = "bold 9px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(label, x, y + 3);
  ctx.restore();
}

function isLaserSafeAt(laser, time) {
  const phase = (time + laser.phaseOffset) % laser.period;
  return phase >= laser.dangerDuration;
}

function isLaserSafe(laser) {
  return isLaserSafeAt(laser, elapsed);
}

function getCameraAngle(time) {
  return Math.PI + camera.sweepAngle * Math.sin((time / camera.period) * Math.PI * 2);
}

function getCameraOffset(angle) {
  return Math.atan2(Math.sin(angle - Math.PI), Math.cos(angle - Math.PI));
}

function isCameraSafeAt(time) {
  return Math.abs(getCameraOffset(getCameraAngle(time))) >= camera.safeAngle;
}

function isCameraSafe() {
  return isCameraSafeAt(elapsed);
}

function secondsUntilChange(isSafeAt, currentlySafe, cycleDuration) {
  for (let offset = 100; offset <= cycleDuration; offset += 100) {
    if (isSafeAt(elapsed + offset) !== currentlySafe) {
      return Math.max(1, Math.ceil(offset / 1000));
    }
  }
  return Math.max(1, Math.ceil(cycleDuration / 1000));
}

function updateStatus(status, safe, safeText, dangerText, safeTiming, dangerTiming) {
  status.container.classList.remove("ready");
  status.container.classList.toggle("safe", safe);
  status.container.classList.toggle("danger", !safe);
  status.state.textContent = safe ? safeText : dangerText;
  status.timing.textContent = safe ? safeTiming : dangerTiming;
}

function updateObstacleStatuses() {
  lasers.forEach((laser, index) => {
    const safe = isLaserSafe(laser);
    const seconds = secondsUntilChange(
      (time) => isLaserSafeAt(laser, time),
      safe,
      laser.period
    );
    updateStatus(
      laserStatuses[index],
      safe,
      "SAFE",
      "ACTIVE",
      `Danger in ${seconds}s`,
      `Safe in ${seconds}s`
    );
  });

  const cameraSafe = isCameraSafe();
  const cameraSeconds = secondsUntilChange(isCameraSafeAt, cameraSafe, camera.period);
  updateStatus(
    cameraStatus,
    cameraSafe,
    "SAFE • AWAY",
    "WATCHING",
    `Watching in ${cameraSeconds}s`,
    `Looks away in ${cameraSeconds}s`
  );
}

function drawLaser(laser, index) {
  const safe = isLaserSafe(laser);
  const color = safe ? "#25ad5a" : "#f04444";
  const pulse = (Math.sin(performance.now() / 300 + index) + 1) / 2;
  const horizontal = laser.orientation === "horizontal";
  const halfLength = 44;
  const startX = horizontal ? laser.x - halfLength : laser.x;
  const endX = horizontal ? laser.x + halfLength : laser.x;
  const startY = horizontal ? laser.y : laser.y - halfLength;
  const endY = horizontal ? laser.y : laser.y + halfLength;

  ctx.save();
  ctx.strokeStyle = safe ? "rgba(37,173,90,0.18)" : `rgba(240,68,68,${0.25 + pulse * 0.2})`;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = safe ? 4 : 5 + pulse * 2;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  ctx.fillStyle = "#536b82";
  if (horizontal) {
    roundedRect(laser.x - 49, laser.y - 7, 12, 14, 4, "#536b82");
    roundedRect(laser.x + 37, laser.y - 7, 12, 14, 4, "#536b82");
  } else {
    roundedRect(laser.x - 7, laser.y - 50, 14, 12, 4, "#536b82");
    roundedRect(laser.x - 7, laser.y + 38, 14, 12, 4, "#536b82");
  }
  ctx.fillStyle = "#243b53";
  ctx.font = "bold 11px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(`LASER ${index + 1}`, horizontal ? laser.x - 62 : laser.x + 52, horizontal ? laser.y + 4 : laser.y);
  ctx.restore();
}

function drawCamera() {
  const safe = isCameraSafe();
  const angle = getCameraAngle(elapsed);
  const coneLength = 100;
  const halfAngle = 0.36;
  const leftAngle = angle - halfAngle;
  const rightAngle = angle + halfAngle;
  const leftX = camera.x + Math.cos(leftAngle) * coneLength;
  const leftY = camera.y + Math.sin(leftAngle) * coneLength;
  const rightX = camera.x + Math.cos(rightAngle) * coneLength;
  const rightY = camera.y + Math.sin(rightAngle) * coneLength;

  ctx.save();
  ctx.fillStyle = safe ? "rgba(38,169,90,0.1)" : "rgba(240,68,68,0.12)";
  ctx.fillRect(camera.dangerZone.x, camera.dangerZone.y, camera.dangerZone.width, camera.dangerZone.height);
  ctx.strokeStyle = safe ? "rgba(38,169,90,0.45)" : "rgba(240,68,68,0.45)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(camera.dangerZone.x, camera.dangerZone.y, camera.dangerZone.width, camera.dangerZone.height);
  ctx.setLineDash([]);

  ctx.fillStyle = safe ? "rgba(38,169,90,0.14)" : "rgba(240,68,68,0.2)";
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(leftX, leftY);
  ctx.lineTo(rightX, rightY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = safe ? "#26a95a" : "#f04444";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(leftX, leftY);
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(rightX, rightY);
  ctx.stroke();

  ctx.fillStyle = "#536b82";
  roundedRect(camera.x - 20, camera.y - 26, 40, 30, 8, "#536b82");
  ctx.fillStyle = safe ? "#26a95a" : "#f04444";
  ctx.beginPath();
  ctx.arc(camera.x + Math.cos(angle) * 11, camera.y + Math.sin(angle) * 11 - 11, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#243b53";
  ctx.font = "bold 11px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("ROTATING CAMERA", camera.x, camera.y - 34);
  ctx.restore();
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
  ctx.fillStyle = "#315c78";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("START", 125, 475);
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.fillStyle = "rgba(67, 92, 113, 0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 22, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5b3b2b";
  ctx.beginPath();
  ctx.arc(-6, -3, 2.5, 0, Math.PI * 2);
  ctx.arc(6, -3, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#5b3b2b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 2, 7, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = "#4c88ca";
  ctx.beginPath();
  ctx.moveTo(-14, -15);
  ctx.quadraticCurveTo(0, -26, 14, -15);
  ctx.quadraticCurveTo(0, -21, -14, -15);
  ctx.fill();
  ctx.restore();
}

function drawHintArrow() {
  if (!hintVisible || routeStep >= hintSteps.length) return;
  const directions = {
    RIGHT: { dx: 1, dy: 0, angle: 0 },
    DOWN: { dx: 0, dy: 1, angle: Math.PI / 2 },
    LEFT: { dx: -1, dy: 0, angle: Math.PI },
    UP: { dx: 0, dy: -1, angle: -Math.PI / 2 }
  };
  const direction = directions[hintSteps[routeStep].direction];
  const centerX = player.x + player.width / 2 + direction.dx * 48;
  const centerY = player.y + player.height / 2 + direction.dy * 48;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(direction.angle);
  ctx.fillStyle = "rgba(255, 211, 64, 0.35)";
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e09a00";
  ctx.beginPath();
  ctx.moveTo(-17, -7);
  ctx.lineTo(5, -7);
  ctx.lineTo(5, -15);
  ctx.lineTo(20, 0);
  ctx.lineTo(5, 15);
  ctx.lineTo(5, 7);
  ctx.lineTo(-17, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function spriteCollision(a, b) {
  return a.x < b.x + b.width &&
         a.x + a.width > b.x &&
         a.y < b.y + b.height &&
         a.y + a.height > b.y;
}

function canOccupyAt(x, y) {
  return corridors.some((corridor) =>
    x >= corridor.x &&
    y >= corridor.y &&
    x + player.width <= corridor.x + corridor.width &&
    y + player.height <= corridor.y + corridor.height
  );
}

function collidingObstacle() {
  const firstLaserBox = { x: lasers[0].x - 6, y: 397, width: 12, height: 86 };
  if (!isLaserSafe(lasers[0]) && spriteCollision(player, firstLaserBox)) return "laser1";

  const secondLaserBox = { x: 351, y: lasers[1].y - 6, width: 88, height: 12 };
  if (!isLaserSafe(lasers[1]) && spriteCollision(player, secondLaserBox)) return "laser2";

  if (!isCameraSafe() && spriteCollision(player, camera.dangerZone)) return "camera";
  return null;
}

function updateHint() {
  while (routeStep < hintSteps.length - 1 && hintSteps[routeStep].complete()) {
    routeStep += 1;
  }
  if (hintVisible && routeStep < hintSteps.length) {
    hintText.textContent = hintSteps[routeStep].text;
  }
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2400;
}

function resetAfterCollision(obstacle) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  routeStep = 0;
  clearKeys();
  const names = { laser1: "Laser 1", laser2: "Laser 2", camera: "Camera" };
  setTemporaryMessage(`${names[obstacle]} caught you. Wait for SAFE, then cross.`);
  updateHint();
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

  const moveX = dx * player.speed * deltaScale;
  const moveY = dy * player.speed * deltaScale;
  if (canOccupyAt(player.x + moveX, player.y)) {
    player.x += moveX;
  }
  if (canOccupyAt(player.x, player.y + moveY)) {
    player.y += moveY;
  }

  updateHint();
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
  ctx.fillStyle = "rgba(24, 49, 83, 0.84)";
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
    updatePlayer(deltaScale);
  }

  drawRoom();
  drawPlayer();
  drawHintArrow();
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

function setReadyStatuses() {
  laserStatuses.forEach((status) => {
    status.container.classList.remove("safe", "danger");
    status.container.classList.add("ready");
    status.state.textContent = "READY";
    status.timing.textContent = "Watch for SAFE";
  });
  cameraStatus.container.classList.remove("safe", "danger");
  cameraStatus.container.classList.add("ready");
  cameraStatus.state.textContent = "READY";
  cameraStatus.timing.textContent = "Slow repeating sweep";
}

function restartGame() {
  player.x = playerStart.x;
  player.y = playerStart.y;
  elapsed = 0;
  routeStep = 0;
  started = false;
  paused = false;
  completed = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  setReadyStatuses();
  updateHint();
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
  hintVisible = !hintVisible;
  hintText.hidden = !hintVisible;
  hintButton.setAttribute("aria-expanded", String(hintVisible));
  hintButton.textContent = hintVisible ? "Hide Hint" : "Hint";
  updateHint();
});

setReadyStatuses();
updateHint();
requestAnimationFrame(gameLoop);
