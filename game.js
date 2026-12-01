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
const scannerStatus = document.getElementById("scannerStatus");
const scannerState = document.getElementById("scannerState");
const safeZoneState = document.getElementById("safeZoneState");
const scannerCountdown = document.getElementById("scannerCountdown");
const level2Status = document.getElementById("level2Status");

const level2UnlockKey = "securityCycleLevel2Unlocked";
const level2Unlocked = localStorage.getItem(level2UnlockKey) === "true";
level2Status.hidden = !level2Unlocked;

const crossingX = 450;
const playerStart = { x: crossingX - 26, y: 414 };
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 52,
  height: 52,
  speed: 4
};
const scannerMinX = 220;
const scannerMaxX = 680;
const scanner = {
  x: scannerMinX,
  beamWidth: 148,
  beamTop: 238,
  beamBottom: 480
};
const exitDoor = { x: crossingX - 38, y: 54, width: 76, height: 86 };
const keys = {};

const scannerOneWayDuration = 8000;
const scannerCycle = scannerOneWayDuration * 2;
const scannerSpeed = (scannerMaxX - scannerMinX) / scannerOneWayDuration;
const safeBoundary = 135;
const safeLeftX = crossingX - safeBoundary;
const safeRightX = crossingX + safeBoundary;
const routeHalfWidth = 24;
let elapsed = 0;
let movingRight = true;
let safeToCross = true;
let scannerDirection = "MOVING RIGHT";
let started = false;
let paused = false;
let completed = false;
let passedScanner = false;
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
  ctx.setLineDash([17, 14]);
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.moveTo(crossingX, playerStart.y + 26);
  ctx.lineTo(crossingX, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();

  drawScannerTrack();
  drawSafeZoneMarker();
  drawScanner();
  drawExit();
  drawStartMarker();
}

function drawScannerTrack() {
  ctx.save();
  ctx.strokeStyle = "#52677e";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(scannerMinX, 220);
  ctx.lineTo(scannerMaxX, 220);
  ctx.stroke();

  ctx.fillStyle = "#52677e";
  for (const x of [scannerMinX, scannerMaxX]) {
    ctx.beginPath();
    ctx.arc(x, 220, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#344b63";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("LEFT", scannerMinX, 198);
  ctx.fillText("RIGHT", scannerMaxX, 198);
  ctx.restore();
}

function drawScanner() {
  const beamX = scanner.x - scanner.beamWidth / 2;
  const beamHeight = scanner.beamBottom - scanner.beamTop;
  const beamGradient = ctx.createLinearGradient(beamX, 0, beamX + scanner.beamWidth, 0);
  beamGradient.addColorStop(0, "rgba(239, 76, 62, 0.06)");
  beamGradient.addColorStop(0.5, "rgba(239, 76, 62, 0.34)");
  beamGradient.addColorStop(1, "rgba(239, 76, 62, 0.06)");

  ctx.save();
  ctx.fillStyle = beamGradient;
  ctx.fillRect(beamX, scanner.beamTop, scanner.beamWidth, beamHeight);
  ctx.strokeStyle = "rgba(202, 53, 48, 0.78)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(scanner.x, scanner.beamTop);
  ctx.lineTo(scanner.x, scanner.beamBottom);
  ctx.stroke();

  ctx.shadowColor = "rgba(40, 62, 82, 0.3)";
  ctx.shadowBlur = 10;
  roundedRect(scanner.x - 31, 202, 62, 36, 10, "#344b63");
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffcf5a";
  ctx.beginPath();
  ctx.arc(scanner.x, 220, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff5d5";
  ctx.beginPath();
  ctx.arc(scanner.x, 220, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#243b53";
  ctx.font = "bold 14px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("FLOOR SCANNER", scanner.x, 190);
  ctx.restore();
}

function drawSafeZoneMarker() {
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = safeToCross ? "rgba(32, 153, 82, 0.9)" : "rgba(194, 66, 54, 0.7)";
  ctx.strokeRect(crossingX - 48, scanner.beamTop + 4, 96, scanner.beamBottom - scanner.beamTop - 8);
  ctx.setLineDash([]);
  ctx.fillStyle = safeToCross ? "#16783b" : "#a3332d";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(safeToCross ? "SAFE CROSSING" : "WAIT", crossingX, scanner.beamTop - 10);
  ctx.restore();
}

function drawExit() {
  ctx.save();
  roundedRect(exitDoor.x, exitDoor.y, exitDoor.width, exitDoor.height, 12, "#45b96e");
  ctx.fillStyle = "#82dfa1";
  ctx.fillRect(exitDoor.x + 10, exitDoor.y + 12, exitDoor.width - 20, 12);
  ctx.fillStyle = "#fff4a3";
  ctx.beginPath();
  ctx.arc(exitDoor.x + exitDoor.width - 17, exitDoor.y + 47, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#267848";
  ctx.font = "bold 17px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", exitDoor.x + exitDoor.width / 2, exitDoor.y + exitDoor.height + 24);
  ctx.restore();
}

function drawStartMarker() {
  ctx.save();
  ctx.fillStyle = "#42678e";
  ctx.font = "bold 15px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("START", crossingX, playerStart.y + 69);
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

function scannerPositionAt(time) {
  const cyclePosition = time % scannerCycle;
  const movingRightNow = cyclePosition < scannerOneWayDuration;
  const distance = cyclePosition < scannerOneWayDuration
    ? cyclePosition * scannerSpeed
    : (scannerCycle - cyclePosition) * scannerSpeed;
  return {
    x: scannerMinX + distance,
    movingRight: movingRightNow
  };
}

function timeUntilSafeChange(scannerX, movingRightNow, currentlySafe) {
  let time;
  if (movingRightNow) {
    if (currentlySafe && scannerX <= safeLeftX) {
      time = (safeLeftX - scannerX) / scannerSpeed;
    } else if (!currentlySafe) {
      time = (safeRightX - scannerX) / scannerSpeed;
    } else {
      time = (scannerMaxX - scannerX + scannerMaxX - safeRightX) / scannerSpeed;
    }
  } else if (currentlySafe && scannerX >= safeRightX) {
    time = (scannerX - safeRightX) / scannerSpeed;
  } else if (!currentlySafe) {
    time = (scannerX - safeLeftX) / scannerSpeed;
  } else {
    time = (scannerX - scannerMinX + safeLeftX - scannerMinX) / scannerSpeed;
  }
  return Math.max(1, Math.ceil(time / 1000));
}

function updateScannerCycle() {
  const position = scannerPositionAt(elapsed);
  scanner.x = position.x;
  movingRight = position.movingRight;
  scannerDirection = movingRight ? "MOVING RIGHT" : "MOVING LEFT";
  safeToCross = scanner.x <= safeLeftX || scanner.x >= safeRightX;

  const secondsUntilChange = timeUntilSafeChange(scanner.x, movingRight, safeToCross);
  scannerStatus.classList.toggle("safe", safeToCross);
  scannerStatus.classList.toggle("danger", !safeToCross);
  scannerStatus.classList.remove("ready");
  scannerState.textContent = scannerDirection;
  safeZoneState.textContent = safeToCross ? "SAFE ZONE: CLEAR" : "SAFE ZONE: WAIT";
  scannerCountdown.textContent = safeToCross
    ? `Safe window ends in ${secondsUntilChange}s`
    : `Safe window in ${secondsUntilChange}s`;
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 1800;
}

function resetPlayer(message) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  passedScanner = false;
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

  const minPlayerX = crossingX - routeHalfWidth - player.width / 2;
  const maxPlayerX = crossingX + routeHalfWidth - player.width / 2;
  player.x = Math.max(minPlayerX, Math.min(maxPlayerX, player.x + dx * player.speed * deltaScale));
  player.y = Math.max(28, Math.min(canvas.height - player.height - 28, player.y + dy * player.speed * deltaScale));

  const scanBeam = {
    x: scanner.x - scanner.beamWidth / 2,
    y: scanner.beamTop,
    width: scanner.beamWidth,
    height: scanner.beamBottom - scanner.beamTop
  };
  if (spriteCollision(player, scanBeam)) {
    resetPlayer("The scanner caught you! Wait until the safe zone is clear, then cross.");
    return;
  }

  if (player.y + player.height < scanner.beamTop) passedScanner = true;
  if (spriteCollision(player, exitDoor)) {
    if (passedScanner) {
      completed = true;
      localStorage.setItem(level2UnlockKey, "true");
      level2Status.hidden = false;
      winMessage.classList.add("visible");
      Object.keys(keys).forEach((code) => { keys[code] = false; });
    } else {
      resetPlayer("Cross the scanner lane safely before heading to the exit.");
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
    updateScannerCycle();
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
  scanner.x = scannerMinX;
  movingRight = true;
  safeToCross = true;
  scannerDirection = "MOVING RIGHT";
  started = false;
  paused = false;
  completed = false;
  passedScanner = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  scannerStatus.classList.remove("safe", "danger");
  scannerStatus.classList.add("ready");
  scannerState.textContent = "READY";
  safeZoneState.textContent = "SAFE ZONE: WAIT";
  scannerCountdown.textContent = "Start when ready";
  clearKeys();
}

function startGame() {
  if (started) return;
  started = true;
  lastFrameTime = performance.now();
  startMessage.classList.remove("visible");
  clearKeys();
  updateScannerCycle();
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
