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
    this.hudTime = document.getElementById("hud-time");

    // Overlays & Menu Buttons
    this.startScreen = document.getElementById("start-screen");
    this.playBtn = document.getElementById("play-btn");
    this.levelsBtn = document.getElementById("levels-btn");
    this.instructionsBtn = document.getElementById("instructions-btn");
    this.soundBtn = document.getElementById("sound-btn");
    this.soundState = document.getElementById("sound-state");

    this.levelsScreen = document.getElementById("levels-screen");
    this.levelGrid = document.getElementById("level-grid");
    this.levelsBackBtn = document.getElementById("levels-back-btn");

    this.instructionsScreen = document.getElementById("instructions-screen");
    this.instructionsBackBtn = document.getElementById("instructions-back-btn");
    this.instructionsStartBtn = document.getElementById("instructions-start-btn");

    this.statusScreen = document.getElementById("status-screen");
    this.statusEyebrow = document.getElementById("status-eyebrow");
    this.statusTitle = document.getElementById("status-title");
    this.statusMessage = document.getElementById("status-message");
    this.statusBtn = document.getElementById("status-btn");
    this.statusMenuBtn = document.getElementById("status-menu-btn");

    this.state = {
      mode: "menu", // menu | playing | levelComplete | gameOver | victory
      levelIndex: 0,
      unlockedLevel: this.loadUnlockedLevel(),
      score: 0,
      timeLeft: LEVELS[0].timeLimit,
      time: 0,
      pointer: { x: 0.5, y: 0.6 },
      targets: [],
    };

    this.lastFrame = performance.now();
    this.buildLevelGrid();
    this.bindEvents();
    this.resize();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  loadUnlockedLevel() {
    try {
      const saved = Number.parseInt(localStorage.getItem("monsoonPeriscopeUnlocked") || "0", 10);
      return Number.isFinite(saved) ? Math.max(0, Math.min(LEVELS.length - 1, saved)) : 0;
    } catch {
      return 0;
    }
  }

  saveUnlockedLevel(index) {
    try {
      localStorage.setItem("monsoonPeriscopeUnlocked", String(index));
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

    this.statusBtn.addEventListener("click", () => {
      this.sound.playClick();
      if (this.state.mode === "levelComplete") {
        this.loadLevel(this.state.levelIndex + 1);
      } else {
        this.startGame(0);
      }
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

    this.canvas.addEventListener("click", (e) => {
      if (this.state.mode !== "playing") return;
      updatePointer(e.clientX, e.clientY);
      this.checkTargetHit();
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
    this.statusScreen.classList.add("hidden");

    // Spawn targets across the terraced paddy area (y: 0.49 to 0.90)
    this.state.targets = Array.from({ length: level.targets }, () => ({
      x: 0.1 + Math.random() * 0.8,
      y: 0.49 + Math.random() * 0.41,
      radius: level.targetRadius,
      phase: Math.random() * Math.PI * 2,
      found: false,
    }));

    this.updateHUD();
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
    const isLast = this.state.levelIndex >= LEVELS.length - 1;
    if (!isLast && this.state.levelIndex + 1 > this.state.unlockedLevel) {
      this.state.unlockedLevel = this.state.levelIndex + 1;
      this.saveUnlockedLevel(this.state.unlockedLevel);
      this.buildLevelGrid();
    }
    this.state.mode = isLast ? "victory" : "levelComplete";

    this.statusEyebrow.textContent = isLast ? "All 9 Levels Complete" : `Level ${this.state.levelIndex + 1} Complete`;
    this.statusTitle.textContent = isLast ? "Master of the Monsoon" : `${LEVELS[this.state.levelIndex].name} Cleared`;
    this.statusMessage.textContent = isLast
      ? `You spotted every marker across all 9 terraces. Final Score: ${this.state.score}.`
      : `Current Score: ${this.state.score}. Prepare for ${LEVELS[this.state.levelIndex + 1].name}.`;
    this.statusBtn.textContent = isLast ? "Play Again" : "Next Level";
    this.statusScreen.classList.remove("hidden");
  }

  handleGameOver() {
    this.state.mode = "gameOver";
    this.statusEyebrow.textContent = "Visibility Lost";
    this.statusTitle.textContent = "Mist Rolled In";
    this.statusMessage.textContent = `Time ran out on ${LEVELS[this.state.levelIndex].name}. Final Score: ${this.state.score}.`;
    this.statusBtn.textContent = "Retry Game";
    this.statusScreen.classList.remove("hidden");
  }

  updateHUD() {
    const level = LEVELS[this.state.levelIndex];
    const foundCount = this.state.targets.filter((t) => t.found).length;
    this.hudLevel.textContent = `${level.id} / ${LEVELS.length}`;
    this.hudZone.textContent = level.name;
    this.hudTargets.textContent = `${foundCount} / ${level.targets}`;
    this.hudScore.textContent = `${this.state.score}`;
    this.hudTime.textContent = `${Math.max(0, Math.ceil(this.state.timeLeft))}s`;
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.state.time += dt;

    if (this.state.mode === "playing") {
      this.state.timeLeft -= dt;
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
      isPlaying: this.state.mode === "playing",
    });

    requestAnimationFrame((ts) => this.loop(ts));
  }
}

new MonsoonPeriscopeGame();
