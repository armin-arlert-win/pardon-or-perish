// PARDON OR PERISH — farmer: the chaser.
// One clear job: the farmer's pressure, his search when the turkey hides,
// and his big readable drawing. His screen x comes straight from the gap,
// so the player reads the chase as distance: far left is safe, on top of
// the turkey is caught. He is as big as the turkey, in red overalls and a
// straw hat, so the chase reads at 300 px.

import { TURKEY_X, GROUND_Y, PALETTE } from './config.js';

export function createFarmer() {
  return {
    runPhase: 0,
    searching: false,
    searchT: 0,
  };
}

// gap 0..100 -> screen x. 100 = far left, 0 = on the turkey. The farmer
// is as wide as the turkey, so the mapping leaves a clear gap between
// them until he is right on top of the bird.
export function farmerX(gap) {
  return TURKEY_X - 60 - gap * 1.4;
}

export function farmerUpdate(f, dt, speed, searching) {
  f.runPhase += dt * (speed / 26);
  f.searching = searching;
  if (searching) f.searchT += dt;
  else f.searchT = 0;
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFarmer(ctx, f, x, gap, time) {
  const P = PALETTE;
  const y = GROUND_Y;
  const lunge = gap < 18;
  const lean = lunge ? 0.22 : 0.08;
  const bob = f.searching ? 0 : Math.abs(Math.sin(f.runPhase)) * 4;

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.rotate(lean);

  // Legs: blue overalls, scissoring.
  const swing = f.searching ? 0 : Math.sin(f.runPhase) * 18;
  ctx.strokeStyle = P.farmerOveralls;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -58);
  ctx.lineTo(-8 + swing, -4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(10, -58);
  ctx.lineTo(10 - swing, -4);
  ctx.stroke();

  // Body: red plaid shirt, big and square.
  ctx.fillStyle = P.farmerShirt;
  ctx.fillRect(-26, -108, 52, 54);
  // Plaid lines.
  ctx.strokeStyle = 'rgba(120, 20, 10, 0.55)';
  ctx.lineWidth = 3;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-26 + i * 18 + 18, -108);
    ctx.lineTo(-26 + i * 18 + 18, -54);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-26, -108 + i * 18 + 18);
    ctx.lineTo(26, -108 + i * 18 + 18);
    ctx.stroke();
  }
  // Overalls straps.
  ctx.fillStyle = P.farmerOveralls;
  ctx.fillRect(-20, -108, 9, 30);
  ctx.fillRect(11, -108, 9, 30);

  // Arms: one pumping, one holding the pitchfork.
  ctx.strokeStyle = P.farmerShirt;
  ctx.lineWidth = 10;
  const armSwing = f.searching ? 0 : Math.sin(f.runPhase) * 12;
  ctx.beginPath();
  ctx.moveTo(-24, -96);
  ctx.lineTo(-38, -72 + armSwing);
  ctx.stroke();
  // Pitchfork arm (right, forward).
  ctx.beginPath();
  ctx.moveTo(24, -96);
  ctx.lineTo(40, -70 - armSwing);
  ctx.stroke();

  // Pitchfork: a stick with three prongs, held high and forward.
  ctx.strokeStyle = '#8a6a3e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(40, -70 - armSwing);
  ctx.lineTo(58, -128 - armSwing);
  ctx.stroke();
  ctx.strokeStyle = '#c9ced6';
  ctx.lineWidth = 4;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(58 + i * 7, -128 - armSwing);
    ctx.lineTo(58 + i * 10, -148 - armSwing);
    ctx.stroke();
  }

  // Head: skin, big nose, angry brows, moustache.
  ellipse(ctx, 0, -128, 19, 19, P.farmerSkin);
  // Nose.
  ellipse(ctx, 12, -124, 6, 5, '#e8a87c');
  // Brows (angled down when lunging).
  ctx.strokeStyle = P.farmerHair;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-12, -140);
  ctx.lineTo(-2, lunge ? -134 : -138);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, -140);
  ctx.lineTo(2, lunge ? -134 : -138);
  ctx.stroke();
  // Eyes.
  ellipse(ctx, -7, -132, 2.6, 2.6, '#1c1c1c');
  ellipse(ctx, 7, -132, 2.6, 2.6, '#1c1c1c');
  // Moustache.
  ctx.fillStyle = P.farmerHair;
  ctx.beginPath();
  ctx.ellipse(4, -116, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Straw hat: wide yellow brim and dome.
  ctx.fillStyle = P.farmerHat;
  ctx.beginPath();
  ctx.ellipse(0, -144, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -152, 17, 12, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-17, -150, 34, 5);

  ctx.restore();

  // "?" when the turkey is hidden and he is searching.
  if (f.searching) {
    const qy = y - 185 + Math.sin(time * 4) * 5;
    ctx.fillStyle = '#fff3d6';
    ctx.strokeStyle = 'rgba(59, 35, 20, 0.9)';
    ctx.lineWidth = 5;
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('?', x, qy);
    ctx.fillText('?', x, qy);
  }
}

// The caught pose for the end screen: the farmer holds the turkey up.
export function drawFarmerCaught(ctx, x, y, time) {
  const P = PALETTE;
  ctx.save();
  ctx.translate(x, y);
  // Body.
  ctx.fillStyle = P.farmerShirt;
  ctx.fillRect(-26, -108, 52, 54);
  ctx.fillStyle = P.farmerOveralls;
  ctx.fillRect(-22, -58, 44, 58);
  // Head + hat.
  ellipse(ctx, 0, -128, 19, 19, P.farmerSkin);
  ctx.fillStyle = P.farmerHat;
  ctx.beginPath();
  ctx.ellipse(0, -144, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -152, 17, 12, 0, Math.PI, 0);
  ctx.fill();
  // Grin.
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(4, -120, 9, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Raised arm holding the turkey by its feet.
  ctx.strokeStyle = P.farmerShirt;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(24, -96);
  ctx.lineTo(48, -150);
  ctx.stroke();
  // The turkey, upside down, dangling.
  ctx.save();
  ctx.translate(52, -158);
  ctx.rotate(Math.PI + Math.sin(time * 2) * 0.08);
  ellipse(ctx, 0, 0, 34, 26, P.turkeyBody);
  ellipse(ctx, 26, -8, 11, 11, P.turkeyHead);
  ctx.fillStyle = P.turkeyBeak;
  ctx.beginPath();
  ctx.moveTo(34, -10);
  ctx.lineTo(48, -6);
  ctx.lineTo(34, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}
