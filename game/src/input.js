// PARDON OR PERISH — input: keyboard and mouse, one clear job.
// Space / W / click = jump (press again mid-air to flap).
// S / Down = duck, and hold near a hiding spot to hide.
// R = restart from an end screen. P = pause. M = mute.
// The game reads only edge-triggered presses here; the loop polls holds.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let clickQueued = false;
  let clickX = 0;
  let clickY = 0;

  function isJumpKey(code) {
    return code === 'Space' || code === 'KeyW' || code === 'ArrowUp';
  }
  function isDuckKey(code) {
    return code === 'KeyS' || code === 'ArrowDown';
  }

  function onKeyDown(e) {
    if (isJumpKey(e.code) || isDuckKey(e.code) || e.code === 'KeyR' || e.code === 'KeyP' || e.code === 'KeyM') {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onPointerDown(e) {
    const rect = canvas.getBoundingClientRect();
    clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
    clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
    clickQueued = true;
    pressed.add('Pointer');
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    // True only on the frame the key/button went down.
    jumpPressed() {
      return pressed.has('Space') || pressed.has('KeyW') || pressed.has('ArrowUp') || pressed.has('Pointer');
    },
    duckHeld() {
      return keys.has('KeyS') || keys.has('ArrowDown');
    },
    restartPressed() {
      return pressed.has('KeyR') || pressed.has('Pointer');
    },
    pausePressed() {
      return pressed.has('KeyP');
    },
    mutePressed() {
      return pressed.has('KeyM');
    },
    clickPoint() {
      return clickQueued ? { x: clickX, y: clickY } : null;
    },
    // Call at the end of each frame so presses do not leak into the next.
    endFrame() {
      pressed.clear();
      clickQueued = false;
    },
  };
}
