const landingPage = document.querySelector("#landingPage");
const letterPage = document.querySelector("#letterPage");
const isLetterPage = new URLSearchParams(window.location.search).get("page") === "letter";
landingPage.hidden = isLetterPage;
letterPage.hidden = !isLetterPage;
document.body.classList.toggle("is-letter-page", isLetterPage);

const stage = document.querySelector("#stage");
const reactor = document.querySelector(".reactor");
const openButton = document.querySelector("#openButton");
const closeButton = document.querySelector("#closeButton");
const letter = document.querySelector("#letter");
const memoryReel = document.querySelector("#memoryReel");
const letterMusic = document.querySelector("#letterMusic");
const electricCanvas = document.querySelector("#reactorElectricity");
const reactorLabel = document.querySelector("#reactorLabel");
const electricContext = electricCanvas.getContext("2d");
const reducedMotionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const imageFiles = [
  "ca1b3035-e7f6-4660-8ac3-9715248ed661.jpg",
  "c9d3f497-acb0-4bef-b1cb-c122535755e7.jpg",
  "be4eab93-c5d0-4faa-84fb-f8791c9ef8c5.jpg",
  "ac2cee95-08af-404a-9178-f42be79febd9.jpg",
  "9d74e1c5-e05c-4017-9e3d-627f9cca455a.jpg",
  "910c2715-7323-419c-b5b9-872797d7b9c6.jpg",
  "75c8c894-d53c-439e-bc79-3f37df33f8a9.jpg",
  "6464f640-4a70-4946-9255-bab9f8675c6e.jpg",
  "6458ced5-5773-4dfe-8f25-8396e7f53ad5.jpg",
  "52856852-577d-40de-bced-7d5aafaa6b3d.jpg",
  "45b381c0-6957-4024-852c-7ba50c98549b.jpg",
  "45758c84-feb9-4452-b1cd-91994665a66b.jpg",
  "3218a085-59f3-4f90-8a98-d6fdb84f6896.jpg",
  "12c88096-0685-4700-94ba-2965a84226dd.jpg",
  "084f565c-bd23-46d2-8208-e92e578bad8f.jpg"
];
const photoFrames = [...document.querySelectorAll(".memory-photo")];
let nextImageIndex = 0;
let imageTimers = [];
let electricActive = false;
let electricFrameId = 0;
let lastElectricFrame = 0;
let electricWidth = 0;
let electricHeight = 0;
let electricPaths = [];
let lastPathRefresh = 0;
let pointerOverOpenButton = false;
let openButtonHasFocus = false;
let openingAnimationActive = false;

if (isLetterPage) {
  const ignitionDelay = reducedMotionPreference.matches ? 0 : 1400;
  const startupDuration = reducedMotionPreference.matches ? 50 : 2550;
  window.setTimeout(() => {
    reactor.classList.add("is-powering");
    reactorLabel.textContent = "POWERING UP";
    openButton.setAttribute("aria-label", "Reactor powering up");
    window.setTimeout(() => {
      reactor.classList.remove("is-powering");
      reactor.classList.add("is-powered");
      reactorLabel.textContent = "OPEN\nTHE NOTE";
      openButton.disabled = false;
      openButton.setAttribute("aria-label", "Open the letter");
      updateElectricityState();
    }, startupDuration);
  }, ignitionDelay);
}

function loadNextImage(frame, source) {
  const currentImage = frame.querySelector("img.is-current");
  const nextImage = frame.querySelector("img:not(.is-current)");
  const preload = new Image();
  preload.onload = () => {
    nextImage.src = source;
    nextImage.classList.add("is-current");
    currentImage.classList.remove("is-current");
  };
  preload.onerror = () => console.error(`Unable to load carousel image: ${source}`);
  preload.src = source;
}

function startPhotoGallery() {
  if (imageTimers.length) return;

  photoFrames.forEach((frame, frameIndex) => {
    const currentImage = frame.querySelector("img.is-current");
    if (!currentImage.hasAttribute("src")) {
      const source = imageFiles[nextImageIndex];
      currentImage.onerror = () => console.error(`Unable to load carousel image: ${source}`);
      currentImage.src = source;
      nextImageIndex = (nextImageIndex + 1) % imageFiles.length;
    }

    const advanceFrame = () => {
      loadNextImage(frame, imageFiles[nextImageIndex]);
      nextImageIndex = (nextImageIndex + 1) % imageFiles.length;
    };
    const timer = window.setTimeout(() => {
      advanceFrame();
      imageTimers[frameIndex] = window.setInterval(advanceFrame, 4200);
    }, 2800 + frameIndex * 450);
    imageTimers[frameIndex] = timer;
  });
}

function stopPhotoGallery() {
  imageTimers.forEach((timer) => {
    window.clearTimeout(timer);
    window.clearInterval(timer);
  });
  imageTimers = [];
}

function resizeElectricCanvas() {
  const bounds = electricCanvas.getBoundingClientRect();
  const pixelRatio = window.devicePixelRatio || 1;
  electricWidth = bounds.width;
  electricHeight = bounds.height;
  electricCanvas.width = Math.max(1, Math.round(electricWidth * pixelRatio));
  electricCanvas.height = Math.max(1, Math.round(electricHeight * pixelRatio));
  electricContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function createLightningPath(startX, startY, endX, endY, segmentCount) {
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const distance = Math.hypot(deltaX, deltaY);
  const perpendicularX = -deltaY / distance;
  const perpendicularY = deltaX / distance;
  const points = [[startX, startY]];

  for (let segment = 1; segment < segmentCount; segment += 1) {
    const progress = segment / segmentCount;
    const offset = (Math.random() - .5) * 28 * (1 - progress * .45);
    points.push([
      startX + deltaX * progress + perpendicularX * offset,
      startY + deltaY * progress + perpendicularY * offset
    ]);
  }

  points.push([endX, endY]);
  return points;
}

function drawLightningPath(points) {
  electricContext.beginPath();
  electricContext.moveTo(points[0][0], points[0][1]);
  points.slice(1).forEach(([x, y]) => electricContext.lineTo(x, y));
  electricContext.stroke();
}

function getPointOnLightningPath(points, progress) {
  const lengths = [];
  let totalLength = 0;

  for (let index = 1; index < points.length; index += 1) {
    const distance = Math.hypot(
      points[index][0] - points[index - 1][0],
      points[index][1] - points[index - 1][1]
    );
    lengths.push(distance);
    totalLength += distance;
  }

  let remaining = totalLength * Math.max(0, Math.min(1, progress));
  for (let index = 0; index < lengths.length; index += 1) {
    if (remaining <= lengths[index] || index === lengths.length - 1) {
      const segmentProgress = lengths[index] ? remaining / lengths[index] : 0;
      return [
        points[index][0] + (points[index + 1][0] - points[index][0]) * segmentProgress,
        points[index][1] + (points[index + 1][1] - points[index][1]) * segmentProgress
      ];
    }
    remaining -= lengths[index];
  }

  return points[points.length - 1];
}

function drawEnergyPulse(points, progress) {
  const tailLength = .16;
  electricContext.beginPath();
  for (let step = 0; step <= 5; step += 1) {
    const trailProgress = Math.max(0, progress - tailLength + tailLength * step / 5);
    const [x, y] = getPointOnLightningPath(points, trailProgress);
    if (step === 0) electricContext.moveTo(x, y);
    else electricContext.lineTo(x, y);
  }
  electricContext.stroke();

  const [headX, headY] = getPointOnLightningPath(points, progress);
  electricContext.beginPath();
  electricContext.arc(headX, headY, 2.4, 0, Math.PI * 2);
  electricContext.fill();
}

function refreshElectricPaths(timestamp) {
  const centerX = electricWidth / 2;
  const centerY = electricHeight / 2;
  const paths = [];
  const boltCount = openingAnimationActive
    ? 10 + Math.floor(Math.random() * 5)
    : 5 + Math.floor(Math.random() * 3);

  for (let bolt = 0; bolt < boltCount; bolt += 1) {
    const angle = Math.random() * Math.PI * 2;
    const startRadius = 38 + Math.random() * 8;
    const endRadius = Math.min(electricWidth, electricHeight) * (.34 + Math.random() * .12);
    const startX = centerX + Math.cos(angle) * startRadius;
    const startY = centerY + Math.sin(angle) * startRadius;
    const endAngle = angle + (Math.random() - .5) * .28;
    const endX = centerX + Math.cos(endAngle) * endRadius;
    const endY = centerY + Math.sin(endAngle) * endRadius;
    const path = createLightningPath(startX, startY, endX, endY, 8);
    paths.push({ points: path, phase: Math.random() });

    if (Math.random() > (openingAnimationActive ? .2 : .38)) {
      const branchStart = path[3 + Math.floor(Math.random() * 3)];
      const branchAngle = Math.atan2(branchStart[1] - centerY, branchStart[0] - centerX) + (Math.random() - .5) * 1.4;
      const branchLength = 18 + Math.random() * 35;
      paths.push({
        points: createLightningPath(
          branchStart[0],
          branchStart[1],
          branchStart[0] + Math.cos(branchAngle) * branchLength,
          branchStart[1] + Math.sin(branchAngle) * branchLength,
          4
        ),
        phase: Math.random()
      });
    }
  }

  electricPaths = paths;
  lastPathRefresh = timestamp;
}

function drawElectricity(timestamp) {
  if (!electricContext || electricWidth === 0 || electricHeight === 0) return;

  electricContext.clearRect(0, 0, electricWidth, electricHeight);
  const centerX = electricWidth / 2;
  const centerY = electricHeight / 2;
  const pathRefreshInterval = openingAnimationActive ? 460 : 780;
  if (!electricPaths.length || timestamp - lastPathRefresh >= pathRefreshInterval) {
    refreshElectricPaths(timestamp);
  }

  electricContext.save();
  electricContext.globalCompositeOperation = "lighter";
  electricContext.globalAlpha = .72 + Math.random() * .28;
  electricContext.lineCap = "round";
  electricContext.lineJoin = "round";
  electricContext.shadowColor = "#48bdff";
  electricContext.shadowBlur = 18;
  electricContext.strokeStyle = "rgba(45, 170, 255, .95)";
  electricContext.lineWidth = 3;
  electricPaths.forEach(({ points }) => drawLightningPath(points));
  electricContext.shadowBlur = 7;
  electricContext.strokeStyle = "rgba(231, 250, 255, .98)";
  electricContext.lineWidth = 1;
  electricPaths.forEach(({ points }) => drawLightningPath(points));

  electricContext.globalAlpha = 1;
  electricContext.shadowBlur = 16;
  electricContext.shadowColor = "#e9faff";
  electricContext.strokeStyle = "rgba(239, 251, 255, .98)";
  electricContext.fillStyle = "#fff";
  electricContext.lineWidth = 2.3;
  electricPaths.forEach(({ points, phase }) => {
    const speed = openingAnimationActive ? .0012 : .00075;
    const progress = (timestamp * speed + phase) % 1;
    drawEnergyPulse(points, progress);
  });

  const particleCount = openingAnimationActive ? 16 : 9;
  const particleOrbit = Math.min(electricWidth, electricHeight) * .34;
  for (let particle = 0; particle < particleCount; particle += 1) {
    const angle = timestamp * .00055 + particle * (Math.PI * 2 / particleCount);
    const orbitVariation = Math.sin(timestamp * .003 + particle) * 5;
    const x = centerX + Math.cos(angle) * (particleOrbit + orbitVariation);
    const y = centerY + Math.sin(angle) * (particleOrbit + orbitVariation);
    electricContext.beginPath();
    electricContext.arc(x, y, particle % 3 === 0 ? 2 : 1.25, 0, Math.PI * 2);
    electricContext.fillStyle = "#dff7ff";
    electricContext.shadowColor = "#48bdff";
    electricContext.shadowBlur = 12;
    electricContext.globalAlpha = .45 + Math.random() * .55;
    electricContext.fill();
  }

  electricContext.restore();
}

function renderElectricity(timestamp) {
  electricFrameId = 0;
  if (!electricActive) return;

  if (timestamp - lastElectricFrame >= 35 || lastElectricFrame === 0) {
    drawElectricity(timestamp);
    lastElectricFrame = timestamp;
  }

  if (!reducedMotionPreference.matches) {
    electricFrameId = window.requestAnimationFrame(renderElectricity);
  }
}

function setElectricityActive(isActive) {
  electricActive = isActive;
  reactor.classList.toggle("is-charged", isActive);
  if (!electricContext) {
    console.error("Canvas 2D is unavailable; reactor electricity effect cannot run.");
    return;
  }

  if (isActive) {
    resizeElectricCanvas();
    if (!electricFrameId) electricFrameId = window.requestAnimationFrame(renderElectricity);
  } else {
    if (electricFrameId) window.cancelAnimationFrame(electricFrameId);
    electricFrameId = 0;
    lastElectricFrame = 0;
    electricPaths = [];
    lastPathRefresh = 0;
    electricContext.clearRect(0, 0, electricWidth, electricHeight);
  }
}

function updateElectricityState() {
  const reactorIsReady = reactor.classList.contains("is-powered");
  setElectricityActive(
    (reactorIsReady && (pointerOverOpenButton || openButtonHasFocus)) || openingAnimationActive
  );
}

openButton.addEventListener("pointerenter", () => {
  pointerOverOpenButton = true;
  updateElectricityState();
});

openButton.addEventListener("pointerleave", () => {
  pointerOverOpenButton = false;
  updateElectricityState();
});

openButton.addEventListener("focus", () => {
  openButtonHasFocus = true;
  updateElectricityState();
});

openButton.addEventListener("blur", () => {
  openButtonHasFocus = false;
  updateElectricityState();
});

window.addEventListener("resize", () => {
  if (!electricActive || !electricContext) return;
  resizeElectricCanvas();
  if (electricFrameId) window.cancelAnimationFrame(electricFrameId);
  electricFrameId = window.requestAnimationFrame(renderElectricity);
});

function setOpen(isOpen) {
  stage.classList.toggle("is-open", isOpen);
  letter.setAttribute("aria-hidden", String(!isOpen));
  openButton.hidden = isOpen;
  closeButton.hidden = !isOpen;
  memoryReel.classList.toggle("is-visible", isOpen);
  memoryReel.setAttribute("aria-hidden", String(!isOpen));
  if (isOpen) {
    startPhotoGallery();
  } else {
    stopPhotoGallery();
    letterMusic.pause();
    letterMusic.currentTime = 0;
  }
}

openButton.addEventListener("click", () => {
  letterMusic.play().catch((error) => console.error("Unable to play the letter music.", error));
  openingAnimationActive = true;
  openButton.classList.add("is-activating");
  openButton.disabled = true;
  updateElectricityState();
  const activationDelay = reducedMotionPreference.matches ? 0 : 420;
  window.setTimeout(() => {
    openingAnimationActive = false;
    pointerOverOpenButton = false;
    openButtonHasFocus = false;
    openButton.classList.remove("is-activating");
    openButton.disabled = false;
    updateElectricityState();
    setOpen(true);
  }, activationDelay);
});

closeButton.addEventListener("click", () => {
  setOpen(false);
  openButton.focus();
});
