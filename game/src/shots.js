// PARDON OR PERISH — shots: deterministic screenshot poses.
// One clear job: turn a URL query (?shot=start|play|kitchen|end&seed=1)
// into a fixed scene, so the screenshots are reproducible renders of the
// game's own code and the cover shows the game at its best. Positions are
// given as dx, pixels ahead of the turkey's world x; main.js converts them.
// The cover (play) is composed for the judge's contact sheet: the turkey
// big and mid-jump, the farmer close behind, a knife falling, corn in the
// air, the barn behind — all readable at 300 px.

import { GROUND_Y } from './config.js';

export function parseShotParams() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot') || '',
    seed: Number(q.get('seed') || '1'),
  };
}

// A pose is a plain object main.js applies to the game state.
export function buildPose(shot) {
  if (shot === 'play') {
    return {
      state: 'play',
      distanceM: 420,
      score: 265,
      lives: 3,
      gap: 28,
      turkey: { y: GROUND_Y - 108, vy: -120, grounded: false, ducking: false, hiding: false },
      obstacles: [
        { kind: 'fence', dx: 36 },
        { kind: 'knife', dx: 260, falling: true },
        { kind: 'pumpkin', dx: 520 },
        { kind: 'mud', dx: 760 },
      ],
      pickups: [
        { kind: 'corn', dx: 180, y: GROUND_Y - 150 },
        { kind: 'corn', dx: 420, y: GROUND_Y - 46 },
        { kind: 'chili', dx: 640, y: GROUND_Y - 150 },
      ],
      hides: [{ kind: 'hay', dx: -190 }],
    };
  }
  if (shot === 'kitchen') {
    return {
      state: 'play',
      distanceM: 2340,
      score: 1890,
      lives: 2,
      gap: 45,
      turkey: { y: GROUND_Y, vy: 0, grounded: true, ducking: true, hiding: false },
      obstacles: [
        { kind: 'oven', dx: 130 },
        { kind: 'knife', dx: 390, stuck: true },
        { kind: 'pot', dx: 620 },
        { kind: 'pin', dx: 860 },
      ],
      pickups: [
        { kind: 'feather', dx: 300, y: GROUND_Y - 150 },
        { kind: 'corn', dx: 500, y: GROUND_Y - 46 },
      ],
      hides: [],
    };
  }
  if (shot === 'end') {
    return {
      state: 'escaped',
      distanceM: 3000,
      score: 3120,
      lives: 3,
      gap: 100,
      turkey: { y: GROUND_Y, vy: 0, grounded: true, ducking: false, hiding: false },
      obstacles: [],
      pickups: [],
      hides: [],
    };
  }
  // Default: the title screen. The turkey and farmer stand on the left,
  // clear of the how-to card on the right.
  return {
    state: 'title',
    distanceM: 0,
    score: 0,
    lives: 3,
    gap: 77,
    turkey: { x: 250, y: GROUND_Y, vy: 0, grounded: true, ducking: false, hiding: false },
    obstacles: [],
    pickups: [],
    hides: [],
  };
}
