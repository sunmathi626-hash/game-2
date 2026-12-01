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
const scannerStatuses = [
  {
    container: document.getElementById("scannerOneStatus"),
    state: document.getElementById("scannerOneState"),
    direction: document.getElementById("scannerOneDirection"),
    countdown: document.getElementById("scannerOneCountdown")
  },
  {
    container: document.getElementById("scannerTwoStatus"),
    state: document.getElementById("scannerTwoState"),
    direction: document.getElementById("scannerTwoDirection"),
    countdown: document.getElementById("scannerTwoCountdown")
  }
];

const corridor = { left: 220, right: 680 };
const crossingX = 450;
const routeHalfWidth = 25;
const playerStart = { x: crossingX - 26, y: 414 };
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 52,
  height: 52,
  speed: 4.2
};
const scanners = [
  {
    minX: 230,
    maxX: 670,
    x: 230,
    oneWayDuration: 14000,
    startsAtMin: true,
    beamWidth: 120,
    beamTop: 276,
    beamBottom: 376,
    trackY: 260,
    safeDistance: 130,
    safe: true,
    movingRight: true
  },
  {
    minX: 230,
    maxX: 670,
    x: 670,
    oneWayDuration: 16000,
    startsAtMin: false,
    beamWidth: 120,
    beamTop: 118,
    beamBottom: 218,
    trackY: 102,
    safeDistance: 130,
    safe: true,
    movingRight: false
  }
];
const exitDoor = { x: crossingX - 40, y: 34, width: 80, height: 86 };
const keys = {};

let elapsed = 0;
let started = false;
let paused = false;
let completed = false;
let passedFirstScanner = false;
let passedSecondScanner = false;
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

  drawZone(corridor.left, 246, corridor.right - corridor.left, 148, "#fff4d6", "ZONE 1");
  drawZone(corridor.left, 88, corridor.right - corridor.left, 148, "#e5f4ff", "ZONE 2");
  drawRoute();
  drawExit();
  scanners.forEach(drawScanner);
  drawStartMarker();
}

function drawZone(x, y, width, height, color, label) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.38;
  ctx.fillRect(x, y, width, height);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(76, 106, 136, 0.28)";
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

function drawRoute() {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillRect(crossingX - 65, 34, 130, canvas.height - 68);
  ctx.setLineDash([17, 14]);
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(255,255,255,0.96)";
  ctx.beginPath();
  ctx.moveTo(crossingX, playerStart.y + player.height / 2);
  ctx.lineTo(crossingX, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();
}

function drawScanner(scanner, index) {
  const beamX = scanner.x - scanner.beamWidth / 2;
  const beamHeight = scanner.beamBottom - scanner.beamTop;
  const beamColor = scanner.safe ? "48, 168, 96" : "229, 57, 53";
  const beamGradient = ctx.createLinearGradient(beamX, 0, beamX + scanner.beamWidth, 0);
  beamGradient.addColorStop(0, `rgba(${beamColor}, 0.06)`);
  beamGradient.addColorStop(0.5, `rgba(${beamColor}, 0.34)`);
  beamGradient.addColorStop(1, `rgba(${beamColor}, 0.06)`);

  ctx.save();
  ctx.strokeStyle = "#536b82";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(scanner.minX, scanner.trackY);
  ctx.lineTo(scanner.maxX, scanner.trackY);
  ctx.stroke();

  ctx.fillStyle = "#536b82";
  for (const x of [scanner.minX, scanner.maxX]) {
    ctx.beginPath();
    ctx.arc(x, scanner.trackY, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = beamGradient;
  ctx.fillRect(beamX, scanner.beamTop, scanner.beamWidth, beamHeight);
  ctx.strokeStyle = scanner.safe ? "rgba(35, 150, 81, 0.85)" : "rgba(202, 53, 48, 0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(scanner.x, scanner.beamTop);
  ctx.lineTo(scanner.x, scanner.beamBottom);
  ctx.stroke();

  ctx.shadowColor = "rgba(40, 62, 82, 0.3)";
  ctx.shadowBlur = 9;
  roundedRect(scanner.x - 25, scanner.trackY - 16, 50, 32, 9, "#344b63");
  ctx.shadowBlur = 0;
  ctx.fillStyle = scanner.safe ? "#9de4b1" : "#ff9b82";
  ctx.beginPath();
  ctx.arc(scanner.x, scanner.trackY, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#243b53";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText(`SCANNER ${index + 1}`, scanner.x, scanner.trackY - 25);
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
  ctx.fillText("START", crossingX, playerStart.y + player.height + 20);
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

function updateScanner(scanner, elapsedTime) {
  const cycleDuration = scanner.oneWayDuration * 2;
  const cyclePosition = elapsedTime % cycleDuration;
  const movingForward = cyclePosition < scanner.oneWayDuration;
  const speed = (scanner.maxX - scanner.minX) / scanner.oneWayDuration;
  const progress = movingForward
    ? cyclePosition / scanner.oneWayDuration
    : (cyclePosition - scanner.oneWayDuration) / scanner.oneWayDuration;
  const distance = progress * (scanner.maxX - scanner.minX);

  if (scanner.startsAtMin) {
    scanner.x = movingForward ? scanner.minX + distance : scanner.maxX - distance;
    scanner.movingRight = movingForward;
  } else {
    scanner.x = movingForward ? scanner.maxX - distance : scanner.minX + distance;
    scanner.movingRight = !movingForward;
  }

  const safeLeft = crossingX - scanner.safeDistance;
  const safeRight = crossingX + scanner.safeDistance;
  scanner.safe = scanner.x <= safeLeft || scanner.x >= safeRight;
  scanner.secondsToChange = getSafeChangeCountdown(
    scanner,
    speed,
    safeLeft,
    safeRight
  );
}

function getSafeChangeCountdown(scanner, speed, safeLeft, safeRight) {
  let time;
  if (scanner.movingRight) {
    if (scanner.safe && scanner.x <= safeLeft) {
      time = (safeLeft - scanner.x) / speed;
    } else if (!scanner.safe) {
      time = (safeRight - scanner.x) / speed;
    } else {
      time = (scanner.maxX - scanner.x + scanner.maxX - safeRight) / speed;
    }
  } else if (scanner.safe && scanner.x >= safeRight) {
    time = (scanner.x - safeRight) / speed;
  } else if (!scanner.safe) {
    time = (scanner.x - safeLeft) / speed;
  } else {
    time = (scanner.x - scanner.minX + safeLeft - scanner.minX) / speed;
  }
  return Math.max(1, Math.ceil(time / 1000));
}

function updateCycles() {
  scanners.forEach((scanner, index) => {
    updateScanner(scanner, elapsed);
    const status = scannerStatuses[index];
    const direction = scanner.movingRight ? "MOVING RIGHT" : "MOVING LEFT";

    status.container.classList.toggle("safe", scanner.safe);
    status.container.classList.toggle("danger", !scanner.safe);
    status.container.classList.remove("ready");
    status.state.textContent = scanner.safe ? "SAFE" : "DANGER";
    status.direction.textContent = direction;
    status.countdown.textContent = scanner.safe
      ? `Danger in ${scanner.secondsToChange}s`
      : `Safe in ${scanner.secondsToChange}s`;
  });
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2000;
}

function resetPlayer(message) {
  player.x = playerStart.x;
  player.y = playerStart.y;
  passedFirstScanner = false;
  passedSecondScanner = false;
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

  const minPlayerX = crossingX - routeHalfWidth - player.width / 2;
  const maxPlayerX = crossingX + routeHalfWidth - player.width / 2;
  player.x = Math.max(minPlayerX, Math.min(maxPlayerX, player.x + dx * player.speed * deltaScale));
  player.y = Math.max(28, Math.min(canvas.height - player.height - 28, player.y + dy * player.speed * deltaScale));

  for (let index = 0; index < scanners.length; index += 1) {
    const scanner = scanners[index];
    const beam = {
      x: scanner.x - scanner.beamWidth / 2,
      y: scanner.beamTop,
      width: scanner.beamWidth,
      height: scanner.beamBottom - scanner.beamTop
    };
    if (!scanner.safe && spriteCollision(player, beam)) {
      resetPlayer(`Scanner ${index + 1} caught you. Wait for its SAFE gap and try again!`);
      return;
    }
  }

  if (player.y + player.height < scanners[0].beamTop) passedFirstScanner = true;
  if (passedFirstScanner && player.y + player.height < scanners[1].beamTop) {
    passedSecondScanner = true;
  }

  if (spriteCollision(player, exitDoor)) {
    if (passedFirstScanner && passedSecondScanner) {
      completed = true;
      winMessage.classList.add("visible");
      clearKeys();
    } else {
      resetPlayer("Wait for each scanner's SAFE gap before heading to the exit.");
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
  scanners[0].x = scanners[0].minX;
  scanners[0].movingRight = true;
  scanners[0].safe = true;
  scanners[1].x = scanners[1].maxX;
  scanners[1].movingRight = false;
  scanners[1].safe = true;
  started = false;
  paused = false;
  completed = false;
  passedFirstScanner = false;
  passedSecondScanner = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  scannerStatuses.forEach(({ container, state, direction, countdown }) => {
    container.classList.remove("safe", "danger");
    container.classList.add("ready");
    state.textContent = "READY";
    direction.textContent = "Start when ready";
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
