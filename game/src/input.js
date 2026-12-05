// Keyboard and mouse. The game reads one `Input` object a tick; the browser
// only writes into it. Clicking the star map sets a nav target; the keys fly.
export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    scanPressed: false, // edge: true for one tick after Space is pressed
    surveyHeld: false,
    startPressed: false, // edge: Enter / Space / click to start or restart
    pausePressed: false, // edge: P or Escape
    mutePressed: false, // edge: M
    navPressed: false, // edge: G toggles the autopilot
    click: null, // { x, y } in view pixels, consumed by main.js
    anyKey: false,
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    input.anyKey = true;
    switch (event.code) {
      case 'ArrowUp':
      case 'KeyW':
        input.up = true;
        event.preventDefault();
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = true;
        event.preventDefault();
        break;
      case 'ArrowLeft':
      case 'KeyA':
        input.left = true;
        event.preventDefault();
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = true;
        event.preventDefault();
        break;
      case 'Space':
        input.scanPressed = true;
        input.startPressed = true;
        event.preventDefault();
        break;
      case 'KeyE':
        input.surveyHeld = true;
        break;
      case 'Enter':
        input.startPressed = true;
        break;
      case 'KeyP':
      case 'Escape':
        input.pausePressed = true;
        break;
      case 'KeyM':
        input.mutePressed = true;
        break;
      case 'KeyG':
        input.navPressed = true;
        break;
      case 'KeyR':
        input.startPressed = true;
        break;
      default:
        break;
    }
  }

  function onKeyUp(event) {
    switch (event.code) {
      case 'ArrowUp':
      case 'KeyW':
        input.up = false;
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = false;
        break;
      case 'ArrowLeft':
      case 'KeyA':
        input.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = false;
        break;
      case 'KeyE':
        input.surveyHeld = false;
        break;
      default:
        break;
    }
  }

  function onPointer(event) {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
    input.startPressed = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointer);
  return input;
}

/** Clear the one-tick edges after main.js has read them. */
export function clearEdges(input) {
  input.scanPressed = false;
  input.startPressed = false;
  input.pausePressed = false;
  input.mutePressed = false;
  input.navPressed = false;
  input.click = null;
}
