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
  }
];

const corridor = { left: 220, right: 680 };
const playerStart = { x: 424, y: 414 };
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 52,
  height: 52,
  speed: 3.2
};
const lasers = [
  { x: corridor.left, y: 330, width: corridor.right - corridor.left, height: 18, offset: 0 },
  { x: corridor.left, y: 190, width: corridor.right - corridor.left, height: 18, offset: 12000 }
];
const exitDoor = { x: 410, y: 42, width: 80, height: 88 };
const keys = {};

const dangerDuration = 8000;
const safeDuration = 16000;
const cycleDuration = dangerDuration + safeDuration;
let elapsed = 0;
let started = false;
let paused = false;
let completed = false;
let crossedFirstLaser = false;
let crossedSecondLaser = false;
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
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(corridor.left + 12, lasers[1].y + lasers[1].height + 5, corridor.right - corridor.left - 24, lasers[0].y - lasers[1].y - lasers[0].height - 10);
  ctx.setLineDash([17, 14]);
  ctx.lineWidth = 9;
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.moveTo(playerStart.x + player.width / 2, playerStart.y + player.height / 2);
  ctx.lineTo(playerStart.x + player.width / 2, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();

  drawExit();
  lasers.forEach(drawLaser);
  drawStartMarker();
}

function drawLaser(laser, index) {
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
  ctx.fillText(`LASER ${index + 1}`, laser.x + 10, laser.y - 10);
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

function updateLaserCycles() {
  lasers.forEach((laser, index) => {
    const cyclePosition = (elapsed + laser.offset) % cycleDuration;
    laser.safe = cyclePosition >= dangerDuration;
    const millisecondsToChange = laser.safe
      ? cycleDuration - cyclePosition
      : dangerDuration - cyclePosition;
    const secondsToChange = Math.max(1, Math.ceil(millisecondsToChange / 1000));
    const { container, state, countdown } = laserStatuses[index];

    container.classList.toggle("safe", laser.safe);
    container.classList.toggle("danger", !laser.safe);
    container.classList.remove("ready");
    state.textContent = laser.safe ? "SAFE" : "DANGER";
    countdown.textContent = `${laser.safe ? "DANGER" : "SAFE"} in ${secondsToChange}s`;
  });
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 1800;
}

function resetPlayer(message) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  crossedFirstLaser = false;
  crossedSecondLaser = false;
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

  player.x = Math.max(
    corridor.left,
    Math.min(corridor.right - player.width, player.x + dx * player.speed * deltaScale)
  );
  player.y = Math.max(
    28,
    Math.min(canvas.height - player.height - 28, player.y + dy * player.speed * deltaScale)
  );

  const hitDangerousLaser = lasers.some((laser) => !laser.safe && spriteCollision(player, laser));
  if (hitDangerousLaser) {
    resetPlayer("A laser caught you! Wait for it to turn SAFE and try again.");
    return;
  }

  if (player.y + player.height < lasers[0].y) crossedFirstLaser = true;
  if (crossedFirstLaser && player.y + player.height < lasers[1].y) crossedSecondLaser = true;

  if (spriteCollision(player, exitDoor)) {
    if (crossedFirstLaser && crossedSecondLaser) {
      completed = true;
      winMessage.classList.add("visible");
      Object.keys(keys).forEach((code) => { keys[code] = false; });
    } else {
      resetPlayer("Cross both lasers safely before heading to the exit.");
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
    updateLaserCycles();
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
  started = false;
  paused = false;
  completed = false;
  crossedFirstLaser = false;
  crossedSecondLaser = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  laserStatuses.forEach(({ container, state, countdown }) => {
    container.classList.remove("safe", "danger");
    container.classList.add("ready");
    state.textContent = "READY";
    countdown.textContent = "Start when ready";
  });
  clearKeys();
}

function startGame() {
  if (started) return;
  started = true;
  lastFrameTime = performance.now();
  startMessage.classList.remove("visible");
  clearKeys();
  updateLaserCycles();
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

laserStatuses.forEach(({ container }) => {
  container.classList.remove("safe", "danger");
  container.classList.add("ready");
});
requestAnimationFrame(gameLoop);
