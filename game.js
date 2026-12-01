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
const cameraDirection = document.getElementById("cameraDirection");
const doorStatus = document.getElementById("doorStatus");
const doorState = document.getElementById("doorState");
const doorCountdown = document.getElementById("doorCountdown");

const playerStart = { x: 70, y: 390 };
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 52,
  height: 52,
  speed: 3
};
const camera = { x: 365, y: 190, range: 270, halfAngle: 0.4 };
const securityDoor = { x: 690, y: 348, width: 30, height: 122 };
const exitDoor = { x: 800, y: 365, width: 62, height: 94 };
const keys = {};

const cameraHalfCycle = 7000;
const cameraCycle = cameraHalfCycle * 2;
const doorClosedDuration = 6000;
const doorOpenDuration = 12000;
const doorCycle = doorClosedDuration + doorOpenDuration;
let elapsed = 0;
let cameraAngle = 2.35;
let cameraLookingAtPlayer = false;
let doorOpen = false;
let started = false;
let paused = false;
let completed = false;
let passedCamera = false;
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

  ctx.save();
  ctx.setLineDash([18, 14]);
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.moveTo(playerStart.x + 26, playerStart.y + 26);
  ctx.lineTo(exitDoor.x + exitDoor.width / 2, playerStart.y + 26);
  ctx.stroke();
  ctx.restore();

  drawCamera();
  drawSecurityDoor();
  drawExit();
  drawStartMarker();
}

function drawCamera() {
  const tipX = camera.x + Math.cos(cameraAngle) * camera.range;
  const tipY = camera.y + Math.sin(cameraAngle) * camera.range;

  ctx.save();
  ctx.fillStyle = cameraLookingAtPlayer ? "rgba(239, 76, 62, 0.25)" : "rgba(255, 213, 79, 0.24)";
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.arc(camera.x, camera.y, camera.range, cameraAngle - camera.halfAngle, cameraAngle + camera.halfAngle);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#d18b16";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.shadowColor = "rgba(35, 57, 78, 0.3)";
  ctx.shadowBlur = 10;
  roundedRect(camera.x - 25, camera.y - 17, 50, 34, 9, "#344b63");
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#9be7f3";
  ctx.beginPath();
  ctx.arc(camera.x + Math.cos(cameraAngle) * 13, camera.y + Math.sin(cameraAngle) * 13, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#20384e";
  ctx.beginPath();
  ctx.arc(camera.x + Math.cos(cameraAngle) * 15, camera.y + Math.sin(cameraAngle) * 15, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#344b63";
  ctx.fillRect(camera.x - 6, camera.y - 26, 12, 9);
  ctx.fillStyle = "#243b53";
  ctx.font = "bold 15px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("SECURITY CAMERA", camera.x, camera.y - 37);
  ctx.restore();
}

function drawSecurityDoor() {
  ctx.save();
  ctx.fillStyle = "#536b82";
  ctx.fillRect(securityDoor.x - 8, securityDoor.y - 8, securityDoor.width + 16, 10);
  ctx.fillRect(securityDoor.x - 8, securityDoor.y + securityDoor.height - 2, securityDoor.width + 16, 10);

  if (doorOpen) {
    ctx.fillStyle = "rgba(69, 185, 110, 0.18)";
    ctx.fillRect(securityDoor.x, securityDoor.y, securityDoor.width, securityDoor.height);
    ctx.fillStyle = "#267848";
    ctx.font = "bold 14px Trebuchet MS";
    ctx.textAlign = "center";
    ctx.fillText("OPEN", securityDoor.x + securityDoor.width / 2, securityDoor.y - 17);
  } else {
    roundedRect(securityDoor.x, securityDoor.y, securityDoor.width, securityDoor.height, 5, "#d94b46");
    ctx.fillStyle = "#f58c75";
    for (let y = securityDoor.y + 10; y < securityDoor.y + securityDoor.height; y += 22) {
      ctx.fillRect(securityDoor.x + 4, y, securityDoor.width - 8, 5);
    }
  }

  ctx.fillStyle = "#243b53";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("AUTO DOOR", securityDoor.x + securityDoor.width / 2, securityDoor.y + securityDoor.height + 24);
  ctx.restore();
}

function drawExit() {
  ctx.save();
  roundedRect(exitDoor.x, exitDoor.y, exitDoor.width, exitDoor.height, 12, "#45b96e");
  ctx.fillStyle = "#82dfa1";
  ctx.fillRect(exitDoor.x + 9, exitDoor.y + 12, exitDoor.width - 18, 12);
  ctx.fillStyle = "#fff4a3";
  ctx.beginPath();
  ctx.arc(exitDoor.x + exitDoor.width - 16, exitDoor.y + 52, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#267848";
  ctx.font = "bold 16px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", exitDoor.x + exitDoor.width / 2, exitDoor.y + exitDoor.height + 23);
  ctx.restore();
}

function drawStartMarker() {
  ctx.save();
  ctx.fillStyle = "#42678e";
  ctx.font = "bold 15px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("START", playerStart.x + 26, playerStart.y + 68);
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
  const distance = Math.hypot(dx, dy);
  if (distance > camera.range) return false;

  const targetAngle = Math.atan2(dy, dx);
  const angleDifference = Math.atan2(
    Math.sin(targetAngle - cameraAngle),
    Math.cos(targetAngle - cameraAngle)
  );
  return Math.abs(angleDifference) <= camera.halfAngle;
}

function updateCycles() {
  const cameraProgress = (elapsed % cameraCycle) / cameraHalfCycle;
  cameraAngle = cameraProgress <= 1
    ? 2.35 - cameraProgress * 1.55
    : 0.8 + (cameraProgress - 1) * 1.55;

  cameraLookingAtPlayer = pointInCameraView();
  const doorCyclePosition = elapsed % doorCycle;
  doorOpen = doorCyclePosition >= doorClosedDuration;
  const secondsUntilChange = doorOpen
    ? Math.ceil((doorCycle - doorCyclePosition) / 1000)
    : Math.ceil((doorClosedDuration - doorCyclePosition) / 1000);

  cameraStatus.classList.toggle("danger", cameraLookingAtPlayer);
  cameraStatus.classList.toggle("safe", !cameraLookingAtPlayer);
  cameraStatus.classList.remove("ready");
  cameraState.textContent = cameraLookingAtPlayer ? "WATCHING" : "LOOKING AWAY";
  const direction = cameraAngle > Math.PI / 2 + 0.18 ? "LEFT" : cameraAngle < Math.PI / 2 - 0.18 ? "RIGHT" : "DOWN";
  const arrow = direction === "LEFT" ? "↙" : direction === "RIGHT" ? "↘" : "↓";
  cameraDirection.textContent = `Direction: ${direction} ${arrow}`;

  doorStatus.classList.toggle("safe", doorOpen);
  doorStatus.classList.toggle("danger", !doorOpen);
  doorStatus.classList.remove("ready");
  doorState.textContent = doorOpen ? "OPEN" : "CLOSED";
  doorCountdown.textContent = `${doorOpen ? "Closes" : "Opens"} in ${secondsUntilChange}s`;
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 1800;
}

function resetPlayer(message) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  passedCamera = false;
  setTemporaryMessage(message);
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

  player.x = Math.max(28, Math.min(canvas.width - player.width - 28, player.x + dx * player.speed * deltaScale));
  player.y = Math.max(28, Math.min(canvas.height - player.height - 28, player.y + dy * player.speed * deltaScale));

  if (cameraLookingAtPlayer && pointInCameraView()) {
    resetPlayer("The camera spotted you! Wait until it looks away, then try again.");
    return;
  }
  if (player.x > camera.x + 100) passedCamera = true;

  if (!doorOpen && spriteCollision(player, securityDoor)) {
    resetPlayer("The door is closed! Wait for it to open before crossing.");
    return;
  }
  if (spriteCollision(player, exitDoor)) {
    if (passedCamera) {
      completed = true;
      winMessage.classList.add("visible");
      Object.keys(keys).forEach((code) => { keys[code] = false; });
    } else {
      resetPlayer("Pass the camera first, then head for the open door.");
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
  cameraAngle = 2.35;
  cameraLookingAtPlayer = false;
  doorOpen = false;
  started = false;
  paused = false;
  completed = false;
  passedCamera = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  cameraStatus.classList.remove("safe", "danger");
  cameraStatus.classList.add("ready");
  cameraState.textContent = "READY";
  cameraDirection.textContent = "Direction: —";
  doorStatus.classList.remove("safe", "danger");
  doorStatus.classList.add("ready");
  doorState.textContent = "READY";
  doorCountdown.textContent = "Start when ready";
  clearKeys();
}

function startGame() {
  if (started) return;
  started = true;
  const now = performance.now();
  lastFrameTime = now;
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
