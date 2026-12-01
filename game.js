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
const cameraStatus = document.getElementById("cameraStatus");
const cameraState = document.getElementById("cameraState");
const cameraCountdown = document.getElementById("cameraCountdown");
const laserStatus = document.getElementById("laserStatus");
const laserState = document.getElementById("laserState");
const laserCountdown = document.getElementById("laserCountdown");

const corridor = { left: 220, right: 680 };
const playerStart = { x: 424, y: 414 };
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 52,
  height: 52,
  speed: 3.2
};
const camera = {
  x: 450,
  y: 122,
  range: 270,
  halfAngle: 0.35,
  minAngle: 0.35,
  maxAngle: Math.PI - 0.35,
  angle: 0.35
};
const laser = {
  x: corridor.left,
  y: 285,
  width: corridor.right - corridor.left,
  height: 18,
  safe: false
};
const exitDoor = { x: 410, y: 42, width: 80, height: 88 };
const keys = {};

const cameraHalfCycle = 12000;
const cameraCycle = cameraHalfCycle * 2;
const laserDangerDuration = 6000;
const laserSafeDuration = 18000;
const laserCycle = laserDangerDuration + laserSafeDuration;
let elapsed = 0;
let cameraMovingLeft = true;
let cameraWatchingPath = false;
let started = false;
let paused = false;
let completed = false;
let passedLaser = false;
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

  ctx.save();
  ctx.setLineDash([17, 14]);
  ctx.lineWidth = 9;
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.moveTo(playerStart.x + player.width / 2, playerStart.y + player.height / 2);
  ctx.lineTo(playerStart.x + player.width / 2, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();

  drawExit();
  drawCamera();
  drawLaser();
  drawStartMarker();
}

function drawCamera() {
  const tipX = camera.x + Math.cos(camera.angle) * camera.range;
  const tipY = camera.y + Math.sin(camera.angle) * camera.range;
  const dangerColor = cameraWatchingPath ? "rgba(239, 76, 62, 0.3)" : "rgba(255, 213, 79, 0.22)";

  ctx.save();
  ctx.fillStyle = dangerColor;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.arc(camera.x, camera.y, camera.range, camera.angle - camera.halfAngle, camera.angle + camera.halfAngle);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = cameraWatchingPath ? "#e53935" : "#d18b16";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.translate(camera.x, camera.y);
  ctx.rotate(camera.angle);
  ctx.shadowColor = "rgba(35, 57, 78, 0.3)";
  ctx.shadowBlur = 10;
  roundedRect(-27, -16, 54, 32, 9, "#344b63");
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#9be7f3";
  ctx.beginPath();
  ctx.arc(18, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#20384e";
  ctx.beginPath();
  ctx.arc(20, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#243b53";
  ctx.font = "bold 14px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("ROTATING CAMERA", camera.x, camera.y - 37);
  ctx.restore();
}

function drawLaser() {
  const color = laser.safe ? "#25a85a" : "#e53935";
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = laser.safe ? 8 : 18;
  ctx.fillStyle = color;
  ctx.fillRect(laser.x, laser.y, laser.width, laser.height);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,255,255,0.86)";
  ctx.fillRect(laser.x, laser.y + 6, laser.width, 6);

  for (const x of [laser.x - 12, laser.x + laser.width - 4]) {
    roundedRect(x, laser.y - 7, 16, laser.height + 14, 5, "#536b82");
  }

  ctx.fillStyle = "#243b53";
  ctx.font = "bold 14px Trebuchet MS";
  ctx.textAlign = "left";
  ctx.fillText("LASER", laser.x + 10, laser.y - 10);
  ctx.restore();
}

function drawExit() {
  ctx.save();
  roundedRect(exitDoor.x, exitDoor.y, exitDoor.width, exitDoor.height, 12, "#45b96e");
  ctx.fillStyle = "#82dfa1";
  ctx.fillRect(exitDoor.x + 10, exitDoor.y + 12, exitDoor.width - 20, 12);
  ctx.fillStyle = "#fff4a3";
  ctx.beginPath();
  ctx.arc(exitDoor.x + exitDoor.width - 17, exitDoor.y + 48, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#267848";
  ctx.font = "bold 17px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", exitDoor.x + exitDoor.width / 2, exitDoor.y + exitDoor.height + 23);
  ctx.restore();
}

function drawStartMarker() {
  ctx.save();
  ctx.fillStyle = "#42678e";
  ctx.font = "bold 15px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("START", playerStart.x + player.width / 2, playerStart.y + player.height + 20);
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

function pointInCameraView() {
  const playerX = player.x + player.width / 2;
  const playerY = player.y + player.height / 2;
  const dx = playerX - camera.x;
  const dy = playerY - camera.y;
  if (Math.hypot(dx, dy) > camera.range) return false;

  const targetAngle = Math.atan2(dy, dx);
  const angleDifference = Math.atan2(
    Math.sin(targetAngle - camera.angle),
    Math.cos(targetAngle - camera.angle)
  );
  return Math.abs(angleDifference) <= camera.halfAngle;
}

function updateCycles() {
  const cameraCyclePosition = elapsed % cameraCycle;
  cameraMovingLeft = cameraCyclePosition < cameraHalfCycle;
  const cameraProgress = cameraMovingLeft
    ? cameraCyclePosition / cameraHalfCycle
    : (cameraCyclePosition - cameraHalfCycle) / cameraHalfCycle;
  const angleRange = camera.maxAngle - camera.minAngle;
  camera.angle = cameraMovingLeft
    ? camera.minAngle + cameraProgress * angleRange
    : camera.maxAngle - cameraProgress * angleRange;
  cameraWatchingPath = Math.abs(camera.angle - Math.PI / 2) <= camera.halfAngle;

  const cameraTurnIn = cameraMovingLeft
    ? cameraHalfCycle - cameraCyclePosition
    : cameraCycle - cameraCyclePosition;
  const cameraTurnDirection = cameraMovingLeft ? "LEFT" : "RIGHT";
  cameraStatus.classList.toggle("danger", cameraWatchingPath);
  cameraStatus.classList.toggle("safe", !cameraWatchingPath);
  cameraStatus.classList.remove("ready");
  cameraState.textContent = cameraWatchingPath ? "WATCHING PATH" : "LOOKING AWAY";
  cameraCountdown.textContent = `Turns ${cameraTurnDirection} in ${Math.max(1, Math.ceil(cameraTurnIn / 1000))}s`;

  const laserCyclePosition = elapsed % laserCycle;
  laser.safe = laserCyclePosition >= laserDangerDuration;
  const laserChangeIn = laser.safe
    ? laserCycle - laserCyclePosition
    : laserDangerDuration - laserCyclePosition;
  laserStatus.classList.toggle("safe", laser.safe);
  laserStatus.classList.toggle("danger", !laser.safe);
  laserStatus.classList.remove("ready");
  laserState.textContent = laser.safe ? "SAFE" : "DANGER";
  laserCountdown.textContent = `${laser.safe ? "DANGER" : "SAFE"} in ${Math.max(1, Math.ceil(laserChangeIn / 1000))}s`;
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2000;
}

function resetPlayer(message) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  passedLaser = false;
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

  player.x = Math.max(
    corridor.left,
    Math.min(corridor.right - player.width, player.x + dx * player.speed * deltaScale)
  );
  player.y = Math.max(
    28,
    Math.min(canvas.height - player.height - 28, player.y + dy * player.speed * deltaScale)
  );

  if (pointInCameraView()) {
    resetPlayer("The camera spotted you. Wait until it looks away, then try again!");
    return;
  }
  if (!laser.safe && spriteCollision(player, laser)) {
    resetPlayer("That laser is still active. Wait for SAFE and give it another try!");
    return;
  }

  if (player.y + player.height < laser.y) passedLaser = true;
  if (spriteCollision(player, exitDoor)) {
    if (passedLaser) {
      completed = true;
      winMessage.classList.add("visible");
      clearKeys();
    } else {
      resetPlayer("Wait for the laser to turn SAFE before heading to the exit.");
    }
  }
}

function drawCanvasMessage(now) {
  const message = paused ? "PAUSED" : (now < messageUntil ? temporaryMessage : "");
  if (!message) return;
  ctx.save();
  ctx.fillStyle = "rgba(24, 49, 83, 0.82)";
  roundedRect(220, 28, 460, 48, 16, ctx.fillStyle);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(message, canvas.width / 2, 59, 430);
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
  camera.angle = camera.minAngle;
  cameraWatchingPath = false;
  laser.safe = false;
  started = false;
  paused = false;
  completed = false;
  passedLaser = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  cameraStatus.classList.remove("safe", "danger");
  cameraStatus.classList.add("ready");
  cameraState.textContent = "READY";
  cameraCountdown.textContent = "Start when ready";
  laserStatus.classList.remove("safe", "danger");
  laserStatus.classList.add("ready");
  laserState.textContent = "READY";
  laserCountdown.textContent = "Start when ready";
  clearKeys();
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

requestAnimationFrame(gameLoop);
