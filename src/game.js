import { LEVELS } from "./levels.js";
import { Renderer } from "./renderer.js";
import { SoundManager } from "./audio.js";

class MonsoonPeriscopeGame {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.renderer = new Renderer(this.canvas);
    this.sound = new SoundManager();

    // HUD elements
    this.hud = document.getElementById("hud");
    this.hudLevel = document.getElementById("hud-level");
    this.hudZone = document.getElementById("hud-zone");
    this.hudTargets = document.getElementById("hud-targets");
    this.hudScore = document.getElementById("hud-score");
    this.hudStars = document.getElementById("hud-stars");
    this.hudCleared = document.getElementById("hud-cleared");
    this.hudTime = document.getElementById("hud-time");
    this.hudWaterPill = document.getElementById("hud-water-pill");
    this.hudWater = document.getElementById("hud-water");
    this.hudPauseBtn = document.getElementById("hud-pause-btn");
    this.hudRestartBtn = document.getElementById("hud-restart-btn");

    // Overlays & Menu Buttons
    this.startScreen = document.getElementById("start-screen");
    this.playBtn = document.getElementById("play-btn");
    this.levelsBtn = document.getElementById("levels-btn");
    this.instructionsBtn = document.getElementById("instructions-btn");
    this.soundBtn = document.getElementById("sound-btn");
    this.soundState = document.getElementById("sound-state");
    this.musicBtn = document.getElementById("music-btn");
    this.musicState = document.getElementById("music-state");

    this.levelsScreen = document.getElementById("levels-screen");
    this.levelGrid = document.getElementById("level-grid");
    this.levelsBackBtn = document.getElementById("levels-back-btn");

    this.instructionsScreen = document.getElementById("instructions-screen");
    this.instructionsBackBtn = document.getElementById("instructions-back-btn");
    this.instructionsStartBtn = document.getElementById("instructions-start-btn");

    this.pauseScreen = document.getElementById("pause-screen");
    this.pauseResumeBtn = document.getElementById("pause-resume-btn");
    this.pauseRestartBtn = document.getElementById("pause-restart-btn");
    this.pauseMenuBtn = document.getElementById("pause-menu-btn");

    this.statusScreen = document.getElementById("status-screen");
    this.statusEyebrow = document.getElementById("status-eyebrow");
    this.statusTitle = document.getElementById("status-title");
    this.statusMessage = document.getElementById("status-message");
    this.statusBtn = document.getElementById("status-btn");
    this.statusReplayBtn = document.getElementById("status-replay-btn");
    this.statusMenuBtn = document.getElementById("status-menu-btn");
    this.statScore = document.getElementById("stat-score");
    this.statObjectives = document.getElementById("stat-objectives");
    this.statStars = document.getElementById("stat-stars");

    const savedProgress = this.loadProgress();
    this.state = {
      mode: "menu", // menu | playing | levelComplete | gameOver | victory
      levelIndex: 0,
      unlockedLevel: savedProgress.unlockedLevel,
      levelStars: savedProgress.levelStars,
      score: 0,
      corridorBonusAwarded: false,
      timeLeft: LEVELS[0].timeLimit,
      time: 0,
      pointer: { x: 0.5, y: 0.6 },
      targets: [],
      sluiceNodes: [{ x: 0.08, y: 0.52 }],
      prisms: [],
      sentries: [],
      beamPoints: [],
      corridorAligned: false,
      waterLevel: 0.08,
      actionCount: 0,
      gravityDir: 0, // 0: Down, 1: Left, 2: Up, 3: Right
      gravityAngle: 0,
      gravityFlash: 0,
      alertFlash: 0,
      sentryCooldown: 0,
    };

    this.lastFrame = performance.now();
    this.buildLevelGrid();
    this.bindEvents();
    this.resize();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem("monsoonPeriscopeProgress");
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(0, Math.min(LEVELS.length - 1, parsed.unlockedLevel || 0)),
          levelStars: parsed.levelStars || {},
        };
      }
      const legacy = Number.parseInt(localStorage.getItem("monsoonPeriscopeUnlocked") || "0", 10);
      return {
        unlockedLevel: Number.isFinite(legacy) ? Math.max(0, Math.min(LEVELS.length - 1, legacy)) : 0,
        levelStars: {},
      };
    } catch {
      return { unlockedLevel: 0, levelStars: {} };
    }
  }

  saveProgress() {
    try {
      localStorage.setItem(
        "monsoonPeriscopeProgress",
        JSON.stringify({
          unlockedLevel: this.state.unlockedLevel,
          levelStars: this.state.levelStars,
        })
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  buildLevelGrid() {
    this.levelGrid.innerHTML = "";
    LEVELS.forEach((level, index) => {
      const isUnlocked = index <= this.state.unlockedLevel;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `level-tile${isUnlocked ? "" : " locked"}`;
      btn.disabled = !isUnlocked;
      btn.innerHTML = `
        <span class="level-tile-num">Level ${level.id}</span>
        <span class="level-tile-name">${level.name}</span>
        <span class="level-tile-meta">
          <span class="level-difficulty">${level.difficulty}</span>
          <span class="level-status">${isUnlocked ? "Unlocked" : "🔒 Locked"}</span>
        </span>
      `;
      if (isUnlocked) {
        btn.addEventListener("click", () => {
          this.sound.playClick();
          this.startGame(index);
        });
      }
      this.levelGrid.appendChild(btn);
    });
  }

  showScreen(screen) {
    this.startScreen.classList.add("hidden");
    this.levelsScreen.classList.add("hidden");
    this.instructionsScreen.classList.add("hidden");
    this.pauseScreen.classList.add("hidden");
    this.statusScreen.classList.add("hidden");
    if (screen) {
      screen.classList.remove("hidden");
    }
  }

  bindEvents() {
    window.addEventListener("resize", () => this.resize());

    this.playBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.startGame(0);
    });

    this.levelsBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.showScreen(this.levelsScreen);
    });

    this.levelsBackBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.showScreen(this.startScreen);
    });

    this.instructionsBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.showScreen(this.instructionsScreen);
    });

    this.instructionsBackBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.showScreen(this.startScreen);
    });

    this.instructionsStartBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.startGame(0);
    });

    this.soundBtn.addEventListener("click", () => {
      const enabled = this.sound.toggle();
      this.soundState.textContent = enabled ? "On" : "Off";
      this.soundState.classList.toggle("off", !enabled);
      this.soundBtn.setAttribute("aria-pressed", String(enabled));
    });

    this.musicBtn.addEventListener("click", () => {
      const enabled = this.sound.toggleMusic();
      this.musicState.textContent = enabled ? "On" : "Off";
      this.musicState.classList.toggle("off", !enabled);
      this.musicBtn.setAttribute("aria-pressed", String(enabled));
    });

    this.statusBtn.addEventListener("click", () => {
      this.sound.playClick();
      if (this.state.mode === "levelComplete") {
        this.loadLevel(this.state.levelIndex + 1);
      } else {
        this.startGame(0);
      }
    });

    this.statusReplayBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.showScreen(null);
      this.loadLevel(this.state.levelIndex);
    });

    this.statusMenuBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.state.mode = "menu";
      this.hud.classList.add("hidden");
      this.showScreen(this.startScreen);
    });

    const updatePointer = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      this.state.pointer.x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      this.state.pointer.y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    };

    this.canvas.addEventListener("mousemove", (e) => updatePointer(e.clientX, e.clientY));
    this.canvas.addEventListener("touchmove", (e) => {
      if (e.touches.length > 0) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    this.hudPauseBtn.addEventListener("click", () => {
      if (this.state.mode === "playing") {
        this.sound.playClick();
        this.state.mode = "paused";
        this.showScreen(this.pauseScreen);
      }
    });

    this.pauseResumeBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.showScreen(null);
      this.state.mode = "playing";
    });

    this.pauseRestartBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.showScreen(null);
      this.loadLevel(this.state.levelIndex);
    });

    this.pauseMenuBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.state.mode = "menu";
      this.hud.classList.add("hidden");
      this.showScreen(this.startScreen);
    });

    this.hudRestartBtn.addEventListener("click", () => {
      this.sound.playClick();
      this.loadLevel(this.state.levelIndex);
    });

    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === "Escape" || e.key.toLowerCase() === "p") {
        if (this.state.mode === "playing") {
          this.sound.playClick();
          this.state.mode = "paused";
          this.showScreen(this.pauseScreen);
          return;
        } else if (this.state.mode === "paused") {
          this.sound.playClick();
          this.showScreen(null);
          this.state.mode = "playing";
          return;
        }
      }
      if (this.state.mode !== "playing") return;
      const key = e.key.toLowerCase();
      if (key === "q" || key === "arrowleft") {
        this.rotateSelectedPrism(-Math.PI / 2);
      } else if (key === "e" || key === "arrowright") {
        this.rotateSelectedPrism(Math.PI / 2);
      } else if (key === "tab") {
        e.preventDefault();
        this.cycleSelectedPrism();
      } else if (key === " " || key === "enter") {
        this.checkTargetHit();
      } else if (key >= "1" && key <= "5") {
        const idx = Number.parseInt(key, 10) - 1;
        if (idx < this.state.prisms.length) {
          this.state.prisms.forEach((p, i) => { p.selected = i === idx; });
          this.sound.playClick();
        }
      } else if (key === "w" || key === "s" || key === "a" || key === "d") {
        const step = 0.04;
        let dx = key === "d" ? step : key === "a" ? -step : 0;
        let dy = key === "s" ? step : key === "w" ? -step : 0;
        // Rotate movement vector by gravityDir (90° CW per step)
        for (let i = 0; i < this.state.gravityDir; i++) {
          const nextDx = -dy;
          const nextDy = dx;
          dx = nextDx;
          dy = nextDy;
        }
        this.state.pointer.x = Math.max(0.05, Math.min(0.95, this.state.pointer.x + dx));
        this.state.pointer.y = Math.max(0.45, Math.min(0.95, this.state.pointer.y + dy));
      }
    });

    this.canvas.addEventListener("click", (e) => {
      if (this.state.mode !== "playing" || e.target !== this.canvas) return;
      updatePointer(e.clientX, e.clientY);
      if (!this.tryRotatePrismAtPointer()) {
        this.checkTargetHit();
      }
    });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
  }

  startGame(levelIndex = 0) {
    this.state.score = 0;
    this.showScreen(null);
    this.hud.classList.remove("hidden");
    this.loadLevel(levelIndex);
  }

  loadLevel(index) {
    const level = LEVELS[index];
    this.state.levelIndex = index;
    this.state.timeLeft = level.timeLimit;
    this.state.mode = "playing";
    this.statusBtn.classList.remove("hidden");
    this.statusScreen.classList.add("hidden");

    // Spawn targets across the terraced paddy area (y: 0.49 to 0.90)
    this.state.targets = Array.from({ length: level.targets }, () => ({
      x: 0.14 + Math.random() * 0.76,
      y: 0.49 + Math.random() * 0.41,
      radius: level.targetRadius,
      phase: Math.random() * Math.PI * 2,
      found: false,
    }));

    // Terrace-sluice nodes from level config
    this.state.sluiceNodes = level.sluiceNodes.map((n) => ({ ...n }));

    // Spawn prism stalks from level config
    this.state.prisms = level.prisms.map((p, idx) => ({
      x: p.x,
      y: p.y,
      angle: p.angle,
      targetAngle: p.angle,
      isRotating: false,
      selected: idx === 0,
    }));

    // Spawn patrolling sentries along predefined paddy bund patrol paths
    const patrolPaths = [
      [{ x: 0.22, y: 0.56 }, { x: 0.44, y: 0.56 }, { x: 0.44, y: 0.68 }, { x: 0.22, y: 0.68 }],
      [{ x: 0.56, y: 0.62 }, { x: 0.80, y: 0.62 }, { x: 0.80, y: 0.78 }, { x: 0.56, y: 0.78 }],
      [{ x: 0.30, y: 0.76 }, { x: 0.72, y: 0.76 }],
      [{ x: 0.18, y: 0.84 }, { x: 0.52, y: 0.84 }, { x: 0.52, y: 0.72 }],
    ];
    const sentryCount = Math.min(patrolPaths.length, level.sentryCount);
    this.state.sentries = Array.from({ length: sentryCount }, (_, i) => {
      const path = patrolPaths[i];
      return {
        path,
        segmentIndex: 0,
        progress: 0,
        x: path[0].x,
        y: path[0].y,
        speed: 0.14 + index * 0.025,
        radius: 0.038,
        warningRadius: 0.11,
        warning: false,
      };
    });

    this.state.waterLevel = 0.08;
    this.state.corridorBonusAwarded = false;
    this.state.actionCount = 0;
    this.state.gravityDir = 0;
    this.state.gravityAngle = 0;
    this.state.gravityFlash = 0;
    this.state.alertFlash = 0;
    this.state.sentryCooldown = 0;
    this.updateBeam();
    this.updateHUD();
  }

  registerPlayerAction() {
    this.state.actionCount += 1;
    if (this.state.actionCount % 5 === 0) {
      this.state.gravityDir = (this.state.gravityDir + 1) % 4;
      this.state.gravityFlash = 1.4;
      this.sound.playLevelComplete();
    }
  }

  tryRotatePrismAtPointer() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const px = this.state.pointer.x * w;
    const py = this.state.pointer.y * h;

    for (const prism of this.state.prisms) {
      const dist = Math.hypot(px - prism.x * w, py - prism.y * h);
      if (dist <= 28) {
        this.state.prisms.forEach((p) => { p.selected = false; });
        prism.selected = true;
        if (!prism.isRotating) {
          prism.targetAngle += Math.PI / 2;
          prism.isRotating = true;
          this.state.score += 25;
          this.sound.playClick();
          this.registerPlayerAction();
          this.updateHUD();
        }
        return true;
      }
    }
    return false;
  }

  rotateSelectedPrism(delta) {
    const selected = this.state.prisms.find((p) => p.selected) || this.state.prisms[0];
    if (!selected || selected.isRotating) return;
    selected.targetAngle += delta;
    selected.isRotating = true;
    this.state.score += 25;
    this.sound.playClick();
    this.registerPlayerAction();
    this.updateHUD();
  }

  cycleSelectedPrism() {
    const idx = this.state.prisms.findIndex((p) => p.selected);
    if (idx === -1) return;
    this.state.prisms[idx].selected = false;
    this.state.prisms[(idx + 1) % this.state.prisms.length].selected = true;
    this.sound.playClick();
  }

  updateBeam() {
    const points = [{ x: 0.08, y: 0.52 }];
    let cur = points[0];
    this.state.prisms.forEach((prism) => {
      points.push({ x: prism.x, y: prism.y });
      cur = prism;
    });
    const last = this.state.prisms[this.state.prisms.length - 1];
    let aligned = false;
    if (last) {
      const endX = Math.max(0.05, Math.min(0.95, cur.x + Math.cos(last.angle) * 0.25));
      const endY = Math.max(0.45, Math.min(0.95, cur.y + Math.sin(last.angle) * 0.25));
      points.push({ x: endX, y: endY });

      aligned = this.state.targets.some(
        (t) => !t.found && Math.hypot(t.x - endX, t.y - endY) < 0.16
      );
    }
    this.state.beamPoints = points;
    this.state.corridorAligned = aligned;
    if (aligned && !this.state.corridorBonusAwarded) {
      this.state.corridorBonusAwarded = true;
      this.state.score += 150;
      this.updateHUD();
    }
  }

  checkTargetHit() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const px = this.state.pointer.x * w;
    const py = this.state.pointer.y * h;

    for (const target of this.state.targets) {
      if (target.found) continue;
      const tx = target.x * w;
      const ty = target.y * h;
      const dist = Math.hypot(px - tx, py - ty);
      if (dist <= target.radius * 1.65) {
        target.found = true;
        this.sound.playScan();
        this.registerPlayerAction();
        this.state.score += 100 + Math.ceil(this.state.timeLeft) * 2;
        this.updateHUD();

        if (this.state.targets.every((t) => t.found)) {
          this.sound.playLevelComplete();
          this.handleLevelComplete();
        }
        break;
      }
    }
  }

  handleLevelComplete() {
    const level = LEVELS[this.state.levelIndex];
    const ratio = this.state.timeLeft / level.timeLimit;
    const earnedStars = ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
    this.state.score += 200 + Math.ceil(this.state.timeLeft) * 5;

    const prevStars = this.state.levelStars[level.id] || 0;
    this.state.levelStars[level.id] = Math.max(prevStars, earnedStars);

    const isLast = this.state.levelIndex >= LEVELS.length - 1;
    if (!isLast && this.state.levelIndex + 1 > this.state.unlockedLevel) {
      this.state.unlockedLevel = this.state.levelIndex + 1;
    }
    this.saveProgress();
    this.buildLevelGrid();
    this.updateHUD();
    this.state.mode = isLast ? "victory" : "levelComplete";

    const starText = "★".repeat(earnedStars) + "☆".repeat(3 - earnedStars);
    const foundCount = this.state.targets.filter((t) => t.found).length;
    this.statusEyebrow.textContent = isLast ? "Victory • All 9 Levels Complete" : `Level ${level.id} Completed`;
    this.statusTitle.textContent = isLast ? "Master of the Monsoon" : `${level.name} Cleared`;
    this.statusMessage.textContent = isLast
      ? "You conquered every monsoon terrace and guided the periscope safely to the crown."
      : `${level.objective} Level ${level.id + 1} is now unlocked!`;
    this.statScore.textContent = `${this.state.score}`;
    this.statObjectives.textContent = `${foundCount} / ${level.targets}`;
    this.statStars.textContent = starText;
    this.statusBtn.textContent = isLast ? "Play Again" : "Continue";
    this.statusReplayBtn.classList.remove("hidden");
    this.statusScreen.classList.remove("hidden");
  }

  handleGameOver(
    title = "Mist Rolled In",
    message = `Time ran out on ${LEVELS[this.state.levelIndex].name}.`
  ) {
    const level = LEVELS[this.state.levelIndex];
    const foundCount = this.state.targets.filter((t) => t.found).length;
    this.state.mode = "gameOver";
    this.statusEyebrow.textContent = `Game Over • Level ${level.id}`;
    this.statusTitle.textContent = title;
    this.statusMessage.textContent = message;
    this.statScore.textContent = `${this.state.score}`;
    this.statObjectives.textContent = `${foundCount} / ${level.targets}`;
    this.statStars.textContent = "☆☆☆";
    this.statusBtn.textContent = "Continue";
    this.statusBtn.classList.add("hidden");
    this.statusReplayBtn.classList.remove("hidden");
    this.statusScreen.classList.remove("hidden");
  }

  updateHUD() {
    const level = LEVELS[this.state.levelIndex];
    const foundCount = this.state.targets.filter((t) => t.found).length;
    this.hudLevel.textContent = `${level.id} / ${LEVELS.length}`;
    this.hudZone.textContent = level.name;
    this.hudTargets.textContent = `${foundCount} / ${level.targets}`;
    this.hudScore.textContent = `${this.state.score}`;
    const totalStars = Object.values(this.state.levelStars).reduce((sum, s) => sum + s, 0);
    const clearedCount = Object.keys(this.state.levelStars).length;
    this.hudStars.textContent = `${totalStars} ★`;
    this.hudCleared.textContent = `${clearedCount} / ${LEVELS.length}`;
    this.hudTime.textContent = `${Math.max(0, Math.ceil(this.state.timeLeft))}s`;
    const waterPct = Math.min(100, Math.round(this.state.waterLevel * 100));
    this.hudWater.textContent = `${waterPct}%`;
    this.hudWaterPill.classList.toggle("water-warning", this.state.waterLevel >= 0.72);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (this.state.mode !== "paused") {
      this.state.time += dt;
    }

    if (this.state.mode === "playing") {
      this.state.timeLeft -= dt;
      this.state.alertFlash = Math.max(0, this.state.alertFlash - dt);
      this.state.gravityFlash = Math.max(0, this.state.gravityFlash - dt);
      this.state.sentryCooldown = Math.max(0, this.state.sentryCooldown - dt);

      // Smoothly animate gravity angle
      const targetGravAngle = this.state.gravityDir * (Math.PI / 2);
      this.state.gravityAngle += (targetGravAngle - this.state.gravityAngle) * Math.min(1, dt * 8);

      // Smoothly animate 90-degree prism rotations
      let beamNeedsUpdate = false;
      this.state.prisms.forEach((prism) => {
        if (prism.isRotating) {
          const diff = prism.targetAngle - prism.angle;
          if (Math.abs(diff) <= 0.02) {
            prism.angle = prism.targetAngle;
            prism.isRotating = false;
          } else {
            prism.angle += diff * Math.min(1, dt * 14);
          }
          beamNeedsUpdate = true;
        }
      });
      if (beamNeedsUpdate) {
        this.updateBeam();
      }

      // Update patrolling sentries along predefined paths & check collision
      for (const sentry of this.state.sentries) {
        const from = sentry.path[sentry.segmentIndex];
        const nextIndex = (sentry.segmentIndex + 1) % sentry.path.length;
        const to = sentry.path[nextIndex];
        const segLen = Math.max(0.001, Math.hypot(to.x - from.x, to.y - from.y));

        sentry.progress += (sentry.speed * dt) / segLen;
        if (sentry.progress >= 1) {
          sentry.progress = 0;
          sentry.segmentIndex = nextIndex;
        }
        const curFrom = sentry.path[sentry.segmentIndex];
        const curTo = sentry.path[(sentry.segmentIndex + 1) % sentry.path.length];
        sentry.x = curFrom.x + (curTo.x - curFrom.x) * sentry.progress;
        sentry.y = curFrom.y + (curTo.y - curFrom.y) * sentry.progress;

        const dist = Math.hypot(this.state.pointer.x - sentry.x, this.state.pointer.y - sentry.y);
        sentry.warning = dist < sentry.warningRadius;
        if (sentry.warning) {
          this.state.alertFlash = 0.2;
        }
        if (dist < sentry.radius) {
          this.state.alertFlash = 0.6;
          this.sound.playSentryAlert();
          this.handleGameOver(
            "Spotted by Sentry",
            `A patrolling sentry caught your periscope on ${LEVELS[this.state.levelIndex].name}. Final Score: ${this.state.score}.`
          );
          break;
        }
      }

      // Gradually raise monsoon runoff water level based on level config
      const waterSpeed = LEVELS[this.state.levelIndex].waterSpeed || 0.015;
      this.state.waterLevel = Math.min(1, this.state.waterLevel + dt * waterSpeed);
      const depth = this.state.waterLevel * 0.52;
      const flooded =
        (this.state.gravityDir === 0 && this.state.pointer.y >= 1 - depth) ||
        (this.state.gravityDir === 1 && this.state.pointer.x <= depth) ||
        (this.state.gravityDir === 2 && this.state.pointer.y <= depth) ||
        (this.state.gravityDir === 3 && this.state.pointer.x >= 1 - depth);

      if (flooded) {
        this.state.alertFlash = 0.6;
        this.sound.playWaterOverflow();
        this.handleGameOver(
          "Flooded by Runoff",
          `Rising monsoon water reached your periscope on ${LEVELS[this.state.levelIndex].name}. Final Score: ${this.state.score}.`
        );
      }

      if (this.state.timeLeft <= 0) {
        this.state.timeLeft = 0;
        this.updateHUD();
        this.handleGameOver();
      } else {
        this.updateHUD();
      }
    }

    this.renderer.render({
      time: this.state.time,
      level: LEVELS[this.state.levelIndex],
      pointer: this.state.pointer,
      targets: this.state.targets,
      sluiceNodes: this.state.sluiceNodes,
      prisms: this.state.prisms,
      sentries: this.state.sentries,
      beamPoints: this.state.beamPoints,
      corridorAligned: this.state.corridorAligned,
      waterLevel: this.state.waterLevel,
      gravityDir: this.state.gravityDir,
      gravityAngle: this.state.gravityAngle,
      gravityFlash: this.state.gravityFlash,
      alertFlash: this.state.alertFlash,
      isPlaying: this.state.mode === "playing" || this.state.mode === "paused",
    });

    requestAnimationFrame((ts) => this.loop(ts));
  }
}

new MonsoonPeriscopeGame();
