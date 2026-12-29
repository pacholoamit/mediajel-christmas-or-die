// The camera, and what mouse, keys and fingers mean. Decides nothing about the game: it calls `app`.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const NEAREST = 13, FARTHEST = 58;
  /** Pixels a pointer may stray and still count as a click, or a tap. */
  const CLICK = 6, TAP = 12;
  const EDGE = 10;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  MJ.createCamera = (renderer) => {
    const eye = { x: 64, y: 66, distance: 30, yaw: 0, pitch: 0.9 };
    let want = eye.distance, zoomAt = null, glide = null, held = null;

    const settle = () => {
      eye.x = clamp(eye.x, 4, 124);
      eye.y = clamp(eye.y, 6, 126);
      // Lower to the ground when close, more of a map from far away.
      eye.pitch = mix(0.80, 1.0, clamp((eye.distance - NEAREST) / (FARTHEST - NEAREST), 0, 1));
    };
    const pick = (px, py) => renderer.pick(px, py);

    return {
      eye,
      pick,
      place(x, y, distance) { Object.assign(eye, { x, y, distance }); want = distance; glide = held = zoomAt = null; settle(); },
      go(x, y) { glide = { x, y: y + 1 }; },
      jump(x, y) { eye.x = x; eye.y = y; glide = null; settle(); },
      push(dx, dy) { eye.x += dx; eye.y += dy; glide = null; },
      zoom(factor, px, py) { want = clamp(want * factor, NEAREST, FARTHEST); zoomAt = [px, py]; },
      /** Takes hold of the ground under a pixel. `drag` then keeps that ground under the pointer. */
      grab(px, py) { held = pick(px, py); glide = null; },
      drag(px, py) {
        const now = held && pick(px, py);
        if (now) { eye.x += held[0] - now[0]; eye.y += held[1] - now[1]; settle(); }
      },
      release() { held = null; },
      update(dt, calm) {
        if (Math.abs(want - eye.distance) > 0.01) {
          const next = calm ? want : mix(eye.distance, want, 1 - Math.exp(-dt * 14)), k = next / eye.distance;
          const at = zoomAt && pick(...zoomAt);
          if (at) { eye.x = at[0] + (eye.x - at[0]) * k; eye.y = at[1] + (eye.y - at[1]) * k; }
          eye.distance = next;
        }
        if (glide) {
          const t = calm ? 1 : 1 - Math.exp(-dt * 7);
          eye.x = mix(eye.x, glide.x, t);
          eye.y = mix(eye.y, glide.y, t);
          if (Math.hypot(glide.x - eye.x, glide.y - eye.y) < 0.05) glide = null;
        }
        settle();
      },
    };
  };

  /** Cells from one to the other in straight steps, so that no wall has a gap at a corner. */
  function line([ax, ay], [bx, by]) {
    const cells = [[ax, ay]], dx = Math.abs(bx - ax), dy = Math.abs(by - ay), sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
    for (let x = ax, y = ay, i = 0, j = 0; i < dx || j < dy;) {
      if ((i + 0.5) * dy < (j + 0.5) * dx) { x += sx; i++; } else { y += sy; j++; }
      cells.push([x, y]);
    }
    return cells;
  }

  const BUILD_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus'];
  const PAN_KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

  MJ.createInput = (view, camera, app) => {
    const pointer = { x: innerWidth / 2, y: innerHeight / 2, inside: false, touch: matchMedia('(pointer: coarse)').matches };
    const keys = new Set(), fingers = new Map();
    let spot = [64, 64], action = null, pinch = null;

    const cell = (at) => at.map(Math.floor);
    const strayed = (e, limit) => Math.hypot(e.clientX - action.x, e.clientY - action.y) > limit;

    function track(e) {
      Object.assign(pointer, { x: e.clientX, y: e.clientY, inside: true, touch: e.pointerType === 'touch' });
      spot = camera.pick(e.clientX, e.clientY) || spot;
    }

    // ---- Mouse ----

    function mouseDown(e) {
      if (e.button === 1) { camera.grab(e.clientX, e.clientY); action = { kind: 'pan' }; e.preventDefault(); return; }
      if (e.button === 2) { action = null; app.second(...spot); return; }
      if (e.button !== 0) return;
      if (app.drawsLines()) action = { kind: 'line', from: cell(spot) };
      else if (app.mode) app.act(...spot);
      else action = { kind: 'box', x: e.clientX, y: e.clientY, moved: false, add: e.shiftKey };
    }

    function mouseMove(e) {
      if (action?.kind === 'box' && strayed(e, CLICK)) action.moved = true;
      if (action?.kind === 'box' && action.moved) app.showBox(action.x, action.y, e.clientX, e.clientY);
    }

    function mouseUp(e) {
      const done = action;
      action = null;
      camera.release();
      app.showBox();
      if (!done) return;
      if (done.kind === 'line') app.wall(line(done.from, cell(spot)));
      else if (done.kind === 'box' && done.moved) app.selectBox(ground(done, e), done.add);
      else if (done.kind === 'box') app.inspect(...spot);
    }

    /** The box on the screen as a box on the ground. The view narrows towards the top, so both edges count. */
    function ground(from, to) {
      const [l, r] = [from.x, to.clientX].sort((a, b) => a - b), [t, b] = [from.y, to.clientY].sort((a, b) => a - b);
      const at = [[l, t], [r, t], [l, b], [r, b]].map(([x, y]) => camera.pick(x, y) || spot);
      return [(at[0][0] + at[2][0]) / 2, at[0][1], (at[1][0] + at[3][0]) / 2, at[2][1]];
    }

    // ---- Fingers ----

    function spread() {
      const [a, b] = [...fingers.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.hypot(a.x - b.x, a.y - b.y) };
    }

    function fingerDown(e) {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 1) action = { kind: 'tap', x: e.clientX, y: e.clientY };
      if (fingers.size === 2) { action = null; pinch = spread(); camera.grab(pinch.x, pinch.y); }
    }

    function fingerMove(e) {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) {
        const now = spread();
        if (pinch.far > 0) camera.zoom(pinch.far / Math.max(now.far, 1), now.x, now.y);
        pinch = now;
      } else if (action?.kind === 'tap' && strayed(e, TAP)) { camera.grab(action.x, action.y); action = { kind: 'pan' }; }
    }

    function fingerUp(e) {
      fingers.delete(e.pointerId);
      if (action?.kind === 'tap' && e.type === 'pointerup') app.tap(...spot);
      if (!fingers.size || pinch) { action = null; pinch = null; camera.release(); }
    }

    view.addEventListener('pointerdown', (e) => {
      app.wake();
      if (!app.playing()) return;
      track(e);
      try { view.setPointerCapture(e.pointerId); } catch { /* The pointer is already gone. */ }
      if (pointer.touch) fingerDown(e); else mouseDown(e);
    });
    view.addEventListener('pointermove', (e) => {
      if (!app.playing()) return;
      track(e);
      if (pointer.touch) fingerMove(e); else mouseMove(e);
    });
    view.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') fingerUp(e); else mouseUp(e); });
    view.addEventListener('pointercancel', (e) => { fingerUp(e); action = null; app.showBox(); });
    view.addEventListener('pointerleave', () => { pointer.inside = false; });
    view.addEventListener('contextmenu', (e) => e.preventDefault());
    view.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (!app.playing()) return;
      const lines = e.deltaMode === 1 ? 30 : 1;
      camera.zoom(Math.exp(clamp(e.deltaY * lines, -160, 160) * (e.ctrlKey ? 0.010 : 0.0016)), e.clientX, e.clientY);
    }, { passive: false });
    // The middle button would start the browser's own scrolling.
    view.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    document.addEventListener('pointermove', (e) => { if (e.target !== view) Object.assign(pointer, { x: e.clientX, y: e.clientY }); });

    // ---- Keys ----

    const COMMANDS = {
      KeyQ: () => app.ability(), KeyE: () => app.skill(0), KeyR: () => app.skill(1), KeyF: () => app.skill(2), F1: () => app.selectHero(),
      KeyG: () => app.strike(0), KeyH: () => app.strike(1), KeyX: () => app.sell(), KeyJ: () => app.jump(), KeyT: () => app.hire(),
      Space: () => app.hold(), Tab: () => app.nextSpeed(), Home: () => app.home(),
    };
    BUILD_KEYS.forEach((code, i) => { COMMANDS[code] = () => app.build(i + 1); });

    addEventListener('keydown', (e) => {
      app.wake();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyM' && !e.repeat) { app.mute(); return; }
      if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); app.escape(); return; }
      if (!app.playing()) return;
      if (e.code in PAN_KEYS) { keys.add(e.code); e.preventDefault(); return; }
      const command = COMMANDS[e.code];
      if (!command) return;
      e.preventDefault();
      if (!e.repeat) command();
    });
    addEventListener('keyup', (e) => keys.delete(e.code));
    addEventListener('blur', () => { keys.clear(); action = null; app.showBox(); });

    function wanted() {
      let dx = 0, dy = 0;
      for (const code of keys) { dx += PAN_KEYS[code][0]; dy += PAN_KEYS[code][1]; }
      if (app.options.edges && pointer.inside && !pointer.touch && !action) {
        dx += pointer.x < EDGE ? -1 : pointer.x > innerWidth - EDGE ? 1 : 0;
        dy += pointer.y < EDGE ? -1 : pointer.y > innerHeight - EDGE ? 1 : 0;
      }
      const far = Math.hypot(dx, dy);
      return far ? [dx / far, dy / far] : null;
    }

    return {
      pointer,
      get spot() { return spot; },
      /** The cells of the wall being drawn, or null. */
      get wall() { return action?.kind === 'line' ? line(action.from, cell(spot)) : null; },
      line: (from, to) => line(cell(from), cell(to)),
      cancel() { const busy = action?.kind === 'line'; if (busy) action = null; return busy; },
      update(dt) {
        const push = wanted();
        if (push) camera.push(push[0] * dt * camera.eye.distance * 0.95, push[1] * dt * camera.eye.distance * 0.95);
        if (action?.kind === 'pan' || pinch) { const at = pinch || pointer; camera.drag(at.x, at.y); }
        if (pointer.inside && !pointer.touch) spot = camera.pick(pointer.x, pointer.y) || spot;
      },
      forget() { keys.clear(); fingers.clear(); action = pinch = null; },
    };
  };
})();
