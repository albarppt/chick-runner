(function (global) {
  "use strict";

  const CONFIG = {
    width: 800,
    height: 260,
    groundY: 215,
    chickX: 64,
    standW: 44,
    standH: 46,
    duckW: 52,
    duckH: 28,
    gravity: 0.65,
    fastFallGravity: 1.85,
    jumpVelocity: -12.6,
    baseSpeed: 6,
    maxSpeed: 13,
    acceleration: 0.001,
    nightInterval: 500,
    flyingMinScore: 250,
    hiStorageKey: "anak_ayam_hi_score",
  };

  function createGameState(hiScore = 0) {
    return {
      status: "idle", // "idle" | "running" | "gameover"
      speed: CONFIG.baseSpeed,
      distance: 0,
      score: 0,
      hiScore,
      frame: 0,
      isNight: false,
      milestoneFlashTimer: 0,
      lastMilestone: 0,
      chick: {
        x: CONFIG.chickX,
        y: CONFIG.groundY - CONFIG.standH,
        vy: 0,
        isJumping: false,
        isDucking: false,
        wingPhase: 0,
      },
      obstacles: [],
      spawnTimer: 45,
      clouds: [
        { x: 180, y: 55, w: 48 },
        { x: 460, y: 38, w: 60 },
        { x: 700, y: 68, w: 42 },
      ],
      groundOffset: 0,
    };
  }

  function getChickBox(chick) {
    const w = chick.isDucking && !chick.isJumping ? CONFIG.duckW : CONFIG.standW;
    const h = chick.isDucking && !chick.isJumping ? CONFIG.duckH : CONFIG.standH;
    // Forgiving hitbox inset so near-misses feel fair like T-Rex Runner
    return {
      x: chick.x + 7,
      y: chick.y + 5,
      w: w - 14,
      h: h - 9,
      drawW: w,
      drawH: h,
    };
  }

  function boxesOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function startOrJump(state) {
    if (state.status === "gameover") {
      const next = createGameState(state.hiScore);
      next.status = "running";
      return next;
    }
    if (state.status === "idle") {
      state.status = "running";
    }
    if (!state.chick.isJumping) {
      state.chick.vy = CONFIG.jumpVelocity;
      state.chick.isJumping = true;
      state.chick.isDucking = false;
      state.chick.y = CONFIG.groundY - CONFIG.standH;
      return { jumped: true };
    }
    return state;
  }

  function setDuck(state, active) {
    if (state.status !== "running") return;
    state.chick.isDucking = active;
    if (!state.chick.isJumping) {
      const h = active ? CONFIG.duckH : CONFIG.standH;
      state.chick.y = CONFIG.groundY - h;
    }
  }

  function spawnObstacle(state, rng = Math.random) {
    const canFly = state.score >= CONFIG.flyingMinScore;
    const roll = rng();

    if (canFly && roll > 0.72) {
      const heights = [CONFIG.groundY - 34, CONFIG.groundY - 56, CONFIG.groundY - 84];
      const y = heights[Math.floor(rng() * heights.length)];
      state.obstacles.push({
        type: "bird",
        x: CONFIG.width + 20,
        y,
        w: 42,
        h: 26,
      });
    } else {
      const variants = [
        { type: "mushroom", w: 26, h: 34 },
        { type: "fence", w: 32, h: 48 },
        { type: "cluster", w: 56, h: 36 },
      ];
      const pick = variants[Math.floor(rng() * variants.length)];
      state.obstacles.push({
        type: pick.type,
        x: CONFIG.width + 20,
        y: CONFIG.groundY - pick.h,
        w: pick.w,
        h: pick.h,
      });
    }

    const minGap = Math.max(42, 88 - state.speed * 3);
    state.spawnTimer = Math.floor(minGap + rng() * 55);
  }

  function stepGame(state, dtFrames = 1, rng = Math.random) {
    if (state.status !== "running") return { milestone: false, crashed: false };

    state.frame += dtFrames;
    state.speed = Math.min(CONFIG.maxSpeed, state.speed + CONFIG.acceleration * dtFrames);
    state.distance += state.speed * 0.15 * dtFrames;
    state.score = Math.floor(state.distance);
    state.groundOffset = (state.groundOffset + state.speed * dtFrames) % 40;

    // Day/night toggle every nightInterval points
    state.isNight = Math.floor(state.score / CONFIG.nightInterval) % 2 === 1;

    let milestone = false;
    const currentHundred = Math.floor(state.score / 100);
    if (state.score > 0 && currentHundred > state.lastMilestone) {
      state.lastMilestone = currentHundred;
      state.milestoneFlashTimer = 36;
      milestone = true;
    }
    if (state.milestoneFlashTimer > 0) {
      state.milestoneFlashTimer = Math.max(0, state.milestoneFlashTimer - dtFrames);
    }

    // Chick vertical physics
    const chick = state.chick;
    if (chick.isJumping) {
      const grav = chick.isDucking ? CONFIG.fastFallGravity : CONFIG.gravity;
      chick.vy += grav * dtFrames;
      chick.y += chick.vy * dtFrames;

      const targetH = chick.isDucking ? CONFIG.duckH : CONFIG.standH;
      const floorY = CONFIG.groundY - targetH;
      if (chick.y >= floorY) {
        chick.y = floorY;
        chick.vy = 0;
        chick.isJumping = false;
      }
    }

    // Clouds parallax
    for (const c of state.clouds) {
      c.x -= state.speed * 0.25 * dtFrames;
      if (c.x + c.w < -10) {
        c.x = CONFIG.width + 20 + rng() * 60;
        c.y = 30 + rng() * 60;
      }
    }

    // Obstacles movement & spawn
    state.spawnTimer -= dtFrames;
    if (state.spawnTimer <= 0) {
      spawnObstacle(state, rng);
    }

    for (const obs of state.obstacles) {
      const obsSpeed = obs.type === "bird" ? state.speed * 1.08 : state.speed;
      obs.x -= obsSpeed * dtFrames;
    }
    state.obstacles = state.obstacles.filter((o) => o.x + o.w > -20);

    // Collision check
    const chickBox = getChickBox(chick);
    for (const obs of state.obstacles) {
      const obsBox = {
        x: obs.x + 4,
        y: obs.y + 4,
        w: obs.w - 8,
        h: obs.h - 6,
      };
      if (boxesOverlap(chickBox, obsBox)) {
        state.status = "gameover";
        if (state.score > state.hiScore) {
          state.hiScore = state.score;
        }
        return { milestone, crashed: true };
      }
    }

    return { milestone, crashed: false };
  }

  // --- Browser Audio & Canvas Rendering ---
  function createSoundFX() {
    let ctx = null;
    function ensureCtx() {
      if (!ctx && typeof window !== "undefined") {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) ctx = new AudioCtx();
      }
      if (ctx && ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    function beep(freq, duration, type = "square", delay = 0, endFreq = freq) {
      const ac = ensureCtx();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      }
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration);
    }
    return {
      jump: () => beep(520, 0.09, "triangle", 0, 820),
      milestone: () => {
        beep(660, 0.08, "square", 0);
        beep(880, 0.14, "square", 0.09);
      },
      crash: () => beep(320, 0.22, "sawtooth", 0, 110),
    };
  }

  function drawChick(ctx, state) {
    const chick = state.chick;
    const ducking = chick.isDucking && !chick.isJumping;
    const cx = chick.x;
    const cy = chick.y;
    const legToggle = state.status === "running" && Math.floor(state.frame / 6) % 2 === 0;

    ctx.save();
    if (ducking) {
      // Squished ducking chick
      // Body
      ctx.fillStyle = "#FFD93D";
      ctx.beginPath();
      ctx.ellipse(cx + 25, cy + 16, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head tuft
      ctx.beginPath();
      ctx.moveTo(cx + 32, cy + 5);
      ctx.lineTo(cx + 27, cy - 2);
      ctx.lineTo(cx + 36, cy + 3);
      ctx.fill();
      // Wing tucked
      ctx.fillStyle = "#F4C430";
      ctx.beginPath();
      ctx.ellipse(cx + 20, cy + 17, 10, 5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      // Beak
      ctx.fillStyle = "#FF7B00";
      ctx.beginPath();
      ctx.moveTo(cx + 46, cy + 14);
      ctx.lineTo(cx + 54, cy + 17);
      ctx.lineTo(cx + 46, cy + 20);
      ctx.closePath();
      ctx.fill();
      // Eye
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.arc(cx + 40, cy + 12, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Cheek blush
      ctx.fillStyle = "#FF8FA3";
      ctx.beginPath();
      ctx.arc(cx + 36, cy + 17, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Standing / jumping / running chick
      // Legs
      ctx.strokeStyle = "#FF7B00";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      const leftLegY = chick.isJumping ? cy + 42 : legToggle ? cy + 40 : cy + 45;
      const rightLegY = chick.isJumping ? cy + 42 : legToggle ? cy + 45 : cy + 40;
      ctx.beginPath();
      ctx.moveTo(cx + 16, cy + 36);
      ctx.lineTo(cx + 14, leftLegY);
      ctx.moveTo(cx + 27, cy + 36);
      ctx.lineTo(cx + 29, rightLegY);
      ctx.stroke();

      // Fluffy body
      ctx.fillStyle = "#FFD93D";
      ctx.beginPath();
      ctx.ellipse(cx + 21, cy + 26, 17, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head
      ctx.beginPath();
      ctx.arc(cx + 26, cy + 13, 12, 0, Math.PI * 2);
      ctx.fill();

      // Cute head feather tuft
      ctx.beginPath();
      ctx.moveTo(cx + 22, cy + 2);
      ctx.lineTo(cx + 18, cy - 5);
      ctx.lineTo(cx + 26, cy + 1);
      ctx.lineTo(cx + 29, cy - 4);
      ctx.lineTo(cx + 30, cy + 3);
      ctx.fill();

      // Wing (flaps when jumping)
      ctx.fillStyle = "#F4C430";
      ctx.beginPath();
      const wingAngle = chick.isJumping ? -0.5 : legToggle ? 0.15 : -0.1;
      ctx.ellipse(cx + 15, cy + 25, 8, 5, wingAngle, 0, Math.PI * 2);
      ctx.fill();

      // Beak
      ctx.fillStyle = "#FF7B00";
      ctx.beginPath();
      ctx.moveTo(cx + 36, cy + 12);
      ctx.lineTo(cx + 45, cy + 15);
      ctx.lineTo(cx + 36, cy + 18);
      ctx.closePath();
      ctx.fill();

      // Eye
      if (state.status === "gameover") {
        ctx.strokeStyle = "#222";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + 28, cy + 8);
        ctx.lineTo(cx + 33, cy + 13);
        ctx.moveTo(cx + 33, cy + 8);
        ctx.lineTo(cx + 28, cy + 13);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#222";
        ctx.beginPath();
        ctx.arc(cx + 31, cy + 10, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFF";
        ctx.beginPath();
        ctx.arc(cx + 32, cy + 9, 1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rosy cheek
      ctx.fillStyle = "#FF8FA3";
      ctx.beginPath();
      ctx.arc(cx + 27, cy + 16, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawObstacle(ctx, obs, frame, isNight) {
    ctx.save();
    if (obs.type === "bird") {
      const flap = Math.floor(frame / 8) % 2 === 0;
      ctx.fillStyle = isNight ? "#A8DADC" : "#4A4E69";
      // Body
      ctx.beginPath();
      ctx.ellipse(obs.x + 21, obs.y + 14, 15, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wing
      ctx.beginPath();
      if (flap) {
        ctx.moveTo(obs.x + 18, obs.y + 11);
        ctx.lineTo(obs.x + 26, obs.y - 2);
        ctx.lineTo(obs.x + 30, obs.y + 11);
      } else {
        ctx.moveTo(obs.x + 18, obs.y + 16);
        ctx.lineTo(obs.x + 26, obs.y + 27);
        ctx.lineTo(obs.x + 30, obs.y + 16);
      }
      ctx.fill();
      // Beak
      ctx.fillStyle = "#FFB703";
      ctx.beginPath();
      ctx.moveTo(obs.x + 6, obs.y + 13);
      ctx.lineTo(obs.x, obs.y + 15);
      ctx.lineTo(obs.x + 6, obs.y + 18);
      ctx.fill();
    } else if (obs.type === "mushroom") {
      // Stem
      ctx.fillStyle = "#EAE2B7";
      ctx.fillRect(obs.x + 8, obs.y + 16, 10, 18);
      // Cap
      ctx.fillStyle = "#E63946";
      ctx.beginPath();
      ctx.arc(obs.x + 13, obs.y + 16, 13, Math.PI, 0);
      ctx.fill();
      // Dots
      ctx.fillStyle = "#FFF";
      ctx.beginPath();
      ctx.arc(obs.x + 9, obs.y + 10, 2.2, 0, Math.PI * 2);
      ctx.arc(obs.x + 17, obs.y + 12, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === "fence") {
      ctx.fillStyle = "#9C6644";
      ctx.fillRect(obs.x + 3, obs.y + 6, 9, obs.h - 6);
      ctx.fillRect(obs.x + 20, obs.y + 6, 9, obs.h - 6);
      ctx.fillRect(obs.x, obs.y + 16, obs.w, 6);
      ctx.fillRect(obs.x, obs.y + 32, obs.w, 6);
      // Pointed tips
      ctx.beginPath();
      ctx.moveTo(obs.x + 3, obs.y + 6);
      ctx.lineTo(obs.x + 7.5, obs.y);
      ctx.lineTo(obs.x + 12, obs.y + 6);
      ctx.moveTo(obs.x + 20, obs.y + 6);
      ctx.lineTo(obs.x + 24.5, obs.y);
      ctx.lineTo(obs.x + 29, obs.y + 6);
      ctx.fill();
    } else {
      // Bush cluster
      ctx.fillStyle = isNight ? "#52B788" : "#2D6A4F";
      ctx.beginPath();
      ctx.arc(obs.x + 14, obs.y + 24, 12, 0, Math.PI * 2);
      ctx.arc(obs.x + 28, obs.y + 17, 15, 0, Math.PI * 2);
      ctx.arc(obs.x + 42, obs.y + 24, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderGame(ctx, state) {
    const night = state.isNight;
    ctx.clearRect(0, 0, CONFIG.width, CONFIG.height);

    // Stars at night
    if (night) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      for (let i = 0; i < 12; i++) {
        const sx = ((i * 97 + 40) % CONFIG.width);
        const sy = 20 + ((i * 43) % 85);
        ctx.fillRect(sx, sy, 2, 2);
      }
    }

    // Clouds
    ctx.fillStyle = night ? "rgba(255,255,255,0.14)" : "rgba(180,180,180,0.35)";
    for (const c of state.clouds) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 12, 0, Math.PI * 2);
      ctx.arc(c.x + 14, c.y - 5, 15, 0, Math.PI * 2);
      ctx.arc(c.x + 28, c.y, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground line + pebbles
    ctx.strokeStyle = night ? "#7f8c8d" : "#535353";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.groundY);
    ctx.lineTo(CONFIG.width, CONFIG.groundY);
    ctx.stroke();

    ctx.fillStyle = night ? "#7f8c8d" : "#999";
    for (let x = -state.groundOffset; x < CONFIG.width; x += 40) {
      ctx.fillRect(x + 8, CONFIG.groundY + 7, 6, 2);
      ctx.fillRect(x + 24, CONFIG.groundY + 13, 3, 2);
    }

    // Obstacles & Chick
    for (const obs of state.obstacles) {
      drawObstacle(ctx, obs, state.frame, night);
    }
    drawChick(ctx, state);

    // Score & HI
    ctx.fillStyle = night ? "#e0e0e0" : "#535353";
    ctx.font = "bold 18px 'Courier New', monospace";
    ctx.textAlign = "right";
    const hiStr = "HI " + String(state.hiScore).padStart(5, "0");
    const showScore =
      state.milestoneFlashTimer === 0 || Math.floor(state.milestoneFlashTimer / 6) % 2 === 0;
    const scoreStr = showScore ? String(state.score).padStart(5, "0") : "     ";
    ctx.fillText(hiStr + "  " + scoreStr, CONFIG.width - 20, 32);

    // Prompts
    ctx.textAlign = "center";
    if (state.status === "idle") {
      ctx.font = "bold 18px 'Courier New', monospace";
      ctx.fillText("TEKAN SPASI / TAP UNTUK MULAI!", CONFIG.width / 2, 115);
    } else if (state.status === "gameover") {
      ctx.font = "bold 24px 'Courier New', monospace";
      ctx.fillText("G A M E   O V E R", CONFIG.width / 2, 105);
      ctx.font = "15px 'Courier New', monospace";
      ctx.fillText("Tekan Spasi / Tap untuk main lagi", CONFIG.width / 2, 132);
    }
  }

  function initBrowserGame() {
    const canvas = document.getElementById("game");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const sfx = createSoundFX();

    let savedHi = 0;
    try {
      savedHi = parseInt(localStorage.getItem(CONFIG.hiStorageKey) || "0", 10) || 0;
    } catch (_) {
      savedHi = 0;
    }

    let state = createGameState(savedHi);
    let lastTime = performance.now();

    function handleJumpOrRestart() {
      const res = startOrJump(state);
      if (res && res.status === "running") {
        state = res;
        sfx.jump();
      } else if (res && res.jumped) {
        sfx.jump();
      }
    }

    window.addEventListener("keydown", (e) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        handleJumpOrRestart();
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        setDuck(state, true);
      }
    });

    window.addEventListener("keyup", (e) => {
      if (e.code === "ArrowDown" || e.code === "KeyS") {
        setDuck(state, false);
      }
    });

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      handleJumpOrRestart();
    });

    const btnJump = document.getElementById("btn-jump");
    const btnDuck = document.getElementById("btn-duck");
    if (btnJump) {
      btnJump.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        handleJumpOrRestart();
      });
    }
    if (btnDuck) {
      btnDuck.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        setDuck(state, true);
      });
      btnDuck.addEventListener("pointerup", () => setDuck(state, false));
      btnDuck.addEventListener("pointerleave", () => setDuck(state, false));
    }

    function loop(now) {
      const dtMs = Math.min(50, now - lastTime);
      lastTime = now;
      const dtFrames = dtMs / (1000 / 60);

      const events = stepGame(state, dtFrames);
      if (events.milestone) sfx.milestone();
      if (events.crashed) {
        sfx.crash();
        try {
          localStorage.setItem(CONFIG.hiStorageKey, String(state.hiScore));
        } catch (_) {}
      }

      document.body.classList.toggle("night", state.isNight);
      renderGame(ctx, state);
      requestAnimationFrame(loop);
    }

    renderGame(ctx, state);
    requestAnimationFrame(loop);
  }

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    initBrowserGame();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      CONFIG,
      createGameState,
      getChickBox,
      boxesOverlap,
      startOrJump,
      setDuck,
      stepGame,
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
