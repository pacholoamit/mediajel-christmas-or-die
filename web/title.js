// The name of the game, sprayed through a stencil and then bled on.
// Blood is a height field: thousands of soft drops add up on the graphics card, and where they're thick enough it's wet.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const FACE = '800 100px "Stick No Bills", Impact, sans-serif';
  /** Each line fills this share of the width. */
  const LINES = [{ words: 'MEDIAJEL:', share: 0.46 }, { words: 'CHRISTMAS', share: 1 }, { words: 'OR DIE', share: 1 }];
  const FIRST_HIT = 0.45;      // seconds until the big one lands
  const PAUSE = [5, 11];       // seconds between later bursts
  const MOST_BURSTS = 12;      // then only the drips go on, so that the name stays readable
  const LIQUID = 0, FILM = 1, RUN = 2;

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;

  /** The same dice every time, so the stain is the one that was judged. */
  function dice(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- How blood flies: lists of drops, [x, y, radius, thickness, second it lands] ----

  /** One drop, drawn out along its way when it was fast. */
  function drop(out, x, y, r, angle, stretch, at) {
    const steps = Math.max(1, Math.ceil(stretch * 1.6));
    for (let k = 0; k < steps; k++) {
      const s = k / steps;
      out.push([x + Math.cos(angle) * r * stretch * s, y + Math.sin(angle) * r * stretch * s, r * (1 - s * 0.78), 1, at + s * 0.02]);
    }
  }

  /** A finger of blood: thick at the root, thin in the middle, with a bead at the tip and drops that tore off. */
  function finger(out, roll, x, y, angle, from, long, wide, at) {
    const bend = (roll() - 0.5) * 0.35, steps = Math.ceil((long - from) / (wide * 0.45));
    let px = x, py = y;
    for (let k = 0; k <= steps; k++) {
      const s = k / steps, a = angle + bend * s, d = mix(from, long, s);
      px = x + Math.cos(a) * d;
      py = y + Math.sin(a) * d + s * s * wide * 0.8;
      const neck = wide * (0.20 + 0.80 * Math.pow(1 - s, 1.7)), bead = s > 0.9 ? wide * 0.42 : 0;
      out.push([px, py, Math.max(neck, bead), 1, at + d / long * 0.07]);
    }
    for (let k = 0, d = long; k < 3 && roll() < 0.72; k++) {
      d += wide * (1.6 + roll() * 5);
      const a = angle + bend + (roll() - 0.5) * 0.07;
      drop(out, x + Math.cos(a) * d, y + Math.sin(a) * d, wide * (0.42 - k * 0.09) * (0.6 + roll() * 0.7), a, 1 + roll() * 3.5, at + 0.08 + k * 0.03);
    }
  }

  /** A hit: body, fingers, and a cloud of drops that gets finer further out. `toward` is where most of it goes. */
  function burst(roll, x, y, size, toward, narrow, at = 0) {
    const out = [], aim = () => (roll() < 0.62 ? toward + (roll() + roll() + roll() - 1.5) * narrow : roll() * 6.283);
    for (let i = 0; i < 230; i++) {
      const a = aim(), d = size * 0.40 * Math.pow(roll(), 0.62);
      out.push([x + Math.cos(a) * d, y + Math.sin(a) * d, size * (0.022 + Math.pow(roll(), 2.5) * 0.085), 0.34 + roll() * 0.3, at + roll() * 0.03]);
    }
    for (let i = 0; i < 52; i++) {
      const long = size * (0.42 + Math.pow(roll(), 2.4) * 1.35);
      finger(out, roll, x, y, aim(), size * 0.16, long, size * (0.018 + Math.pow(roll(), 2) * 0.062), at + 0.01);
    }
    for (let i = 0; i < 620; i++) {
      const a = aim(), far = Math.pow(roll(), 1.35), d = size * (0.35 + far * 3.1);
      const r = size * (0.0032 + Math.pow(roll(), 9) * 0.042 * (1.2 - far));
      drop(out, x + Math.cos(a) * d, y + Math.sin(a) * d + far * far * size * 0.25, r, a, roll() < 0.45 ? 1.5 + roll() * 7 : 1, at + d / (size * 16));
    }
    return out;
  }

  /** What flies off something swung: a curved line of long drops. */
  function castoff(roll, from, over, to, size, at) {
    const out = [];
    for (let i = 0; i < 150; i++) {
      const t = roll(), u = 1 - t, spread = (roll() + roll() - 1) * size * 1.5;
      const x = u * u * from[0] + 2 * u * t * over[0] + t * t * to[0], y = u * u * from[1] + 2 * u * t * over[1] + t * t * to[1];
      const a = Math.atan2(u * (over[1] - from[1]) + t * (to[1] - over[1]), u * (over[0] - from[0]) + t * (to[0] - over[0]));
      const r = size * (0.028 + Math.pow(roll(), 5) * 0.20);
      drop(out, x - Math.sin(a) * spread, y + Math.cos(a) * spread, r, a + (roll() - 0.5) * 0.2, roll() < 0.4 ? 1 : 2 + roll() * 9, at + t * 0.22);
    }
    return out;
  }

  /** Something heavy was dragged along here: a thin, streaky film. */
  function drag(roll, from, over, to, wide, at) {
    const out = [];
    for (let i = 0; i < 150; i++) {
      const lane = (roll() + roll() - 1) * wide, begin = roll() * 0.28 * Math.abs(lane / wide) + roll() * 0.06, end = mix(0.42, 1, roll());
      const r = wide * (0.012 + Math.pow(roll(), 3) * 0.05), pull = 0.35 + roll() * 0.65;
      for (let t = begin; t < end; t += 0.0035) {
        const u = 1 - t, x = u * u * from[0] + 2 * u * t * over[0] + t * t * to[0], y = u * u * from[1] + 2 * u * t * over[1] + t * t * to[1];
        const nx = -(u * (over[1] - from[1]) + t * (to[1] - over[1])), ny = u * (over[0] - from[0]) + t * (to[0] - over[0]), n = Math.hypot(nx, ny) || 1;
        out.push([x + nx / n * lane, y + ny / n * lane, r, pull * (1 - (t - begin) / (end - begin)) * 0.42, at + t * 0.5]);
      }
    }
    return out;
  }

  // ---- Drawing it ----

  const QUAD = `#version 300 es
precision highp float;
uniform vec2 u_size;
layout(location = 0) in vec4 a_drop;
out vec2 v_at;
out vec2 v_from;
flat out vec4 v_drop;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float reach = a_drop.z * REACH;
  vec2 p = a_drop.z < 0.0 ? (corner * 0.5 + 0.5) * u_size : a_drop.xy + corner * reach;
  v_from = corner;
  v_at = p;
  v_drop = a_drop;
  gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, 0.0, 1.0);
}`;

  const DROP = `#version 300 es
precision highp float;
in vec2 v_from;
flat in vec4 v_drop;
out vec4 o;
void main() {
  float d = max(0.0, 1.0 - dot(v_from, v_from));
  o = vec4(d * d * v_drop.w);
}`;

  const LOOK = `#version 300 es
precision highp float;
uniform sampler2D u_field;
uniform sampler2D u_letters;
uniform vec2 u_size;
uniform vec4 u_box;       // where the letters stand: x, y, width, height
uniform float u_scale;    // pixels for each 640th of the name's width
uniform float u_pale;     // 1 when what's behind is pale all over
in vec2 v_at;
flat in vec4 v_drop;
out vec4 o;

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
  return float((q.x ^ q.y) * 1597334673u) * (1.0 / 4294967295.0);
}
float noise(vec2 p) {
  p += 4096.0;
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float letters(vec2 p, float lod) {
  vec2 uv = (p - u_box.xy) / u_box.zw;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
  return textureLod(u_letters, uv, lod).r;
}
/** How deep the blood is. The bead at the end of a run is drawn in its own little square and added here. */
float depth(vec2 p) {
  vec4 f = texture(u_field, vec2(p.x, u_size.y - p.y) / u_size);
  float bead = 0.0;
  if (v_drop.z > 0.0) {
    vec2 d = (p - v_drop.xy) / (v_drop.z * 1.62);
    d.y *= d.y < 0.0 ? 0.55 : 1.0;
    bead = max(0.0, 1.0 - dot(d, d));
    bead *= bead * 1.25;
  }
  return f.r + max(f.b, bead);
}
float dome(float h) { return sqrt(clamp((h - 0.37) * 0.8, 0.0, 1.0)) + 0.16 * log(1.0 + max(h - 0.6, 0.0)); }

void main() {
  vec2 q = v_at / u_scale;
  // Paint through a stencil: edges lift first, then patches where the wall was damp, then scuffs.
  float big = noise(q / vec2(70.0, 52.0)), mid = noise(q / vec2(15.0, 11.0)), small = noise(q / 1.5), scratch = noise(vec2(q.x / 34.0 + q.y / 90.0, q.y / 1.9));
  float inside = letters(v_at, 0.0), rim = letters(v_at, log2(max(1.0, u_scale * 3.0))), mist = letters(v_at, log2(max(1.0, u_scale * 14.0)));
  float wear = big * 0.40 + mid * 0.30 + small * 0.20 + scratch * 0.22 + (1.0 - rim) * 0.34;
  float worn = smoothstep(0.76, 0.86, wear);
  float paint = max(inside * (1.0 - worn * 0.9) * (0.92 + small * 0.08), (1.0 - inside) * smoothstep(0.84, 0.95, small) * mist * 0.4);
  vec4 color = vec4(vec3(0.867, 0.855, 0.812) * (0.84 + mid * 0.13 + big * 0.06), 1.0) * paint;   // premultiplied from here on
  float held = max(u_pale, inside * (1.0 - worn * 0.6));   // blood glows a little on white paint and goes nearly black over the dark

  // The film something left behind.
  vec4 f = texture(u_field, vec2(v_at.x, u_size.y - v_at.y) / u_size);
  float film = smoothstep(0.10, 0.75, f.g * (0.35 + 1.1 * noise(q / 2.3) + 0.5 * mid));
  vec3 dried = mix(vec3(0.115, 0.010, 0.009), vec3(0.47, 0.050, 0.036), held) * (0.75 + 0.45 * mid);
  float thinly = film * clamp(0.62 + 0.3 * f.g, 0.0, 0.92);
  color = vec4(dried, 1.0) * thinly + color * (1.0 - thinly);

  // Wet blood.
  vec2 ragged = vec2(noise(q / 3.1), noise(q / 3.1 + 40.0)) - 0.5;
  vec2 p = v_at + ragged * u_scale * 1.7;
  float h = depth(p), soft = max(fwidth(h), 0.004);
  float wet = smoothstep(0.37 - soft, 0.37 + soft, h);
  if (wet > 0.0) {
    float e = max(1.0, u_scale * 0.8);
    vec2 slope = vec2(dome(depth(p + vec2(e, 0))) - dome(depth(p - vec2(e, 0))), dome(depth(p + vec2(0, e))) - dome(depth(p - vec2(0, e))));
    vec3 n = normalize(vec3(-slope * 1.5, 1.0));
    // A thick pool is never quite level: it sags, and skins over in folds.
    float sag = noise(q / vec2(5.0, 17.0) + 3.0) + 0.6 * noise(q / vec2(2.2, 8.0) + 9.0);
    float sagX = noise((q + vec2(1.2, 0.0)) / vec2(5.0, 17.0) + 3.0) + 0.6 * noise((q + vec2(1.2, 0.0)) / vec2(2.2, 8.0) + 9.0);
    n = normalize(n + vec3((sag - sagX) * 0.55, (sag - 0.8) * 0.16, 0.0) * smoothstep(0.5, 1.2, h));
    float deep = (1.0 - exp(-(h - 0.37) * 0.75)) * (0.62 + 0.45 * sag);
    vec3 thin = mix(vec3(0.33, 0.009, 0.009), vec3(0.74, 0.028, 0.020), held);
    vec3 thick = mix(vec3(0.095, 0.002, 0.004), vec3(0.43, 0.006, 0.008), held);
    vec3 blood = mix(thin, thick, clamp(deep + (big - 0.5) * 0.4, 0.0, 1.0));
    blood *= 0.80 + 0.30 * smoothstep(0.37, 0.52, h);                       // the edge dries first
    blood *= 0.86 + 0.30 * dot(n, normalize(vec3(-0.35, -0.65, 0.65)));
    vec3 halfway = normalize(vec3(-0.30, -0.62, 1.25));
    float shine = pow(max(dot(n, halfway), 0.0), 90.0) * 0.55 + pow(max(dot(n, normalize(vec3(0.55, -0.25, 1.1))), 0.0), 40.0) * 0.07;
    shine += pow(max(dot(n, normalize(vec3(-0.10, -0.42, 1.0))), 0.0), 26.0) * 0.10 * smoothstep(0.55, 1.4, h);
    shine *= smoothstep(0.38, 0.62, h) * (0.35 + 0.9 * noise(q / 9.0 + 7.0));
    blood += vec3(1.0, 0.80, 0.76) * shine;
    wet *= 0.97;
    color = vec4(blood, 1.0) * wet + color * (1.0 - wet);
  }
  o = color;
}`;

  function program(gl, vertex, fragment, reach) {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex.replace('REACH', reach.toFixed(2))], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`The title can't be drawn: ${gl.getProgramInfoLog(p)} ${gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' ')}`);
    return { p, at: (name) => gl.getUniformLocation(p, name) };
  }

  /** Everything that lives on the graphics card for one canvas. */
  function easel(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const float = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    const drops = program(gl, QUAD, DROP, 1.62), look = program(gl, QUAD, LOOK, 2.6);
    const buffer = gl.createBuffer(), field = gl.createTexture(), ink = gl.createTexture(), target = gl.createFramebuffer();
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    let width = 0, height = 0;

    function resize(w, h) {
      canvas.width = width = w;
      canvas.height = height = h;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, field);
      gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, field, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.viewport(0, 0, w, h);
    }

    function letter(picture) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, ink);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    function send(list) {
      const data = new Float32Array(list.length * 4);
      list.forEach((d, i) => { data[i * 4] = d[0]; data[i * 4 + 1] = d[1]; data[i * 4 + 2] = d[2]; data[i * 4 + 3] = d[3]; });
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      return list.length;
    }

    /** Drops add up, so that they flow together. Runs don't: they'd only get thicker where they stand still. */
    function add(list, layer) {
      if (!list.length) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.useProgram(drops.p);
      gl.uniform2f(drops.at('u_size'), width, height);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.blendEquation(layer === RUN ? gl.MAX : gl.FUNC_ADD);
      gl.colorMask(layer === LIQUID, layer === FILM, layer === RUN, false);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, send(list));
      gl.colorMask(true, true, true, true);
      gl.disable(gl.BLEND);
    }

    function show(box, scale, beads, pale = 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(look.p);
      gl.uniform1i(look.at('u_field'), 0);
      gl.uniform1i(look.at('u_letters'), 1);
      gl.uniform2f(look.at('u_size'), width, height);
      gl.uniform4f(look.at('u_box'), ...box);
      gl.uniform1f(look.at('u_scale'), scale);
      gl.uniform1f(look.at('u_pale'), pale);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, send([[0, 0, -1, 0], ...beads]));
    }

    return { gl, resize, letter, add, show, drop: () => gl.getExtension('WEBGL_lose_context')?.loseContext() };
  }

  // ---- The name ----

  /** Where every line sits when the name is `width` pixels wide. */
  function lay(ctx, width) {
    ctx.font = FACE;
    let y = 0;
    const lines = LINES.map(({ words, share }) => {
      const m = ctx.measureText(words);
      const scale = (width * share) / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft);
      const top = y, line = { words, scale, x: m.actualBoundingBoxLeft * scale, y: y + m.actualBoundingBoxAscent * scale, top };
      line.low = line.y + m.actualBoundingBoxDescent * scale;
      y = line.low + width * 0.034;
      return line;
    });
    return { lines, height: y };
  }

  function letters(width, height, lines) {
    const c = Object.assign(document.createElement('canvas'), { width, height }), ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#fff';
    for (const l of lines) {
      ctx.setTransform(l.scale, 0, 0, l.scale, l.x, l.y);
      ctx.font = FACE;
      ctx.fillText(l.words, 0, 0);
    }
    return c;
  }

  // ---- Runs ----

  /** Blood creeps, stops, and lets go again. It leaves a trail and gets smaller until nothing is left to run. */
  class Run {
    constructor(roll, x, y, r, long, wait) {
      Object.assign(this, { x, y, r, long, wait, gone: 0, full: r, phase: roll() * 50, haste: 0.6 + roll() * 0.9, sway: (roll() - 0.5) * 0.5 });
    }

    /** Moves on by `dt` seconds and adds its trail to `out`. */
    step(dt, out, unit) {
      if ((this.wait -= dt) > 0 || this.done) return;
      this.phase += dt * this.haste;
      const grip = Math.sin(this.phase * 1.9) + Math.sin(this.phase * 0.73 + 2) * 0.8, fresh = Math.exp(-this.gone / (this.long * 0.3));
      const speed = unit * (fresh * 150 + Math.max(0, grip - 0.55) * 26 + 1.2) * this.haste;
      const way = Math.min(speed * dt, this.long - this.gone), steps = Math.max(1, Math.ceil(way / (this.r * 0.4)));
      for (let k = 0; k < steps; k++) {
        this.y += way / steps;
        this.x += Math.sin(this.y / (unit * 23) + this.phase * 0.1) * this.sway * way / steps * 0.12;
        out.push([this.x, this.y, this.r * 0.60, 0.92, 0]);
      }
      this.gone += way;
      this.r = this.full * (1 - 0.45 * this.gone / this.long);
      this.done = this.gone >= this.long - 0.01;
    }
  }

  /** Runs start where a lot of blood is: under the lower edges of letters and under big drops. */
  function runsFrom(roll, drops, ink, box, unit, many) {
    const heavy = drops.filter((d) => d[2] > unit * 3.2), px = ink.getContext('2d').getImageData(0, 0, ink.width, ink.height), found = [];
    const on = (x, y) => { const ix = Math.round(x - box[0]), iy = Math.round(y - box[1]); return ix >= 0 && iy >= 0 && ix < px.width && iy < px.height && px.data[(iy * px.width + ix) * 4] > 128; };
    for (let tries = 0; tries < many * 8 && found.length < many && heavy.length; tries++) {
      const d = heavy[Math.floor(roll() * heavy.length)], x = d[0] + (roll() - 0.5) * d[2];
      let y = d[1] + d[2] * 0.3;
      if (on(x, y)) while (on(x, y + unit) && y < d[1] + unit * 60) y += unit;
      if (found.some((o) => Math.abs(o.x - x) < unit * 5 && Math.abs(o.y - y) < unit * 40)) continue;
      const weight = Math.pow(roll(), 2.2);
      found.push(new Run(roll, x, y - unit * 2, unit * (1.5 + weight * 3.4), unit * (18 + weight * 190 + roll() * 46), d[4] + 0.05 + roll() * 1.6));
    }
    return found;
  }

  // ---- The whole picture ----

  /** What has bled when the big one has landed. Everything is measured in the width of the name. */
  function massacre(roll, box, inner, lines) {
    const at = (x, y) => [box[0] + x * inner, box[1] + y * inner], low = lines[2], mid = (low.top + low.low) / 2 / inner, high = (lines[1].top + lines[1].low) / 2 / inner;
    const [hx, hy] = at(0.845, mid - 0.035), [sx, sy] = at(0.965, high + 0.01), [lx, ly] = at(0.12, mid + 0.17);
    return {
      film: drag(roll, at(0.60, mid + 0.06), at(0.30, mid - 0.02), at(-0.12, mid + 0.13), inner * 0.075, 0),
      hits: [
        ...burst(roll, hx, hy, inner * 0.235, -2.85, 1.5, FIRST_HIT),
        ...burst(roll, sx, sy, inner * 0.115, -0.5, 1.7, FIRST_HIT + 0.10),
        ...burst(roll, lx, ly, inner * 0.070, 2.6, 1.8, FIRST_HIT + 0.16),
        ...castoff(roll, at(0.02, mid - 0.12), at(0.30, high - 0.10), at(0.74, high - 0.17), inner * 0.028, FIRST_HIT + 0.10),
        ...castoff(roll, at(0.95, mid + 0.05), at(1.22, mid - 0.10), at(1.52, mid + 0.10), inner * 0.030, FIRST_HIT + 0.05),
      ],
    };
  }

  /** Blood on the snow behind the name as well, through the stains the game already has. */
  function stainSnow(canvas, x, y, size) {
    const renderer = MJ.game?.renderer, ratio = canvas.width / canvas.clientWidth, spot = renderer?.pick(x / ratio, y / ratio);
    if (!spot) return;
    const marks = [];
    for (let i = 0; i < 9; i++) marks.push(spot[0] + (Math.random() - 0.5) * size, spot[1] + (Math.random() - 0.5) * size * 0.8, 0.5 + Math.random() * 1.1, 0);
    renderer.addStains(new Float32Array(marks), 9);
  }

  const easels = new WeakMap();
  const easelFor = (canvas) => { if (!easels.has(canvas)) easels.set(canvas, easel(canvas)); return easels.get(canvas); };

  /** The canvas covers the whole window, but takes only the room of the name in the page around it. */
  function hang(canvas, wide, tall) {
    Object.assign(canvas.style, { width: `${wide}px`, height: `${tall}px`, margin: '0', position: 'relative', zIndex: '-1', pointerEvents: 'none', maxWidth: 'none' });
    if (canvas.parentElement) canvas.parentElement.style.isolation = 'isolate';
    const { left, top } = canvas.getBoundingClientRect(), right = innerWidth - left - wide, bottom = innerHeight - top - tall;
    Object.assign(canvas.style, { width: `${innerWidth}px`, height: `${innerHeight}px`, margin: `${-top}px ${-right}px ${-bottom}px ${-left}px` });
    return [left, top];
  }

  /** Paints the name `cssWidth` wide and bleeds on it. Answers a function that stops the blood. */
  MJ.paintTitle = (canvas, cssWidth, calm) => {
    const pot = easelFor(canvas);
    if (!pot) return () => {};
    const dpr = Math.min(window.devicePixelRatio || 1, 2), inner = Math.round(cssWidth * dpr), unit = inner / 640;
    const plan = lay(document.createElement('canvas').getContext('2d'), inner), tall = Math.ceil(plan.height + inner * 0.17);
    const [left, top] = hang(canvas, Math.round(inner * 1.08) / dpr, tall / dpr);
    const ink = letters(inner, Math.ceil(plan.height), plan.lines), box = [left * dpr, top * dpr, ink.width, ink.height];
    pot.resize(Math.round(innerWidth * dpr), Math.round(innerHeight * dpr));
    pot.letter(ink);

    const roll = dice(2412), first = massacre(roll, box, inner, plan.lines);
    const byTime = (a, b) => a[4] - b[4];
    let film = first.film.sort(byTime), hits = first.hits.sort(byTime), runs = runsFrom(roll, hits, ink, box, unit, 46);
    let seconds = 0, last = 0, live = 0, next = FIRST_HIT + 4.5, count = 0;

    const due = (list) => { let n = 0; while (n < list.length && list[n][4] <= seconds) n++; return list.splice(0, n); };
    function flow(dt) {
      seconds += dt;
      const trail = [];
      pot.add(due(film), FILM);
      pot.add(due(hits), LIQUID);
      for (const run of runs) run.step(dt, trail, unit);
      pot.add(trail, RUN);
    }
    const show = () => pot.show(box, unit, runs.filter((r) => r.gone > 0).map((r) => [r.x, r.y, r.r, 0]));

    /** Another one, somewhere along the name, smaller than the first. */
    function again() {
      const line = plan.lines[count % 3 === 2 ? 1 : 2], x = box[0] + inner * (0.10 + roll() * 0.98), y = box[1] + mix(line.top, line.low, roll()), size = inner * (0.035 + roll() * 0.055);
      const fresh = burst(roll, x, y, size, roll() * 6.283, 1.3, seconds).sort(byTime);
      hits = hits.concat(fresh);
      runs = runs.filter((r) => !r.done).concat(runsFrom(roll, fresh, ink, box, unit, 5));
      stainSnow(canvas, x + inner * 0.3, y, 5);
      next = seconds + mix(PAUSE[0], PAUSE[1], roll());
      count++;
    }

    function step(now) {
      if (!canvas.isConnected) return pot.drop();
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      if (seconds > next && count < MOST_BURSTS) again();
      const before = seconds;
      flow(dt);
      if (before < FIRST_HIT && seconds >= FIRST_HIT) for (const [x, y, size] of [[0.8, 0.5, 9], [1.25, 0.4, 8], [1.5, 0.9, 7], [0.5, 1.1, 8]]) stainSnow(canvas, box[0] + x * inner, box[1] + y * inner, size);
      show();
      live = requestAnimationFrame(step);
      return undefined;
    }

    if (calm) {
      for (let i = 0; i < 400; i++) flow(0.05);
      show();
    } else {
      live = requestAnimationFrame(step);
    }
    return () => {
      cancelAnimationFrame(live);
      setTimeout(() => { if (!canvas.isConnected) pot.drop(); }, 1000);
    };
  };

  /** Splashes that ran down a door, as a picture for the interface. Each is [x, y, size, tilt] in shares of the width. */
  MJ.paintSmear = (width, height, splashes) => {
    const canvas = Object.assign(document.createElement('canvas'), { width, height }), pot = easel(canvas);
    if (!pot) return '';
    const unit = width / 300, roll = dice(77), box = [0, 0, width, height], none = Object.assign(document.createElement('canvas'), { width: 4, height: 4 }), trail = [];
    none.getContext('2d', { willReadFrequently: true }).fillRect(0, 0, 4, 4);
    pot.resize(width, height);
    pot.letter(none);
    let runs = [];
    for (const [x, y, size, tilt] of splashes) {
      const hit = burst(roll, x * width, y * width, size * width, Math.PI / 2 + tilt, 1.6);
      pot.add(hit, LIQUID);
      pot.add(drag(roll, [x * width, y * width], [(x - tilt * 0.3) * width, (y + 0.4) * width], [(x - tilt) * width, (y + 1.1) * width], size * width * 0.7, 0), FILM);
      runs = runs.concat(runsFrom(roll, hit, none, [0, 0], unit, 9));
    }
    for (let i = 0; i < 400; i++) for (const run of runs) run.step(0.05, trail, unit);
    pot.add(trail, RUN);
    pot.show(box, unit, runs.map((r) => [r.x, r.y, r.r, 0]), 0.55);
    const url = canvas.toDataURL('image/png');
    pot.drop();
    return url;
  };
})();
