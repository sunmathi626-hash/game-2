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

const playerStart = { x: 82, y: 410 };
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 52,
  height: 52,
  speed: 3
};

const exitDoor = { x: 790, y: 70, width: 74, height: 94 };
const lasers = [
  { x: 42, y: 210, width: 816, height: 18 },
  { x: 42, y: 330, width: 816, height: 18 }
];
const keys = {};
const dangerDuration = 7000;
const safeDuration = 20000;
let lasersSafe = false;
let phaseEndsAt = 0;
let started = false;
let paused = false;
let completed = false;
let crossedLasers = false;
let lastFrameTime = performance.now();
let pausedAt = 0;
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

  // The dotted route crosses both beams at the same easy-to-follow lane.
  ctx.save();
  ctx.setLineDash([18, 14]);
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(255,255,255,0.88)";
  ctx.beginPath();
  ctx.moveTo(playerStart.x + 26, playerStart.y + 26);
  ctx.lineTo(440, playerStart.y + 26);
  ctx.lineTo(440, lasers[0].y - 20);
  ctx.lineTo(827, lasers[0].y - 20);
  ctx.lineTo(827, 117);
  ctx.stroke();
  ctx.restore();

  drawDoor();
  drawLasers();
  drawStartMarker();
}

function drawDoor() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.beginPath();
  ctx.arc(exitDoor.x + exitDoor.width / 2, exitDoor.y - 12, 67, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = "rgba(16, 138, 78, 0.35)";
  ctx.shadowBlur = 18;
  roundedRect(exitDoor.x, exitDoor.y, exitDoor.width, exitDoor.height, 12, "#45b96e");
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#82dfa1";
  ctx.fillRect(exitDoor.x + 10, exitDoor.y + 12, exitDoor.width - 20, 12);
  ctx.fillStyle = "#fff4a3";
  ctx.beginPath();
  ctx.arc(exitDoor.x + exitDoor.width - 18, exitDoor.y + 52, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#267848";
  ctx.font = "bold 18px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", exitDoor.x + exitDoor.width / 2, exitDoor.y + exitDoor.height + 25);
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

function drawLasers() {
  ctx.save();
  const color = lasersSafe ? "#25a85a" : "#e53935";
  ctx.shadowColor = color;
  ctx.shadowBlur = lasersSafe ? 10 : 20;
  ctx.fillStyle = color;
  lasers.forEach((laser, index) => {
    ctx.fillRect(laser.x, laser.y, laser.width, laser.height);
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.fillRect(laser.x, laser.y + 6, laser.width, 6);
    ctx.fillStyle = color;

    for (const x of [laser.x - 12, laser.x + laser.width - 4]) {
      roundedRect(x, laser.y - 7, 16, laser.height + 14, 5, "#536b82");
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#243b53";
    ctx.font = "bold 13px Trebuchet MS";
    ctx.textAlign = "left";
    ctx.fillText(`LASER ${index + 1}`, laser.x + 8, laser.y - 9);
    ctx.shadowColor = color;
    ctx.shadowBlur = lasersSafe ? 10 : 20;
    ctx.fillStyle = color;
  });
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

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 1800;
}

function updateLaserCycle(now) {
  if (now >= phaseEndsAt) {
    lasersSafe = !lasersSafe;
    phaseEndsAt += lasersSafe ? safeDuration : dangerDuration;
  }

  const secondsRemaining = Math.max(0, Math.ceil((phaseEndsAt - now) / 1000));
  laserStatuses.forEach(({ container, state, countdown }) => {
    container.classList.toggle("safe", lasersSafe);
    container.classList.toggle("danger", !lasersSafe);
    container.classList.remove("ready");
    state.textContent = lasersSafe ? "SAFE" : "DANGER";
    countdown.textContent = `${lasersSafe ? "DANGER" : "SAFE"} in ${secondsRemaining}`;
  });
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

  const laserCollision = !lasersSafe && lasers.some((laser) => spriteCollision(player, laser));
  if (laserCollision) {
    player.x = playerStart.x;
    player.y = playerStart.y;
    crossedLasers = false;
    setTemporaryMessage("Almost! Wait for both lasers to turn green, then try again.");
  } else if (lasersSafe && player.y + player.height < lasers[0].y) {
    crossedLasers = true;
  }

  if (crossedLasers && spriteCollision(player, exitDoor)) {
    completed = true;
    winMessage.classList.add("visible");
    Object.keys(keys).forEach((code) => { keys[code] = false; });
  }
}

function drawCanvasMessage(now) {
  const message = paused ? "PAUSED" : (now < messageUntil ? temporaryMessage : "");
  if (!message) return;

  ctx.save();
  ctx.fillStyle = "rgba(24, 49, 83, 0.82)";
  roundedRect(250, 28, 400, 48, 16, ctx.fillStyle);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(message, canvas.width / 2, 59);
  ctx.restore();
}

function gameLoop(now) {
  const deltaScale = Math.min((now - lastFrameTime) / (1000 / 60), 2);
  lastFrameTime = now;

  if (started && !paused && !completed) {
    updateLaserCycle(now);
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
  const now = performance.now();
  paused = !paused;
  if (paused) {
    pausedAt = now;
  } else {
    phaseEndsAt += now - pausedAt;
    pausedAt = 0;
    lastFrameTime = now;
  }
  pauseButton.textContent = paused ? "Resume" : "Pause";
  pauseButton.setAttribute("aria-pressed", String(paused));
  clearKeys();
}

function restartGame() {
  player.x = playerStart.x;
  player.y = playerStart.y;
  lasersSafe = false;
  phaseEndsAt = 0;
  started = false;
  paused = false;
  pausedAt = 0;
  completed = false;
  crossedLasers = false;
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
  lasersSafe = false;
  const now = performance.now();
  phaseEndsAt = now + dangerDuration;
  lastFrameTime = now;
  startMessage.classList.remove("visible");
  clearKeys();
  updateLaserCycle(now);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(event.code)) {
    event.preventDefault();
  }
  if (event.code === "Space" && !event.repeat && !completed) {
    togglePause();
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

pauseButton.addEventListener("click", () => {
  togglePause();
});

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