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
const sensorStatus = document.getElementById("sensorStatus");
const sensorState = document.getElementById("sensorState");
const sensorCountdown = document.getElementById("sensorCountdown");

const grid = {
  x: 244,
  y: 88,
  columns: 5,
  rows: 6,
  tileWidth: 76,
  tileHeight: 48,
  gapX: 8,
  gapY: 7
};
grid.width = grid.columns * grid.tileWidth + (grid.columns - 1) * grid.gapX;
grid.height = grid.rows * grid.tileHeight + (grid.rows - 1) * grid.gapY;
grid.columnPitch = grid.tileWidth + grid.gapX;
grid.rowPitch = grid.tileHeight + grid.gapY;

const pathColumnByRow = [2, 2, 2, 2, 2, 2];
const stepDuration = 7000;
const pathCenterX = grid.x + 2 * grid.columnPitch + grid.tileWidth / 2;
const playerStart = {
  x: pathCenterX - 17,
  y: grid.y + (grid.rows - 1) * grid.rowPitch + grid.tileHeight / 2 - 19
};
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 34,
  height: 38,
  speed: 3.5
};
const exitDoor = { x: pathCenterX - 42, y: 18, width: 84, height: 50 };
const keys = {};

let elapsed = 0;
let sequenceStep = 0;
let started = false;
let paused = false;
let completed = false;
let reachedTopTile = false;
let lastFrameTime = performance.now();
let messageUntil = 0;
let temporaryMessage = "";

function roundedRect(x, y, width, height, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

function currentSafeRow() {
  return grid.rows - 1 - sequenceStep;
}

function isSafeTile(row, column) {
  const activeRow = currentSafeRow();
  const isCurrentTile = row === activeRow;
  const isNextTile = activeRow > 0 && row === activeRow - 1;
  return column === pathColumnByRow[row] && (isCurrentTile || isNextTile);
}

function isNextSafeTile(row, column) {
  const activeRow = currentSafeRow();
  return activeRow > 0 && row === activeRow - 1 && column === pathColumnByRow[row];
}

function tileRect(row, column) {
  return {
    x: grid.x + column * grid.columnPitch,
    y: grid.y + row * grid.rowPitch,
    width: grid.tileWidth,
    height: grid.tileHeight
  };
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
  ctx.fillRect(210, 54, 480, 420);
  ctx.strokeStyle = "rgba(72, 112, 150, 0.62)";
  ctx.lineWidth = 5;
  ctx.strokeRect(210, 54, 480, 420);

  drawExit();
  drawFloorLabel();
  drawSensorTiles();
  drawStartMarker();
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
  ctx.fillText("EXIT", pathCenterX, exitDoor.y + exitDoor.height + 16);
  ctx.restore();
}

function drawFloorLabel() {
  ctx.save();
  ctx.fillStyle = "#52677e";
  ctx.font = "bold 13px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("SAFE ROUTE MOVES UP ONE ROW AT A TIME", canvas.width / 2, 78);
  ctx.restore();
}

function drawSensorTiles() {
  const now = performance.now();
  const activeRow = currentSafeRow();
  const pulse = (Math.sin(now / 310) + 1) / 2;
  const dangerPulse = (Math.sin(now / 720) + 1) / 2;

  for (let row = 0; row < grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      const rect = tileRect(row, column);
      const safe = isSafeTile(row, column);
      const next = isNextSafeTile(row, column);
      const justChangedToDanger = sequenceStep > 0 && row === activeRow + 1;

      ctx.save();
      if (safe && next) {
        ctx.shadowColor = "rgba(48, 177, 108, 0.72)";
        ctx.shadowBlur = 9 + pulse * 8;
        roundedRect(rect.x, rect.y, rect.width, rect.height, 9, "#d5ff9b");
        ctx.shadowBlur = 0;
        ctx.lineWidth = 3 + pulse * 1.4;
        ctx.strokeStyle = "#319b62";
        ctx.stroke();
        ctx.fillStyle = "#245c3e";
        ctx.font = "bold 11px Trebuchet MS";
        ctx.textAlign = "center";
        ctx.fillText("NEXT ↑", rect.x + rect.width / 2, rect.y + 29);
      } else if (safe) {
        roundedRect(rect.x, rect.y, rect.width, rect.height, 9, "#bcebc9");
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#5ba875";
        ctx.stroke();
        ctx.fillStyle = "#286441";
        ctx.font = "bold 11px Trebuchet MS";
        ctx.textAlign = "center";
        ctx.fillText("SAFE", rect.x + rect.width / 2, rect.y + 29);
      } else {
        const red = justChangedToDanger
          ? `rgb(255, ${Math.round(147 + dangerPulse * 47)}, ${Math.round(139 + dangerPulse * 42)})`
          : "#ffd8d4";
        roundedRect(rect.x, rect.y, rect.width, rect.height, 9, red);
        ctx.lineWidth = justChangedToDanger ? 2.5 : 1.5;
        ctx.strokeStyle = justChangedToDanger ? "#cf5550" : "#dfaaa5";
        ctx.stroke();
        ctx.fillStyle = "#8b3735";
        ctx.font = "bold 10px Trebuchet MS";
        ctx.textAlign = "center";
        ctx.fillText("DANGER", rect.x + rect.width / 2, rect.y + 29);
      }
      ctx.restore();
    }
  }
}

function drawStartMarker() {
  ctx.save();
  ctx.fillStyle = "#42678e";
  ctx.font = "bold 14px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("START", pathCenterX, grid.y + grid.height + 22);
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.fillStyle = "rgba(67, 92, 113, 0.20)";
  ctx.beginPath();
  ctx.ellipse(0, 23, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5b3b2b";
  ctx.beginPath();
  ctx.arc(-6, -3, 2.4, 0, Math.PI * 2);
  ctx.arc(6, -3, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#5b3b2b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 2, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = "#4c88ca";
  ctx.beginPath();
  ctx.moveTo(-13, -14);
  ctx.quadraticCurveTo(0, -25, 13, -14);
  ctx.quadraticCurveTo(0, -20, -13, -14);
  ctx.fill();
  ctx.restore();
}

function spriteCollision(a, b) {
  return a.x < b.x + b.width &&
         a.x + a.width > b.x &&
         a.y < b.y + b.height &&
         a.y + a.height > b.y;
}

function updateSensorStatus() {
  sequenceStep = Math.min(Math.floor(elapsed / stepDuration), grid.rows - 1);
  const stateText = sequenceStep === grid.rows - 1
    ? "EXIT AHEAD"
    : `ROW ${sequenceStep + 1} OF ${grid.rows}`;
  const countdownText = sequenceStep === grid.rows - 1
    ? "Path stable — reach the exit"
    : `Next shift in ${Math.max(1, Math.ceil((stepDuration - (elapsed % stepDuration)) / 1000))}s`;

  sensorStatus.classList.toggle("safe", started);
  sensorStatus.classList.toggle("ready", !started);
  if (sensorState.textContent !== stateText) sensorState.textContent = stateText;
  if (sensorCountdown.textContent !== countdownText) sensorCountdown.textContent = countdownText;
}

function resetToCurrentSafeTile(message) {
  const row = currentSafeRow();
  const column = pathColumnByRow[row];
  const rect = tileRect(row, column);
  player.x = rect.x + rect.width / 2 - player.width / 2;
  player.y = rect.y + rect.height / 2 - player.height / 2;
  reachedTopTile = row === 0;
  temporaryMessage = message;
  messageUntil = performance.now() + 2200;
  clearKeys();
}

function findDangerCollision() {
  for (let row = 0; row < grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      if (!isSafeTile(row, column) && spriteCollision(player, tileRect(row, column))) {
        return true;
      }
    }
  }
  return false;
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

  const minPlayerX = grid.x + player.width / 2;
  const maxPlayerX = grid.x + grid.width - player.width / 2;
  const minPlayerY = 26;
  const maxPlayerY = grid.y + grid.height - player.height;
  player.x = Math.max(minPlayerX, Math.min(maxPlayerX, player.x + dx * player.speed * deltaScale));
  player.y = Math.max(minPlayerY, Math.min(maxPlayerY, player.y + dy * player.speed * deltaScale));

  if (findDangerCollision()) {
    resetToCurrentSafeTile("DANGER tile! Follow the highlighted SAFE tile.");
    return;
  }

  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  const topTile = tileRect(0, pathColumnByRow[0]);
  if (spriteCollision(player, topTile) && isSafeTile(0, pathColumnByRow[0])) {
    reachedTopTile = true;
  }

  if (reachedTopTile && spriteCollision(player, exitDoor)) {
    completed = true;
    winMessage.classList.add("visible");
    clearKeys();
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
    updateSensorStatus();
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

function setReadyStatus() {
  sensorStatus.classList.remove("safe", "danger");
  sensorStatus.classList.add("ready");
  sensorState.textContent = "READY";
  sensorCountdown.textContent = "Start when ready";
}

function restartGame() {
  player.x = playerStart.x;
  player.y = playerStart.y;
  elapsed = 0;
  sequenceStep = 0;
  started = false;
  paused = false;
  completed = false;
  reachedTopTile = false;
  temporaryMessage = "";
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  setReadyStatus();
  clearKeys();
}

function startGame() {
  if (started) return;
  started = true;
  lastFrameTime = performance.now();
  startMessage.classList.remove("visible");
  clearKeys();
  updateSensorStatus();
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

setReadyStatus();
requestAnimationFrame(gameLoop);
