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
    phase2MinScore: 500,
    netKidMinScore: 2000,
    heroMinScore: 3000,
    hiStorageKey: "anak_ayam_hi_score",
  };

  function createGameState(hiScore = 0, systemDark = false) {
    return {
      status: "idle", // "idle" | "running" | "gameover"
      speed: CONFIG.baseSpeed,
      distance: 0,
      score: 0,
      hiScore,
      frame: 0,
      systemDark: Boolean(systemDark),
      isNight: Boolean(systemDark),
      milestoneFlashTimer: 0,
      lastMilestone: 0,
      heroTransformed: false,
      heroAnimTimer: 0,
      godMode: false,
      bossDragon: null,
      bossGenderuwo: null,
      bossUfo: null,
      nextEventScore: CONFIG.heroMinScore + 120,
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
      const next = createGameState(state.hiScore, state.systemDark);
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

  function pickFrom(arr, rng) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function spawnObstacle(state, rng = Math.random) {
    const score = state.score;
    const roll = rng();

    if (score >= CONFIG.heroMinScore && roll > 0.45) {
      state.obstacles.push({ type: "meteor", x: CONFIG.width + 20, y: 35, w: 34, h: 34 });
    } else if (score >= CONFIG.netKidMinScore && roll > 0.5) {
      const p3 = pickFrom(["netkid", "motor", "pan"], rng);
      const dims = { netkid: [50, 54], motor: [54, 38], pan: [34, 32] }[p3];
      state.obstacles.push({
        type: p3,
        x: CONFIG.width + 20,
        y: CONFIG.groundY - dims[1],
        w: dims[0],
        h: dims[1],
      });
    } else if (score >= CONFIG.flyingMinScore && roll > 0.64) {
      if (rng() > 0.45) {
        // Paired crows: mid (must duck) + high (blocks jumping over mid)
        state.obstacles.push(
          { type: "bird", x: CONFIG.width + 20, y: CONFIG.groundY - 56, w: 42, h: 26 },
          { type: "bird", x: CONFIG.width + 32, y: CONFIG.groundY - 114, w: 42, h: 26 }
        );
      } else {
        const heights = [CONFIG.groundY - 34, CONFIG.groundY - 56, CONFIG.groundY - 84];
        state.obstacles.push({
          type: "bird",
          x: CONFIG.width + 20,
          y: pickFrom(heights, rng),
          w: 42,
          h: 26,
        });
      }
    } else if (score >= CONFIG.phase2MinScore && roll > 0.42) {
      const p2 = pickFrom(["snake", "dog"], rng);
      const dims = p2 === "snake" ? [44, 24] : [44, 34];
      state.obstacles.push({
        type: p2,
        x: CONFIG.width + 20,
        y: CONFIG.groundY - dims[1],
        w: dims[0],
        h: dims[1],
      });
    } else {
      const variants = [
        { type: "mushroom", w: 26, h: 34, count: 1 },
        { type: "mushroom", w: 74, h: 34, count: 3 },
        { type: "fence", w: 32, h: 48, count: 1 },
        { type: "fence", w: 76, h: 44, count: 3 },
        { type: "cluster", w: 56, h: 36, count: 1 },
        { type: "cluster", w: 88, h: 36, count: 2 },
        { type: "puddle", w: 46, h: 14, count: 1 },
        { type: "cat", w: 38, h: 32, count: 1 },
      ];
      const pick = pickFrom(variants, rng);
      state.obstacles.push({
        type: pick.type,
        x: CONFIG.width + 20,
        y: CONFIG.groundY - pick.h,
        w: pick.w,
        h: pick.h,
        count: pick.count,
      });
    }

    const minGap = Math.max(26, 62 - state.speed * 2.8);
    const maxExtra = Math.max(18, 42 - state.speed * 1.5);
    state.spawnTimer = Math.floor(minGap + rng() * maxExtra);
  }

  function advanceBoss(state, bossKey, onAttack, worldDt, rng) {
    const boss = state[bossKey];
    if (!boss) return;

    if (boss.phase === "enter") {
      boss.x -= 4 * worldDt;
      if (boss.x <= CONFIG.width - 135) {
        boss.x = CONFIG.width - 135;
        boss.phase = "attack";
      }
    } else if (boss.phase === "attack") {
      boss.fireTimer -= worldDt;
      if (boss.fireTimer <= 0) {
        onAttack(boss);
        boss.shotsLeft -= 1;
        if (boss.shotsLeft <= 0) {
          boss.phase = "exit";
        } else {
          boss.fireTimer = 42;
        }
      }
    } else if (boss.phase === "exit") {
      boss.x += 4.5 * worldDt;
      if (boss.x > CONFIG.width + 40) {
        state[bossKey] = null;
        state.nextEventScore = state.score + Math.floor(260 + rng() * 320);
      }
    }
  }

  function stepBosses(state, worldDt, rng) {
    if (
      !state.bossDragon &&
      !state.bossGenderuwo &&
      !state.bossUfo &&
      state.score >= state.nextEventScore &&
      state.heroAnimTimer <= 0
    ) {
      const event = pickFrom(["dragon", "genderuwo", "meteor", "ufo"], rng);
      if (event === "dragon") {
        state.bossDragon = {
          x: CONFIG.width + 20,
          y: CONFIG.groundY - 128,
          phase: "enter",
          shotsLeft: 3 + Math.floor(rng() * 3),
          fireTimer: 18,
        };
      } else if (event === "genderuwo") {
        state.bossGenderuwo = {
          x: CONFIG.width + 20,
          y: CONFIG.groundY - 132,
          phase: "enter",
          shotsLeft: 3 + Math.floor(rng() * 3),
          fireTimer: 18,
        };
      } else if (event === "ufo") {
        state.bossUfo = {
          x: CONFIG.width + 20,
          y: 62,
          phase: "enter",
          shotsLeft: 3 + Math.floor(rng() * 3),
          fireTimer: 18,
        };
      } else {
        // Meteor shower burst (3-4 staggered meteors)
        const count = 3 + Math.floor(rng() * 2);
        for (let i = 0; i < count; i++) {
          state.obstacles.push({
            type: "meteor",
            x: CONFIG.width + 20 + i * 165,
            y: 25 + (i % 2) * 20,
            w: 34,
            h: 34,
          });
        }
        state.nextEventScore = state.score + Math.floor(240 + rng() * 280);
      }
    }

    advanceBoss(
      state,
      "bossDragon",
      (boss) => {
        const fireHeights = [CONFIG.groundY - 32, CONFIG.groundY - 56, CONFIG.groundY - 84];
        state.obstacles.push({
          type: "fireball",
          x: boss.x - 16,
          y: pickFrom(fireHeights, rng),
          w: 32,
          h: 22,
        });
      },
      worldDt,
      rng
    );

    advanceBoss(
      state,
      "bossGenderuwo",
      (boss) => {
        state.obstacles.push({
          type: "tuyul",
          x: boss.x - 10,
          y: boss.y + 36,
          w: 28,
          h: 56,
          thrown: true,
          vx: -(4 + rng() * 6.5),
          vy: -4.5,
        });
      },
      worldDt,
      rng
    );

    advanceBoss(
      state,
      "bossUfo",
      (boss) => {
        const laserHeights = [CONFIG.groundY - 24, CONFIG.groundY - 54, CONFIG.groundY - 82];
        state.obstacles.push({
          type: "laser",
          x: boss.x - 18,
          y: pickFrom(laserHeights, rng),
          w: 40,
          h: 12,
        });
      },
      worldDt,
      rng
    );
  }

  function stepGame(state, dtFrames = 1, rng = Math.random) {
    if (state.status !== "running") return { milestone: false, crashed: false, heroTransform: false };

    let heroTransform = false;
    if (!state.heroTransformed && state.score >= CONFIG.heroMinScore) {
      state.heroTransformed = true;
      state.heroAnimTimer = 75;
      state.chick.vy = CONFIG.jumpVelocity * 1.15;
      state.chick.isJumping = true;
      state.chick.isDucking = false;
      heroTransform = true;
    }

    const isTransforming = state.heroAnimTimer > 0;
    if (isTransforming) {
      state.heroAnimTimer = Math.max(0, state.heroAnimTimer - dtFrames);
    }

    // Slow down world & jump arc briefly so the spin + fire animation is clearly visible
    const worldDt = isTransforming ? dtFrames * 0.25 : dtFrames;
    const chickDt = isTransforming ? dtFrames * 0.45 : dtFrames;

    state.frame += dtFrames;
    state.speed = Math.min(CONFIG.maxSpeed, state.speed + CONFIG.acceleration * worldDt);
    state.distance += state.speed * 0.15 * worldDt;
    state.score = Math.floor(state.distance);
    state.groundOffset = (state.groundOffset + state.speed * worldDt) % 40;

    // Day/night toggle every nightInterval points, starting from system theme
    const cycleFlip = Math.floor(state.score / CONFIG.nightInterval) % 2 === 1;
    state.isNight = state.systemDark ? !cycleFlip : cycleFlip;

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
      chick.vy += grav * chickDt;
      chick.y += chick.vy * chickDt;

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
      c.x -= state.speed * 0.25 * worldDt;
      if (c.x + c.w < -10) {
        c.x = CONFIG.width + 20 + rng() * 60;
        c.y = 30 + rng() * 60;
      }
    }

    // Bosses & regular obstacle spawn
    stepBosses(state, worldDt, rng);
    if (!state.bossDragon && !state.bossGenderuwo && !state.bossUfo) {
      state.spawnTimer -= worldDt;
      if (state.spawnTimer <= 0) {
        spawnObstacle(state, rng);
      }
    }

    for (const obs of state.obstacles) {
      if (obs.thrown) {
        obs.x += obs.vx * worldDt;
        obs.vy += 0.55 * worldDt;
        obs.y += obs.vy * worldDt;
        if (obs.y >= CONFIG.groundY - obs.h) {
          obs.y = CONFIG.groundY - obs.h;
          obs.thrown = false;
        }
      } else {
        let mult = 1;
        if (obs.type === "bird" || obs.type === "ufo") mult = 1.08;
        else if (obs.type === "fireball") mult = 1.15;
        else if (obs.type === "laser") mult = 1.35;
        else if (obs.type === "motor" || obs.type === "dog") mult = 1.28;
        else if (obs.type === "meteor") {
          mult = 1.1;
          if (obs.y + obs.h < CONFIG.groundY) {
            obs.y = Math.min(CONFIG.groundY - obs.h, obs.y + 2.2 * worldDt);
          }
        }
        obs.x -= state.speed * mult * worldDt;
      }

      // Burn nearby/touching obstacles during superhero transformation so landing never causes unfair Game Over
      if (isTransforming && !obs.burning && obs.x <= chick.x + 150 && obs.x + obs.w >= chick.x - 10) {
        obs.burning = true;
        obs.burnTimer = 22;
      }
      if (obs.burning) {
        obs.burnTimer = (obs.burnTimer || 0) - dtFrames;
      }
    }
    state.obstacles = state.obstacles.filter((o) => o.x + o.w > -20 && (!o.burning || o.burnTimer > 0));

    // Collision check (skipped during superhero transform; godMode ignites obstacles)
    if (!isTransforming) {
      const chickBox = getChickBox(chick);
      for (const obs of state.obstacles) {
        if (obs.burning) continue;
        const obsBox = {
          x: obs.x + 4,
          y: obs.y + 4,
          w: obs.w - 8,
          h: obs.h - 6,
        };
        if (boxesOverlap(chickBox, obsBox)) {
          if (state.godMode) {
            obs.burning = true;
            obs.burnTimer = 18;
            continue;
          }
          state.status = "gameover";
          if (state.score > state.hiScore) {
            state.hiScore = state.score;
          }
          return { milestone, crashed: true, heroTransform };
        }
      }
    }

    return { milestone, crashed: false, heroTransform };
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
      hero: () => {
        beep(523, 0.08, "triangle", 0);
        beep(659, 0.08, "triangle", 0.08);
        beep(784, 0.08, "triangle", 0.16);
        beep(1046, 0.18, "triangle", 0.24);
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
    const isHero = state.score >= CONFIG.heroMinScore;
    const capeWave = Math.sin(state.frame * 0.35) * 3;

    ctx.save();
    if (state.godMode) {
      // Full-body blazing aura drawn behind the chick's silhouette (keeps face, beak & yellow body 100% clear)
      const bodyX = cx + (ducking ? 22 : 20);
      const bodyY = cy + (ducking ? 16 : 23);

      ctx.save();
      ctx.shadowColor = "#FF5400";
      ctx.shadowBlur = 16;

      // Full-body leaping flames framing the back, top, and bottom (stopping behind the beak)
      const flameLayers = [
        { count: 10, color: "rgba(230, 57, 70, 0.85)", radiusX: ducking ? 26 : 22, radiusY: ducking ? 18 : 26, reach: 16 },
        { count: 8, color: "rgba(255, 109, 0, 0.9)", radiusX: ducking ? 22 : 18, radiusY: ducking ? 14 : 21, reach: 10 },
      ];
      for (let l = 0; l < flameLayers.length; l++) {
        const layer = flameLayers[l];
        ctx.fillStyle = layer.color;
        for (let i = 0; i < layer.count; i++) {
          // Sweep from top-front (behind beak) -> back -> bottom
          const t = (i / (layer.count - 1)) * Math.PI * 1.45 + Math.PI * 0.42;
          const wave = Math.sin(state.frame * 0.55 + i * 1.4 + l) * 5;
          const bx = bodyX + Math.cos(t) * layer.radiusX;
          const by = bodyY + Math.sin(t) * layer.radiusY;
          const tipX = bx + Math.cos(t) * (layer.reach + wave) - 5;
          const tipY = by + Math.sin(t) * (layer.reach + wave) - 6;
          ctx.beginPath();
          ctx.moveTo(bx - 6, by + 5);
          ctx.quadraticCurveTo(tipX, tipY, bx + 6, by - 5);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Trailing fire sparks behind the chick
      const emberColors = ["#FF5400", "#FFBD00", "#FFF3B0"];
      for (let i = 0; i < 8; i++) {
        const phase = (state.frame * 1.8 + i * 6) % 38;
        const ex = cx - 4 - phase;
        const ey = bodyY + Math.sin(state.frame * 0.35 + i * 1.7) * 10 - phase * 0.2;
        const er = Math.max(1.5, 4.5 - phase * 0.08);
        ctx.fillStyle = emberColors[i % emberColors.length];
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (state.heroAnimTimer > 0) {
      // Fire aura & sparks during superhero transformation
      const pulse = Math.sin(state.frame * 0.6) * 4;
      const centerX = cx + 22;
      const centerY = cy + 23;
      const flameColors = ["#FF595E", "#FF924C", "#FFCA3A"];
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + state.frame * 0.22;
        const dist = 24 + (i % 2) * 7 + pulse;
        ctx.fillStyle = flameColors[i % flameColors.length];
        ctx.beginPath();
        ctx.arc(centerX + Math.cos(angle) * dist, centerY + Math.sin(angle) * dist, 5 - (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      // Spin the chick 2 full turns
      const spinProgress = (75 - state.heroAnimTimer) / 75;
      ctx.translate(centerX, centerY);
      ctx.rotate(spinProgress * Math.PI * 4);
      ctx.translate(-centerX, -centerY);
    }
    if (ducking) {
      if (isHero) {
        ctx.fillStyle = "#E63946";
        ctx.beginPath();
        ctx.moveTo(cx + 12, cy + 10);
        ctx.lineTo(cx - 10, cy + 13 + capeWave);
        ctx.lineTo(cx - 6, cy + 22 + capeWave);
        ctx.lineTo(cx + 14, cy + 18);
        ctx.closePath();
        ctx.fill();
      }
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
      ctx.fillStyle = state.godMode ? "#D00000" : "#222";
      ctx.beginPath();
      ctx.arc(cx + 40, cy + 12, 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (isHero) {
        ctx.fillStyle = "#E63946";
        ctx.fillRect(cx + 34, cy + 8, 11, 7);
        ctx.fillStyle = state.godMode ? "#FFCA3A" : "#FFF";
        ctx.beginPath();
        ctx.arc(cx + 40, cy + 11.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (state.godMode) {
        ctx.strokeStyle = "#222";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + 35, cy + 6);
        ctx.lineTo(cx + 44, cy + 10);
        ctx.stroke();
      }
      // Cheek blush
      ctx.fillStyle = state.godMode ? "#E63946" : "#FF8FA3";
      ctx.beginPath();
      ctx.arc(cx + 36, cy + 17, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Standing / jumping / running chick
      if (isHero) {
        ctx.fillStyle = "#E63946";
        ctx.beginPath();
        ctx.moveTo(cx + 13, cy + 16);
        ctx.lineTo(cx - 12, cy + 20 + capeWave);
        ctx.lineTo(cx - 8, cy + 32 + capeWave);
        ctx.lineTo(cx + 12, cy + 28);
        ctx.closePath();
        ctx.fill();
      }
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

      // Beak (open fierce beak in godMode)
      ctx.fillStyle = "#FF7B00";
      ctx.beginPath();
      if (state.godMode) {
        ctx.moveTo(cx + 36, cy + 11);
        ctx.lineTo(cx + 46, cy + 13);
        ctx.lineTo(cx + 37, cy + 15);
        ctx.lineTo(cx + 45, cy + 18);
        ctx.lineTo(cx + 36, cy + 19);
      } else {
        ctx.moveTo(cx + 36, cy + 12);
        ctx.lineTo(cx + 45, cy + 15);
        ctx.lineTo(cx + 36, cy + 18);
      }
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
        if (isHero) {
          ctx.fillStyle = "#E63946";
          ctx.fillRect(cx + 16, cy + 6, 20, 8);
        }
        ctx.fillStyle = state.godMode ? (isHero ? "#FFCA3A" : "#D00000") : (isHero ? "#FFF" : "#222");
        ctx.beginPath();
        ctx.arc(cx + 31, cy + 10, 2.8, 0, Math.PI * 2);
        ctx.fill();
        if (!isHero && !state.godMode) {
          ctx.fillStyle = "#FFF";
          ctx.beginPath();
          ctx.arc(cx + 32, cy + 9, 1, 0, Math.PI * 2);
          ctx.fill();
        }
        if (state.godMode) {
          // Sharp angry eyebrow
          ctx.strokeStyle = "#222";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(cx + 25, cy + 5);
          ctx.lineTo(cx + 35, cy + 9);
          ctx.stroke();
        }
      }

      // Rosy cheek
      ctx.fillStyle = state.godMode ? "#E63946" : "#FF8FA3";
      ctx.beginPath();
      ctx.arc(cx + 27, cy + 16, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawObstacle(ctx, obs, frame, isNight) {
    ctx.save();
    if (obs.burning) {
      ctx.globalAlpha = Math.max(0.2, (obs.burnTimer || 0) / 22);
    }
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
      const count = obs.count || 1;
      const baseBottom = obs.y + obs.h;
      const scales = [0.82, 1.12, 0.9];
      for (let i = 0; i < count; i++) {
        const sc = count > 1 ? scales[i % scales.length] : 1;
        const mx = obs.x + i * 24;
        const stemH = Math.round(18 * sc);
        const capY = baseBottom - stemH;
        // Stem
        ctx.fillStyle = "#EAE2B7";
        ctx.fillRect(mx + 8, capY, 10, stemH);
        // Cap
        ctx.fillStyle = "#E63946";
        ctx.beginPath();
        ctx.arc(mx + 13, capY, 12 * sc, Math.PI, 0);
        ctx.fill();
        // Dots
        ctx.fillStyle = "#FFF";
        ctx.beginPath();
        ctx.arc(mx + 9, capY - 6 * sc, 2.2, 0, Math.PI * 2);
        ctx.arc(mx + 17, capY - 4 * sc, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (obs.type === "fence") {
      const count = obs.count || 1;
      ctx.fillStyle = "#9C6644";
      ctx.fillRect(obs.x, obs.y + 16, obs.w, 6);
      ctx.fillRect(obs.x, obs.y + 32, obs.w, 6);
      const posts = count > 1 ? count : 2;
      const step = count > 1 ? 26 : 17;
      for (let i = 0; i < posts; i++) {
        const px = obs.x + 3 + i * step;
        ctx.fillRect(px, obs.y + 6, 9, obs.h - 6);
        ctx.beginPath();
        ctx.moveTo(px, obs.y + 6);
        ctx.lineTo(px + 4.5, obs.y);
        ctx.lineTo(px + 9, obs.y + 6);
        ctx.fill();
      }
    } else if (obs.type === "netkid") {
      const swing = Math.sin(frame * 0.25) * 0.45;
      const step = Math.floor(frame / 6) % 2 === 0;
      const kx = obs.x + 28;
      const ky = obs.y;

      // Legs
      ctx.strokeStyle = isNight ? "#E0E0E0" : "#333";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(kx + 4, ky + 38);
      ctx.lineTo(kx + (step ? 0 : 8), ky + 53);
      ctx.moveTo(kx + 10, ky + 38);
      ctx.lineTo(kx + (step ? 14 : 6), ky + 53);
      ctx.stroke();

      // Shirt & shorts
      ctx.fillStyle = "#E76F51";
      ctx.fillRect(kx, ky + 19, 14, 15);
      ctx.fillStyle = "#264653";
      ctx.fillRect(kx, ky + 33, 14, 7);

      // Head
      ctx.fillStyle = "#F4C29F";
      ctx.beginPath();
      ctx.arc(kx + 7, ky + 11, 8, 0, Math.PI * 2);
      ctx.fill();

      // Backwards cap / hair
      ctx.fillStyle = "#E63946";
      ctx.beginPath();
      ctx.arc(kx + 7, ky + 8, 8.5, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(kx + 7, ky + 6, 12, 3);

      // Cheeky eye & grin
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.arc(kx + 4, ky + 11, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#222";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(kx + 4, ky + 13, 3, 0.2, Math.PI - 0.4);
      ctx.stroke();

      // Arm + swinging fish-scoop net
      ctx.save();
      ctx.translate(kx + 2, ky + 24);
      ctx.rotate(swing);
      // Arm
      ctx.strokeStyle = "#F4C29F";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-10, -4);
      ctx.stroke();
      // Long handle
      ctx.strokeStyle = "#8D5524";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-8, -3);
      ctx.lineTo(-26, -12);
      ctx.stroke();
      // Net hoop & mesh
      ctx.strokeStyle = isNight ? "#90E0EF" : "#457B9D";
      ctx.lineWidth = 2;
      ctx.fillStyle = "rgba(168, 218, 220, 0.45)";
      ctx.beginPath();
      ctx.ellipse(-30, -14, 7, 10, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (obs.type === "puddle") {
      ctx.fillStyle = "#6C584C";
      ctx.beginPath();
      ctx.ellipse(obs.x + 23, obs.y + 9, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#A98467";
      ctx.beginPath();
      ctx.ellipse(obs.x + 18, obs.y + 7, 9, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === "cat") {
      ctx.fillStyle = "#F4A261";
      ctx.beginPath();
      ctx.ellipse(obs.x + 20, obs.y + 22, 13, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(obs.x + 11, obs.y + 13, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(obs.x + 5, obs.y + 8);
      ctx.lineTo(obs.x + 7, obs.y + 1);
      ctx.lineTo(obs.x + 11, obs.y + 6);
      ctx.moveTo(obs.x + 12, obs.y + 6);
      ctx.lineTo(obs.x + 16, obs.y + 1);
      ctx.lineTo(obs.x + 18, obs.y + 8);
      ctx.fill();
      ctx.strokeStyle = "#F4A261";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(obs.x + 32, obs.y + 20);
      ctx.quadraticCurveTo(obs.x + 38, obs.y + 8, obs.x + 34, obs.y + 5);
      ctx.stroke();
      ctx.fillStyle = "#222";
      ctx.fillRect(obs.x + 7, obs.y + 11, 2, 2);
    } else if (obs.type === "snake") {
      const wave = Math.sin(frame * 0.25) * 3;
      ctx.strokeStyle = "#2A9D8F";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(obs.x + 4, obs.y + 14);
      ctx.quadraticCurveTo(obs.x + 18, obs.y + 4 + wave, obs.x + 28, obs.y + 16);
      ctx.quadraticCurveTo(obs.x + 36, obs.y + 22 - wave, obs.x + 42, obs.y + 14);
      ctx.stroke();
      ctx.fillStyle = "#E63946";
      ctx.fillRect(obs.x - 2, obs.y + 13, 5, 2);
    } else if (obs.type === "dog") {
      ctx.fillStyle = "#8D5524";
      ctx.fillRect(obs.x + 10, obs.y + 14, 24, 12);
      ctx.beginPath();
      ctx.arc(obs.x + 10, obs.y + 13, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#5C3A21";
      ctx.fillRect(obs.x + 11, obs.y + 11, 5, 8);
      ctx.fillStyle = "#8D5524";
      ctx.fillRect(obs.x + 12, obs.y + 25, 4, 9);
      ctx.fillRect(obs.x + 28, obs.y + 25, 4, 9);
    } else if (obs.type === "motor") {
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.arc(obs.x + 11, obs.y + 30, 8, 0, Math.PI * 2);
      ctx.arc(obs.x + 43, obs.y + 30, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#D62828";
      ctx.fillRect(obs.x + 12, obs.y + 16, 28, 10);
      ctx.fillStyle = "#457B9D";
      ctx.fillRect(obs.x + 22, obs.y + 4, 12, 12);
      ctx.fillStyle = "#FFD166";
      ctx.fillRect(obs.x + 6, obs.y + 15, 5, 4);
    } else if (obs.type === "pan") {
      ctx.fillStyle = "#495057";
      ctx.fillRect(obs.x + 4, obs.y + 12, 22, 18);
      ctx.fillRect(obs.x + 25, obs.y + 15, 9, 4);
      ctx.fillStyle = "#ADB5BD";
      ctx.fillRect(obs.x + 2, obs.y + 10, 26, 4);
      const steam = (frame % 20) / 2;
      ctx.strokeStyle = "rgba(200,200,200,0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(obs.x + 10, obs.y + 8 - steam * 0.4);
      ctx.lineTo(obs.x + 12, obs.y - steam * 0.4);
      ctx.moveTo(obs.x + 18, obs.y + 8 - steam * 0.4);
      ctx.lineTo(obs.x + 20, obs.y - steam * 0.4);
      ctx.stroke();
    } else if (obs.type === "laser") {
      ctx.save();
      ctx.shadowColor = "#70E000";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#38B000";
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.fillStyle = "#CCFF33";
      ctx.fillRect(obs.x + 4, obs.y + 3, obs.w - 8, obs.h - 6);
      ctx.restore();
    } else if (obs.type === "fireball") {
      const flicker = Math.sin(frame * 0.8) * 2.5;
      ctx.fillStyle = "#FF595E";
      ctx.beginPath();
      ctx.ellipse(obs.x + 18, obs.y + 11, 14, 9 + flicker * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFCA3A";
      ctx.beginPath();
      ctx.arc(obs.x + 11, obs.y + 11, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === "tuyul") {
      ctx.strokeStyle = "#8D5524";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(obs.x + 9, obs.y + 28);
      ctx.lineTo(obs.x + 7, obs.y + 56);
      ctx.moveTo(obs.x + 19, obs.y + 28);
      ctx.lineTo(obs.x + 21, obs.y + 56);
      ctx.stroke();
      ctx.fillStyle = "#E9C46A";
      ctx.fillRect(obs.x + 8, obs.y + 16, 12, 14);
      ctx.beginPath();
      ctx.arc(obs.x + 14, obs.y + 9, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6C584C";
      ctx.beginPath();
      ctx.arc(obs.x + 22, obs.y + 22, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === "genderuwo") {
      ctx.fillStyle = "#3D2C2E";
      ctx.beginPath();
      ctx.ellipse(obs.x + 23, obs.y + 26, 18, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FF595E";
      ctx.fillRect(obs.x + 15, obs.y + 16, 4, 4);
      ctx.fillRect(obs.x + 24, obs.y + 16, 4, 4);
      ctx.fillStyle = "#FFB4A2";
      ctx.beginPath();
      ctx.arc(obs.x + 21, obs.y + 28, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === "ufo") {
      ctx.fillStyle = "rgba(128, 237, 153, 0.35)";
      ctx.beginPath();
      ctx.moveTo(obs.x + 14, obs.y + 18);
      ctx.lineTo(obs.x + 34, obs.y + 18);
      ctx.lineTo(obs.x + 42, obs.y + 30);
      ctx.lineTo(obs.x + 6, obs.y + 30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#90E0EF";
      ctx.beginPath();
      ctx.arc(obs.x + 24, obs.y + 10, 10, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#6C757D";
      ctx.beginPath();
      ctx.ellipse(obs.x + 24, obs.y + 14, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === "meteor") {
      ctx.fillStyle = "#F4A261";
      ctx.beginPath();
      ctx.arc(obs.x + 17, obs.y + 17, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#E76F51";
      ctx.beginPath();
      ctx.arc(obs.x + 13, obs.y + 14, 3, 0, Math.PI * 2);
      ctx.arc(obs.x + 22, obs.y + 20, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Bush cluster (single or double with varied height)
      const count = obs.count || 1;
      const baseBottom = obs.y + obs.h;
      ctx.fillStyle = isNight ? "#52B788" : "#2D6A4F";
      for (let i = 0; i < count; i++) {
        const sc = count > 1 ? (i % 2 === 0 ? 1.12 : 0.78) : 1;
        const bx = obs.x + i * 32;
        ctx.beginPath();
        ctx.arc(bx + 14, baseBottom - 12 * sc, 12 * sc, 0, Math.PI * 2);
        ctx.arc(bx + 28, baseBottom - 19 * sc, 15 * sc, 0, Math.PI * 2);
        ctx.arc(bx + 42, baseBottom - 12 * sc, 12 * sc, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (obs.burning) {
      const flicker = Math.sin(frame * 0.9) * 3;
      ctx.fillStyle = "#FF595E";
      ctx.beginPath();
      ctx.arc(obs.x + obs.w * 0.3, obs.y + obs.h * 0.4 + flicker, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFCA3A";
      ctx.beginPath();
      ctx.arc(obs.x + obs.w * 0.65, obs.y + obs.h * 0.3 - flicker, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBossDragon(ctx, boss, frame) {
    const hover = Math.sin(frame * 0.14) * 5;
    const x = boss.x;
    const y = boss.y + hover;
    const wingUp = Math.floor(frame / 10) % 2 === 0;

    ctx.save();
    // Wing
    ctx.fillStyle = "#21867A";
    ctx.beginPath();
    ctx.moveTo(x + 56, y + 48);
    ctx.lineTo(x + 98, wingUp ? y + 4 : y + 36);
    ctx.lineTo(x + 108, y + 58);
    ctx.closePath();
    ctx.fill();

    // Tail
    ctx.fillStyle = "#2A9D8F";
    ctx.beginPath();
    ctx.moveTo(x + 84, y + 90);
    ctx.lineTo(x + 124, y + 72);
    ctx.lineTo(x + 96, y + 106);
    ctx.closePath();
    ctx.fill();

    // Big body & belly
    ctx.beginPath();
    ctx.ellipse(x + 64, y + 78, 34, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#E9C46A";
    ctx.beginPath();
    ctx.ellipse(x + 50, y + 82, 18, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head & snout facing left
    ctx.fillStyle = "#2A9D8F";
    ctx.beginPath();
    ctx.arc(x + 42, y + 34, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 4, y + 26, 30, 20);

    // Horns
    ctx.fillStyle = "#E9C46A";
    ctx.beginPath();
    ctx.moveTo(x + 42, y + 14);
    ctx.lineTo(x + 54, y - 4);
    ctx.lineTo(x + 56, y + 16);
    ctx.fill();

    // Fierce eye
    ctx.fillStyle = "#FFCA3A";
    ctx.beginPath();
    ctx.arc(x + 32, y + 28, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#222";
    ctx.fillRect(x + 30, y + 26, 2.5, 4);

    // Mouth glow when attacking
    if (boss.phase === "attack" && boss.fireTimer < 14) {
      ctx.fillStyle = "#FF595E";
      ctx.beginPath();
      ctx.arc(x + 4, y + 40, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBossGenderuwo(ctx, boss, frame) {
    const stomp = Math.sin(frame * 0.18) * 3;
    const x = boss.x;
    const y = boss.y + stomp;
    const throwing = boss.phase === "attack" && boss.fireTimer < 14;

    ctx.save();
    // Big legs
    ctx.fillStyle = "#2B1E20";
    ctx.fillRect(x + 28, y + 96, 20, 36);
    ctx.fillRect(x + 68, y + 96, 20, 36);

    // Massive hairy body & shoulders
    ctx.fillStyle = "#3D2C2E";
    ctx.beginPath();
    ctx.ellipse(x + 58, y + 68, 42, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.beginPath();
    ctx.arc(x + 48, y + 26, 24, 0, Math.PI * 2);
    ctx.fill();

    // Throwing arm
    ctx.strokeStyle = "#4E383B";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 28, y + 50);
    ctx.lineTo(x + (throwing ? -8 : 8), y + (throwing ? 30 : 66));
    ctx.stroke();

    // Glowing red eyes
    ctx.fillStyle = "#FF595E";
    ctx.beginPath();
    ctx.arc(x + 38, y + 22, 4, 0, Math.PI * 2);
    ctx.arc(x + 52, y + 22, 4, 0, Math.PI * 2);
    ctx.fill();

    // Mouth & tusks
    ctx.fillStyle = "#1D1315";
    ctx.fillRect(x + 34, y + 32, 22, 8);
    ctx.fillStyle = "#FFF";
    ctx.beginPath();
    ctx.moveTo(x + 36, y + 40);
    ctx.lineTo(x + 39, y + 32);
    ctx.lineTo(x + 42, y + 40);
    ctx.moveTo(x + 48, y + 40);
    ctx.lineTo(x + 51, y + 32);
    ctx.lineTo(x + 54, y + 40);
    ctx.fill();
    ctx.restore();
  }

  function drawBossUfo(ctx, boss, frame) {
    const hover = Math.sin(frame * 0.16) * 6;
    const x = boss.x;
    const y = boss.y + hover;
    const lightColors = ["#FF595E", "#FFCA3A", "#8AC926", "#1982C4"];

    ctx.save();
    // Faint tractor beam glow below
    ctx.fillStyle = "rgba(112, 224, 0, 0.16)";
    ctx.beginPath();
    ctx.moveTo(x + 28, y + 42);
    ctx.lineTo(x + 92, y + 42);
    ctx.lineTo(x + 112, CONFIG.groundY);
    ctx.lineTo(x + 8, CONFIG.groundY);
    ctx.closePath();
    ctx.fill();

    // Glass dome
    ctx.fillStyle = "#90E0EF";
    ctx.beginPath();
    ctx.arc(x + 60, y + 26, 26, Math.PI, 0);
    ctx.fill();

    // Saucer hull
    ctx.fillStyle = "#6C757D";
    ctx.beginPath();
    ctx.ellipse(x + 60, y + 32, 56, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Blinking rim lights
    const shift = Math.floor(frame / 6);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = lightColors[(i + shift) % lightColors.length];
      ctx.beginPath();
      ctx.arc(x + 20 + i * 20, y + 32, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cannon charge glow when about to shoot
    if (boss.phase === "attack" && boss.fireTimer < 14) {
      ctx.fillStyle = "#CCFF33";
      ctx.beginPath();
      ctx.arc(x + 4, y + 34, 6, 0, Math.PI * 2);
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

    // Rain streaks in Phase 3 storms
    if (state.score >= CONFIG.netKidMinScore && Math.floor(state.score / 400) % 2 === 1) {
      ctx.strokeStyle = night ? "rgba(173, 216, 230, 0.35)" : "rgba(100, 149, 237, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const rx = ((i * 53 + state.frame * 5) % CONFIG.width);
        const ry = ((i * 37 + state.frame * 9) % (CONFIG.groundY - 15));
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 12);
      }
      ctx.stroke();
    }

    // Obstacles, Bosses & Chick
    if (state.bossDragon) {
      drawBossDragon(ctx, state.bossDragon, state.frame);
    }
    if (state.bossGenderuwo) {
      drawBossGenderuwo(ctx, state.bossGenderuwo, state.frame);
    }
    if (state.bossUfo) {
      drawBossUfo(ctx, state.bossUfo, state.frame);
    }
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
    if (state.godMode) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#FF924C";
      ctx.fillText("KEBAL", 16, 32);
    }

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

  function processCheatKey(buffer, key, target = "KEBAL") {
    if (!key || key.length !== 1) return { buffer, matched: false };
    const next = (buffer + key.toUpperCase()).slice(-target.length);
    if (next === target) {
      return { buffer: "", matched: true };
    }
    return { buffer: next, matched: false };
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

    const darkQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    let state = createGameState(savedHi, Boolean(darkQuery && darkQuery.matches));
    let cheatBuffer = "";
    let lastTime = performance.now();

    if (darkQuery && typeof darkQuery.addEventListener === "function") {
      darkQuery.addEventListener("change", (e) => {
        state.systemDark = e.matches;
        const cycleFlip = Math.floor(state.score / CONFIG.nightInterval) % 2 === 1;
        state.isNight = state.systemDark ? !cycleFlip : cycleFlip;
      });
    }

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
      } else if (e.key && e.key.length === 1) {
        const res = processCheatKey(cheatBuffer, e.key);
        cheatBuffer = res.buffer;
        if (res.matched) {
          state.godMode = !state.godMode;
        }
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
      if (events.heroTransform) sfx.hero();
      else if (events.milestone) sfx.milestone();
      if (events.crashed) {
        sfx.crash();
        try {
          localStorage.setItem(CONFIG.hiStorageKey, String(state.hiScore));
        } catch (_) {}
      }

      canvas.classList.toggle("night", state.isNight);
      renderGame(ctx, state);
      requestAnimationFrame(loop);
    }

    canvas.classList.toggle("night", state.isNight);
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
      processCheatKey,
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
