// PARDON OR PERISH — main: the game loop, the state machine, the HUD.
// One clear job: wire input, turkey, farmer, world and sound together and
// own the run (score, lives, the farmer's gap, stages, win and lose).
// States: title -> play -> escaped | caught. A URL ?shot= pose freezes a
// fixed scene for screenshots; otherwise the game plays live.

import {
  VIEW_W, VIEW_H, GROUND_Y, TURKEY_X, STAGES, STAGE_LENGTH_M,
  TOTAL_DISTANCE_M, METERS_PER_PIXEL, GAP_START, GAP_DRAIN_PER_SEC,
  GAP_HIT_PENALTY, GAP_CORN_BONUS, GAP_STAGE_BONUS, GAP_HIDE_RECOVER_PER_SEC,
  LIVES_START, PALETTE,
} from './config.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { createTurkey, turkeyJump, turkeyUpdate, turkeyHitBox, drawTurkey } from './turkey.js';
import { createFarmer, farmerX, farmerUpdate, drawFarmer, drawFarmerCaught } from './farmer.js';
import {
  createWorld, worldReset, worldUpdate, worldDrawBackground, worldDrawItems,
  worldDrawHideCover, drawFreedomGate, stageForDistance,
} from './world.js';
import { parseShotParams, buildPose } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const sound = createSound();

const game = {
  state: 'title',
  score: 0,
  lives: LIVES_START,
  gap: GAP_START,
  muted: false,
  paused: false,
  time: 0,
  slowT: 0,
  spottedPlayed: false,
  frozen: false,
  endReason: '',
  finalScore: 0,
};

const turkey = createTurkey();
const farmer = createFarmer();
let world = createWorld(1);

function stageSpeed() {
  const base = STAGES[world.stage].speed;
  let s = base;
  if (turkey.dash > 0) s *= 1.5;
  if (game.slowT > 0) s *= 0.55;
  if (turkey.hiding) s = 0;
  return s;
}

function startRun(seed) {
  worldReset(world, seed);
  turkey.x = TURKEY_X;
  turkey.y = GROUND_Y;
  turkey.vy = 0;
  turkey.grounded = true;
  turkey.flaps = 0;
  turkey.ducking = false;
  turkey.hiding = false;
  turkey.invincible = 0;
  turkey.shield = false;
  turkey.dash = 0;
  game.state = 'play';
  game.score = 0;
  game.lives = LIVES_START;
  game.gap = GAP_START;
  game.slowT = 0;
  game.spottedPlayed = false;
}

function endRun(escaped, reason) {
  game.state = escaped ? 'escaped' : 'caught';
  game.endReason = reason;
  game.finalScore = Math.floor(game.score);
  if (escaped) sound.escaped();
  else sound.caught();
}

// Apply a screenshot pose: fixed scene, frozen, rendered once.
function applyPose(pose) {
  const seed = 1;
  worldReset(world, seed);
  world.scrollX = pose.distanceM / METERS_PER_PIXEL;
  world.distanceM = pose.distanceM;
  world.stage = stageForDistance(pose.distanceM);
  world.obstacles = [];
  world.pickups = [];
  world.hides = [];
  const turkeyWorldX = world.scrollX + TURKEY_X;
  for (const o of pose.obstacles) {
    const wx = turkeyWorldX + o.dx;
    const dims = { fence: [26, 76], pumpkin: [54, 46], mud: [120, 16], knife: [24, 88], oven: [122, 110], pot: [72, 62], pin: [66, 28] }[o.kind];
    const ob = { kind: o.kind, wx, w: dims[0], h: dims[1], y: GROUND_Y - dims[1], hit: false, passed: false };
    if (o.kind === 'knife') {
      ob.state = o.stuck ? 'stuck' : 'falling';
      ob.vy = 720;
      ob.stickT = 3.0;
      if (o.falling) ob.y = GROUND_Y - 320;
      if (o.stuck) ob.y = GROUND_Y - dims[1];
    }
    if (o.kind === 'pin') ob.vx = 120;
    world.obstacles.push(ob);
  }
  for (const p of pose.pickups) {
    world.pickups.push({ kind: p.kind, wx: turkeyWorldX + p.dx, y: p.y, w: 30, h: 42, taken: false, bob: 0 });
  }
  for (const h of pose.hides) {
    const dims = h.kind === 'hay' ? { w: 112, h: 92 } : h.kind === 'corn' ? { w: 92, h: 132 } : { w: 104, h: 84 };
    world.hides.push({ kind: h.kind, wx: turkeyWorldX + h.dx, ...dims });
  }
  turkey.x = pose.turkey.x || TURKEY_X;
  turkey.y = pose.turkey.y;
  turkey.vy = pose.turkey.vy;
  turkey.grounded = pose.turkey.grounded;
  turkey.ducking = pose.turkey.ducking;
  turkey.hiding = pose.turkey.hiding;
  turkey.runPhase = 0.6;
  game.state = pose.state;
  game.score = pose.score;
  game.lives = pose.lives;
  game.gap = pose.gap;
  game.finalScore = pose.score;
  game.frozen = true;
}

function update(dt) {
  game.time += dt;

  if (game.state === 'title') {
    if (input.jumpPressed()) {
      sound.unlock();
      startRun((Date.now() % 100000) + 1);
    }
    return;
  }

  if (game.state === 'escaped' || game.state === 'caught') {
    if (input.restartPressed()) {
      sound.unlock();
      startRun((Date.now() % 100000) + 1);
    }
    return;
  }

  // --- play ---
  if (input.pausePressed()) game.paused = !game.paused;
  if (game.paused) return;
  if (input.mutePressed()) game.muted = sound.toggleMute();

  const speed = stageSpeed();
  const duckHeld = input.duckHeld();

  if (input.jumpPressed()) {
    sound.unlock();
    turkeyJump(turkey, sound);
  }
  turkey.ducking = duckHeld && turkey.grounded;
  turkeyUpdate(turkey, dt, speed);

  // Hiding: ducking inside a hiding spot recovers the gap.
  const box = turkeyHitBox(turkey);
  const events = worldUpdate(world, dt, speed, box, duckHeld);
  turkey.hiding = !!events.hideSpot;
  if (turkey.hiding) {
    game.gap = Math.min(100, game.gap + GAP_HIDE_RECOVER_PER_SEC * dt);
  } else {
    game.gap = Math.max(0, game.gap - GAP_DRAIN_PER_SEC * dt);
  }

  // Score grows with distance.
  game.score += speed * dt * 0.15;

  if (events.pickup === 'corn') {
    game.score += 50;
    game.gap = Math.min(100, game.gap + GAP_CORN_BONUS);
    sound.pickup();
  } else if (events.pickup === 'chili') {
    turkey.dash = 2.0;
    turkey.invincible = Math.max(turkey.invincible, 2.0);
    game.score += 80;
    sound.dash();
  } else if (events.pickup === 'feather') {
    turkey.shield = true;
    game.score += 80;
    sound.shield();
  }

  if (events.mud) {
    game.slowT = 0.7;
  }

  if (events.stageUp >= 0) {
    game.score += 200;
    game.gap = Math.min(100, game.gap + GAP_STAGE_BONUS);
    sound.stage();
  }

  if (events.hit) {
    if (turkey.invincible > 0 || turkey.dash > 0) {
      // Dash / invincibility ploughs through.
      game.score += 25;
    } else if (turkey.shield) {
      turkey.shield = false;
      turkey.invincible = 2.0;
      sound.hit();
    } else {
      game.lives -= 1;
      game.gap = Math.max(0, game.gap - GAP_HIT_PENALTY);
      turkey.invincible = 2.0;
      sound.hit();
      if (game.lives <= 0) {
        endRun(false, 'The farmer caught you at the ' + STAGES[world.stage].name.toLowerCase() + '.');
        return;
      }
    }
  }

  // Farmer closing in: warn and play the spotted sting once per approach.
  if (game.gap < 30 && !game.spottedPlayed) {
    game.spottedPlayed = true;
    sound.spotted();
  }
  if (game.gap > 55) game.spottedPlayed = false;

  if (game.slowT > 0) game.slowT -= dt;

  // Win: reach the Freedom Gate.
  if (world.distanceM >= TOTAL_DISTANCE_M) {
    game.score += 500;
    endRun(true, 'You reached the Freedom Gate — no dinner today!');
    return;
  }
  // Lose: the farmer closes the gap.
  if (game.gap <= 0) {
    endRun(false, 'The farmer closed in and grabbed you.');
    return;
  }

  farmerUpdate(farmer, dt, speed, turkey.hiding);
}

function drawHud() {
  const P = PALETTE;
  // Top bar.
  ctx.fillStyle = P.hudBar;
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.textBaseline = 'middle';
  // Score (left).
  ctx.fillStyle = P.hudText;
  ctx.font = '900 30px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE ' + Math.floor(game.score), 22, 33);
  // Distance + progress bar (centre).
  const dist = Math.min(TOTAL_DISTANCE_M, Math.floor(world.distanceM));
  ctx.textAlign = 'center';
  ctx.fillStyle = P.hudGold;
  ctx.fillText('DISTANCE ' + dist + 'm / ' + TOTAL_DISTANCE_M + 'm', VIEW_W / 2, 24);
  ctx.fillStyle = 'rgba(255, 243, 214, 0.25)';
  ctx.fillRect(VIEW_W / 2 - 190, 44, 380, 10);
  ctx.fillStyle = P.hudGold;
  ctx.fillRect(VIEW_W / 2 - 190, 44, 380 * (dist / TOTAL_DISTANCE_M), 10);
  // Gate tick at the end of the bar.
  ctx.fillStyle = '#4d7c0f';
  ctx.fillRect(VIEW_W / 2 + 186, 40, 8, 18);
  // Lives (right).
  ctx.textAlign = 'right';
  ctx.fillStyle = P.hudText;
  ctx.fillText('LIVES ', VIEW_W - 150, 33);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < game.lives ? P.hudRed : 'rgba(255,255,255,0.25)';
    const hx = VIEW_W - 138 + i * 36;
    ctx.beginPath();
    ctx.moveTo(hx, 40);
    ctx.bezierCurveTo(hx - 12, 26, hx - 22, 34, hx, 48);
    ctx.bezierCurveTo(hx + 22, 34, hx + 12, 26, hx, 40);
    ctx.fill();
  }
  // Stage chip (top-right, under the bar).
  ctx.fillStyle = 'rgba(59, 35, 20, 0.85)';
  const chip = STAGES[world.stage].chip;
  ctx.font = '900 20px sans-serif';
  const chipW = ctx.measureText(chip).width + 28;
  ctx.fillRect(VIEW_W - chipW - 16, 74, chipW, 34);
  ctx.fillStyle = P.hudGold;
  ctx.textAlign = 'center';
  ctx.fillText(chip, VIEW_W - chipW / 2 - 16, 92);

  // Farmer gap bar (top-left, under the bar): red, shrinks as he closes in.
  const gapW = 300;
  ctx.fillStyle = 'rgba(59, 35, 20, 0.85)';
  ctx.fillRect(16, 74, gapW + 92, 34);
  ctx.fillStyle = P.hudText;
  ctx.font = '900 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FARMER', 26, 92);
  ctx.fillStyle = 'rgba(255, 243, 214, 0.25)';
  ctx.fillRect(108, 82, 200, 18);
  ctx.fillStyle = game.gap < 30 ? '#ff3b30' : '#ef476f';
  ctx.fillRect(108, 82, 200 * (game.gap / 100), 18);
  if (game.gap < 30 && game.state === 'play') {
    ctx.fillStyle = Math.floor(game.time * 6) % 2 === 0 ? '#ff3b30' : P.hudText;
    ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FARMER CLOSING IN!', 16, 132);
  }
}

function drawTitle() {
  const P = PALETTE;
  // The farmyard behind the scene, with the turkey and farmer on the
  // LEFT, fully visible — never hidden behind the how-to card.
  worldDrawBackground(ctx, 0, 0, game.time);
  worldDrawItems(ctx, world, game.time);
  drawTurkey(ctx, turkey, game.time);
  drawFarmer(ctx, farmer, farmerX(game.gap), game.gap, game.time);

  // Title banner across the top.
  ctx.fillStyle = 'rgba(59, 35, 20, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, 128);
  ctx.fillStyle = P.hudGold;
  ctx.font = '900 72px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PARDON OR PERISH', VIEW_W / 2, 58);
  ctx.fillStyle = P.hudText;
  ctx.font = 'italic 28px sans-serif';
  ctx.fillText('The turkey who refused to be dinner.', VIEW_W / 2, 104);

  // How-to card on the RIGHT, clear of the turkey and farmer.
  ctx.fillStyle = 'rgba(255, 248, 231, 0.96)';
  ctx.strokeStyle = P.titleInk;
  ctx.lineWidth = 3;
  const cx = 560;
  const cy = 360;
  const cw = 680;
  const ch = 250;
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = P.titleInk;
  ctx.font = '25px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Outrun the farmer, dodge the oven', VIEW_W - 400, cy + 38);
  ctx.fillText('and the carving knives. Hide in the', VIEW_W - 400, cy + 72);
  ctx.fillText('hay and corn. Reach the Freedom', VIEW_W - 400, cy + 106);
  ctx.fillText('Gate at 3000 m.', VIEW_W - 400, cy + 140);
  ctx.font = '900 24px sans-serif';
  ctx.fillStyle = '#2e7d32';
  ctx.fillText('SPACE / CLICK — jump (again to flap)', VIEW_W - 400, cy + 178);
  ctx.fillText('S / ↓ — duck & hide', VIEW_W - 400, cy + 208);
  const pulse = 0.7 + Math.sin(game.time * 4) * 0.3;
  ctx.fillStyle = `rgba(194, 57, 43, ${pulse})`;
  ctx.font = '900 28px sans-serif';
  ctx.fillText('PRESS SPACE OR CLICK TO RUN', VIEW_W - 400, cy + 238);
}

function drawEnd(escaped) {
  const P = PALETTE;
  if (escaped) {
    // Forest clearing: the turkey is free.
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grad.addColorStop(0, '#ffe9a8');
    grad.addColorStop(1, '#cde8a8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y);
    ctx.fillStyle = '#5d9150';
    for (let i = 0; i < 9; i++) {
      const tx = 60 + i * 140;
      ctx.beginPath();
      ctx.moveTo(tx, GROUND_Y);
      ctx.lineTo(tx + 45, GROUND_Y - 170 - (i % 3) * 30);
      ctx.lineTo(tx + 90, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#7fb069';
    ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    drawTurkey(ctx, turkey, game.time);
    // A pardon seal.
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath();
    ctx.arc(1080, 180, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#c0392b';
    ctx.font = '900 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PARDON', 1080, 174);
    ctx.font = '900 18px sans-serif';
    ctx.fillText('GRANTED', 1080, 198);
  } else {
    // Dusk farmyard: the farmer holds the turkey.
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grad.addColorStop(0, '#e8a87c');
    grad.addColorStop(1, '#c97b4a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y);
    ctx.fillStyle = '#8a6a3e';
    ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    drawFarmerCaught(ctx, VIEW_W / 2, GROUND_Y, game.time);
  }

  // End banner.
  ctx.fillStyle = 'rgba(59, 35, 20, 0.90)';
  ctx.fillRect(0, 180, VIEW_W, 200);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (escaped) {
    ctx.fillStyle = '#7ee787';
    ctx.font = '900 84px sans-serif';
    ctx.fillText('PARDONED!', VIEW_W / 2, 236);
    ctx.fillStyle = P.hudText;
    ctx.font = '28px sans-serif';
    ctx.fillText('You reached the Freedom Gate — no dinner today!', VIEW_W / 2, 296);
  } else {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = '900 84px sans-serif';
    ctx.fillText('CAUGHT!', VIEW_W / 2, 236);
    ctx.fillStyle = P.hudText;
    ctx.font = '28px sans-serif';
    ctx.fillText(game.endReason || 'Dinner is served… almost.', VIEW_W / 2, 296);
  }
  ctx.fillStyle = P.hudGold;
  ctx.font = '900 30px sans-serif';
  ctx.fillText('SCORE ' + game.finalScore, VIEW_W / 2, 340);
  const pulse = 0.7 + Math.sin(game.time * 4) * 0.3;
  ctx.fillStyle = `rgba(255, 243, 214, ${pulse})`;
  ctx.font = '900 28px sans-serif';
  ctx.fillText('PRESS R OR CLICK TO RUN AGAIN', VIEW_W / 2, 366);
}

function draw() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (game.state === 'title') {
    drawTitle();
    return;
  }
  if (game.state === 'escaped' || game.state === 'caught') {
    drawEnd(game.state === 'escaped');
    return;
  }
  // Play.
  worldDrawBackground(ctx, world.stage, world.scrollX, game.time);
  // Freedom Gate when it is near.
  const gateWorldX = TOTAL_DISTANCE_M / METERS_PER_PIXEL;
  const gateSX = gateWorldX - world.scrollX;
  if (gateSX > -300 && gateSX < VIEW_W + 300) drawFreedomGate(ctx, gateSX);
  worldDrawItems(ctx, world, game.time);
  drawTurkey(ctx, turkey, game.time);
  const fx = farmerX(game.gap);
  drawFarmer(ctx, farmer, fx, game.gap, game.time);
  // Hide cover in front of the turkey when it hides.
  if (turkey.hiding) {
    const spot = world.hides.find((h) => {
      const sx = h.wx - world.scrollX;
      return turkey.x + 40 > sx - 10 && turkey.x + 40 < sx + h.w + 10;
    });
    if (spot) worldDrawHideCover(ctx, { ...spot, sx: spot.wx - world.scrollX });
  }
  // Pause veil.
  if (game.paused) {
    ctx.fillStyle = 'rgba(59, 35, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff3d6';
    ctx.font = '900 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  }
  drawHud();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) {
    update(dt);
    input.endFrame();
  }
  draw();
  requestAnimationFrame(frame);
}

// A screenshot pose freezes a fixed scene; otherwise the game plays live.
const params = parseShotParams();
if (params.shot) {
  const pose = buildPose(params.shot);
  applyPose(pose);
  draw();
} else {
  requestAnimationFrame(frame);
}
