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
const gateStatuses = [
  {
    container: document.getElementById("gateOneStatus"),
    state: document.getElementById("gateOneState"),
    countdown: document.getElementById("gateOneCountdown")
  },
  {
    container: document.getElementById("gateTwoStatus"),
    state: document.getElementById("gateTwoState"),
    countdown: document.getElementById("gateTwoCountdown")
  }
];

const corridor = { left: 220, right: 680 };
const pathCenterX = 450;
const pathHalfWidth = 28;
const playerStart = { x: pathCenterX - 26, y: 414 };
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 52,
  height: 52,
  speed: 3.5
};
const gateTimings = {
  closed: 9000,
  opening: 3000,
  open: 15000,
  closing: 3000
};
const gateCycle = gateTimings.closed + gateTimings.opening + gateTimings.open + gateTimings.closing;
const gates = [
  { x: 300, y: 350, width: 300, phaseOffset: 14000, state: "CLOSED", openAmount: 0 },
  { x: 300, y: 170, width: 300, phaseOffset: 5500, state: "CLOSED", openAmount: 0 }
];
const exitDoor = { x: pathCenterX - 40, y: 16, width: 80, height: 54 };
const keys = {};

let elapsed = 0;
let started = false;
let paused = false;
let completed = false;
let passedFirstGate = false;
let passedSecondGate = false;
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
  ctx.fillRect(corridor.left, 32, corridor.right - corridor.left, canvas.height - 64);
  ctx.strokeStyle = "rgba(72, 112, 150, 0.62)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(corridor.left, 32);
  ctx.lineTo(corridor.left, canvas.height - 32);
  ctx.moveTo(corridor.right, 32);
  ctx.lineTo(corridor.right, canvas.height - 32);
  ctx.stroke();

  drawGateZone(corridor.left, 293, corridor.right - corridor.left, 165, "#fff2ce", "ZONE 1 - GATE 1");
  drawGateZone(corridor.left, 100, corridor.right - corridor.left, 128, "#e5f4ff", "ZONE 2 - GATE 2");
  drawWaitingZone();
  drawRoute();
  drawExit();
  gates.forEach(drawGate);
  drawStartMarker();
}

function drawGateZone(x, y, width, height, color, label) {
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

function drawWaitingZone() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.fillRect(corridor.left + 12, 222, corridor.right - corridor.left - 24, 54);
  ctx.strokeStyle = "rgba(67, 133, 101, 0.7)";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(corridor.left + 16, 226, corridor.right - corridor.left - 32, 46);
  ctx.setLineDash([]);
  ctx.fillStyle = "#397451";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("SAFE WAITING ZONE FOR GATE 2", pathCenterX, 254);
  ctx.restore();
}

function drawRoute() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillRect(pathCenterX - 65, 32, 130, canvas.height - 64);
  ctx.setLineDash([17, 14]);
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(255,255,255,0.96)";
  ctx.beginPath();
  ctx.moveTo(pathCenterX, playerStart.y + player.height / 2);
  ctx.lineTo(pathCenterX, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();
}

function drawGate(gate, index) {
  const postWidth = 20;
  const frameTop = gate.y - 36;
  const frameBottom = gate.y + 35;
  const shutterHeight = 16;
  const shutterY = gate.y - gate.openAmount * 58;
  const lightColor = gate.state === "OPEN" ? "#42c96b" :
    (gate.state === "CLOSED" ? "#e64e4e" : "#f4b942");

  ctx.save();
  ctx.fillStyle = "rgba(48, 69, 89, 0.14)";
  ctx.fillRect(gate.x - 7, gate.y - 4, gate.width + 14, 28);

  roundedRect(gate.x - postWidth, frameTop, postWidth, frameBottom - frameTop, 7, "#536b82");
  roundedRect(gate.x + gate.width, frameTop, postWidth, frameBottom - frameTop, 7, "#536b82");
  roundedRect(gate.x - postWidth, frameTop - 8, gate.width + postWidth * 2, 14, 7, "#344b63");

  ctx.fillStyle = "#243b53";
  ctx.fillRect(gate.x + 5, gate.y - 27, gate.width - 10, 5);
  ctx.fillRect(gate.x + 5, gate.y + 24, gate.width - 10, 5);

  const shutterGradient = ctx.createLinearGradient(0, shutterY, 0, shutterY + shutterHeight);
  shutterGradient.addColorStop(0, "#607d95");
  shutterGradient.addColorStop(0.5, "#a9c1d3");
  shutterGradient.addColorStop(1, "#526b82");
  roundedRect(gate.x + 9, shutterY, gate.width - 18, shutterHeight, 5, shutterGradient);

  ctx.fillStyle = lightColor;
  ctx.beginPath();
  ctx.arc(gate.x + gate.width / 2, frameTop - 1, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#243b53";
  ctx.font = "bold 14px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(`GATE ${index + 1}`, gate.x + gate.width / 2, frameTop - 13);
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
  ctx.fillText("START", pathCenterX, playerStart.y + player.height + 20);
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

function updateGate(gate, index) {
  const phase = (elapsed + gate.phaseOffset) % gateCycle;
  let countdown;

  if (phase < gateTimings.closed) {
    gate.state = "CLOSED";
    gate.openAmount = 0;
    countdown = gateTimings.closed - phase;
    gate.countdownLabel = `Opens in ${Math.max(1, Math.ceil(countdown / 1000))}s`;
  } else if (phase < gateTimings.closed + gateTimings.opening) {
    gate.state = "OPENING";
    const progress = (phase - gateTimings.closed) / gateTimings.opening;
    gate.openAmount = progress * progress * (3 - 2 * progress);
    countdown = gateTimings.closed + gateTimings.opening - phase;
    gate.countdownLabel = `Open in ${Math.max(1, Math.ceil(countdown / 1000))}s`;
  } else if (phase < gateTimings.closed + gateTimings.opening + gateTimings.open) {
    gate.state = "OPEN";
    gate.openAmount = 1;
    countdown = gateTimings.closed + gateTimings.opening + gateTimings.open - phase;
    gate.countdownLabel = `Closes in ${Math.max(1, Math.ceil(countdown / 1000))}s`;
  } else {
    gate.state = "CLOSING";
    const closingProgress = (phase - gateTimings.closed - gateTimings.opening - gateTimings.open) / gateTimings.closing;
    gate.openAmount = 1 - closingProgress * closingProgress * (3 - 2 * closingProgress);
    countdown = gateCycle - phase;
    gate.countdownLabel = `Closed in ${Math.max(1, Math.ceil(countdown / 1000))}s`;
  }

  const status = gateStatuses[index];
  status.container.classList.toggle("safe", gate.state === "OPEN");
  status.container.classList.toggle("danger", gate.state === "CLOSED");
  status.container.classList.toggle("ready", gate.state === "OPENING" || gate.state === "CLOSING");
  status.state.textContent = gate.state;
  status.countdown.textContent = gate.countdownLabel;
}

function updateGates() {
  gates.forEach(updateGate);
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2000;
}

function resetAtGate(index) {
  if (index === 0) {
    player.x = playerStart.x;
    player.y = playerStart.y;
    passedFirstGate = false;
    passedSecondGate = false;
    setTemporaryMessage("Gate 1 was closed. Wait for OPEN and try again!");
  } else {
    player.x = playerStart.x;
    player.y = gates[1].y + 42;
    passedSecondGate = false;
    setTemporaryMessage("Gate 2 was closed. Wait in the safe zone and try again!");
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

  for (let index = 0; index < gates.length; index += 1) {
    const gate = gates[index];
    const barrier = { x: gate.x, y: gate.y - 10, width: gate.width, height: 20 };
    if (gate.state !== "OPEN" && spriteCollision(player, barrier)) {
      resetAtGate(index);
      return;
    }
  }

  const playerCenterY = player.y + player.height / 2;
  if (playerCenterY < gates[0].y - 36) passedFirstGate = true;
  if (passedFirstGate && playerCenterY < gates[1].y - 36) {
    passedSecondGate = true;
  }

  if (spriteCollision(player, exitDoor)) {
    if (passedFirstGate && passedSecondGate) {
      completed = true;
      winMessage.classList.add("visible");
      clearKeys();
    } else {
      resetAtGate(passedFirstGate ? 1 : 0);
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
    updateGates();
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

function setGateReadyStatus(index) {
  const status = gateStatuses[index];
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
  passedFirstGate = false;
  passedSecondGate = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  gates.forEach((gate, index) => {
    gate.openAmount = 0;
    gate.state = "CLOSED";
    setGateReadyStatus(index);
  });
  clearKeys();
}

function startGame() {
  if (started) return;
  started = true;
  lastFrameTime = performance.now();
  startMessage.classList.remove("visible");
  clearKeys();
  updateGates();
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

gateStatuses.forEach((_, index) => setGateReadyStatus(index));
requestAnimationFrame(gameLoop);
