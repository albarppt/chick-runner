const assert = require("node:assert/strict");
const {
  CONFIG,
  createGameState,
  getChickBox,
  startOrJump,
  setDuck,
  stepGame,
  processCheatKey,
} = require("../src/game.js");

// 1. Start and jump physics
const state = createGameState(0);
assert.equal(state.status, "idle");
const jumpRes = startOrJump(state);
assert.equal(state.status, "running");
assert.equal(jumpRes.jumped, true);
assert.equal(state.chick.isJumping, true);

for (let i = 0; i < 60; i++) {
  stepGame(state, 1, () => 0.1);
}
assert.equal(state.chick.isJumping, false);
assert.equal(state.chick.y, CONFIG.groundY - CONFIG.standH);

// 2. Ducking shrinks hitbox
const standBox = getChickBox(state.chick);
setDuck(state, true);
const duckBox = getChickBox(state.chick);
assert.ok(duckBox.h < standBox.h, "Ducking hitbox must be shorter");
setDuck(state, false);

// 3. Speed scaling, score, and night cycle
const fastState = createGameState(0);
startOrJump(fastState);
for (let i = 0; i < 600; i++) {
  fastState.obstacles = []; // keep running
  stepGame(fastState, 1, () => 0.1);
}
assert.ok(fastState.speed > CONFIG.baseSpeed);
assert.ok(fastState.speed <= CONFIG.maxSpeed);
assert.ok(fastState.score >= 500);
assert.equal(fastState.isNight, true);

// 4. Collision triggers gameover & updates hiScore
const hitState = createGameState(10);
startOrJump(hitState);
hitState.score = 120;
hitState.distance = 120;
hitState.obstacles.push({
  type: "fence",
  x: hitState.chick.x,
  y: CONFIG.groundY - 48,
  w: 32,
  h: 48,
});
const hitRes = stepGame(hitState, 1, () => 0.1);
assert.equal(hitRes.crashed, true);
assert.equal(hitState.status, "gameover");
assert.ok(hitState.hiScore >= 120);

// 5. Restart preserves hiScore
const restarted = startOrJump(hitState);
assert.equal(restarted.status, "running");
assert.equal(restarted.score, 0);
assert.equal(restarted.hiScore, hitState.hiScore);

// 6. Phase 3 (2000+) and Phase 4 (3000+) obstacle gating
const lowScoreState = createGameState(0);
startOrJump(lowScoreState);
lowScoreState.distance = 1999;
lowScoreState.score = 1999;
lowScoreState.spawnTimer = 1;
stepGame(lowScoreState, 1, () => 0.9);
assert.ok(!["netkid", "motor", "pan", "dragon", "tuyul", "genderuwo", "ufo", "meteor"].includes(lowScoreState.obstacles[0]?.type));

const phase3State = createGameState(0);
startOrJump(phase3State);
phase3State.distance = 2000;
phase3State.score = 2000;
phase3State.spawnTimer = 1;
stepGame(phase3State, 1, () => 0.6); // roll > 0.5 -> Phase 3 pool
assert.ok(["netkid", "motor", "pan"].includes(phase3State.obstacles[0]?.type));

const phase4State = createGameState(0);
startOrJump(phase4State);
phase4State.heroTransformed = true;
phase4State.distance = 3000;
phase4State.score = 3000;
phase4State.spawnTimer = 1;
stepGame(phase4State, 1, () => 0.9); // roll > 0.45 -> Phase 4 myth pool
assert.equal(phase4State.obstacles[0]?.type, "meteor");

// 7. Meteor falls diagonally toward ground
const meteorState = createGameState(0);
startOrJump(meteorState);
meteorState.obstacles.push({ type: "meteor", x: 500, y: 35, w: 34, h: 34 });
stepGame(meteorState, 1, () => 0.1);
assert.ok(meteorState.obstacles[0].y > 35);

// 8. Superhero transformation at 3000 triggers jump, timer, and slow-mo
const heroState = createGameState(0);
startOrJump(heroState);
heroState.distance = 3000;
heroState.score = 3000;
heroState.obstacles.push({ type: "fence", x: 400, y: CONFIG.groundY - 48, w: 32, h: 48 });
const heroRes = stepGame(heroState, 1, () => 0.1);
assert.equal(heroRes.heroTransform, true);
assert.equal(heroState.heroTransformed, true);
assert.ok(heroState.heroAnimTimer > 0);
assert.equal(heroState.chick.isJumping, true);
// Obstacle moves at 0.25x speed during slow-mo
assert.equal(heroState.obstacles[0].x, 400 - heroState.speed * 0.25);

// 9. Paired crows force ducking (duck clears, standing hits)
const pairState = createGameState(0);
startOrJump(pairState);
pairState.distance = 300;
pairState.score = 300;
pairState.spawnTimer = 1;
stepGame(pairState, 1, () => 0.7); // roll > 0.64 and rng() > 0.45 -> paired crows
assert.equal(pairState.obstacles.length, 2);
assert.equal(pairState.obstacles[0].y, CONFIG.groundY - 56);
assert.equal(pairState.obstacles[1].y, CONFIG.groundY - 114);

const duckClear = createGameState(0);
duckClear.status = "running";
setDuck(duckClear, true);
duckClear.obstacles.push(
  { type: "bird", x: duckClear.chick.x, y: CONFIG.groundY - 56, w: 42, h: 26 },
  { type: "bird", x: duckClear.chick.x + 12, y: CONFIG.groundY - 114, w: 42, h: 26 }
);
const duckRes = stepGame(duckClear, 1, () => 0.1);
assert.equal(duckRes.crashed, false);

const standHit = createGameState(0);
startOrJump(standHit);
standHit.obstacles.push({ type: "bird", x: standHit.chick.x, y: CONFIG.groundY - 56, w: 42, h: 26 });
const standRes = stepGame(standHit, 1, () => 0.1);
assert.equal(standRes.crashed, true);

// 10. Nearby obstacle during superhero transform burns and never kills chick
const burnState = createGameState(0);
burnState.status = "running";
burnState.distance = 3000;
burnState.score = 3000;
burnState.obstacles.push({ type: "fence", x: burnState.chick.x + 40, y: CONFIG.groundY - 48, w: 32, h: 48 });
const bRes = stepGame(burnState, 1, () => 0.1);
assert.equal(bRes.crashed, false);
assert.equal(burnState.obstacles[0].burning, true);
for (let i = 0; i < 25; i++) {
  stepGame(burnState, 1, () => 0.1);
}
assert.equal(burnState.status, "running");
assert.equal(burnState.obstacles.filter((o) => o.burning).length, 0);

// 11. Spawn gaps are tighter like T-Rex Runner while remaining jumpable
const gapLow = createGameState(0);
gapLow.status = "running";
gapLow.spawnTimer = 1;
stepGame(gapLow, 1, () => 0.99);
assert.ok(gapLow.spawnTimer <= 78 && gapLow.spawnTimer >= 45);

const gapFast = createGameState(0);
gapFast.status = "running";
gapFast.speed = CONFIG.maxSpeed;
gapFast.spawnTimer = 1;
stepGame(gapFast, 1, () => 0.99);
assert.ok(gapFast.spawnTimer <= 48 && gapFast.spawnTimer >= 26);

// 12. System dark mode starts in night mode and preserves across restart
const darkState = createGameState(0, true);
assert.equal(darkState.isNight, true);
darkState.status = "running";
stepGame(darkState, 1, () => 0.1);
assert.equal(darkState.isNight, true);
darkState.status = "gameover";
const darkRestarted = startOrJump(darkState);
assert.equal(darkRestarted.systemDark, true);
assert.equal(darkRestarted.isNight, true);

// 13. Big boss dragon enters on random event pick ("dragon"), shoots fireballs, then exits
const dragonState = createGameState(0);
dragonState.status = "running";
dragonState.heroTransformed = true;
dragonState.distance = 3150;
dragonState.score = 3150;
stepGame(dragonState, 1, () => 0.1); // picks "dragon"
assert.ok(dragonState.bossDragon !== null);
assert.equal(dragonState.bossDragon.phase, "enter");

let firedCount = 0;
for (let i = 0; i < 340 && dragonState.bossDragon; i++) {
  dragonState.obstacles = dragonState.obstacles.filter((o) => o.x > dragonState.chick.x + 60);
  const before = dragonState.obstacles.filter((o) => o.type === "fireball").length;
  stepGame(dragonState, 1, () => 0.5);
  const after = dragonState.obstacles.filter((o) => o.type === "fireball").length;
  if (after > before) firedCount += after - before;
}
assert.ok(firedCount >= 3);
assert.equal(dragonState.bossDragon, null);
assert.ok(dragonState.nextEventScore > 3150);

// 14. God mode cheat prevents collision game over
const godState = createGameState(0);
godState.status = "running";
godState.godMode = true;
godState.obstacles.push({ type: "fence", x: godState.chick.x, y: CONFIG.groundY - 48, w: 32, h: 48 });
const godRes = stepGame(godState, 1, () => 0.1);
assert.equal(godRes.crashed, false);
assert.equal(godState.status, "running");

// 15. Typing "KEBAL" triggers cheat match and resets buffer
let buf = "";
let matched = false;
for (const ch of ["x", "k", "e", "b", "a", "l"]) {
  const res = processCheatKey(buf, ch);
  buf = res.buffer;
  matched = res.matched;
}
assert.equal(matched, true);
assert.equal(buf, "");

// 16. Big Genderuwo boss appears on random event pick ("genderuwo"), throws Tuyul, then exits
const gendState = createGameState(0);
gendState.status = "running";
gendState.heroTransformed = true;
gendState.distance = 3150;
gendState.score = 3150;
stepGame(gendState, 1, () => 0.35); // picks "genderuwo"
assert.ok(gendState.bossGenderuwo !== null);
assert.equal(gendState.bossGenderuwo.phase, "enter");

let plantedTuyul = false;
for (let i = 0; i < 360 && gendState.bossGenderuwo; i++) {
  gendState.obstacles = gendState.obstacles.filter((o) => o.x > gendState.chick.x + 60);
  stepGame(gendState, 1, () => (i % 2 === 0 ? 0.2 : 0.8));
  if (gendState.obstacles.some((o) => o.type === "tuyul" && !o.thrown && o.y === CONFIG.groundY - 56)) {
    plantedTuyul = true;
  }
}
assert.equal(plantedTuyul, true);
assert.equal(gendState.bossGenderuwo, null);

// 17. Meteor shower triggers on random event pick ("meteor")
const meteorEventState = createGameState(0);
meteorEventState.status = "running";
meteorEventState.heroTransformed = true;
meteorEventState.distance = 3150;
meteorEventState.score = 3150;
stepGame(meteorEventState, 1, () => 0.6); // picks "meteor"
assert.ok(meteorEventState.obstacles.filter((o) => o.type === "meteor").length >= 3);
assert.ok(meteorEventState.nextEventScore > 3150);

// 18. Big UFO boss appears on random event pick ("ufo"), shoots green lasers, then exits
const ufoState = createGameState(0);
ufoState.status = "running";
ufoState.heroTransformed = true;
ufoState.distance = 3150;
ufoState.score = 3150;
stepGame(ufoState, 1, () => 0.9); // picks "ufo"
assert.ok(ufoState.bossUfo !== null);
assert.equal(ufoState.bossUfo.phase, "enter");

let laserCount = 0;
for (let i = 0; i < 360 && ufoState.bossUfo; i++) {
  ufoState.obstacles = ufoState.obstacles.filter((o) => o.x > ufoState.chick.x + 60);
  const before = ufoState.obstacles.filter((o) => o.type === "laser").length;
  stepGame(ufoState, 1, () => 0.5);
  const after = ufoState.obstacles.filter((o) => o.type === "laser").length;
  if (after > before) laserCount += after - before;
}
assert.ok(laserCount >= 3);
assert.equal(ufoState.bossUfo, null);

console.log("All Anak Ayam Runner checks passed.");
