const assert = require("node:assert/strict");
const {
  CONFIG,
  createGameState,
  getChickBox,
  startOrJump,
  setDuck,
  stepGame,
} = require("./game.js");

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

console.log("All Anak Ayam Runner checks passed.");
