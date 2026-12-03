const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const effectsCanvas = document.getElementById("effectsCanvas");
const effectsCtx = effectsCanvas.getContext("2d");
const winMessage = document.getElementById("winMessage");
const completionTime = document.getElementById("completionTime");
const bestTimeLabel = document.getElementById("bestTime");
const collisionCountLabel = document.getElementById("collisionCount");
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
const player = {
  x: playerStart.x,
  y: playerStart.y,
  width: 48,
  height: 48,
  speed: 3.2,
  runSpeed: 5.1,
  facingAngle: 0,
  gaitPhase: 0,
  movementBlend: 0,
  running: false,
  animation: "idle"
};
const exitDoor = { x: pathCenterX - 45, y: 12, width: 90, height: 42 };
const scanner = { y: 400, period: 16000, phaseOffset: 0, amplitude: 78, clearThreshold: 0.72, width: 46, height: 38 };
const camera = {
  x: pathCenterX + 100,
  y: 290,
  period: 18000,
  phaseOffset: 9000,
  range: 190,
  coneAngle: 0.42,
  safeAngle: 1.75
};
const automaticDoor = { y: 180, period: 17000, closedDuration: 5500, phaseOffset: 0 };
const laser = { y: 80, period: 16000, dangerDuration: 5000, warningDuration: 2000, phaseOffset: 0 };
const keys = {};
const particles = [];
const fullTurn = Math.PI * 2;
const bestTimeStorageKey = "security-cycle-escape.best-time";

let elapsed = 0;
let doorOpenProgress = 0;
let started = false;
let paused = false;
let completed = false;
let pendingVictory = false;
let collisionCount = 0;
let interactionUntil = 0;
let phaseTransition = null;
let lastFrameTime = performance.now();
let lastStatusSecond = -1;
let messageUntil = 0;
let temporaryMessage = "";

function spawnParticles(x, y, count, colors, speed, lifetime, gravity, shape) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * fullTurn;
    const velocity = speed * (0.45 + Math.random() * 0.75);
    const isConfetti = shape === "confetti";
    const particleLifetime = lifetime * (0.75 + Math.random() * 0.5);
    particles.push({
      x,
      y,
      vx: isConfetti ? (Math.random() - 0.5) * speed * 1.4 : Math.cos(angle) * velocity,
      vy: isConfetti ? (Math.random() - 0.1) * speed * 0.7 : Math.sin(angle) * velocity,
      life: particleLifetime,
      maxLife: particleLifetime,
      gravity,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: isConfetti ? 3 + Math.random() * 5 : 2 + Math.random() * 3,
      rotation: Math.random() * fullTurn,
      spin: (Math.random() - 0.5) * 10,
      shape
    });
  }
}

function updateParticles(delta) {
  const deltaSeconds = delta / 1000;
  const drag = Math.pow(0.985, delta / (1000 / 60));
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const particle = particles[i];
    particle.life -= deltaSeconds;
    if (particle.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    particle.vx *= drag;
    particle.vy += particle.gravity * deltaSeconds;
    particle.x += particle.vx * deltaSeconds;
    particle.y += particle.vy * deltaSeconds;
    particle.rotation += particle.spin * deltaSeconds;
  }
}

function getPhaseCamera(transition) {
  const cameraView = {
    centerX: pathCenterX,
    centerY: canvasHeight / 2,
    zoom: 1,
    fade: 0
  };
  if (!transition) return cameraView;

  const eased = transition.progress * transition.progress * (3 - 2 * transition.progress);
  if (transition.type === "intro") {
    cameraView.centerY = playerStart.y + player.height / 2 +
      (canvasHeight / 2 - playerStart.y - player.height / 2) * eased;
    cameraView.zoom = 1.16 - 0.16 * eased;
    cameraView.fade = 1 - eased;
  } else if (transition.type === "outro") {
    const exitCenterY = exitDoor.y + exitDoor.height / 2;
    cameraView.centerY = canvasHeight / 2 + (exitCenterY - canvasHeight / 2) * eased;
    cameraView.zoom = 1 + 0.18 * eased;
    cameraView.fade = eased;
  } else {
    const exitCenterY = exitDoor.y + exitDoor.height / 2;
    cameraView.centerY = exitCenterY + (canvasHeight / 2 - exitCenterY) * eased;
    cameraView.zoom = 1.18 - 0.18 * eased;
    cameraView.fade = 1 - eased;
  }
  return cameraView;
}

function applyPhaseCamera(targetContext, cameraView) {
  targetContext.translate(canvasWidth / 2, canvasHeight / 2);
  targetContext.scale(cameraView.zoom, cameraView.zoom);
  targetContext.translate(-cameraView.centerX, -cameraView.centerY);
}

function drawParticles(transition) {
  effectsCtx.clearRect(0, 0, effectsCanvas.width, effectsCanvas.height);
  effectsCtx.save();
  applyPhaseCamera(effectsCtx, getPhaseCamera(transition));
  for (const particle of particles) {
    effectsCtx.globalAlpha = Math.min(1, particle.life / particle.maxLife);
    effectsCtx.fillStyle = particle.color;
    effectsCtx.strokeStyle = particle.color;
    if (particle.shape === "spark") {
      effectsCtx.lineWidth = particle.size;
      effectsCtx.lineCap = "round";
      effectsCtx.shadowColor = particle.color;
      effectsCtx.shadowBlur = particle.size * 3;
      effectsCtx.beginPath();
      effectsCtx.moveTo(particle.x, particle.y);
      effectsCtx.lineTo(
        particle.x - particle.vx * 0.025,
        particle.y - particle.vy * 0.025
      );
      effectsCtx.stroke();
      effectsCtx.shadowBlur = 0;
    } else if (particle.shape === "confetti") {
      effectsCtx.save();
      effectsCtx.translate(particle.x, particle.y);
      effectsCtx.rotate(particle.rotation);
      effectsCtx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 0.65);
      effectsCtx.restore();
    } else {
      effectsCtx.beginPath();
      effectsCtx.arc(particle.x, particle.y, particle.size, 0, fullTurn);
      effectsCtx.fill();
    }
  }
  effectsCtx.restore();
}

function roundedRect(x, y, width, height, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawRivet(x, y) {
  ctx.fillStyle = "#778995";
  ctx.beginPath();
  ctx.arc(x, y, 2.5, 0, fullTurn);
  ctx.fill();
  ctx.fillStyle = "#c0d0d8";
  ctx.beginPath();
  ctx.arc(x - 0.7, y - 0.7, 0.8, 0, fullTurn);
  ctx.fill();
}

function drawWallPanel(x, y, width, height, index) {
  const metal = ctx.createLinearGradient(x, y, x + width, y + height);
  metal.addColorStop(0, "#35434f");
  metal.addColorStop(0.5, "#202b35");
  metal.addColorStop(1, "#111b24");
  roundedRect(x, y, width, height, 5, metal);

  ctx.strokeStyle = "rgba(145,174,193,0.38)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
  ctx.strokeStyle = "rgba(5,12,18,0.85)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 7, y + 7, width - 14, height - 14);

  drawRivet(x + 9, y + 9);
  drawRivet(x + width - 9, y + 9);
  drawRivet(x + 9, y + height - 9);
  drawRivet(x + width - 9, y + height - 9);

  if (index % 2 === 0) {
    ctx.fillStyle = "rgba(4,11,17,0.55)";
    ctx.fillRect(x + 18, y + 17, width - 36, 12);
    ctx.strokeStyle = "rgba(142,169,184,0.28)";
    ctx.lineWidth = 2;
    for (let ventX = x + 24; ventX < x + width - 20; ventX += 12) {
      ctx.beginPath();
      ctx.moveTo(ventX, y + 19);
      ctx.lineTo(ventX, y + 27);
      ctx.stroke();
    }
  } else {
    const indicator = ctx.createLinearGradient(x + 16, y + 17, x + 88, y + 17);
    indicator.addColorStop(0, "rgba(51,205,255,0.85)");
    indicator.addColorStop(1, "rgba(51,205,255,0.04)");
    ctx.fillStyle = indicator;
    ctx.fillRect(x + 16, y + 17, 72, 3);
    ctx.fillStyle = "#738796";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`SEC-${String(index + 1).padStart(2, "0")}`, x + width - 12, y + 25);
  }
}

function drawSecurityLight(x, y, color, pulse) {
  ctx.save();
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
  glow.addColorStop(0, color === "#ff4258"
    ? `rgba(255,66,88,${0.18 + pulse * 0.18})`
    : "rgba(57,207,255,0.16)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 30, y - 30, 60, 60);
  roundedRect(x - 10, y - 5, 20, 10, 4, "#101820");
  roundedRect(x - 6, y - 3, 12, 6, 3, color);
  ctx.restore();
}

function drawStatusLamp(x, y, color, pulse) {
  ctx.save();
  const glow = ctx.createRadialGradient(x, y, 1, x, y, 22);
  glow.addColorStop(0, color);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = 0.3 + pulse * 0.3;
  ctx.fillStyle = glow;
  ctx.fillRect(x - 22, y - 22, 44, 44);
  ctx.globalAlpha = 1;
  roundedRect(x - 8, y - 6, 16, 12, 4, "#101820");
  ctx.shadowColor = color;
  ctx.shadowBlur = 7 + pulse * 10;
  roundedRect(x - 4, y - 3, 8, 6, 3, color);
  ctx.restore();
}

function drawRoom() {
  const wallGradient = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  wallGradient.addColorStop(0, "#26333e");
  wallGradient.addColorStop(0.5, "#101820");
  wallGradient.addColorStop(1, "#202b35");
  ctx.fillStyle = wallGradient;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const floorGradient = ctx.createLinearGradient(0, 0, canvasWidth, 0);
  floorGradient.addColorStop(0, "#1c2832");
  floorGradient.addColorStop(0.32, "#26333d");
  floorGradient.addColorStop(0.5, "#17232d");
  floorGradient.addColorStop(0.68, "#26333d");
  floorGradient.addColorStop(1, "#1c2832");
  ctx.fillStyle = floorGradient;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  ctx.fillStyle = wallGradient;
  ctx.fillRect(0, 0, 300, canvasHeight);
  ctx.fillRect(canvasWidth - 300, 0, 300, canvasHeight);

  ctx.strokeStyle = "rgba(164,190,205,0.10)";
  ctx.lineWidth = 1;
  for (let x = 18; x < canvasWidth; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvasHeight);
    ctx.stroke();
  }
  for (let y = 18; y < canvasHeight; y += 42) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvasWidth, y);
    ctx.stroke();
  }

  for (let y = 22, index = 0; y < canvasHeight - 70; y += 82, index += 1) {
    drawWallPanel(16, y, 270, 66, index);
    drawWallPanel(canvasWidth - 286, y, 270, 66, index + 1);
  }

  const corridorGradient = ctx.createLinearGradient(pathCenterX - 150, 0, pathCenterX + 150, 0);
  corridorGradient.addColorStop(0, "rgba(6,14,21,0.28)");
  corridorGradient.addColorStop(0.18, "rgba(12,21,29,0.84)");
  corridorGradient.addColorStop(0.5, "rgba(23,35,45,0.96)");
  corridorGradient.addColorStop(0.82, "rgba(12,21,29,0.84)");
  corridorGradient.addColorStop(1, "rgba(6,14,21,0.28)");
  ctx.fillStyle = corridorGradient;
  ctx.fillRect(pathCenterX - 150, 0, 300, canvasHeight);

  ctx.strokeStyle = "rgba(150,176,191,0.16)";
  ctx.lineWidth = 1;
  for (let y = 12; y < canvasHeight; y += 42) {
    ctx.beginPath();
    ctx.moveTo(pathCenterX - 146, y);
    ctx.lineTo(pathCenterX + 146, y);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255,190,64,0.72)";
  for (let y = 18; y < canvasHeight - 12; y += 34) {
    ctx.fillRect(pathCenterX - 146, y, 5, 17);
    ctx.fillRect(pathCenterX + 141, y, 5, 17);
  }

  const pulse = (Math.sin(performance.now() / 420) + 1) / 2;
  for (let y = 46; y < canvasHeight - 20; y += 124) {
    drawSecurityLight(pathCenterX - 158, y, "#ff4258", pulse);
    drawSecurityLight(pathCenterX + 158, y, "#ff4258", pulse);
  }

  ctx.fillStyle = "#111a22";
  ctx.fillRect(0, 0, canvasWidth, 12);
  ctx.fillRect(0, canvasHeight - 12, canvasWidth, 12);
  ctx.fillStyle = "rgba(91,207,255,0.7)";
  ctx.fillRect(pathCenterX - 90, 8, 180, 3);
  ctx.fillRect(pathCenterX - 90, canvasHeight - 11, 180, 3);

  ctx.strokeStyle = "rgba(105,135,153,0.72)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 150, 12);
  ctx.lineTo(pathCenterX - 150, canvasHeight - 12);
  ctx.moveTo(pathCenterX + 150, 12);
  ctx.lineTo(pathCenterX + 150, canvasHeight - 12);
  ctx.stroke();

  const ledGlow = ctx.createLinearGradient(pathCenterX - 128, 0, pathCenterX - 118, 0);
  ledGlow.addColorStop(0, "rgba(52,204,255,0)");
  ledGlow.addColorStop(0.5, "rgba(52,204,255,0.75)");
  ledGlow.addColorStop(1, "rgba(52,204,255,0)");
  ctx.fillStyle = ledGlow;
  ctx.fillRect(pathCenterX - 128, 20, 10, canvasHeight - 40);
  ctx.fillRect(pathCenterX + 118, 20, 10, canvasHeight - 40);

  ctx.strokeStyle = "rgba(184,205,217,0.3)";
  ctx.lineWidth = 2;
  ctx.strokeRect(7, 7, canvasWidth - 14, canvasHeight - 14);

  drawRoomDetails();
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

function drawRoomDetails() {
  ctx.save();
  ctx.strokeStyle = "rgba(120,151,170,0.64)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(294, 18);
  ctx.lineTo(294, canvasHeight - 18);
  ctx.moveTo(canvasWidth - 294, 18);
  ctx.lineTo(canvasWidth - 294, canvasHeight - 18);
  ctx.stroke();

  ctx.strokeStyle = "rgba(7,14,19,0.8)";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(282, 20);
  ctx.lineTo(282, canvasHeight - 20);
  ctx.moveTo(canvasWidth - 282, 20);
  ctx.lineTo(canvasWidth - 282, canvasHeight - 20);
  ctx.stroke();

  for (let y = 44; y < canvasHeight - 20; y += 82) {
    ctx.fillStyle = "#566a78";
    ctx.fillRect(290, y, 8, 16);
    ctx.fillRect(canvasWidth - 298, y, 8, 16);
    ctx.fillStyle = "#1a2730";
    ctx.fillRect(292, y + 3, 4, 10);
    ctx.fillRect(canvasWidth - 296, y + 3, 4, 10);
  }

  ctx.restore();
}

function drawRoute() {
  ctx.save();
  const laneGradient = ctx.createLinearGradient(pathCenterX - 74, 0, pathCenterX + 74, 0);
  laneGradient.addColorStop(0, "rgba(56,112,137,0.04)");
  laneGradient.addColorStop(0.5, "rgba(56,112,137,0.13)");
  laneGradient.addColorStop(1, "rgba(56,112,137,0.04)");
  ctx.fillStyle = laneGradient;
  ctx.fillRect(pathCenterX - 74, 16, 148, canvasHeight - 32);
  ctx.setLineDash([14, 18]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(107,220,255,0.46)";
  ctx.beginPath();
  ctx.moveTo(pathCenterX, playerStart.y + player.height / 2);
  ctx.lineTo(pathCenterX, exitDoor.y + exitDoor.height / 2);
  ctx.stroke();
  ctx.restore();
}

function drawWaitingZone(top, bottom) {
  ctx.save();
  ctx.fillStyle = "rgba(24,56,69,0.55)";
  ctx.fillRect(pathCenterX - 82, top, 164, bottom - top);
  ctx.strokeStyle = "rgba(76,204,228,0.72)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(pathCenterX - 77, top + 3, 154, bottom - top - 6);
  ctx.setLineDash([]);
  roundedRect(pathCenterX - 48, (top + bottom) / 2 - 9, 96, 18, 4, "rgba(9,20,27,0.88)");
  ctx.fillStyle = "#8cecff";
  ctx.font = "bold 10px monospace";
  ctx.textAlign = "center";
  ctx.fillText("SAFE BAY", pathCenterX, (top + bottom) / 2 + 4);
  ctx.restore();
}

function drawScanner() {
  const x = scannerPosition(elapsed);
  const clear = isScannerClear(elapsed);
  const color = clear ? "#45f09a" : "#ff4d5b";
  const direction = scannerDirection(elapsed);
  const now = performance.now();
  const pulse = (Math.sin(now / 145) + 1) / 2;
  const ringProgress = (now % 900) / 900;
  const safeBoundary = scanner.amplitude * scanner.clearThreshold;
  const trackStart = pathCenterX - scanner.amplitude;
  const trackEnd = pathCenterX + scanner.amplitude;

  ctx.save();
  ctx.fillStyle = "rgba(255,60,74,0.12)";
  ctx.fillRect(pathCenterX - safeBoundary, scanner.y - 20, safeBoundary * 2, 40);
  ctx.fillStyle = "rgba(57,235,144,0.16)";
  ctx.fillRect(trackStart, scanner.y - 20, scanner.amplitude - safeBoundary, 40);
  ctx.fillRect(pathCenterX + safeBoundary, scanner.y - 20, scanner.amplitude - safeBoundary, 40);

  ctx.strokeStyle = "#586d79";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 100, scanner.y);
  ctx.lineTo(pathCenterX + 100, scanner.y);
  ctx.stroke();
  ctx.strokeStyle = "rgba(165,193,206,0.72)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 100, scanner.y);
  ctx.lineTo(pathCenterX + 100, scanner.y);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,182,76,0.9)";
  ctx.lineWidth = 2;
  for (const boundaryX of [pathCenterX - safeBoundary, pathCenterX + safeBoundary]) {
    ctx.beginPath();
    ctx.moveTo(boundaryX, scanner.y - 15);
    ctx.lineTo(boundaryX, scanner.y + 15);
    ctx.stroke();
  }
  for (const stopX of [trackStart, trackEnd]) {
    ctx.fillStyle = "#d1e5ed";
    ctx.beginPath();
    ctx.arc(stopX, scanner.y, 4, 0, fullTurn);
    ctx.fill();
  }

  const sensorGlow = ctx.createRadialGradient(x, scanner.y, 3, x, scanner.y, 46);
  sensorGlow.addColorStop(0, clear ? "rgba(69,240,154,0.36)" : "rgba(255,77,91,0.34)");
  sensorGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sensorGlow;
  ctx.fillRect(x - 46, scanner.y - 46, 92, 92);

  ctx.globalAlpha = 1 - ringProgress;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, scanner.y, 28 + ringProgress * 18, 19 + ringProgress * 12, 0, 0, fullTurn);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 12 + pulse * 14;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, scanner.y - 23);
  ctx.lineTo(x, scanner.y + 23);
  ctx.stroke();

  const housing = ctx.createLinearGradient(x - 24, scanner.y - 15, x + 24, scanner.y + 15);
  housing.addColorStop(0, "#718692");
  housing.addColorStop(0.5, "#354853");
  housing.addColorStop(1, "#17242d");
  roundedRect(x - 24, scanner.y - 15, 48, 30, 7, housing);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 22, scanner.y - 13, 44, 26);
  roundedRect(x - 14, scanner.y - 7, 28, 14, 4, "#101820");
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 7 + pulse * 9;
  ctx.fillRect(x - 10, scanner.y - 2, 20, 4);
  ctx.shadowBlur = 0;
  ctx.restore();

  ctx.fillStyle = "#fff";
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";
  ctx.fillText(direction === "turning" ? "REVERSING" : direction.toUpperCase(), x, scanner.y + 33);
  drawObstacleLabel("MOVING FLOOR SCANNER", scanner.y - 27);
  ctx.restore();
}

function drawCamera() {
  const angle = cameraAngle(elapsed);
  const watching = isCameraWatching(elapsed);
  const color = watching ? "#ff4d5b" : "#42d9ff";
  const now = performance.now();
  const pulse = (Math.sin(now / 190) + 1) / 2;
  const detectionHalfAngle = camera.coneAngle + 0.18;
  const leftAngle = angle - detectionHalfAngle;
  const rightAngle = angle + detectionHalfAngle;
  const scanDistance = camera.range * (0.32 + ((Math.sin(now / 240) + 1) / 2) * 0.55);

  ctx.save();
  const fieldGlow = ctx.createRadialGradient(camera.x, camera.y, 8, camera.x, camera.y, camera.range);
  fieldGlow.addColorStop(0, watching ? "rgba(255,65,82,0.22)" : "rgba(50,201,235,0.14)");
  fieldGlow.addColorStop(1, watching ? "rgba(255,65,82,0.015)" : "rgba(50,201,235,0.008)");
  ctx.fillStyle = fieldGlow;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(
    camera.x + Math.cos(leftAngle) * camera.range,
    camera.y + Math.sin(leftAngle) * camera.range
  );
  ctx.arc(camera.x, camera.y, camera.range, leftAngle, rightAngle);
  ctx.lineTo(
    camera.x,
    camera.y
  );
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(camera.x + Math.cos(leftAngle) * camera.range, camera.y + Math.sin(leftAngle) * camera.range);
  ctx.arc(camera.x, camera.y, camera.range, leftAngle, rightAngle);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = watching ? "rgba(255,65,82,0.12)" : "rgba(50,201,235,0.035)";
  ctx.fillRect(camera.x - camera.range, camera.y - 40, camera.range * 2, 80);
  ctx.restore();

  ctx.strokeStyle = watching ? "rgba(255,91,104,0.88)" : "rgba(91,220,246,0.58)";
  ctx.lineWidth = watching ? 2 : 1.5;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(camera.x + Math.cos(leftAngle) * camera.range, camera.y + Math.sin(leftAngle) * camera.range);
  ctx.arc(camera.x, camera.y, camera.range, leftAngle, rightAngle);
  ctx.lineTo(camera.x, camera.y);
  ctx.stroke();

  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = watching ? "#ff4557" : "#5de5ff";
  ctx.shadowColor = ctx.strokeStyle;
  ctx.shadowBlur = 14 + pulse * 12;
  ctx.globalAlpha = watching ? 0.24 + pulse * 0.2 : 0.16 + pulse * 0.12;
  ctx.lineWidth = 10 + pulse * 4;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(
    camera.x + Math.cos(angle) * camera.range,
    camera.y + Math.sin(angle) * camera.range
  );
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.shadowBlur = 9 + pulse * 8;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(camera.x, camera.y);
  ctx.lineTo(
    camera.x + Math.cos(angle) * camera.range,
    camera.y + Math.sin(angle) * camera.range
  );
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 16;
  ctx.fillStyle = watching ? "#fff0ed" : "#e4fbff";
  ctx.beginPath();
  ctx.arc(
    camera.x + Math.cos(angle) * scanDistance,
    camera.y + Math.sin(angle) * scanDistance,
    3 + pulse * 2,
    0,
    fullTurn
  );
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#869aa7";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(camera.x + 14, camera.y);
  ctx.lineTo(camera.x + 39, camera.y);
  ctx.stroke();
  ctx.fillStyle = "#263641";
  ctx.beginPath();
  ctx.arc(camera.x, camera.y, 17, 0, fullTurn);
  ctx.fill();
  ctx.strokeStyle = "#8399a6";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.translate(camera.x, camera.y);
  ctx.rotate(angle);
  const housing = ctx.createLinearGradient(-14, -12, 14, 12);
  housing.addColorStop(0, "#718592");
  housing.addColorStop(0.45, "#3d515f");
  housing.addColorStop(1, "#1a2731");
  roundedRect(-15, -12, 32, 24, 7, housing);
  ctx.strokeStyle = "#a9bbc4";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-13, -10, 26, 20);
  ctx.fillStyle = "#273944";
  ctx.fillRect(-8, -8, 11, 16);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 9 + pulse * 12;
  ctx.beginPath();
  ctx.arc(11, 0, 6, 0, fullTurn);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#dffaff";
  ctx.beginPath();
  ctx.arc(12, -1, 2, 0, fullTurn);
  ctx.fill();
  ctx.fillStyle = watching ? "#ff525f" : "#4ee2a0";
  ctx.beginPath();
  ctx.arc(-9, -8, 2, 0, fullTurn);
  ctx.fill();
  ctx.restore();

  drawObstacleLabel("CAMERA DETECTION ZONE", camera.y - 24);
  ctx.restore();
}

function drawAutomaticDoor() {
  const mode = automaticDoorMode(elapsed, doorOpenProgress);
  const open = mode === "open";
  const moving = mode === "opening" || mode === "closing";
  const color = open ? "#45f09a" : moving ? "#ffb13b" : "#ff4d5b";
  const shift = doorOpenProgress * 48;
  const pulse = (Math.sin(performance.now() / (moving ? 160 : 300)) + 1) / 2;

  ctx.save();
  ctx.fillStyle = "rgba(4,10,15,0.65)";
  ctx.fillRect(pathCenterX - 108, automaticDoor.y - 31, 216, 62);
  roundedRect(pathCenterX - 103, automaticDoor.y - 28, 206, 56, 6, "#25343e");
  ctx.strokeStyle = "#758995";
  ctx.lineWidth = 2;
  ctx.strokeRect(pathCenterX - 100, automaticDoor.y - 25, 200, 50);

  ctx.fillStyle = "#111a22";
  ctx.fillRect(pathCenterX - 89, automaticDoor.y - 22, 178, 44);
  ctx.strokeStyle = "#8297a2";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pathCenterX - 91, automaticDoor.y - 24);
  ctx.lineTo(pathCenterX + 91, automaticDoor.y - 24);
  ctx.moveTo(pathCenterX - 91, automaticDoor.y + 24);
  ctx.lineTo(pathCenterX + 91, automaticDoor.y + 24);
  ctx.stroke();

  if (doorOpenProgress > 0.08) {
    const openingGlow = ctx.createLinearGradient(pathCenterX - 60, 0, pathCenterX + 60, 0);
    openingGlow.addColorStop(0, "rgba(69,240,154,0)");
    openingGlow.addColorStop(0.5, `rgba(69,240,154,${0.06 + doorOpenProgress * 0.14})`);
    openingGlow.addColorStop(1, "rgba(69,240,154,0)");
    ctx.fillStyle = openingGlow;
    ctx.fillRect(pathCenterX - 58, automaticDoor.y - 17, 116, 34);
  }

  const panelGradient = ctx.createLinearGradient(0, automaticDoor.y - 19, 0, automaticDoor.y + 19);
  panelGradient.addColorStop(0, "#607583");
  panelGradient.addColorStop(0.48, "#364a56");
  panelGradient.addColorStop(1, "#1c2a33");
  roundedRect(
    pathCenterX - 84 - shift,
    automaticDoor.y - 19,
    76,
    38,
    4,
    panelGradient
  );
  roundedRect(
    pathCenterX + 8 + shift,
    automaticDoor.y - 19,
    76,
    38,
    4,
    panelGradient
  );

  ctx.strokeStyle = "rgba(202,219,226,0.45)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i += 1) {
    const leftPanelX = pathCenterX - 72 - shift + i * 12;
    const rightPanelX = pathCenterX + 20 + shift + i * 12;
    ctx.beginPath();
    ctx.moveTo(leftPanelX, automaticDoor.y - 11);
    ctx.lineTo(leftPanelX, automaticDoor.y + 11);
    ctx.moveTo(rightPanelX, automaticDoor.y - 11);
    ctx.lineTo(rightPanelX, automaticDoor.y + 11);
    ctx.stroke();
  }

  ctx.fillStyle = "#c5d6dd";
  ctx.fillRect(pathCenterX - 15 - shift, automaticDoor.y - 6, 3, 12);
  ctx.fillRect(pathCenterX + 12 + shift, automaticDoor.y - 6, 3, 12);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10 + pulse * 10;
  ctx.strokeRect(pathCenterX - 92, automaticDoor.y - 23, 184, 46);
  ctx.shadowBlur = 0;

  for (let i = 0; i < 10; i += 1) {
    const lit = i / 10 < doorOpenProgress;
    ctx.fillStyle = lit ? color : "#35434d";
    ctx.fillRect(pathCenterX - 35 + i * 7, automaticDoor.y - 32, 5, 3);
  }

  drawStatusLamp(pathCenterX - 103, automaticDoor.y, color, pulse);
  drawStatusLamp(pathCenterX + 103, automaticDoor.y, color, pulse);
  const label = mode === "open"
    ? "AUTO DOOR // OPEN"
    : mode === "opening"
      ? "DOOR OPENING"
      : mode === "closing"
        ? "DOOR CLOSING"
        : "DOOR LOCKED";
  drawObstacleLabel(label, automaticDoor.y - 34);
  ctx.restore();
}

function drawLaser() {
  const mode = laserMode(elapsed);
  const safe = mode === "safe";
  const warning = mode === "warning";
  const color = safe ? "#26a95a" : warning ? "#ffb13b" : "#f04444";
  const now = performance.now();
  const pulse = (Math.sin(now / (warning ? 115 : 300)) + 1) / 2;
  const warningBeamOn = !warning || Math.floor(now / 170) % 2 === 0;
  const beamFlow = (now % 850) / 850;

  ctx.save();
  roundedRect(pathCenterX - 91, laser.y - 21, 18, 42, 5, "#536b82");
  roundedRect(pathCenterX + 73, laser.y - 21, 18, 42, 5, "#536b82");
  if (warningBeamOn || !warning) {
    ctx.save();
    ctx.lineCap = warning ? "butt" : "round";
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = safe ? 10 : 20 + pulse * 18;
    ctx.globalAlpha = safe ? 0.16 + pulse * 0.08 : warning ? 0.28 + pulse * 0.2 : 0.48 + pulse * 0.3;
    ctx.lineWidth = safe ? 7 : warning ? 12 : 28 + pulse * 8;
    if (warning) {
      ctx.setLineDash([12, 9]);
      ctx.lineDashOffset = -now / 24;
    }
    ctx.beginPath();
    ctx.moveTo(pathCenterX - 80, laser.y);
    ctx.lineTo(pathCenterX + 80, laser.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = safe ? 0.58 : warning ? 0.8 : 1;
    ctx.shadowBlur = safe ? 3 : 10 + pulse * 10;
    ctx.lineWidth = safe ? 2 : warning ? 3 : 4 + pulse * 1.5;
    ctx.beginPath();
    ctx.moveTo(pathCenterX - 80, laser.y);
    ctx.lineTo(pathCenterX + 80, laser.y);
    ctx.stroke();

    if (!safe && !warning) {
      const flowX = pathCenterX - 80 + beamFlow * 160;
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff4d1";
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(flowX, laser.y, 3 + pulse * 2, 0, fullTurn);
      ctx.fill();
    }
    ctx.restore();
  }

  drawStatusLamp(pathCenterX - 80, laser.y, color, pulse);
  drawStatusLamp(pathCenterX + 80, laser.y, color, pulse);
  drawObstacleLabel(
    warning ? "LASER WARNING" : safe ? "LASER SAFE" : "LASER ACTIVE",
    laser.y - 35
  );
  ctx.restore();
}

function drawObstacleLabel(text, y) {
  ctx.save();
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";
  const width = ctx.measureText(text).width + 18;
  roundedRect(pathCenterX - width / 2, y - 12, width, 18, 4, "rgba(7,16,23,0.9)");
  ctx.strokeStyle = "rgba(104,211,240,0.55)";
  ctx.lineWidth = 1;
  ctx.strokeRect(pathCenterX - width / 2, y - 12, width, 18);
  ctx.fillStyle = "#d5f3fa";
  ctx.fillText(text, pathCenterX, y);
  ctx.restore();
}

function drawExit() {
  ctx.save();
  ctx.shadowColor = "rgba(64,255,140,0.8)";
  ctx.shadowBlur = 18;
  roundedRect(exitDoor.x - 6, exitDoor.y - 5, exitDoor.width + 12, exitDoor.height + 10, 14, "#202f35");
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#7ce9a0";
  ctx.lineWidth = 2;
  ctx.strokeRect(exitDoor.x - 3, exitDoor.y - 2, exitDoor.width + 6, exitDoor.height + 4);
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
  ctx.fillStyle = "#9bb6c5";
  ctx.font = "bold 12px monospace";
  ctx.textAlign = "center";
  ctx.fillText("START", pathCenterX, playerStart.y + player.height + 20);
  ctx.restore();
}

function drawPlayer() {
  const now = performance.now();
  const interacting = player.animation === "interacting";
  const running = player.running;
  const gait = Math.sin(player.gaitPhase) * player.movementBlend;
  const step = Math.abs(gait);
  const bob = interacting
    ? Math.sin(now / 70) * 1.4
    : player.movementBlend > 0.02
      ? step * (running ? 2.2 : 1.2)
      : Math.sin(now / 480) * 0.45;
  const armSwing = gait * (running ? 9 : 6);
  const leftFootX = -4 - armSwing * 0.75;
  const rightFootX = 4 + armSwing * 0.75;
  const footY = 14 + step * 2;
  const wave = interacting ? (Math.sin(now / 75) + 1) / 2 : 0;

  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath();
  ctx.ellipse(0, 20, 13, 5, 0, 0, fullTurn);
  ctx.fill();

  ctx.rotate(player.facingAngle);
  ctx.translate(0, (running ? -1.5 : 0) - bob);

  roundedRect(-7, -1, 14, 15, 4, "#263746");
  ctx.strokeStyle = "#627d8e";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-5, 1, 10, 10);

  ctx.lineCap = "round";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#26394a";
  ctx.beginPath();
  ctx.moveTo(-4, 7);
  ctx.lineTo(leftFootX, footY);
  ctx.moveTo(4, 7);
  ctx.lineTo(rightFootX, footY);
  ctx.stroke();
  roundedRect(leftFootX - 4, footY - 2, 8, 5, 2, "#101820");
  roundedRect(rightFootX - 4, footY - 2, 8, 5, 2, "#101820");

  const leftHandX = -11 + armSwing;
  const leftHandY = 3 + step;
  const rightHandX = interacting ? 12 : 11 - armSwing;
  const rightHandY = interacting ? -17 - wave * 2 : 3 + step;
  ctx.strokeStyle = "#4a91a8";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(leftHandX, leftHandY);
  ctx.moveTo(6, -4);
  ctx.lineTo(rightHandX, rightHandY);
  ctx.stroke();
  ctx.fillStyle = "#e7b994";
  ctx.beginPath();
  ctx.arc(leftHandX, leftHandY, 2.5, 0, fullTurn);
  ctx.arc(rightHandX, rightHandY, 2.5, 0, fullTurn);
  ctx.fill();

  const uniform = ctx.createLinearGradient(-7, -7, 7, 12);
  uniform.addColorStop(0, "#56b5c8");
  uniform.addColorStop(1, "#24647a");
  roundedRect(-7, -7, 14, 17, 4, uniform);
  ctx.strokeStyle = "rgba(203,246,255,0.7)";
  ctx.lineWidth = 1;
  ctx.strokeRect(-4, -3, 8, 7);
  ctx.fillStyle = "#d5f7ff";
  ctx.fillRect(-1, -2, 2, 5);

  ctx.fillStyle = "#e7b994";
  ctx.beginPath();
  ctx.arc(0, -13, 7.5, 0, fullTurn);
  ctx.fill();
  ctx.fillStyle = "#24313b";
  ctx.beginPath();
  ctx.arc(0, -16, 7.5, Math.PI, fullTurn);
  ctx.fill();
  if (interacting) {
    ctx.fillStyle = `rgba(255,230,130,${0.35 + wave * 0.55})`;
    ctx.beginPath();
    ctx.arc(rightHandX + 3, rightHandY - 2, 3 + wave * 2, 0, fullTurn);
    ctx.fill();
  }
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

function laserMode(time) {
  const phase = ((time + laser.phaseOffset) % laser.period + laser.period) % laser.period;
  if (phase < laser.dangerDuration) return "active";
  if (phase >= laser.period - laser.warningDuration) return "warning";
  return "safe";
}

function isLaserSafe(time) {
  return laserMode(time) === "safe";
}

function secondsUntilLaserChange(time) {
  const phase = ((time + laser.phaseOffset) % laser.period + laser.period) % laser.period;
  const mode = laserMode(time);
  const nextChange = mode === "active"
    ? laser.dangerDuration
    : mode === "safe"
      ? laser.period - laser.warningDuration
      : laser.period;
  return Math.max(1, Math.ceil((nextChange - phase) / 1000));
}

function isDoorOpen(time) {
  const phase = ((time + automaticDoor.phaseOffset) % automaticDoor.period + automaticDoor.period) % automaticDoor.period;
  return phase >= automaticDoor.closedDuration;
}

function automaticDoorMode(time, progress) {
  if (isDoorOpen(time)) return progress >= 0.95 ? "open" : "opening";
  return progress > 0.05 ? "closing" : "locked";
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

function setObstacleStatus(status, safe, label, timing, warning) {
  status.container.classList.toggle("safe", safe);
  status.container.classList.toggle("danger", !safe && !warning);
  status.container.classList.toggle("warning", Boolean(warning));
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

  const currentLaserMode = laserMode(elapsed);
  const laserSafe = currentLaserMode === "safe";
  const laserSeconds = secondsUntilLaserChange(elapsed);
  setObstacleStatus(
    obstacleStatuses.laser,
    laserSafe,
    currentLaserMode === "warning" ? "WARNING" : currentLaserMode === "active" ? "ACTIVE" : "SAFE",
    currentLaserMode === "warning"
      ? `Activates in ${laserSeconds}s`
      : currentLaserMode === "active"
        ? `Safe in ${laserSeconds}s`
        : `Safe for ${laserSeconds}s`,
    currentLaserMode === "warning"
  );

  const doorCycleOpen = isDoorOpen(elapsed);
  const doorSeconds = secondsUntilChange(isDoorOpen, doorCycleOpen, automaticDoor.period);
  const doorMode = automaticDoorMode(elapsed, doorOpenProgress);
  const doorSafe = doorMode === "open";
  setObstacleStatus(
    obstacleStatuses.door,
    doorSafe,
    doorMode === "open"
      ? "OPEN"
      : doorMode === "opening"
        ? "OPENING"
        : doorMode === "closing"
          ? "CLOSING"
          : "LOCKED",
    doorMode === "opening"
      ? "Panels moving - wait"
      : doorMode === "closing"
        ? "Closing - move clear"
        : doorSafe
          ? `Open for ${doorSeconds}s`
          : `Opens in ${doorSeconds}s`,
    doorMode === "opening" || doorMode === "closing"
  );
}

function setReadyStatuses() {
  Object.values(obstacleStatuses).forEach((status) => {
    status.container.classList.remove("safe", "danger", "warning");
    status.container.classList.add("ready");
    status.state.textContent = "READY";
    status.timing.textContent = "Start to begin";
  });
}

function setTemporaryMessage(message) {
  temporaryMessage = message;
  messageUntil = performance.now() + 2400;
}

function formatTime(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function updateBestTime(milliseconds) {
  try {
    const savedTime = window.localStorage.getItem(bestTimeStorageKey);
    const previousBest = savedTime === null ? null : Number(savedTime);
    if (previousBest === null || !Number.isFinite(previousBest) || previousBest <= 0 || milliseconds < previousBest) {
      window.localStorage.setItem(bestTimeStorageKey, String(milliseconds));
      return milliseconds;
    }
    return previousBest;
  } catch (error) {
    if (error instanceof DOMException) return null;
    throw error;
  }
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
  if (automaticDoorMode(elapsed, doorOpenProgress) !== "open" && spriteCollision(player, doorBox)) return "door";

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
  collisionCount += 1;
  spawnParticles(
    player.x + player.width / 2,
    player.y + player.height / 2,
    16,
    ["#fff2a1", "#ffae46", "#ff5b50"],
    210,
    0.7,
    520,
    "spark"
  );
  player.x = playerStart.x;
  player.y = playerStart.y;
  player.running = false;
  player.movementBlend = 0;
  player.animation = "idle";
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
  if (completed || pendingVictory) return;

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

  const hasMovementInput = dx !== 0 || dy !== 0;
  if (hasMovementInput) {
    const targetAngle = Math.atan2(dy, dx) + Math.PI / 2;
    const angleDifference = ((targetAngle - player.facingAngle + Math.PI * 3) % fullTurn) - Math.PI;
    player.facingAngle += angleDifference * Math.min(1, deltaScale * 0.24);
  }

  const requestedRun = hasMovementInput && (keys.ShiftLeft || keys.ShiftRight);
  const movementSpeed = requestedRun ? player.runSpeed : player.speed;
  const minPlayerX = pathCenterX - pathHalfWidth - player.width / 2;
  const maxPlayerX = pathCenterX + pathHalfWidth - player.width / 2;
  const previousX = player.x;
  const previousY = player.y;
  player.x = Math.max(minPlayerX, Math.min(maxPlayerX, player.x + dx * movementSpeed * deltaScale));
  player.y = Math.max(20, Math.min(canvasHeight - player.height - 18, player.y + dy * movementSpeed * deltaScale));
  const distanceMoved = Math.hypot(player.x - previousX, player.y - previousY);
  const isMoving = distanceMoved > 0.01;
  player.running = requestedRun && isMoving;
  player.movementBlend += ((isMoving ? 1 : 0) - player.movementBlend) * Math.min(1, deltaScale * 0.3);
  if (isMoving) {
    player.gaitPhase += distanceMoved * (player.running ? 0.36 : 0.25);
  }

  const targetAngle = hasMovementInput
    ? Math.atan2(dy, dx) + Math.PI / 2
    : player.facingAngle;
  const remainingTurn = ((targetAngle - player.facingAngle + Math.PI * 3) % fullTurn) - Math.PI;
  if (Math.abs(remainingTurn) > 0.12) {
    player.animation = "turning";
  } else if (isMoving) {
    player.animation = player.running ? "running" : "walking";
  } else {
    player.animation = "idle";
  }

  const obstacle = collidingObstacle();
  if (obstacle) {
    resetAfterCollision(obstacle);
    return;
  }

  const clearOfLaser = player.y + player.height <= laser.y - 7;
  if (clearOfLaser && spriteCollision(player, exitDoor)) {
    pendingVictory = true;
    interactionUntil = performance.now() + 700;
    spawnParticles(
      player.x + player.width / 2,
      player.y + player.height / 2,
      64,
      ["#ffe36e", "#45d38c", "#4aa3ff", "#ff74bd", "#ffffff"],
      300,
      1.7,
      300,
      "confetti"
    );
    player.running = false;
    player.movementBlend = 0;
    player.animation = "interacting";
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

function advancePhaseTransition(now) {
  if (!phaseTransition) return null;

  const transition = phaseTransition;
  const progress = Math.min(1, (now - transition.startedAt) / transition.duration);
  if (progress < 1) return { type: transition.type, progress };

  if (transition.type === "intro") {
    phaseTransition = null;
    startMessage.classList.remove("transition-out", "visible");
    lastFrameTime = now;
    lastStatusSecond = 0;
    updateObstacleStatuses();
    return { type: "intro", progress: 1 };
  }

  if (transition.type === "outro") {
    completionTime.textContent = formatTime(elapsed);
    const bestTime = updateBestTime(elapsed);
    bestTimeLabel.textContent = bestTime === null ? "Unavailable" : formatTime(bestTime);
    collisionCountLabel.textContent = String(collisionCount);
    winMessage.classList.add("visible");
    phaseTransition = { type: "victory", startedAt: now, duration: 700 };
    return { type: "victory", progress: 0 };
  }

  phaseTransition = null;
  return { type: "victory", progress: 1 };
}

function drawPhaseScene(now, transition) {
  const cameraView = getPhaseCamera(transition);
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.fillStyle = "#101820";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.save();
  applyPhaseCamera(ctx, cameraView);
  drawRoom();
  drawPlayer();
  drawCanvasMessage(now);
  ctx.restore();

  if (cameraView.fade > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(2,7,12,${cameraView.fade})`;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    ctx.restore();
  }
}

function gameLoop(now) {
  const delta = Math.min(now - lastFrameTime, 34);
  const deltaScale = delta / (1000 / 60);
  lastFrameTime = now;

  if (started && !paused && !completed && !phaseTransition) {
    const scannerWasClear = isScannerClear(elapsed);
    const cameraWasWatching = isCameraWatching(elapsed);
    const doorWasOpen = isDoorOpen(elapsed);
    const previousDoorMode = automaticDoorMode(elapsed, doorOpenProgress);
    const laserModeBefore = laserMode(elapsed);
    elapsed += delta;

    const scannerIsClear = isScannerClear(elapsed);
    const cameraIsWatching = isCameraWatching(elapsed);
    const doorIsOpen = isDoorOpen(elapsed);
    const currentLaserMode = laserMode(elapsed);
    if (scannerWasClear !== scannerIsClear) {
      spawnParticles(
        scannerPosition(elapsed),
        scanner.y,
        7,
        ["#8cecff", "#d9fbff"],
        100,
        0.5,
        180,
        "spark"
      );
    }
    if (cameraWasWatching !== cameraIsWatching) {
      spawnParticles(
        camera.x,
        camera.y,
        8,
        cameraIsWatching ? ["#ff5964", "#ffd0a1"] : ["#68eaff", "#d9fbff"],
        90,
        0.65,
        100,
        "orb"
      );
    }
    if (doorWasOpen !== doorIsOpen) {
      const doorColors = doorIsOpen
        ? ["#68f0a2", "#d7ffe8", "#72e7ff"]
        : ["#ffb13b", "#fff0a8"];
      spawnParticles(pathCenterX - 84, automaticDoor.y, 9, doorColors, 130, 0.65, 260, "spark");
      spawnParticles(pathCenterX + 84, automaticDoor.y, 9, doorColors, 130, 0.65, 260, "spark");
    }
    if (laserModeBefore !== currentLaserMode) {
      const laserColors = currentLaserMode === "safe"
        ? ["#68f0a2", "#d7ffe8", "#72e7ff"]
        : currentLaserMode === "warning"
          ? ["#ffb13b", "#fff0a8"]
          : ["#ff5964", "#ffd0a1", "#ffe36e"];
      const burstSize = currentLaserMode === "warning" ? 6 : 12;
      spawnParticles(pathCenterX - 80, laser.y, burstSize, laserColors, 175, 0.7, 340, "spark");
      spawnParticles(pathCenterX + 80, laser.y, burstSize, laserColors, 175, 0.7, 340, "spark");
    }

    const doorTarget = isDoorOpen(elapsed) ? 1 : 0;
    doorOpenProgress += (doorTarget - doorOpenProgress) * Math.min(1, delta / 350);
    const currentDoorMode = automaticDoorMode(elapsed, doorOpenProgress);
    const statusSecond = Math.floor(elapsed / 1000);
    if (statusSecond !== lastStatusSecond || previousDoorMode !== currentDoorMode) {
      lastStatusSecond = statusSecond;
      updateObstacleStatuses();
    }
    updatePlayer(deltaScale);
    if (pendingVictory && now >= interactionUntil) {
      pendingVictory = false;
      completed = true;
      phaseTransition = { type: "outro", startedAt: now, duration: 850 };
    }
  }

  const transition = advancePhaseTransition(now);
  updateParticles(delta);
  drawPhaseScene(now, transition);
  drawParticles(transition);
  requestAnimationFrame(gameLoop);
}

function clearKeys() {
  Object.keys(keys).forEach((code) => { keys[code] = false; });
  document.querySelectorAll(".control-button").forEach((button) => button.classList.remove("pressed"));
}

window.addEventListener("blur", clearKeys);

function togglePause() {
  if (!started || completed || pendingVictory || phaseTransition) return;
  paused = !paused;
  pauseButton.textContent = paused ? "Resume" : "Pause";
  pauseButton.setAttribute("aria-pressed", String(paused));
  lastFrameTime = performance.now();
  clearKeys();
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden && started && !paused && !completed && !pendingVictory && !phaseTransition) {
    togglePause();
  }
});

function restartGame() {
  particles.length = 0;
  effectsCtx.clearRect(0, 0, effectsCanvas.width, effectsCanvas.height);
  phaseTransition = null;
  player.x = playerStart.x;
  player.y = playerStart.y;
  player.facingAngle = 0;
  player.gaitPhase = 0;
  player.movementBlend = 0;
  player.running = false;
  player.animation = "idle";
  elapsed = 0;
  doorOpenProgress = 0;
  started = false;
  paused = false;
  completed = false;
  pendingVictory = false;
  collisionCount = 0;
  interactionUntil = 0;
  temporaryMessage = "";
  lastStatusSecond = -1;
  winMessage.classList.remove("visible");
  pauseButton.textContent = "Pause";
  pauseButton.setAttribute("aria-pressed", "false");
  startMessage.classList.add("visible");
  startMessage.classList.remove("transition-out");
  setReadyStatuses();
  clearKeys();
}

function startGame() {
  if (started) return;
  started = true;
  lastFrameTime = performance.now();
  phaseTransition = { type: "intro", startedAt: lastFrameTime, duration: 1400 };
  startMessage.classList.add("transition-out");
  clearKeys();
}

window.addEventListener("keydown", (event) => {
  if (event.code === "KeyP" || event.code === "Escape") {
    event.preventDefault();
    if (!event.repeat) togglePause();
    return;
  }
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
