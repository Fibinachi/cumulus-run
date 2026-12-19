// input.js — keyboard state, edge-triggered actions, and a scripted autopilot channel for shots.

const CODES = {
  ArrowUp: 'pitchUp', KeyW: 'pitchUp',
  ArrowDown: 'pitchDown', KeyS: 'pitchDown',
  ArrowLeft: 'rollLeft', KeyA: 'rollLeft',
  ArrowRight: 'rollRight', KeyD: 'rollRight',
  KeyQ: 'rudderLeft', KeyE: 'rudderRight',
  ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp',
  ControlLeft: 'throttleDown', ControlRight: 'throttleDown',
  Space: 'flare',
};

export class Input {
  constructor(target) {
    this.held = new Set();
    this.pressed = new Set();
    this.autopilot = null;        // set by shots.js: an object of booleans overriding the keys
    this.onFirstKey = null;
    this.trap = (code) => {
      const action = CODES[code];
      if (action) {
        this.held.add(action);
        this.pressed.add(action);
      }
      if (code === 'KeyP') this.pressed.add('pause');
      if (code === 'KeyR') this.pressed.add('restart');
      if (code === 'Enter') this.pressed.add('confirm');
      if (code === 'KeyM') this.pressed.add('mute');
      if (this.onFirstKey) {
        this.onFirstKey();
        this.onFirstKey = null;
      }
      if (CODES[code] || code === 'Space') event && event.preventDefault && event.preventDefault();
    };
    target.addEventListener('keydown', (e) => {
      if (!e.repeat) this.trap(e.code);
      else {
        const action = CODES[e.code];
        if (action) this.held.add(action);
      }
      if (CODES[e.code] || e.code === 'Space' || e.code === 'KeyP') e.preventDefault();
    });
    target.addEventListener('keyup', (e) => {
      const action = CODES[e.code];
      if (action) this.held.delete(action);
    });
    target.addEventListener('blur', () => this.held.clear());
  }

  // What the flight model should believe this frame: autopilot beats the keyboard.
  get(action) {
    if (this.autopilot) return Boolean(this.autopilot[action]);
    return this.held.has(action);
  }

  // Edge events are only real key presses, never the autopilot.
  took(action) {
    return this.pressed.has(action);
  }

  axis(a, b) {
    return (this.get(b) ? 1 : 0) - (this.get(a) ? 1 : 0);
  }

  endFrame() {
    this.pressed.clear();
  }
}
