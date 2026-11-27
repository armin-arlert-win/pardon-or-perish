// PARDON OR PERISH — world: stages, scrolling, obstacles, pickups and
// hiding spots, plus every background and prop drawing.
// One clear job: everything the turkey runs through. The world scrolls left
// at the stage speed; obstacles spawn ahead by the stage's weights; the
// turkey's distance in metres comes from the scroll. Collision is plain
// AABB, and a near miss is a fair miss: hit boxes are shrunk a little.

import {
  VIEW_W, VIEW_H, GROUND_Y, STAGES, STAGE_LENGTH_M, TOTAL_DISTANCE_M,
  METERS_PER_PIXEL, SPAWN_AHEAD_X, SPAWN_MIN_GAP, PALETTE,
} from './config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stageForDistance(distanceM) {
  if (distanceM >= STAGE_LENGTH_M * 2) return 2;
  if (distanceM >= STAGE_LENGTH_M) return 1;
  return 0;
}

export function createWorld(seed) {
  return {
    rng: mulberry32(seed),
    scrollX: 0,
    distanceM: 0,
    stage: 0,
    obstacles: [],
    pickups: [],
    hides: [],
    nextSpawnX: 900,
    time: 0,
  };
}

export function worldReset(w, seed) {
  w.rng = mulberry32(seed);
  w.scrollX = 0;
  w.distanceM = 0;
  w.stage = 0;
  w.obstacles = [];
  w.pickups = [];
  w.hides = [];
  w.nextSpawnX = 900;
  w.time = 0;
}

function pickWeighted(rng, weights) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let r = rng() * total;
  for (const k in weights) {
    r -= weights[k];
    if (r <= 0) return k;
  }
  return Object.keys(weights)[0];
}

function obstacleRect(kind) {
  switch (kind) {
    case 'fence': return { w: 26, h: 76 };
    case 'pumpkin': return { w: 54, h: 46 };
    case 'mud': return { w: 120, h: 16 };
    case 'knife': return { w: 24, h: 88 };
    case 'oven': return { w: 122, h: 110 };
    case 'pot': return { w: 72, h: 62 };
    case 'pin': return { w: 66, h: 28 };
    default: return { w: 40, h: 40 };
  }
}

function spawnAt(w, wx) {
  const stage = STAGES[w.stage];
  const kind = pickWeighted(w.rng, stage.spawn);
  if (kind === 'corn') {
    // Corn is a pickup, not an obstacle.
    const y = w.rng() < 0.5 ? GROUND_Y - 46 : GROUND_Y - 150;
    w.pickups.push({ kind: 'corn', wx, y, w: 30, h: 42, taken: false, bob: w.rng() * 6 });
    return;
  }
  if (kind === 'hide') {
    // A hiding spot of this stage's kind: hay in the farmyard, tall corn
    // in the field, a big pot in the kitchen.
    const hideKind = stage.hideKind;
    const dims = hideKind === 'hay' ? { w: 112, h: 92 } : hideKind === 'corn' ? { w: 92, h: 132 } : { w: 104, h: 84 };
    w.hides.push({ kind: hideKind, wx, ...dims });
    return;
  }
  const r = obstacleRect(kind);
  const ob = { kind, wx, w: r.w, h: r.h, y: GROUND_Y - r.h, hit: false, passed: false };
  if (kind === 'knife') {
    // Falls from the sky onto a fixed ground spot, then sticks.
    ob.y = -90;
    ob.vy = 720;
    ob.state = 'falling';
    ob.stickT = 0;
  }
  if (kind === 'pin') {
    ob.vx = 120; // rolls toward the turkey on top of the scroll.
  }
  if (kind === 'chili' || kind === 'feather') {
    w.pickups.push({ kind, wx, y: GROUND_Y - 150, w: 34, h: 34, taken: false, bob: 0 });
    return;
  }
  w.obstacles.push(ob);
}

function spawnPickups(w, wx) {
  // Sometimes a bonus pickup floats above an obstacle or alone.
  const r = w.rng();
  if (r < 0.22) {
    const kind = w.rng() < 0.6 ? 'chili' : 'feather';
    w.pickups.push({ kind, wx: wx + 60, y: GROUND_Y - 150, w: 34, h: 34, taken: false, bob: 0 });
  } else if (r < 0.55) {
    w.pickups.push({ kind: 'corn', wx: wx + 40, y: GROUND_Y - 46, w: 30, h: 42, taken: false, bob: w.rng() * 6 });
  }
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Advance the world one frame. Returns events for main.js:
// { hit, mud, pickup, hideSpot, stageUp }.
export function worldUpdate(w, dt, speed, turkeyBox, duckHeld) {
  const events = { hit: null, mud: false, pickup: null, hideSpot: null, stageUp: -1 };
  w.time += dt;
  const prevStage = w.stage;
  w.scrollX += speed * dt;
  w.distanceM = w.scrollX * METERS_PER_PIXEL;
  w.stage = stageForDistance(w.distanceM);
  if (w.stage !== prevStage) events.stageUp = w.stage;

  // Spawn ahead.
  while (w.nextSpawnX < w.scrollX + SPAWN_AHEAD_X) {
    spawnAt(w, w.nextSpawnX);
    spawnPickups(w, w.nextSpawnX);
    w.nextSpawnX += SPAWN_MIN_GAP + w.rng() * 260;
  }

  const leftEdge = w.scrollX - 300;
  const rightEdge = w.scrollX + VIEW_W + 200;

  // Obstacles: move, fall, collide, cull.
  for (const ob of w.obstacles) {
    if (ob.kind === 'knife' && ob.state === 'falling') {
      ob.y += ob.vy * dt;
      if (ob.y >= GROUND_Y - ob.h) {
        ob.y = GROUND_Y - ob.h;
        ob.state = 'stuck';
        ob.stickT = 3.0;
      }
    } else if (ob.kind === 'knife' && ob.state === 'stuck') {
      ob.stickT -= dt;
    }
    if (ob.kind === 'pin') ob.wx -= ob.vx * dt;
    const sx = ob.wx - w.scrollX;
    const box = { x: sx, y: ob.y, w: ob.w, h: ob.h };
    if (!ob.hit && !ob.passed && overlaps(turkeyBox, box)) {
      if (ob.kind === 'mud') {
        events.mud = true;
      } else {
        ob.hit = true;
        events.hit = ob.kind;
      }
    }
    if (sx + ob.w < -200 || (ob.kind === 'knife' && ob.state === 'stuck' && ob.stickT <= 0)) ob.passed = true;
  }
  w.obstacles = w.obstacles.filter((o) => !o.passed && o.wx - w.scrollX < rightEdge && o.wx > leftEdge - 400);

  // Pickups.
  for (const p of w.pickups) {
    const sx = p.wx - w.scrollX;
    const box = { x: sx - 8, y: p.y - 8, w: p.w + 16, h: p.h + 16 };
    if (!p.taken && overlaps(turkeyBox, box)) {
      p.taken = true;
      events.pickup = p.kind;
    }
  }
  w.pickups = w.pickups.filter((p) => !p.taken && p.wx - w.scrollX > -100 && p.wx < rightEdge);

  // Hiding spots: the turkey can hide when it ducks inside one.
  let spot = null;
  for (const h of w.hides) {
    const sx = h.wx - w.scrollX;
    if (turkeyBox.x + turkeyBox.w / 2 > sx - 10 && turkeyBox.x + turkeyBox.w / 2 < sx + h.w + 10) {
      spot = { ...h, sx };
      break;
    }
  }
  if (spot && duckHeld) events.hideSpot = spot;
  w.hides = w.hides.filter((h) => h.wx - w.scrollX > -200 && h.wx < rightEdge);

  return events;
}

// ---------- drawing ----------

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBarn(ctx, x, y, s) {
  const P = PALETTE;
  ctx.fillStyle = P.barnRed;
  ctx.fillRect(x, y - 150 * s, 170 * s, 150 * s);
  ctx.fillStyle = P.barnRoof;
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, y - 150 * s);
  ctx.lineTo(x + 85 * s, y - 205 * s);
  ctx.lineTo(x + 182 * s, y - 150 * s);
  ctx.closePath();
  ctx.fill();
  // Door.
  ctx.fillStyle = P.barnDark;
  ctx.fillRect(x + 60 * s, y - 88 * s, 50 * s, 88 * s);
  ctx.strokeStyle = '#f5f0e6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 85 * s, y - 88 * s);
  ctx.lineTo(x + 85 * s, y);
  ctx.stroke();
  // Loft window.
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x + 70 * s, y - 132 * s, 30 * s, 26 * s);
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ellipse(ctx, x, y, 42 * s, 20 * s, 'rgba(255,255,255,0.9)');
  ellipse(ctx, x + 30 * s, y + 6 * s, 30 * s, 16 * s, 'rgba(255,255,255,0.9)');
  ellipse(ctx, x - 32 * s, y + 8 * s, 26 * s, 14 * s, 'rgba(255,255,255,0.9)');
}

export function worldDrawBackground(ctx, stage, scrollX, time) {
  const S = STAGES[stage];
  const P = PALETTE;
  // Sky.
  const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  grad.addColorStop(0, S.skyTop);
  grad.addColorStop(1, S.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y);
  // Sun.
  ellipse(ctx, 1120, 96, 52, 52, P.sun);
  ellipse(ctx, 1120, 96, 40, 40, '#ffedb0');
  // Clouds drift slowly.
  drawCloud(ctx, ((300 - scrollX * 0.12) % 1400 + 1400) % 1400 - 80, 90, 1);
  drawCloud(ctx, ((900 - scrollX * 0.08) % 1500 + 1500) % 1500 - 100, 150, 0.8);
  drawCloud(ctx, ((600 - scrollX * 0.15) % 1300 + 1300) % 1300 - 60, 60, 0.7);

  if (S.indoor) {
    // Kitchen wall: warm tiles and a window with autumn trees outside.
    ctx.fillStyle = '#f2e3c2';
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y);
    ctx.fillStyle = '#e8d5ac';
    for (let x = 0; x < VIEW_W; x += 64) {
      ctx.fillRect(x, 300, 2, GROUND_Y - 300);
    }
    ctx.fillRect(0, 300, VIEW_W, 2);
    // Window.
    ctx.fillStyle = '#8fb8d8';
    ctx.fillRect(880, 90, 260, 170);
    ctx.fillStyle = '#7fb069';
    ctx.beginPath();
    ctx.moveTo(880, 260);
    ctx.lineTo(960, 170);
    ctx.lineTo(1040, 260);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff8e7';
    ctx.lineWidth = 8;
    ctx.strokeRect(880, 90, 260, 170);
    ctx.beginPath();
    ctx.moveTo(1010, 90);
    ctx.lineTo(1010, 260);
    ctx.moveTo(880, 175);
    ctx.lineTo(1140, 175);
    ctx.stroke();
    // Hanging pots.
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(180, 0);
    ctx.lineTo(180, 60);
    ctx.stroke();
    ellipse(ctx, 180, 92, 34, 22, '#3b3b3b');
    ctx.beginPath();
    ctx.moveTo(300, 0);
    ctx.lineTo(300, 60);
    ctx.stroke();
    ellipse(ctx, 300, 92, 30, 20, '#5b5b5b');
  } else {
    // Distant hills.
    ctx.fillStyle = stage === 1 ? '#8aab5a' : '#9dbb6a';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= VIEW_W; x += 80) {
      ctx.lineTo(x, GROUND_Y - 60 - Math.sin((x + scrollX * 0.3) * 0.004) * 26);
    }
    ctx.lineTo(VIEW_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Barn (farmyard) or corn rows (cornfield).
    if (stage === 0) {
      drawBarn(ctx, 880 - ((scrollX * 0.4) % 900), GROUND_Y, 1);
      drawBarn(ctx, 240 - ((scrollX * 0.4) % 900), GROUND_Y, 0.7);
    } else {
      ctx.fillStyle = '#4d7c0f';
      for (let i = 0; i < 7; i++) {
        const cx = ((i * 190 - scrollX * 0.5) % 1400 + 1400) % 1400 - 80;
        ctx.fillRect(cx, GROUND_Y - 190, 14, 190);
        ellipse(ctx, cx + 7, GROUND_Y - 200, 34, 52, '#5d9150');
      }
    }
    // Fence line along the ground.
    ctx.strokeStyle = PALETTE.fence;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 34);
    ctx.lineTo(VIEW_W, GROUND_Y - 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 58);
    ctx.lineTo(VIEW_W, GROUND_Y - 58);
    ctx.stroke();
    for (let x = 20; x < VIEW_W; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 70);
      ctx.lineTo(x, GROUND_Y);
      ctx.stroke();
    }
  }

  // Ground.
  if (S.indoor) {
    // Checkered kitchen floor.
    for (let x = 0; x < VIEW_W; x += 64) {
      for (let yy = 0; yy < 2; yy++) {
        ctx.fillStyle = (x / 64 + yy) % 2 === 0 ? '#e8dcc3' : '#c9b18a';
        ctx.fillRect(x, GROUND_Y + yy * 50, 64, 50);
      }
    }
  } else {
    ctx.fillStyle = S.ground;
    ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    ctx.fillStyle = S.groundDark;
    ctx.fillRect(0, GROUND_Y, VIEW_W, 10);
    // Grass tufts.
    ctx.strokeStyle = S.groundDark;
    ctx.lineWidth = 3;
    for (let x = 30; x < VIEW_W; x += 70) {
      const gx = ((x - scrollX * 1.0) % 1400 + 1400) % 1400 - 40;
      ctx.beginPath();
      ctx.moveTo(gx, GROUND_Y + 34);
      ctx.lineTo(gx - 6, GROUND_Y + 18);
      ctx.moveTo(gx + 6, GROUND_Y + 34);
      ctx.lineTo(gx + 10, GROUND_Y + 20);
      ctx.stroke();
    }
  }
  // Dirt strip at the very bottom.
  ctx.fillStyle = PALETTE.dirt;
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
}

function drawFence(ctx, sx, y, w, h) {
  const P = PALETTE;
  ctx.fillStyle = P.fence;
  ctx.fillRect(sx, y, 8, h);
  ctx.fillRect(sx + w - 8, y, 8, h);
  ctx.fillRect(sx - 6, y + 12, w + 12, 9);
  ctx.fillRect(sx - 6, y + 38, w + 12, 9);
}

function drawPumpkin(ctx, sx, y, w, h) {
  const P = PALETTE;
  ellipse(ctx, sx + w / 2, y + h / 2, w / 2, h / 2, P.pumpkin);
  ellipse(ctx, sx + w / 2, y + h / 2, w / 2 - 10, h / 2 - 3, P.pumpkinDark);
  ctx.fillStyle = '#4d7c0f';
  ctx.fillRect(sx + w / 2 - 3, y - 8, 6, 12);
  // Face.
  ctx.fillStyle = '#3b2314';
  ctx.beginPath();
  ctx.moveTo(sx + 12, y + 16);
  ctx.lineTo(sx + 22, y + 24);
  ctx.lineTo(sx + 12, y + 26);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + w - 12, y + 16);
  ctx.lineTo(sx + w - 22, y + 24);
  ctx.lineTo(sx + w - 12, y + 26);
  ctx.closePath();
  ctx.fill();
}

function drawMud(ctx, sx, y, w, h) {
  ctx.fillStyle = '#6b4a2b';
  ellipse(ctx, sx + w / 2, y + h / 2, w / 2, h, '#6b4a2b');
  ellipse(ctx, sx + w / 2, y + h / 2, w / 2 - 14, h - 4, '#7d5a38');
  ctx.fillStyle = '#8a6a3e';
  ctx.font = '900 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MUD', sx + w / 2, y + h / 2 + 5);
}

function drawKnife(ctx, sx, y, w, h, stuck) {
  const P = PALETTE;
  ctx.save();
  ctx.translate(sx + w / 2, y + h / 2);
  ctx.rotate(stuck ? 0.12 : -0.25);
  // Blade.
  ctx.fillStyle = P.knifeBlade;
  ctx.beginPath();
  ctx.moveTo(-7, -h / 2);
  ctx.lineTo(7, -h / 2);
  ctx.lineTo(0, h / 2 - 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9aa5ad';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -h / 2);
  ctx.lineTo(0, h / 2 - 18);
  ctx.stroke();
  // Handle.
  ctx.fillStyle = P.knifeHandle;
  ctx.fillRect(-6, h / 2 - 20, 12, 20);
  ctx.restore();
}

function drawOven(ctx, sx, y, w, h, time) {
  const P = PALETTE;
  // Body.
  ctx.fillStyle = P.ovenBody;
  ctx.fillRect(sx, y, w, h);
  ctx.strokeStyle = '#b9b2a4';
  ctx.lineWidth = 3;
  ctx.strokeRect(sx, y, w, h);
  // Door window with fire glow.
  const flick = 0.75 + Math.sin(time * 9) * 0.25;
  ctx.fillStyle = P.ovenDark;
  ctx.fillRect(sx + 14, y + 34, w - 28, 52);
  ctx.fillStyle = `rgba(255, 122, 26, ${flick})`;
  ctx.fillRect(sx + 20, y + 40, w - 40, 40);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(sx + w / 2 - 16, y + 76);
  ctx.lineTo(sx + w / 2, y + 48);
  ctx.lineTo(sx + w / 2 + 16, y + 76);
  ctx.closePath();
  ctx.fill();
  // Dial + handle.
  ellipse(ctx, sx + 22, y + 16, 8, 8, '#3b3b3b');
  ctx.fillStyle = '#3b3b3b';
  ctx.fillRect(sx + 14, y + 22, w - 28, 6);
  // HOT label.
  ctx.fillStyle = '#d7263d';
  ctx.font = '900 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOT!', sx + w / 2, y + h - 8);
  // Heat waves.
  ctx.strokeStyle = `rgba(255, 122, 26, ${0.5 * flick})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx + 20, y - 8);
  ctx.quadraticCurveTo(sx + 28, y - 22, sx + 20, y - 34);
  ctx.moveTo(sx + w - 20, y - 8);
  ctx.quadraticCurveTo(sx + w - 28, y - 22, sx + w - 20, y - 34);
  ctx.stroke();
}

function drawPot(ctx, sx, y, w, h) {
  ctx.fillStyle = '#3b3b3b';
  ctx.fillRect(sx, y + 8, w, h - 8);
  ellipse(ctx, sx + w / 2, y + 10, w / 2, 10, '#2b2b2b');
  ellipse(ctx, sx + w / 2, y + 12, w / 2 - 8, 6, '#5b5b5b');
  ctx.fillStyle = '#c9ced6';
  ctx.fillRect(sx - 8, y + 18, 10, 8);
  ctx.fillRect(sx + w - 2, y + 18, 10, 8);
}

function drawPin(ctx, sx, y, w, h, time) {
  ctx.save();
  ctx.translate(sx + w / 2, y + h / 2);
  ctx.rotate(time * 6);
  ctx.fillStyle = '#d9a066';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-w / 2 - 12, -5, 12, 10);
  ctx.fillRect(w / 2, -5, 12, 10);
  ctx.restore();
}

function drawHay(ctx, sx, y, w, h) {
  const P = PALETTE;
  ctx.fillStyle = P.hay;
  ctx.beginPath();
  ctx.moveTo(sx, y + h);
  ctx.quadraticCurveTo(sx + w / 2, y - 18, sx + w, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = P.hayDark;
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const hx = sx + 16 + i * ((w - 32) / 4);
    ctx.beginPath();
    ctx.moveTo(hx, y + h - 8);
    ctx.quadraticCurveTo(hx + 6, y + h / 2, hx - 2, y + 14);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(sx + w / 2 - 4, y - 6, 8, 12);
}

function drawCornStalk(ctx, sx, y, w, h) {
  const P = PALETTE;
  for (let i = 0; i < 4; i++) {
    const cx = sx + 12 + i * ((w - 24) / 3);
    ctx.strokeStyle = P.cornLeaf;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx, y + h);
    ctx.lineTo(cx, y + 10);
    ctx.stroke();
    ellipse(ctx, cx, y + 26, 16, 24, P.corn);
    ctx.fillStyle = '#f7e08a';
    ctx.fillRect(cx - 2, y + 8, 4, 34);
  }
}

function drawCornPickup(ctx, sx, y, bob) {
  const yy = y + Math.sin(bob) * 4;
  ctx.fillStyle = '#f4d35e';
  ellipse(ctx, sx, yy, 11, 18, '#f4d35e');
  ctx.fillStyle = '#e8b93c';
  for (let i = -1; i <= 1; i++) {
    ctx.fillRect(sx + i * 6 - 1, yy - 14, 2, 28);
  }
  ctx.fillStyle = '#4d7c0f';
  ctx.beginPath();
  ctx.moveTo(sx - 10, yy + 12);
  ctx.lineTo(sx, yy + 22);
  ctx.lineTo(sx + 10, yy + 12);
  ctx.closePath();
  ctx.fill();
}

function drawChili(ctx, sx, y) {
  ctx.fillStyle = '#d7263d';
  ctx.beginPath();
  ctx.moveTo(sx - 12, y - 8);
  ctx.quadraticCurveTo(sx - 18, y + 14, sx + 4, y + 14);
  ctx.quadraticCurveTo(sx + 14, y + 6, sx + 12, y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4d7c0f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx + 10, y - 10);
  ctx.quadraticCurveTo(sx + 18, y - 18, sx + 22, y - 14);
  ctx.stroke();
}

function drawFeather(ctx, sx, y) {
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.ellipse(sx, y, 8, 18, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.ellipse(sx - 2, y - 2, 4, 12, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - 6, y + 16);
  ctx.lineTo(sx + 8, y - 16);
  ctx.stroke();
}

export function worldDrawItems(ctx, w, time) {
  // Hiding spots first (behind the turkey).
  for (const h of w.hides) {
    const sx = h.wx - w.scrollX;
    if (h.kind === 'hay') drawHay(ctx, sx, GROUND_Y - h.h, h.w, h.h);
    else if (h.kind === 'corn') drawCornStalk(ctx, sx, GROUND_Y - h.h, h.w, h.h);
    else drawPot(ctx, sx, GROUND_Y - h.h, h.w, h.h);
  }
  // Obstacles.
  for (const ob of w.obstacles) {
    const sx = ob.wx - w.scrollX;
    if (sx < -200 || sx > VIEW_W + 200) continue;
    // Shadow under a falling knife shows where it will land.
    if (ob.kind === 'knife' && ob.state === 'falling') {
      ctx.fillStyle = 'rgba(59, 35, 20, 0.35)';
      ellipse(ctx, sx + ob.w / 2, GROUND_Y + 4, 16, 5, 'rgba(59, 35, 20, 0.35)');
    }
    switch (ob.kind) {
      case 'fence': drawFence(ctx, sx, ob.y, ob.w, ob.h); break;
      case 'pumpkin': drawPumpkin(ctx, sx, ob.y, ob.w, ob.h); break;
      case 'mud': drawMud(ctx, sx, ob.y, ob.w, ob.h); break;
      case 'knife': drawKnife(ctx, sx, ob.y, ob.w, ob.h, ob.state === 'stuck'); break;
      case 'oven': drawOven(ctx, sx, ob.y, ob.w, ob.h, time); break;
      case 'pot': drawPot(ctx, sx, ob.y, ob.w, ob.h); break;
      case 'pin': drawPin(ctx, sx, ob.y, ob.w, ob.h, time); break;
      default: break;
    }
  }
  // Pickups.
  for (const p of w.pickups) {
    const sx = p.wx - w.scrollX;
    if (sx < -100 || sx > VIEW_W + 100) continue;
    if (p.kind === 'corn') drawCornPickup(ctx, sx, p.y, w.time * 3 + p.bob);
    else if (p.kind === 'chili') drawChili(ctx, sx, p.y);
    else drawFeather(ctx, sx, p.y);
  }
}

// Draw a hiding spot again, in front of the turkey, so the turkey reads
// as hidden behind it rather than standing in front of it.
export function worldDrawHideCover(ctx, spot) {
  if (!spot) return;
  const sx = spot.sx;
  if (spot.kind === 'hay') drawHay(ctx, sx, GROUND_Y - spot.h, spot.w, spot.h);
  else if (spot.kind === 'corn') drawCornStalk(ctx, sx, GROUND_Y - spot.h, spot.w, spot.h);
  else drawPot(ctx, sx, GROUND_Y - spot.h, spot.w, spot.h);
}

// The Freedom Gate: a wooden arch with a green banner, the run's goal.
export function drawFreedomGate(ctx, x) {
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(x - 10, GROUND_Y - 190, 16, 190);
  ctx.fillRect(x + 130, GROUND_Y - 190, 16, 190);
  ctx.fillRect(x - 10, GROUND_Y - 206, 156, 18);
  ctx.fillStyle = '#4d7c0f';
  ctx.fillRect(x + 8, GROUND_Y - 186, 120, 40);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FREEDOM', x + 68, GROUND_Y - 158);
  // Forest beyond.
  ctx.fillStyle = '#5d9150';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 20 + i * 44, GROUND_Y);
    ctx.lineTo(x + 42 + i * 44, GROUND_Y - 90);
    ctx.lineTo(x + 64 + i * 44, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }
}
