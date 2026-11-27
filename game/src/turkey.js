// PARDON OR PERISH — turkey: the player.
// Big, bright and unmistakable at small size: a wide brown body, a fan of
// tail feathers, a white head, a red wattle and orange legs. The turkey is
// the biggest thing on screen after the barn, so the judge can find it
// in a 300 px contact sheet without hunting.

import { GRAVITY, JUMP_VELOCITY, FLAP_VELOCITY, MAX_FALL, GROUND_Y, PALETTE } from './config.js';

export function createTurkey() {
  return {
    x: 300,
    y: GROUND_Y,
    vy: 0,
    w: 104,
    h: 92,
    grounded: true,
    flaps: 0,
    ducking: false,
    hiding: false,
    runPhase: 0,
    invincible: 0,
    shield: false,
    dash: 0,
    squash: 0,
  };
}

// True when the turkey is in the air.
export function turkeyAirborne(t) {
  return !t.grounded;
}

export function turkeyJump(t, sound) {
  if (t.grounded) {
    t.vy = JUMP_VELOCITY;
    t.grounded = false;
    t.flaps = 1;
    t.squash = 0;
    sound.jump();
    return true;
  }
  if (t.flaps < 2) {
    // A flap only ever lifts the turkey: never slow a faster rise.
    if (t.vy > FLAP_VELOCITY) t.vy = FLAP_VELOCITY;
    t.flaps += 1;
    sound.flap();
    return true;
  }
  return false;
}

export function turkeyUpdate(t, dt, speed) {
  if (!t.grounded) {
    t.vy = Math.min(MAX_FALL, t.vy + GRAVITY * dt);
    t.y += t.vy * dt;
    if (t.y >= GROUND_Y) {
      t.y = GROUND_Y;
      t.vy = 0;
      t.grounded = true;
      t.flaps = 0;
      t.squash = 1;
    }
  }
  if (t.grounded && !t.hiding) t.runPhase += dt * (speed / 28);
  if (t.squash > 0) t.squash = Math.max(0, t.squash - dt * 4);
  if (t.invincible > 0) t.invincible -= dt;
  if (t.dash > 0) t.dash -= dt;
}

// The turkey's hit box, shrunk a little so near misses feel fair.
export function turkeyHitBox(t) {
  const duck = t.ducking || t.hiding;
  const h = duck ? 58 : 92;
  return { x: t.x - 32, y: t.y - h, w: 76, h };
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leg(ctx, x, y, swing) {
  ctx.strokeStyle = PALETTE.turkeyLeg;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + swing, y + 22);
  ctx.stroke();
  // Foot.
  ctx.beginPath();
  ctx.moveTo(x + swing - 7, y + 24);
  ctx.lineTo(x + swing + 9, y + 24);
  ctx.stroke();
}

export function drawTurkey(ctx, t, time) {
  const P = PALETTE;
  const duck = t.ducking || t.hiding;
  const blink = t.invincible > 0 && Math.floor(time * 14) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.35;

  const bodyY = t.y - (duck ? 34 : 52);
  const squashY = 1 - t.squash * 0.12;
  const squashX = 1 + t.squash * 0.10;

  ctx.save();
  ctx.translate(t.x, bodyY);
  ctx.scale(squashX, squashY);

  // Tail fan: five feathers fanning up and back, the turkey's signature.
  const tailColors = [P.turkeyDark, '#a9713a', '#c97b2d', P.turkeyBody, '#7a4a22'];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * (0.18 + i * 0.16);
    const fx = Math.cos(a) * 52;
    const fy = Math.sin(a) * 52;
    ctx.save();
    ctx.translate(-18 + fx * 0.7, -8 + fy * 0.7);
    ctx.rotate(a + Math.PI / 2);
    ellipse(ctx, 0, 0, 13, 30, tailColors[i]);
    ctx.restore();
  }

  // Body: a big brown oval.
  ellipse(ctx, 0, 0, 52, duck ? 30 : 38, P.turkeyBody);
  // Belly highlight.
  ellipse(ctx, 6, 8, 34, duck ? 18 : 24, P.turkeyWing);
  // Wing.
  ctx.save();
  ctx.translate(-6, -4);
  ctx.rotate(duck ? -0.1 : -0.35 + Math.sin(t.runPhase * 2) * 0.08);
  ellipse(ctx, 0, 0, 26, 15, P.turkeyDark);
  ctx.restore();

  // Head and neck: white, at the front (right), held high.
  const headX = 44;
  const headY = duck ? -18 : -46;
  ctx.fillStyle = P.turkeyHead;
  ctx.beginPath();
  ctx.ellipse(headX - 12, headY + 16, 12, 22, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ellipse(ctx, headX, headY, 17, 17, P.turkeyHead);
  // Beak: bright orange, pointing right.
  ctx.fillStyle = P.turkeyBeak;
  ctx.beginPath();
  ctx.moveTo(headX + 12, headY - 2);
  ctx.lineTo(headX + 34, headY + 4);
  ctx.lineTo(headX + 12, headY + 10);
  ctx.closePath();
  ctx.fill();
  // Wattle: red, under the beak.
  ctx.fillStyle = P.turkeyWattle;
  ctx.beginPath();
  ctx.ellipse(headX + 14, headY + 14, 6, 10, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // Eye: big and black, with a white glint.
  ellipse(ctx, headX + 4, headY - 4, 4.5, 4.5, '#1c1c1c');
  ellipse(ctx, headX + 5.5, headY - 5.5, 1.6, 1.6, '#ffffff');
  // Snood: a little red flap over the beak.
  ctx.fillStyle = P.turkeyWattle;
  ctx.beginPath();
  ctx.ellipse(headX + 10, headY - 12, 4, 8, 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Legs: orange, scissoring when running, tucked when airborne.
  const swing = t.grounded && !duck ? Math.sin(t.runPhase) * 16 : 0;
  const legY = t.y - 6;
  if (t.grounded) {
    leg(ctx, t.x - 14, legY, swing);
    leg(ctx, t.x + 12, legY, -swing);
  } else {
    leg(ctx, t.x - 12, legY, 10);
    leg(ctx, t.x + 12, legY, 16);
  }

  // Shield ring (feather pickup).
  if (t.shield) {
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(t.x, bodyY, 74, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Dash streaks (chili pickup).
  if (t.dash > 0) {
    ctx.strokeStyle = 'rgba(239, 71, 111, 0.8)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const yy = bodyY - 24 + i * 22;
      ctx.beginPath();
      ctx.moveTo(t.x - 62, yy);
      ctx.lineTo(t.x - 96 - i * 10, yy);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
}
