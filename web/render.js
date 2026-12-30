/**
 * The WebGL2 renderer. Adds `MJ.createRenderer(canvas, { pack, bin, textures })`.
 *
 * World to GL: X = x (east), Y = height, Z = y (south).
 * Camera: looks at (x, y) on the ground from `distance` away, `pitch` radians above the horizon. At yaw 0 it looks north
 * with east on the right; yaw grows clockwise, so a quarter turn looks east.
 * `pick` and `project` speak CSS pixels from the canvas's top left corner.
 * `portrait(name, size, options)` gives a PNG data URL, size x size, on a transparent background. Options: `fit` ('whole',
 * or 'bust' for head to waist), `clip`, `frame` or `time` in seconds, `yaw`, `pitch`, `zoom`, `rise`, `seed`, `alone`.
 * `stats().gpu` also counts what other programs do on the GPU, and is 0 when it can't be true. Trust `ms`.
 * Keep the ImageBitmaps open: they're read again if the graphics context is lost.
 */
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const MAP = 128;
  const FOV = 34 * Math.PI / 180;
  const NEAR = 0.5;
  const FAR = 420;
  const MAX_LIGHTS = 12;
  const IN = 10;            // floats per instance from the game
  const OUT = 12;           // floats per instance for the shader
  const SPRITE = 12;        // floats per sprite
  const VERTEX = 24;        // bytes per vertex
  const ANIM_WIDTH = 2048;  // texels per row of the animation texture
  const FRAME_FLOATS = 172;

  const FLOOD_HEAD = 16;
  const FIRE_BARREL = 27;
  /** The part that turns on top of each base, for portraits. */
  const TOPS = {
    gun_nest: 'nest_gun', frost_cannon: 'frost_head', mortar_pit: 'mortar_tube', floodlight: 'flood_head',
    sentry: 'sentry_head',
  };
  /** Lamps at the foot of buildings: how far in front, how far they reach, how much they stray sideways, colour. */
  const LAMPS = {
    0: { ahead: 2.6, reach: 6.5, stray: 0, color: [1.5, 0.95, 0.50] },
    1: { ahead: 1.1, reach: 2.9, stray: 0.9, color: [1.05, 0.58, 0.24] },
    2: { ahead: 1.1, reach: 2.9, stray: 0.9, color: [0.95, 0.66, 0.34] },
    3: { ahead: 0.9, reach: 2.3, stray: 0.8, color: [0.85, 0.40, 0.12] },
    4: { ahead: 1.1, reach: 2.8, stray: 0.8, color: [1.0, 0.34, 0.14] },
    5: { ahead: 0.0, out: 1.5, reach: 3.4, stray: 0, color: [0.20, 0.155, 0.10] },   // work lights along the outside, where the horde arrives
    6: { ahead: 0.0, reach: 3.0, stray: 0, color: [0.95, 0.60, 0.26] },
    7: { ahead: 0.0, reach: 2.4, stray: 0.6, color: [0.70, 0.42, 0.18] },
    8: { ahead: 0.0, reach: 2.8, stray: 0, color: [0.16, 0.52, 0.80] },
    9: { ahead: 0.0, reach: 2.4, stray: 0.6, color: [0.72, 0.34, 0.12] },
    10: { ahead: 0.0, reach: 5.0, stray: 0, color: [0.28, 0.72, 1.20] },
    12: { ahead: 0.0, reach: 1.8, stray: 0, color: [0.80, 0.20, 0.08] },
  };
  const FLOOD = [0.98, 1.0, 0.90];
  const FIRE = [1.5, 0.62, 0.17];
  const isHorde = id => id >= 30 && id <= 35 || id >= 54 && id <= 64;
  const isPerson = id => id >= 40 && id <= 49 || id === 53 || id >= 65 && id <= 68;

  /** How much snow lies on the faces of a mesh that point up. */
  function snowOn(id) {
    if (isHorde(id)) return 0.16;
    if (isPerson(id) || id >= 50) return 0;
    if (id === 20 || id === 21) return 0.3;   // the pines carry their own
    if (id >= 13 && id <= 17) return 0.25;
    if (id === FIRE_BARREL) return 0.2;
    if (id >= 22) return 0.85;
    return 0.62;
  }

  // ---- Shaders ----

  const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
precision highp isampler2D;
layout(std140) uniform Frame {
  mat4 viewProj;
  mat4 shadowProj;   // to 0..1 in the shadow map
  vec4 eye;          // xyz, time
  vec4 focus;        // x, z, distance, night
  vec4 sunDir;       // towards the light, shadow strength
  vec4 sunCol;       // rgb, dusk
  vec4 skyCol;       // rgb, weather
  vec4 earthCol;     // rgb, metres the wind has blown
  vec4 fogCol;       // rgb, amount
  vec4 camRight;     // xyz, number of lights
  vec4 camUp;        // xyz, strength of the town's light
  vec4 screen;       // width, height, depth terms
  vec4 look;         // rim light, texel of the shadow map, 1 for a portrait, calm
  vec4 lightPos[${MAX_LIGHTS}];  // xyz, radius
  vec4 lightCol[${MAX_LIGHTS}];
};
const float MAP = ${MAP}.0;
float sat(float x) { return clamp(x, 0.0, 1.0); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

  /** Scene colour as stored: plain where float targets exist, squeezed into 0..1 where they don't. */
  const STORE = `
#ifdef EIGHT_BIT
vec3 store(vec3 c) { c = max(c, 0.0); return sqrt(c / (1.0 + c)); }
vec3 unstore(vec3 e) { vec3 x = min(e * e, 0.985); return x / (1.0 - x); }
#else
vec3 store(vec3 c) { return min(max(c, 0.0), 200.0); }
vec3 unstore(vec3 c) { return c; }
#endif
`;

  const TONE = `
vec3 filmic(vec3 x) {
  x *= 0.72;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
// Steel and rust: everything loses a little colour except blood, fire and warm lamps.
vec3 grade(vec3 c) {
  float l = luma(c);
  float red = sat((c.r - max(c.g * 0.92, c.b)) / max(c.r, 0.02));
  c = mix(vec3(l), c, mix(0.74, 1.08, smoothstep(0.12, 0.6, red)));
  c *= mix(vec3(0.92, 1.0, 1.09), vec3(1.035, 1.0, 0.95), smoothstep(0.02, 0.6, l));
  return mix(c, c * c * (3.0 - 2.0 * c), 0.28);
}
vec3 toScreen(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
`;

  const LIGHTING = STORE + TONE + `
uniform sampler2DShadow u_shadow;
uniform sampler2D u_town;
uniform sampler2D u_noise;
uniform sampler2DArray u_color;
uniform sampler2DArray u_detail;
out vec4 o_color;

float shadowAt(vec3 P, vec3 N) {
  vec3 s = (shadowProj * vec4(P + N * 0.07, 1.0)).xyz;
  vec2 edge = min(s.xy, 1.0 - s.xy);
  if (sunDir.w <= 0.0 || min(edge.x, edge.y) < 0.004 || s.z > 1.0) return 1.0;
#ifdef BODY
  return mix(1.0, texture(u_shadow, s), sunDir.w);
#endif
#ifdef MODEL
  float d = look.y * 0.9;
  float four = texture(u_shadow, s + vec3(d, d * 0.4, 0.0)) + texture(u_shadow, s + vec3(-d * 0.4, d, 0.0))
    + texture(u_shadow, s + vec3(-d, -d * 0.4, 0.0)) + texture(u_shadow, s + vec3(d * 0.4, -d, 0.0));
  return mix(1.0, four * 0.25, sunDir.w);
#endif
  float t = look.y * 1.55;
  float sum = texture(u_shadow, s) * 4.0;
  sum += (texture(u_shadow, s + vec3(t, 0.0, 0.0)) + texture(u_shadow, s - vec3(t, 0.0, 0.0))
        + texture(u_shadow, s + vec3(0.0, t, 0.0)) + texture(u_shadow, s - vec3(0.0, t, 0.0))) * 2.0;
  sum += texture(u_shadow, s + vec3(t, t, 0.0)) + texture(u_shadow, s + vec3(-t, t, 0.0))
       + texture(u_shadow, s + vec3(t, -t, 0.0)) + texture(u_shadow, s + vec3(-t, -t, 0.0));
  return mix(1.0, sum / 16.0, sunDir.w);
}

vec3 townAt(vec2 p) {
  vec2 inside = smoothstep(vec2(-1.0), vec2(3.0), min(p, MAP - p));
  vec3 c = texture(u_town, p / MAP).rgb;
  // Lamps that overlap don't add up to white.
  return c * (camUp.w * inside.x * inside.y / (1.0 + luma(c) * 0.75));
}

float gloss(vec3 N, vec3 H, float rough) {
  float a = rough * rough;
  float d = sat(dot(N, H));
  float k = d * d * (a * a - 1.0) + 1.0;
  return min(a * a / (k * k * 3.1416 + 1e-4), 24.0);
}

// Everything that shines on a surface. "shine" is how much it reflects head on, "lamps" what the vertices already gathered.
vec3 lit(vec3 albedo, vec3 P, vec3 N, vec3 V, float rough, float shine, float ao, float shadow, vec3 town, vec3 lamps) {
  float up = N.y * 0.5 + 0.5;
  vec3 diffuse = mix(earthCol.rgb, skyCol.rgb, up) * ao + town * mix(0.55, 1.0, ao) + lamps;
  float facing = dot(N, sunDir.xyz);
  diffuse += sunCol.rgb * (sat(facing) * shadow);
  vec3 spec = vec3(0.0);
  float fres = shine + (1.0 - shine) * 0.6 * pow(1.0 - sat(dot(N, V)), 5.0);
  if (facing > 0.0) spec += sunCol.rgb * (gloss(N, normalize(sunDir.xyz + V), rough) * facing * shadow * 0.25);
#ifndef BODY
  int n = int(camRight.w);
  for (int i = 0; i < n; i++) {
    vec3 to = lightPos[i].xyz - P;
    float d2 = dot(to, to);
    float r = lightPos[i].w;
    float fall = sat(1.0 - d2 / (r * r));
    if (fall <= 0.0) continue;
    vec3 L = to * inversesqrt(d2 + 1e-4);
    float power = fall * fall / (0.35 + d2 * 0.22);
    diffuse += lightCol[i].rgb * (power * sat(dot(N, L) * 0.8 + 0.2));
    spec += lightCol[i].rgb * (power * gloss(N, normalize(L + V), max(rough, 0.2)) * 0.25);
  }
#endif
  return albedo * diffuse + spec * fres;
}

vec3 fogged(vec3 c, vec3 P, vec3 town) {
  float low = exp(-max(P.y, 0.0) * 1.1) * (0.5 + skyCol.a);
  float drift = texture(u_noise, P.xz * 0.011 - vec2(earthCol.w, earthCol.w * 0.4) * 0.006).r;
  return mix(c, fogCol.rgb + town * 0.09, 1.0 - fogless(P) * (1.0 - low * (0.03 + 0.11 * drift * drift)));
}
`;

  /** How much of a place shows through the fog. */
  const FOG = `
float fogless(vec3 P) {
  float d = distance(P, eye.xyz);
  float over = max(d - focus.z * 1.02, 0.0) / (34.0 + focus.z * 0.42);
  float far = 1.0 - exp(-over * over * 1.3 * fogCol.a);
  vec2 beyond = max(max(-P.xz, P.xz - MAP), 0.0);
  float rim = smoothstep(2.0, 52.0, length(beyond));
  return (1.0 - far) * (1.0 - rim * 0.96);
}
`;

  const GROUND_VS = HEAD + `
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_normal;
out vec3 v_pos;
out vec3 v_normal;
void main() {
  v_pos = a_pos;
  v_normal = a_normal;
  gl_Position = viewProj * vec4(a_pos, 1.0);
}`;

  /** The grid around the pointer while somebody is building: pale on dark ground, dark on snow, a strong line where the room ends. */
  const GRID = `
uniform sampler2D u_grid;   // 1 where the building in hand has room
uniform vec4 u_build;       // the middle of the grid, how far it reaches, how clearly it shows
float roomAt(ivec2 at) { return texelFetch(u_grid, clamp(at, ivec2(0), ivec2(${MAP - 1})), 0).r; }
/** A line of some width at the distance 0, never thinner than a pixel. */
float lineAt(float d, float wide, float px) { return 1.0 - smoothstep(max(wide, px * 0.6), max(wide, px * 0.6) + px, d); }
vec3 withGrid(vec3 c, vec2 p, float pale) {
  float px = max(fwidth(p.x), fwidth(p.y));
  float clear = u_build.w * (1.0 - smoothstep(u_build.z * 0.45, u_build.z, distance(p, u_build.xy)));
  if (clear < 0.004) return c;
  vec2 f = fract(p);
  vec2 d = min(f, 1.0 - f);
  ivec2 at = ivec2(floor(p));
  ivec2 next = ivec2(step(0.5, f)) * 2 - 1;
  float here = roomAt(at);
  float ends = max(max((1.0 - roomAt(at + ivec2(next.x, 0))) * lineAt(d.x, 0.07, px), (1.0 - roomAt(at + ivec2(0, next.y))) * lineAt(d.y, 0.07, px)),
    (1.0 - roomAt(at + next)) * lineAt(max(d.x, d.y), 0.07, px));
  float cells = max(lineAt(d.x, 0.012, px), lineAt(d.y, 0.012, px)) * smoothstep(0.2, 0.08, px);
  float stripes = smoothstep(0.30, 0.24, abs(fract((p.x + p.y) * 1.5) - 0.5)) * smoothstep(0.3, 0.12, px);
  c = mix(c, mix(vec3(0.02, 0.10, 0.07), vec3(0.24, 0.42, 0.36), pale), here * cells * clear * mix(0.34, 0.24, pale));
  c = mix(c, mix(vec3(0.01, 0.17, 0.09), vec3(0.13, 0.42, 0.26), pale), here * ends * clear * mix(0.85, 0.75, pale));
  return mix(c, mix(vec3(0.30, 0.05, 0.03), vec3(0.42, 0.07, 0.04), pale), (1.0 - here) * stripes * clear * 0.2);
}
`;

  const GROUND_FS = HEAD + FOG + LIGHTING + GRID + `
in vec3 v_pos;
in vec3 v_normal;
uniform sampler2D u_ground;   // road, ice, trampled, darkness, smoothed
uniform sampler2D u_road;     // distance to the road's edge: 0.5 on it, more inside
uniform sampler2D u_stains;   // blood, scorch

vec2 gx, gy;
void layer(float which, float tile, inout vec3 color, inout vec3 detail, float amount) {
  vec3 at = vec3(v_pos.xz * tile, which);
  color = mix(color, textureGrad(u_color, at, gx * tile, gy * tile).rgb, amount);
  detail = mix(detail, textureGrad(u_detail, at, gx * tile, gy * tile).rgb, amount);
}

void main() {
  vec2 p = v_pos.xz;
  gx = dFdx(p);
  gy = dFdy(p);
  vec4 broad = texture(u_noise, p * 0.021);
  vec4 mid = texture(u_noise, p * 0.093 + 0.37);
  vec4 fine = texture(u_noise, p * 0.47);
  vec2 warp = (vec2(mid.r, broad.g) - 0.5) * 1.5 + (vec2(fine.r, fine.g) - 0.5) * 0.5;
  vec4 cell = texture(u_ground, (p + warp) / MAP);
  float ragged = (mid.r - 0.5) * 0.7 + (fine.r - 0.5) * 0.5;
  vec2 outside = max(max(-p, p - MAP), 0.0);
  float wild = smoothstep(0.0, 6.0, length(outside));

  float road = smoothstep(0.25, 0.46, cell.r + ragged * 0.42);
  float ice = smoothstep(0.38, 0.6, cell.g + ragged * 0.4) * (1.0 - wild);
  float worn = sat(cell.b * 1.5 + ragged * 0.5 * smoothstep(0.02, 0.3, cell.b)) * (1.0 - wild);

  // Snow at two sizes, so that the tiling never shows.
  vec3 color = vec3(0.0);
  vec3 detail = vec3(0.0);
  layer(0.0, 0.17, color, detail, 1.0);
  layer(0.0, 0.043, color, detail, 0.45);
  float height = (detail.r + detail.g) * 0.5;
  color *= 0.80 + 0.30 * broad.r;
  float shine = 0.03;
  // Wind scours some of it down to frozen dirt, and dead grass sticks out there.
  float scour = smoothstep(0.56, 0.86, broad.g * 0.6 + mid.r * 0.45 + ragged * 0.12) * (1.0 - 0.6 * wild);
  if (scour > 0.01) {
    vec3 dirt = vec3(0.0);
    vec3 dirtDetail = vec3(0.0);
    layer(2.0, 0.26, dirt, dirtDetail, 1.0);
    color = mix(color, dirt * vec3(0.86, 0.83, 0.80), scour * 0.62);
    detail = mix(detail, dirtDetail, scour * 0.7);
  }
  float grass = smoothstep(0.74, 0.86, texture(u_noise, p * 0.83).g + (mid.g - 0.5) * 0.45) * smoothstep(0.45, 0.75, mid.r + scour * 0.5);
  color = mix(color, vec3(0.115, 0.082, 0.050), grass * 0.7);
  float slope = 1.0 - v_normal.y;
  float rock = smoothstep(0.16, 0.34, slope + ragged * 0.22) * wild;
  if (rock > 0.01) { layer(14.0, 0.12, color, detail, rock); color *= mix(1.0, 0.6, rock); }

  // Feet and wheels turn snow into brown slush.
  if (worn > 0.01) {
    vec3 slush = vec3(0.0);
    vec3 slushDetail = vec3(0.0);
    layer(2.0, 0.21, slush, slushDetail, 1.0);
    slush *= mix(vec3(0.98, 0.93, 0.87), vec3(0.50, 0.40, 0.31), smoothstep(0.25, 1.0, worn + ragged * 0.35));
    color = mix(color, slush, smoothstep(0.05, 0.6, worn));
    detail = mix(detail, slushDetail, smoothstep(0.05, 0.5, worn));
    shine = mix(shine, 0.055, worn);
  }

  float wet = 0.0;
  if (road > 0.01) {
    float inside = (texture(u_road, (p + warp * 0.18) / MAP).r - 0.5) * 8.0;
    vec3 tar = vec3(0.0);
    vec3 tarDetail = vec3(0.0);
    layer(1.0, 0.2, tar, tarDetail, 1.0);
    tar *= 0.72 + 0.5 * broad.r;
    // Tyres keep two pairs of tracks clear; snow and grit lie between and along the edge.
    float a = abs(inside - 0.6 + (broad.g - 0.5) * 0.35);
    float b = abs(inside - 1.55 + (broad.r - 0.5) * 0.35);
    float tracks = max(smoothstep(0.36, 0.12, a), smoothstep(0.36, 0.12, b)) * (0.55 + 0.75 * mid.g);
    float cover = sat(0.68 - inside * 0.16 + (mid.g - 0.5) * 1.2 + (fine.r - 0.5) * 0.6 - tracks * 0.95 - worn * 0.3);
    cover = smoothstep(0.3, 0.75, cover);
    vec3 packed = color * mix(vec3(0.72, 0.68, 0.63), vec3(0.95), cover);
    tar = mix(tar, packed, cover * 0.85);
    tar *= 1.0 - 0.25 * smoothstep(0.72, 0.9, fine.g);
    wet = road * (1.0 - cover) * smoothstep(0.5, 0.75, broad.g * 0.5 + mid.r * 0.55) * 0.8;
    tar *= 1.0 - 0.45 * wet;
    color = mix(color, tar, road);
    detail = mix(detail, mix(tarDetail, detail, cover * 0.6), road);
    shine = mix(shine, mix(0.05, 0.16, wet), road);
  }
  if (ice > 0.01) {
    vec3 sheet = vec3(0.0);
    vec3 sheetDetail = vec3(0.0);
    layer(3.0, 0.075, sheet, sheetDetail, 1.0);
    // Black ice with pale cracks, half under blown snow.
    float pale = luma(sheet);
    sheet = mix(vec3(0.020, 0.034, 0.044), vec3(0.26, 0.33, 0.37), smoothstep(0.16, 0.85, pale)) * (0.75 + 0.5 * broad.g);
    float dust = smoothstep(0.42, 0.72, broad.r * 0.55 + mid.g * 0.4 + fine.r * 0.15);
    sheet = mix(sheet, color, dust * 0.85);
    color = mix(color, sheet, ice);
    detail = mix(detail, mix(sheetDetail, detail, dust), ice);
    float bare = ice * (1.0 - dust);
    shine = mix(shine, 0.2, bare);
    wet = max(wet, bare);
  }

  float rough = mix(detail.b, 0.16, wet * 0.85);
  vec2 bend = (detail.rg * 2.0 - 1.0) * mix(0.75, 0.12, wet);
  vec2 dune = vec2(texture(u_noise, p * 0.021 + vec2(0.006, 0.0)).r, texture(u_noise, p * 0.021 + vec2(0.0, 0.006)).r);
  bend += (broad.r - dune) * 4.2 * (1.0 - road) * (1.0 - ice);
  bend += (mid.r - vec2(texture(u_noise, p * 0.093 + vec2(0.376, 0.37)).r, texture(u_noise, p * 0.093 + vec2(0.37, 0.376)).r)) * 1.5
    * (1.0 - road) * (1.0 - ice);

  // Blood soaks in: thin at the edge, dark and wet where it's deep. Scorch burns the snow away.
  vec2 stain = wild < 1.0 ? texture(u_stains, p / MAP).rg : vec2(0.0);
  if (stain.g > 0.004) {
    float burnt = smoothstep(0.08, 0.75, stain.g + (mid.r - 0.5) * 0.35 + (fine.r - 0.5) * 0.3);
    color = mix(color, vec3(0.022, 0.019, 0.018) + 0.05 * fine.g * fine.g, burnt * 0.93);
    color *= 1.0 - 0.3 * smoothstep(0.0, 0.2, stain.g);
    rough = mix(rough, 0.85, burnt);
    wet *= 1.0 - burnt;
  }
  float blood = 0.0;
  if (stain.r > 0.004) {
    vec4 grit = texture(u_noise, p * 1.9);
    float s = stain.r + (fine.r - 0.5) * 0.2 + (mid.g - 0.5) * 0.12 + (grit.g - 0.5) * 0.16;
    blood = smoothstep(0.13, 0.3, s);
    float deep = smoothstep(0.36, 0.85, s + (broad.g - 0.5) * 0.3);
    float soaked = smoothstep(0.0, 0.16, stain.r);
    color *= mix(vec3(1.0), vec3(1.0, 0.56, 0.52), soaked * 0.75);
    vec3 gore = mix(vec3(0.165, 0.007, 0.007), vec3(0.042, 0.002, 0.003), deep);
    color = mix(color, gore, blood * 0.94);
    rough = mix(rough, mix(0.55, 0.24, deep), blood);
    shine = mix(shine, 0.06, blood);
  }

  vec3 N = normalize(v_normal + vec3(bend.x, 0.0, bend.y));
  vec3 V = normalize(eye.xyz - v_pos);
  float ao = 1.0 - 0.72 * smoothstep(0.02, 0.95, cell.a) * (1.0 - wild);
  float shadow = shadowAt(v_pos, vec3(0.0, 1.0, 0.0));
  vec3 town = townAt(p);
  vec3 c = lit(color, v_pos, N, V, rough, shine, ao, shadow, town, vec3(0.0));

  // Ice and wet tar mirror the sky, and at night the lamps further off.
  if (wet > 0.01) {
    vec3 R = reflect(-V, normalize(mix(vec3(0.0, 1.0, 0.0), N, 0.35)));
    vec2 reach = R.xz / max(R.y, 0.25);
    vec3 far = townAt(p + reach * 1.3) + townAt(p + reach * 2.6);
    c += wet * ao * (skyCol.rgb * 0.12 * (0.6 + broad.r) + far * far * 0.06 * (0.3 + fine.g));
  }
  // Blue moonlight would turn blood black: keep it red.
  c += blood * focus.w * color * vec3(0.34, 0.10, 0.12) * (0.6 + 0.4 * shadow);
  // Powder blowing low over the ground.
  float gust = texture(u_noise, vec2(dot(p, vec2(0.93, 0.37)), dot(p, vec2(-0.37, 0.93)) * 3.4) * 0.03
    - vec2(earthCol.w * 0.045, 0.0)).r;
  float powder = smoothstep(0.55, 0.86, gust) * skyCol.a * 0.3;
  c = mix(c, (skyCol.rgb + sunCol.rgb * 0.3 * shadow + town) * 0.7, powder);
  // Bare asphalt is dark even by day, and snow lies on it in patches.
  float dark = max(focus.w, road * smoothstep(0.35, 0.12, luma(c)));
  o_color = vec4(store(withGrid(fogged(c, v_pos, town), p, dark)), 1.0);
}`;

  /** Places a vertex of an instance: baked animation, turn, size. */
  const PLACE = `
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_normal;
layout(location = 2) in vec4 a_color;
layout(location = 3) in vec2 a_kind;    // texture layer, cloth
layout(location = 4) in vec4 i_place;   // x, height, z, scale
layout(location = 5) in vec4 i_look;    // cos, sin, tint + amount, seed
layout(location = 6) in vec4 i_anim;    // first texel of two frames, blend, snow
#ifdef ANIMATED
uniform isampler2D u_anim;
uniform int u_base;
uniform vec3 u_animScale;
uniform vec3 u_animBias;
ivec4 baked(float first) {
  int i = int(first) + gl_VertexID - u_base;
  return texelFetch(u_anim, ivec2(i & ${ANIM_WIDTH - 1}, i >> ${Math.log2(ANIM_WIDTH)}), 0);
}
vec3 unfold(int w) {
  vec2 e = vec2(float(w >> 8), float((w << 24) >> 24)) / 127.0;
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  float t = max(-n.z, 0.0);
  n.xy += vec2(n.x >= 0.0 ? -t : t, n.y >= 0.0 ? -t : t);
  return normalize(n);
}
#endif
vec3 turned(vec3 p) { return vec3(p.x * i_look.x - p.z * i_look.y, p.y, p.x * i_look.y + p.z * i_look.x); }
void place(out vec3 local, out vec3 normal) {
#ifdef ANIMATED
  ivec4 a = baked(i_anim.x);
  ivec4 b = baked(i_anim.y);
  local = mix(vec3(a.xyz), vec3(b.xyz), i_anim.z) / 32767.0 * u_animScale + u_animBias;
  normal = normalize(mix(unfold(a.w), unfold(b.w), i_anim.z) + 1e-5);
#else
  local = a_pos;
  normal = a_normal;
#endif
}
`;

  const MESH_VS = HEAD + FOG + PLACE + `
uniform sampler2D u_town;
uniform float u_lift;     // lamps mounted on the thing itself: more light on its upright faces
out vec3 v_pos;
out vec3 v_normal;
out vec3 v_rest;
out vec4 v_town;          // light of the town here, how much shows through the fog
out vec3 v_lamps;
flat out vec3 v_side;     // the whole triangle takes its texture from one side
out vec4 v_color;
flat out float v_layer;
flat out vec2 v_turn;
flat out vec3 v_state;    // tint, amount, seed
flat out float v_snow;
vec3 cloth(float seed) {
  float k = fract(seed * 7.13) * 8.0;
  vec3 c = k < 1.0 ? vec3(0.44, 0.40, 0.36) : k < 2.0 ? vec3(0.27, 0.32, 0.40) : k < 3.0 ? vec3(0.38, 0.40, 0.29)
    : k < 4.0 ? vec3(0.55, 0.20, 0.16) : k < 5.0 ? vec3(0.24, 0.24, 0.26) : k < 6.0 ? vec3(0.56, 0.50, 0.40)
    : k < 7.0 ? vec3(0.30, 0.22, 0.17) : vec3(0.42, 0.45, 0.48);
  return c * (0.75 + 0.6 * fract(seed * 31.7));
}
void main() {
  vec3 local, normal;
  place(local, normal);
  v_pos = turned(local) * i_place.w + i_place.xyz;
  v_normal = turned(normal);
  v_rest = a_pos;
  v_side = a_normal;
  // Lamps stand on the ground around: a wall takes the light of the place it faces.
  vec2 near = v_pos.xz + v_normal.xz * 0.9;
  vec2 inside = smoothstep(vec2(-1.0), vec2(3.0), min(near, MAP - near));
  vec3 town = textureLod(u_town, near / MAP, 0.0).rgb;
  town *= camUp.w * inside.x * inside.y / (1.0 + luma(town) * 0.75);
  v_town.rgb = town * mix(1.0, 0.45, sat(v_pos.y * 0.3)) * mix(1.0, 0.75, sat(v_normal.y));
  v_town.rgb *= mix(u_lift, 1.0, sat(abs(v_normal.y) * 1.5));
  v_town.a = look.z > 0.5 ? 1.0 : fogless(v_pos);
  v_lamps = vec3(0.0);
#ifdef BODY
  int n = int(camRight.w);
  for (int i = 0; i < n; i++) {
    vec3 to = lightPos[i].xyz - v_pos;
    float d2 = dot(to, to);
    float fall = sat(1.0 - d2 / (lightPos[i].w * lightPos[i].w));
    v_lamps += lightCol[i].rgb * (fall * fall / (0.35 + d2 * 0.22) * sat(dot(v_normal, to) * inversesqrt(d2 + 1e-4) * 0.8 + 0.2));
  }
#endif
  vec3 paint = pow(a_color.rgb, vec3(2.2));
  float varies = step(128.0, a_kind.y);
  v_color = vec4(mix(paint, paint * cloth(i_look.w) * 3.4, varies), a_color.a);
  v_layer = a_kind.x;
  v_turn = i_look.xy;
  v_state = vec3(floor(i_look.z), fract(i_look.z), i_look.w);
  v_snow = i_anim.w;
  gl_Position = viewProj * vec4(v_pos, 1.0);
}`;

  const MESH_FS = HEAD + FOG + LIGHTING + `
in vec3 v_pos;
in vec3 v_normal;
in vec3 v_rest;
in vec4 v_town;
in vec3 v_lamps;
flat in vec3 v_side;
in vec4 v_color;
flat in float v_layer;
flat in vec2 v_turn;
flat in vec3 v_state;
flat in float v_snow;
uniform float u_ghost;
vec3 turned(vec3 p) { return vec3(p.x * v_turn.x - p.z * v_turn.y, p.y, p.x * v_turn.y + p.z * v_turn.x); }

void main() {
  // Box projection from the resting shape: the longest side of the normal picks the plane.
  vec3 n = abs(v_side);
  vec3 q = v_rest;
  vec2 uv;
  vec3 T, B;
  if (n.y > n.x && n.y > n.z) { uv = vec2(q.x, -q.z); T = vec3(1, 0, 0); B = vec3(0, 0, -1); }
  else if (n.x > n.z) { float m = v_side.x > 0.0 ? -1.0 : 1.0; uv = vec2(q.z * m, q.y); T = vec3(0, 0, m); B = vec3(0, 1, 0); }
  else { float m = v_side.z > 0.0 ? 1.0 : -1.0; uv = vec2(q.x * m, q.y); T = vec3(m, 0, 0); B = vec3(0, 1, 0); }
  vec3 at = vec3(uv, v_layer);
  vec3 color = texture(u_color, at).rgb * v_color.rgb;
  vec3 detail = texture(u_detail, at).rgb;
  vec2 bend = (detail.rg * 2.0 - 1.0) * 0.9;
  vec3 N = normalize(v_normal);
  vec3 bent = normalize(N + turned(T * bend.x + B * bend.y));
  float rough = clamp(detail.b, 0.2, 1.0);
#ifdef BODY
  const float body = 1.0;
#else
  const float body = 0.0;
#endif
  bool metal = v_layer > 3.5 && v_layer < 6.5;
  float shine = metal ? 0.13 : 0.035;

  // Grime: soot in the hollows, splashes near the ground.
  float height = v_pos.y;
#ifdef BODY
  float dirt = detail.g;
  float flake = detail.r;
#else
  float dirt = texture(u_noise, vec2(v_pos.x + v_pos.z, height) * vec2(0.21, 0.07) + v_state.z).r;
  float flake = texture(u_noise, v_pos.xz * 0.23).r * 0.6 + texture(u_noise, v_pos.xz * 0.9).r * 0.4;
#endif
  float ao = mix(0.5, 1.0, smoothstep(-0.05, mix(0.9, 0.6, body), height)) * mix(0.82, 1.0, N.y * 0.5 + 0.5);
  if (look.z > 0.5) ao = mix(ao, 1.0, 0.6);
  color *= mix(1.0, 0.62 + 0.62 * dirt, 0.8 * (1.0 - body));

  // Snow gathers on what points up.
  // The models carry their own drifts, so on them this is a thin dusting with soft edges.
  float snow = smoothstep(0.42, 1.12, bent.y * 0.5 + N.y * 0.3 + (flake - 0.5) * 1.1 + (v_snow - 0.62) * 0.8)
    * step(0.02, v_snow) * smoothstep(0.1, 0.5, N.y);
  snow *= mix(0.86, 0.45, body);
#ifndef BODY
  color = max(color, vec3(0.017, 0.018, 0.020));   // tar and soot still catch the sky
#endif
  color = mix(color, vec3(0.52, 0.56, 0.61) * (0.85 + 0.3 * detail.g), snow * 0.9);
  rough = mix(rough, 0.8, snow);
  shine = mix(shine, 0.03, snow);
  bent = normalize(mix(bent, N, snow * 0.6));

  float tint = v_state.x;
  float amount = v_state.y;
  if (tint == 2.0) {
    float frost = amount * (0.55 + 0.45 * bent.y);
    color = mix(color, vec3(0.42, 0.66, 0.86), frost * 0.85);
    rough = mix(rough, 0.25, amount);
    shine = mix(shine, 0.14, amount);
  } else if (tint == 5.0) {
    float soot = smoothstep(1.0 - amount * 0.95, 1.25 - amount * 0.8, dirt * 0.6 + flake * 0.55);
    color = mix(color * (1.0 - 0.35 * amount), vec3(0.018, 0.015, 0.014), soot * 0.9);
  }

  vec3 V = normalize(eye.xyz - v_pos);
  float shadow = shadowAt(v_pos, N);
  vec3 town = v_town.rgb;
  vec3 c = lit(color, v_pos, bent, V, rough, shine, ao, shadow, town, v_lamps);
  if (metal) c += (skyCol.rgb * 0.5 + town * 0.25) * shine * (1.0 - snow) * (1.0 - rough) * sat(reflect(-V, bent).y);

  // A cold edge keeps bodies readable in the dark.
  float edge = pow(1.0 - sat(dot(bent, V)), 2.5) * body * look.x * smoothstep(0.1, 0.6, height + 0.2);
  c += (sunCol.rgb * 0.5 + skyCol.rgb * 1.1) * edge * (0.35 + color);
  // Moonlight on heads and shoulders, so that a crowd on dark ground still moves.
  c += (skyCol.rgb * 2.0 + sunCol.rgb * (0.5 + 0.8 * shadow)) * smoothstep(0.05, 0.95, bent.y) * body * look.x * (0.07 + color * 1.5) * smoothstep(0.25, 0.9, height);
  // Snow all around throws light up at them by day.
  c *= 1.0 + 0.45 * body * (1.0 - look.x);
  float glow = v_color.a * v_color.a;
  c += v_color.rgb * glow * mix(0.5, 5.5, focus.w) * mix(1.0, 0.7, look.z);

  if (tint == 1.0) c += (c * 1.4 + vec3(0.62, 0.48, 0.40) * mix(1.0, 0.28, focus.w)) * amount;
  if (tint == 6.0) c = c * (1.0 + 0.45 * amount) + vec3(0.10, 0.085, 0.05) * amount * (0.35 + edge * 3.0);
  float alpha = 1.0;
  if (u_ghost > 0.5) {
    vec3 hue = tint == 3.0 ? vec3(0.16, 0.85, 0.42) : vec3(1.0, 0.13, 0.08);
    float line = pow(1.0 - sat(dot(N, V)), 1.5);
    c = hue * (0.35 + 0.8 * luma(color) + 0.9 * line) * mix(1.0, 0.55, focus.w);
    alpha = 0.62;
  } else {
    c = mix(fogCol.rgb + town * 0.09, c, v_town.a);
  }
  if (look.z > 0.5) o_color = vec4(toScreen(grade(filmic(c))), 1.0);
  else o_color = vec4(store(c), alpha);
}`;

  const SHADOW_VS = HEAD + PLACE + `
void main() {
  vec3 local, normal;
  place(local, normal);
  vec4 s = shadowProj * vec4(turned(local) * i_place.w + i_place.xyz, 1.0);
  gl_Position = vec4(s.xyz * 2.0 - 1.0, 1.0);
}`;
  const SHADOW_FS = `#version 300 es
precision mediump float;
void main() {}`;

  // Sprites, beams and rings. Corners come from gl_VertexID; the scene's depth is a texture, so edges can be soft.
  const DEPTH = `
uniform highp sampler2D u_depth;
float sceneDepth() {
  float z = texelFetch(u_depth, ivec2(gl_FragCoord.xy), 0).r * 2.0 - 1.0;
  return screen.w / (z - screen.z);
}
`;

  const SPRITE_VS = HEAD + `
layout(location = 0) in vec4 s_place;  // x, y, height, width
layout(location = 1) in vec4 s_form;   // length, turn, red, green
layout(location = 2) in vec4 s_rest;   // blue, alpha, shape, spare
out vec2 v_uv;
out float v_depth;
out vec2 v_flow;          // place on the screen's plane, in the world's measure
flat out vec4 v_color;
flat out vec4 v_form;     // shape, width, length, seed
flat out vec3 v_light;    // what falls on smoke here
uniform sampler2D u_town;
vec3 lightAt(vec3 at) {
  vec3 c = skyCol.rgb * 1.15 + sunCol.rgb * 0.42 + textureLod(u_town, at.xz / MAP, 0.0).rgb * camUp.w * 0.55;
  int n = int(camRight.w);
  for (int i = 0; i < n; i++) {
    vec3 to = lightPos[i].xyz - at;
    float fall = sat(1.0 - dot(to, to) / (lightPos[i].w * lightPos[i].w));
    c += lightCol[i].rgb * fall * fall * 0.35;
  }
  return c;
}
void main() {
  vec2 k = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  int shape = int(s_rest.z + 0.5);
  float c = cos(s_form.y);
  float s = sin(s_form.y);
  float w = s_place.w;
  float l = s_form.x;
  vec3 at = s_place.xzy;
  vec3 ahead = normalize(eye.xyz - at);
  vec3 P;
  if (shape == 2) {
    vec3 along = camRight.xyz * c - camUp.xyz * s;
    vec3 across = camRight.xyz * s + camUp.xyz * c;
    P = at + along * (k.x * l * 0.5) + across * (k.y * w * 0.5);
  } else if (shape == 4) {
    P = at + camRight.xyz * (k.x * w * 0.5) + camUp.xyz * ((k.y * 0.5 + 0.44) * l);
  } else if (shape < 10) {
    P = at + camRight.xyz * (k.x * w * 0.5) + camUp.xyz * (k.y * l * 0.5);
  } else if (shape == 13 || shape == 20) {
    vec3 end = at + vec3(c, 0.0, s) * l;
    if (shape == 20) end.y = 0.0;
    vec3 along = end - at;
    vec3 side = normalize(cross(along, ahead));
    float t = k.x * 0.5 + 0.5;
    P = at + along * t + side * (k.y * 0.5 * (shape == 20 ? mix(0.25, w, t) : w));
  } else {
    P = at + vec3(c * k.x * w - s * k.y * l, 0.0, s * k.x * w + c * k.y * l) * 0.5;
    P.y += 0.04;
  }
  v_uv = k;
  v_color = vec4(s_form.zw, s_rest.xy);
  // A flame keeps its own seed: whoever burns also walks.
  v_form = vec4(float(shape), w, l, shape == 4 ? s_rest.w : fract(s_place.x * 0.37 + s_place.y * 0.73 + s_rest.w * 0.619));
  v_light = shape == 0 && s_rest.y > 0.01 || shape == 5 || shape == 14 ? lightAt(at) : vec3(1.0);
  v_flow = vec2(dot(P, camRight.xyz), dot(P, camUp.xyz));
  gl_Position = viewProj * vec4(P, 1.0);
  v_depth = gl_Position.w;
  // These are only messages to the renderer, which draws them from other sprites.
  if (shape == 3 || shape == 6 || shape == 7) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
}`;

  const SPRITE_FS = HEAD + STORE + DEPTH + `
in vec2 v_uv;
in float v_depth;
in vec2 v_flow;
flat in vec4 v_color;
flat in vec4 v_form;
flat in vec3 v_light;
uniform sampler2D u_noise;
out vec4 o_color;
/** Glowing gas from dark red through orange to nearly white. */
vec3 glowOf(float hot) { return vec3(1.0, 0.24, 0.035) * pow(hot, 1.5) * 2.3 + vec3(1.0, 0.66, 0.20) * pow(hot, 4.0) * 1.9; }
/** A ball of burning gas that turns to smoke. Colour: heat, thickness, age, and 1 for bile, which never burns. Its skin rolls outwards: two layers of noise grow and take turns. */
vec4 rolling(vec2 q, float gap) {
  float heat = v_color.r, age = v_color.b, r = length(q);
  vec2 off = v_form.w * vec2(7.0, 3.0);
  float t = age * mix(0.9, 0.35, sat(age));
  float a = fract(t), b = fract(t + 0.5);
  float n = mix(texture(u_noise, q * (0.13 - 0.06 * a) + off).r, texture(u_noise, q * (0.13 - 0.06 * b) + off.yx + 0.37).r, abs(a * 2.0 - 1.0));
  float m = texture(u_noise, q * 0.27 + off + vec2(0.0, -age * 0.08)).g;
  float lump = (n - 0.5) * 1.7 + (m - 0.5) * 0.55;
  float body = 1.0 - r + lump * 0.42;
  float cover = smoothstep(0.02, mix(0.62, 0.30, sat(heat)), body) * smoothstep(1.0, 0.82, r) * v_color.g * sat((gap + v_form.y * 0.35) / (v_form.y * 0.4 + 0.05));
  float hot = sat(heat * 0.95 + lump * 1.05 * sat(heat * 3.0) - r * 0.30 - 0.10 * sat(1.0 - heat * 2.0));
  float shade = sat(0.62 + q.y * 0.35 + lump * 0.55);
  vec3 smoke = mix(vec3(0.10, 0.085, 0.075), vec3(0.34, 0.34, 0.36), sat(age * 0.4)) * (v_light + 0.07) * shade;
  smoke = mix(smoke, vec3(0.20, 0.33, 0.035) * (v_light + 0.10) * shade, v_color.a);
  smoke += (1.0 - v_color.a) * vec3(0.30, 0.075, 0.015) * sat(heat + 0.4 - age * 0.34) * sat(0.5 - q.y * 0.6 + lump * 0.4);   // lit from below by its own fire
  return vec4(smoke * (1.0 - hot) + glowOf(hot), 1.0) * cover;
}
/** A standing flame, tongues and all. Red is how strongly it burns. */
vec4 flame(vec2 q, float gap) {
  float up = q.y * 0.5 + 0.5, seed = v_form.w * 9.0, high = v_form.z;
  float m = texture(u_noise, vec2(seed, up * 0.05 * high - eye.w * 0.42)).r;
  float n = texture(u_noise, vec2(q.x * 0.13 * v_form.y + seed, up * 0.10 * high - eye.w * 0.62)).g;
  float x = q.x + (m - 0.5) * up * 1.5;
  float wide = 0.62 * pow(1.0 - up, 0.6) * smoothstep(0.0, 0.20, up);
  float hot = sat((wide - abs(x)) * 1.9 + (n - 0.5) * 3.2 * (0.25 + up) - up * 0.30) * smoothstep(1.0, 0.8, abs(q.x)) * v_color.r;
  return vec4(glowOf(min(hot * 0.95, 0.8)), hot * 0.85) * sat(gap * 1.5 + 0.7) * smoothstep(0.02, 0.2, hot);
}
void main() {
  int shape = int(v_form.x + 0.5);
  vec2 q = v_uv;
  float gap = sceneDepth() - v_depth;
  float cover = 0.0;
  float glow = 1.0;
  float heat = 0.0;
  if (shape == 4 || shape == 5) {
    vec4 fire = shape == 4 ? flame(q, gap) : rolling(q, gap);
    if (fire.a < 0.002) discard;
#ifdef EIGHT_BIT
    fire.rgb = store(fire.rgb / fire.a * 0.6) * fire.a;
#endif
    o_color = fire;
    return;
  }
  if (shape == 0) {
    // Smoke and fire are never round: noise eats at the edge. Puffs that overlap share it, so they boil as one cloud.
    float big = smoothstep(0.3, 1.4, v_form.y) * max(v_color.a, smoothstep(0.5, 1.1, v_color.r));
    float n = texture(u_noise, q * 0.13 + v_form.w * vec2(7.0, 3.0) - vec2(0.0, eye.w * 0.03)).r;
    float m = texture(u_noise, v_flow * 0.085 - vec2(eye.w * 0.02, eye.w * 0.11)).r;
    float k = texture(u_noise, v_flow * 0.19 + vec2(eye.w * 0.03, -eye.w * 0.19)).g;
    float r = length(q) + ((n - 0.5) * 0.7 + (m - 0.5) * 0.5 + (k - 0.5) * 0.25) * mix(0.35, 1.0, big);
    cover = smoothstep(1.0, mix(0.05, 0.42, v_color.a), r) * smoothstep(1.0, 0.86, length(q));
    float boil = smoothstep(0.25, 0.75, m * 0.6 + k * 0.45);
    // Flames have bright tongues and dark gaps; smoke only a little shade.
    cover *= mix(mix(1.0, 0.14 + 2.0 * boil * boil, big), 1.0, v_color.a);
    glow *= mix(1.0, 0.5 + 1.1 * boil, v_color.a * big);
    heat = (1.0 - v_color.a) * big;
    cover *= sat((gap + v_form.y * 0.35) / (v_form.y * 0.4 + 0.05));
    if (v_color.a <= 0.01 && big < 0.5) cover *= mix(cover, 1.0, big * 2.0);
  } else if (shape == 1) {
    cover = 1.0;
    glow = 1.0;
  } else if (shape == 2) {
    float across = 1.0 - abs(q.y);
    float along = 1.0 - q.x * q.x;
    cover = across * across * along * sat(gap * 4.0 + 1.0);
    glow = 2.6;
  } else if (shape == 13) {
    float across = 1.0 - abs(q.y);
    float ends = smoothstep(1.0, 0.9, abs(q.x));
    cover = (0.35 * across * across + pow(across, 8.0)) * ends * sat(gap * 4.0 + 1.0);
    glow = 2.6;
  } else if (shape == 20) {
    float t = q.x * 0.5 + 0.5;
    float across = 1.0 - q.y * q.y;
    float dust = 0.65 + 0.7 * texture(u_noise, vec2(q.y * 0.06 + v_form.w, t * 0.16 - eye.w * 0.012)).r;
    cover = across * across * pow(1.0 - t, 1.35) * smoothstep(0.0, 0.03, t) * dust * sat(gap * 1.2 + 0.5);
    glow = 1.0;
  } else {
    vec2 size = v_form.yz;
    float hidden = step(-0.45, gap);
    if (shape == 10) {
      vec2 in2 = (1.0 - abs(q)) * size * 0.5;
      float d = min(in2.x, in2.y);
      float px = fwidth(d);
      float line = 1.0 - smoothstep(0.05, 0.05 + px * 1.5, d);
      cover = max(0.3, line) * smoothstep(0.0, px, d);
    } else if (shape == 11) {
      float r = length(q) * size.x * 0.5;
      float px = fwidth(r);
      float w = max(0.035 + size.x * 0.004, px * 0.8);
      float d = abs(r - size.x * 0.5 + w * 1.5);
      cover = (1.0 - smoothstep(w, w + px * 1.2, d)) + 0.16 * smoothstep(0.75, 1.0, length(q)) * step(length(q), 0.97);
    } else if (shape == 14) {
      // A wave of powder: a sharp front, torn by noise, and a thin veil behind it.
      float r = length(q), torn = texture(u_noise, q * 0.30 + v_form.w * 7.0).r;
      cover = pow(sat((r - 0.60) / 0.36), 3.0) * smoothstep(0.30, 0.62, torn + r * 0.12) * smoothstep(1.0, 0.96, r);
    } else {
      cover = smoothstep(1.0, 0.25, length(q));
    }
    glow = mix(1.1, 0.6, focus.w);
    cover *= hidden;
  }
  if (cover < 0.002) discard;
  vec4 c = v_color;
  // Whatever is brighter than it is thick shines by itself; the rest is smoke, and only as bright as its surroundings.
  vec3 own = max(c.rgb - c.a, 0.0);
  c.rgb = own + (c.rgb - own) * v_light;
  c *= min(cover, 1.0);
#ifdef EIGHT_BIT
  c.rgb = store(c.rgb * glow * 0.6);
#else
  c.rgb *= glow;
  // Where flames pile up they turn from red to yellow.
  c.rgb += heat * c.rgb.r * c.rgb.r * vec3(0.13, 0.095, 0.022);
#endif
  o_color = c;
}`;

  // Falling snow: every flake's place follows from its number, the time and the camera. No buffers.
  const SNOW_VS = HEAD + `
uniform sampler2D u_town;
uniform vec3 u_middle;
out vec2 v_uv;
out float v_depth;
flat out vec4 v_color;
vec3 hash(float n) { return fract(sin(vec3(n, n + 17.0, n + 41.0) * vec3(12.9898, 78.233, 37.719)) * 43758.5453); }
void main() {
  vec2 k = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec3 h = hash(float(gl_InstanceID) + 1.0);
  vec3 h2 = hash(float(gl_InstanceID) * 1.7 + 311.0);
  vec3 box = vec3(44.0, 26.0, 44.0);
  float t = eye.w * mix(1.0, 0.45, look.w);
  vec3 wind = vec3(earthCol.w, 0.0, earthCol.w * 0.4) * (0.7 + 0.5 * h2.x);
  vec3 P = h * box + wind + vec3(sin(t * (0.6 + h2.y) + h.x * 40.0) * 0.5, -t * (1.1 + 1.5 * h2.z), cos(t * 0.7 + h.z * 40.0) * 0.4);
  P = mod(P - u_middle, box) + u_middle - box * 0.5;
  vec3 speed = vec3(3.0 * skyCol.a, -2.0, 1.2 * skyCol.a);
  vec2 on = vec2(dot(speed, camRight.xyz), dot(speed, camUp.xyz));
  vec2 along = normalize(on + 1e-4);
  float size = 0.012 + 0.026 * h2.x * h2.x;
  vec2 q = along * (k.x * size * (1.0 + 1.6 * skyCol.a * (1.0 - look.w))) + vec2(-along.y, along.x) * (k.y * size);
  P += camRight.xyz * q.x + camUp.xyz * q.y;
  gl_Position = viewProj * vec4(P, 1.0);
  v_depth = gl_Position.w;
  v_uv = k;
  vec2 inside = step(vec2(0.0), P.xz) * step(P.xz, vec2(MAP));
  vec3 town = textureLod(u_town, P.xz / MAP, 0.0).rgb * camUp.w * inside.x * inside.y * smoothstep(12.0, 0.0, P.y);
  vec3 light = skyCol.rgb * 0.85 + sunCol.rgb * 0.35 + town * 0.8;
  float near = smoothstep(2.0, 7.0, v_depth) * smoothstep(60.0, 30.0, v_depth);
  v_color = vec4(light, 0.85 * near);
}`;

  const SNOW_FS = HEAD + STORE + DEPTH + `
in vec2 v_uv;
in float v_depth;
flat in vec4 v_color;
out vec4 o_color;
void main() {
  float a = smoothstep(1.0, 0.2, length(v_uv)) * v_color.a * step(v_depth, sceneDepth());
  if (a < 0.01) discard;
  o_color = vec4(store(v_color.rgb) * a, a);
}`;

  const FULL_VS = `#version 300 es
out vec2 v_uv;
void main() {
  v_uv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(v_uv * 2.0 - 1.0, 0.0, 1.0);
}`;

  // Cell maps grow to four texels a cell through a cubic B-spline, so that no square survives.
  const SMOOTH_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_from;
out vec4 o_color;
void main() {
  vec2 size = vec2(textureSize(u_from, 0));
  vec2 p = v_uv * size - 0.5;
  vec2 f = fract(p);
  vec2 i = p - f;
  vec2 f2 = f * f;
  vec2 f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1;
  vec2 g1 = w2 + w3;
  vec2 a = (i - 0.5 + w1 / g0) / size;
  vec2 b = (i + 1.5 + w3 / g1) / size;
  o_color = (texture(u_from, a) * g0.x + texture(u_from, vec2(b.x, a.y)) * g1.x) * g0.y
          + (texture(u_from, vec2(a.x, b.y)) * g0.x + texture(u_from, b) * g1.x) * g1.y;
}`;

  const COPY_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_from;
out vec4 o_color;
void main() {
  // The game's map says where it's lit. Squaring it keeps the corners dark; the lamps below do the rest.
  vec3 c = texture(u_from, v_uv).rgb;
  o_color = vec4(c * c * 0.42, 1.0);
}`;

  // Light that lamps throw on the ground: cones for floodlights, round and flickering for barrels.
  const POOL_VS = `#version 300 es
layout(location = 0) in vec4 p_place;  // x, y, turn, reach (below zero: round)
layout(location = 1) in vec4 p_color;  // rgb, flicker
out vec2 v_uv;
flat out vec4 v_color;
flat out float v_round;
flat out float v_seed;
void main() {
  vec2 k = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  float reach = abs(p_place.w);
  v_round = step(p_place.w, 0.0);
  v_seed = p_place.x * 3.7 + p_place.y;
  v_uv = k;
  v_color = p_color;
  vec2 q = k * reach;
  if (v_round < 0.5) q = vec2((k.x * 0.5 + 0.5) * reach, k.y * reach * 0.55);
  float c = cos(p_place.z), s = sin(p_place.z);
  vec2 P = p_place.xy + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  gl_Position = vec4(P / ${MAP / 2}.0 - 1.0, 0.0, 1.0);
}`;
  const POOL_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
flat in float v_round;
flat in float v_seed;
flat in vec4 v_color;
uniform float u_time;
out vec4 o_color;
void main() {
  if (v_round > 0.5) {
    float r = length(v_uv);
    float flicker = 1.0 - v_color.a * (0.24 + 0.14 * sin(u_time * 11.0 + v_seed) + 0.10 * sin(u_time * 23.0 + v_seed * 2.0));
    float d = max(1.0 - r, 0.0);
    o_color = vec4(v_color.rgb * d * d * flicker, 1.0);
  } else {
    float t = v_uv.x * 0.5 + 0.5;
    float wide = 0.12 + 0.72 * t;
    float across = smoothstep(1.0, 0.25, abs(v_uv.y) / wide);
    float along = smoothstep(0.02, 0.32, t) * smoothstep(1.0, 0.5, t);
    o_color = vec4(v_color.rgb * across * along, 1.0);
  }
}`;

  // Marks burnt into the map's stain texture. Red holds blood, green scorch.
  const STAIN_VS = `#version 300 es
layout(location = 0) in vec4 s_mark;  // x, y, size, kind
out vec2 v_uv;
flat out vec2 v_seed;
flat out float v_kind;
void main() {
  vec2 k = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  float room = s_mark.w < 0.5 ? 2.1 : 1.5;
  v_uv = k * room;
  v_seed = fract(s_mark.xy * vec2(0.7131, 0.3719) + s_mark.yx * 0.177);
  v_kind = s_mark.w;
  gl_Position = vec4((s_mark.xy + k * room * s_mark.z) / ${MAP / 2}.0 - 1.0, 0.0, 1.0);
}`;
  const STAIN_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
flat in vec2 v_seed;
flat in float v_kind;
uniform sampler2D u_noise;
out vec4 o_color;
float hash(float n) { return fract(sin(n * 91.345 + v_seed.x * 47.0 + v_seed.y * 113.0) * 43758.5453); }
void main() {
  vec2 torn = vec2(texture(u_noise, v_uv * 0.21 + v_seed).g, texture(u_noise, v_uv * 0.21 + v_seed.yx + 0.5).g) - 0.5;
  vec2 q = v_uv + torn * (v_kind > 0.5 ? 0.2 : 0.42);
  float r = length(q);
  vec2 dir = q / max(r, 1e-3);
  float lobes = texture(u_noise, dir * 0.11 + v_seed).r;
  float rough = texture(u_noise, q * 0.12 + v_seed.yx).r;
  if (v_kind > 0.5) {
    float rays = texture(u_noise, dir * 0.31 + v_seed.yx).g;
    float edge = 0.62 + (lobes - 0.5) * 0.7 + (rays - 0.5) * 0.35;
    float burn = smoothstep(edge + 0.45, edge * 0.25, r) * (0.72 + 0.5 * (rough - 0.4));
    float spots = smoothstep(0.80, 0.92, texture(u_noise, q * 0.6 + v_seed).g) * smoothstep(1.45, 0.6, r) * 0.5;
    o_color = vec4(0.0, clamp(max(burn, spots) * 0.85, 0.0, 1.0), 0.0, 1.0);
    return;
  }
  // The body of the splat, smeared one way, and drops thrown further out.
  float turn = hash(1.0) * 6.283;
  vec2 way = vec2(cos(turn), sin(turn));
  vec2 s = vec2(dot(q, way), dot(q, vec2(-way.y, way.x)) * (1.1 + 0.7 * hash(2.0)));
  float edge = 0.34 + (lobes - 0.42) * 1.25;
  float d = smoothstep(edge + 0.22, edge * 0.3, length(s) + (rough - 0.5) * 0.45) * (0.5 + 0.45 * hash(3.0));
  for (int i = 0; i < 14; i++) {
    float n = float(i) * 3.0 + 5.0;
    float a = turn + (hash(n) - 0.5) * (i < 7 ? 1.9 : 6.28);
    float far = 0.5 + 1.35 * hash(n + 1.0) * hash(n + 1.7);
    float small = hash(n + 2.0);
    float size = 0.03 + 0.11 * small * small * (1.3 - far * 0.5);
    vec2 to = q - vec2(cos(a), sin(a)) * far;
    vec2 e = vec2(dot(to, vec2(cos(a), sin(a))) * 0.42, dot(to, vec2(-sin(a), cos(a))));
    d = max(d, smoothstep(size, size * 0.35, length(e)) * 0.7);
  }
  o_color = vec4(d * smoothstep(2.08, 1.7, r), 0.0, 0.0, 1.0);
}`;

  const BLOOM_FS = `#version 300 es
precision highp float;
` + STORE + `
in vec2 v_uv;
uniform sampler2D u_from;
uniform vec4 u_step;   // one texel, 1 for the first pass, 1 for growing back
out vec4 o_color;
vec3 at(float x, float y) {
  vec3 c = texture(u_from, v_uv + vec2(x, y) * u_step.xy).rgb;
#ifdef EIGHT_BIT
  if (u_step.z > 0.5) return min(unstore(c), 6.0);
  return c * 4.0;
#else
  return u_step.z > 0.5 ? min(c, 40.0) : c;
#endif
}
void main() {
  vec3 c;
  if (u_step.w > 0.5) {
    c = at(0.0, 0.0) * 4.0 + (at(1.0, 0.0) + at(-1.0, 0.0) + at(0.0, 1.0) + at(0.0, -1.0)) * 2.0
      + at(1.0, 1.0) + at(-1.0, 1.0) + at(1.0, -1.0) + at(-1.0, -1.0);
    c /= 16.0;
  } else {
    vec3 a = at(-1.0, -1.0), b = at(1.0, -1.0), d = at(-1.0, 1.0), e = at(1.0, 1.0), m = at(0.0, 0.0);
    if (u_step.z > 0.5) {
      // Weigh down lone bright points, or they flicker.
      float wa = 1.0 / (1.0 + max(a.r, a.g)), wb = 1.0 / (1.0 + max(b.r, b.g)), wd = 1.0 / (1.0 + max(d.r, d.g)),
        we = 1.0 / (1.0 + max(e.r, e.g)), wm = 1.0 / (1.0 + max(m.r, m.g));
      c = (a * wa + b * wb + d * wd + e * we + m * wm) / (wa + wb + wd + we + wm);
      float top = max(c.r, max(c.g, c.b));
      float knee = clamp(top - 0.75, 0.0, 1.0);
      c *= max(knee * knee * 0.5, top - 1.25) / max(top, 1e-4);
    } else {
      c = (a + b + d + e) * 0.1875 + m * 0.25;
    }
  }
#ifdef EIGHT_BIT
  c *= 0.25;
#endif
  o_color = vec4(c, 1.0);
}`;

  const FINISH_FS = HEAD + STORE + TONE + `
in vec2 v_uv;
uniform sampler2D u_scene;
uniform sampler2D u_bloom;
uniform vec4 u_finish;   // one texel of the scene, sharpness, bloom
out vec4 o_color;
vec3 tap(vec2 o) { return filmic(unstore(texture(u_scene, v_uv + o * u_finish.xy).rgb)); }
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 c = unstore(texture(u_scene, v_uv).rgb);
  vec3 glow = texture(u_bloom, v_uv).rgb;
#ifdef EIGHT_BIT
  glow *= 4.0;
#endif
  vec3 sharp = filmic(c);
  vec3 a = tap(vec2(1.0, 0.0)), b = tap(vec2(-1.0, 0.0)), d = tap(vec2(0.0, 1.0)), e = tap(vec2(0.0, -1.0));
  vec3 high = max(max(a, b), max(d, e));
  vec3 low = min(min(a, b), min(d, e));
  vec3 edge = clamp(sharp + (sharp * 4.0 - a - b - d - e) * u_finish.z, min(low, sharp), max(high, sharp));
  c = filmic(c + glow * u_finish.w) + (edge - sharp);
  c = grade(c);
  vec2 q = v_uv - 0.5;
  float corner = dot(q, q) * 2.0;
  c *= 1.0 - corner * corner * mix(0.42, 0.85, focus.w);
  c = toScreen(c);
  float speck = grain(gl_FragCoord.xy + fract(eye.w * 7.3) * 61.0) - 0.5;
  c += speck * mix(0.018, 0.030, 1.0 - luma(c));
  o_color = vec4(c, 1.0);
}`;

  // ---- Data from the pack ----

  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fract = x => x - Math.floor(x);

  /** Indices of a mesh, counted from the start of the vertex buffer whichever way the pack counts them. */
  function rebase(indices, mesh, base) {
    let low = Infinity;
    for (const l of mesh.lods) for (let i = 0; i < l.count; i++) low = Math.min(low, indices[l.first + i]);
    if (base === 0 || low >= base) return;
    for (const l of mesh.lods) for (let i = 0; i < l.count; i++) indices[l.first + i] += base;
  }

  /** 1 if front faces run anticlockwise, -1 if clockwise, 0 if the mesh is mixed and must be drawn from both sides. */
  function windingOf(mesh, floats, bytes, indices) {
    const { first, count } = mesh.lods[0];
    let ahead = 0;
    let behind = 0;
    for (let i = 0; i + 2 < count; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => indices[first + i + k]);
      const p = (v, k) => floats[v * 6 + k];
      const ux = p(b, 0) - p(a, 0), uy = p(b, 1) - p(a, 1), uz = p(b, 2) - p(a, 2);
      const vx = p(c, 0) - p(a, 0), vy = p(c, 1) - p(a, 1), vz = p(c, 2) - p(a, 2);
      const n = (v, k) => bytes[v * VERTEX + 12 + k];
      const way = (uy * vz - uz * vy) * n(a, 0) + (uz * vx - ux * vz) * n(a, 1) + (ux * vy - uy * vx) * n(a, 2);
      if (way > 0) ahead++;
      if (way < 0) behind++;
    }
    const all = ahead + behind;
    return ahead > all * 0.985 ? 1 : behind > all * 0.985 ? -1 : 0;
  }

  /** Widest reach from the origin in any frame; at rest, the height and the reach along the ground. */
  function measure(mesh, floats, base) {
    let reach = 0;
    let flat = 0;
    let top = 0;
    for (let v = base; v < base + mesh.verts; v++) {
      const x = floats[v * 6], y = floats[v * 6 + 1], z = floats[v * 6 + 2];
      reach = Math.max(reach, Math.hypot(x, y, z));
      flat = Math.max(flat, Math.hypot(x, z));
      top = Math.max(top, y);
    }
    if (mesh.anim) {
      const { scale, bias } = mesh.anim;
      reach = Math.max(reach, Math.hypot(...scale.map((s, i) => Math.abs(s) + Math.abs(bias[i]))) * 0.8);
    }
    mesh.reach = reach;
    mesh.flat = flat;
    mesh.top = top;
  }

  const framesOf = mesh => mesh.clips.reduce((most, c) => Math.max(most, c.first + c.frames), 0);

  /** One entry of the pack. `texel` is where its animation starts in the texture. */
  function readMesh(name, m, texel) {
    const lods = [m, ...m.lod || []].filter((l, i) => i === 0 || l.count && l.first !== m.first).map(({ first, count }) => ({ first, count }));
    return { name, id: m.id ?? -1, lods, base: m.base, verts: m.verts, anim: m.anim, clips: m.anim ? m.anim.clips : [], texel: m.anim ? texel : 0 };
  }

  /** The animations of all meshes one after the other, as rows of the texture. */
  function readFrames(bin, meshes, rows) {
    const frames = new Int16Array(rows * ANIM_WIDTH * 4);
    for (const mesh of meshes) {
      if (!mesh.anim) continue;
      const all = framesOf(mesh) * mesh.verts * 4, at = mesh.anim.offset;
      frames.set(at % 2 ? new Int16Array(bin.slice(at, at + all * 2)) : new Int16Array(bin, at, all), mesh.texel * 4);
    }
    return frames;
  }

  function readPack({ pack, bin }) {
    const vertices = new Uint8Array(bin, pack.vertices.offset, pack.vertices.count * VERTEX);
    const start = pack.vertices.offset;
    const floats = start % 4 ? new Float32Array(vertices.slice().buffer) : new Float32Array(bin, start, vertices.length / 4);
    const bytes = new Int8Array(vertices.buffer, vertices.byteOffset, vertices.length);
    const indices = new Uint32Array(bin.slice(pack.indices.offset, pack.indices.offset + pack.indices.count * 4));
    const byName = {}, byId = new Array(80).fill(null);
    let texels = 0;
    for (const [name, m] of Object.entries(pack.meshes)) {
      const mesh = byName[name] = readMesh(name, m, texels);
      texels += framesOf(mesh) * mesh.verts;
      rebase(indices, mesh, m.base);
      mesh.winding = windingOf(mesh, floats, bytes, indices);
      measure(mesh, floats, m.base);
      if (mesh.id >= 0) byId[mesh.id] ??= mesh;   // an older name for the same mesh comes later in the pack
    }
    const rows = Math.max(1, Math.ceil(texels / ANIM_WIDTH));
    return { vertices, indices, frames: readFrames(bin, Object.values(byName), rows), rows, byName, byId };
  }

  // ---- Noise and the hills around the map ----

  function lattice(x, y, wrap, seed) {
    let h = Math.imul(((x % wrap) + wrap) % wrap, 374761393) + Math.imul(((y % wrap) + wrap) % wrap, 668265263) + seed * 1013;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  /** Smooth noise 0..1 that repeats every `wrap`. */
  function wave(x, y, wrap, seed) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    return mix(mix(lattice(ix, iy, wrap, seed), lattice(ix + 1, iy, wrap, seed), fx),
      mix(lattice(ix, iy + 1, wrap, seed), lattice(ix + 1, iy + 1, wrap, seed), fx), fy);
  }

  /** 256 x 256, tiling. R broad noise, G finer noise, B distance to scattered points, A white noise. */
  function makeNoise() {
    const S = 256;
    const out = new Uint8Array(S * S * 4);
    const stretch = v => clamp((v - 0.5) * 1.55 + 0.5, 0, 1) * 255;
    const cells = 16;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S;
        const broad = wave(u * 8, v * 8, 8, 1) * 0.5 + wave(u * 16, v * 16, 16, 2) * 0.27
          + wave(u * 32, v * 32, 32, 3) * 0.15 + wave(u * 64, v * 64, 64, 4) * 0.08;
        const fine = wave(u * 24, v * 24, 24, 5) * 0.45 + wave(u * 48, v * 48, 48, 6) * 0.33 + wave(u * 96, v * 96, 96, 7) * 0.22;
        let near = 9;
        const cx = Math.floor(u * cells), cy = Math.floor(v * cells);
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const px = cx + i + lattice(cx + i, cy + j, cells, 8), py = cy + j + lattice(cx + i, cy + j, cells, 9);
            near = Math.min(near, Math.hypot(px - u * cells, py - v * cells));
          }
        }
        const o = (y * S + x) * 4;
        out[o] = stretch(broad);
        out[o + 1] = stretch(fine);
        out[o + 2] = clamp(near, 0, 1) * 255;
        out[o + 3] = lattice(x, y, S, 10) * 255;
      }
    }
    return out;
  }

  /** Signed distance to the road's edge in cells, 0.5 at the edge, 1/8 a cell. Two sweeps are close enough. */
  function roadDistance(ground, out) {
    const far = 99;
    const run = inside => {
      const d = new Float32Array(MAP * MAP);
      for (let i = 0; i < d.length; i++) d[i] = (ground[i * 4] > 127) === inside ? far : 0;
      const pass = (x, y, dx, dy, cost) => {
        const i = clamp(x + dx, 0, MAP - 1) + clamp(y + dy, 0, MAP - 1) * MAP;
        d[x + y * MAP] = Math.min(d[x + y * MAP], d[i] + cost);
      };
      for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) {
        pass(x, y, -1, 0, 1); pass(x, y, 0, -1, 1); pass(x, y, -1, -1, 1.414); pass(x, y, 1, -1, 1.414);
      }
      for (let y = MAP - 1; y >= 0; y--) for (let x = MAP - 1; x >= 0; x--) {
        pass(x, y, 1, 0, 1); pass(x, y, 0, 1, 1); pass(x, y, 1, 1, 1.414); pass(x, y, -1, 1, 1.414);
      }
      return d;
    };
    const inside = run(true), outside = run(false);
    for (let i = 0; i < out.length; i++) {
      const d = inside[i] > 0 ? inside[i] - 0.5 : 0.5 - outside[i];
      out[i] = clamp(0.5 + d / 8, 0, 1) * 255;
    }
  }

  const RIM = 112;       // how far the land goes on beyond the map
  const LAND_CELLS = 168;

  /** Height of the land. Flat on the map; hills around it, with a pass where a road leaves. */
  function hill(x, z, roads) {
    const ox = Math.max(-x, x - MAP, 0), oz = Math.max(-z, z - MAP, 0);
    const out = Math.hypot(ox, oz) - 1.5;
    if (out <= 0) return 0;
    const rise = 32 * (1 - Math.exp(-out * out / 1500));
    const lumps = 0.4 + wave(x * 0.031 + 50, z * 0.031 + 50, 4096, 21) * 0.95 + wave(x * 0.1 + 90, z * 0.1 + 90, 4096, 22) * 0.35;
    const cx = clamp(Math.round(x), 0, MAP - 1), cz = clamp(Math.round(z), 0, MAP - 1);
    const pass = smooth(0.62, 0.1, roads[cx + cz * MAP] / 255);
    return rise * lumps * mix(0.12, 1, pass) + smooth(0, 6, out) * wave(x * 0.23, z * 0.23, 4096, 23) * 0.7 * pass;
  }

  function makeLand(roads) {
    const side = LAND_CELLS + 1;
    const at = i => -RIM + (MAP + RIM * 2) * i / LAND_CELLS;
    const vertices = new Float32Array(side * side * 6);
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const x = at(i), z = at(j);
        const slopeX = (hill(x + 0.8, z, roads) - hill(x - 0.8, z, roads)) / 1.6;
        const slopeZ = (hill(x, z + 0.8, roads) - hill(x, z - 0.8, roads)) / 1.6;
        const l = Math.hypot(slopeX, 1, slopeZ);
        vertices.set([x, hill(x, z, roads), z, -slopeX / l, 1 / l, -slopeZ / l], (j * side + i) * 6);
      }
    }
    const indices = new Uint32Array(LAND_CELLS * LAND_CELLS * 6);
    let o = 0;
    for (let j = 0; j < LAND_CELLS; j++) {
      for (let i = 0; i < LAND_CELLS; i++) {
        const a = j * side + i;
        indices.set([a, a + side, a + 1, a + 1, a + side, a + side + 1], o);
        o += 6;
      }
    }
    return { vertices, indices };
  }

  /** The tree near (x, z) as an instance in the game's own layout, or null: they grow outside the map, in thickets, off the roads. */
  function treeAt(x, z, roads) {
    const dice = row => lattice(Math.round(x * 4), Math.round(z * 4), 65536, row);
    const r = dice(31), r2 = dice(32);
    const px = x + (r - 0.5) * 2.4, pz = z + (r2 - 0.5) * 2.4;
    const out = Math.hypot(Math.max(-px, px - MAP, 0), Math.max(-pz, pz - MAP, 0));
    if (out < 1.5 || out > 62) return null;
    const thick = wave(px * 0.055, pz * 0.055, 4096, 33) + smooth(0, 26, out) * 0.5;
    if (thick < 0.52 + dice(34) * 0.24) return null;
    if (roads[clamp(Math.round(px), 0, MAP - 1) + clamp(Math.round(pz), 0, MAP - 1) * MAP] > 104) return null;
    return { kind: r2 < 0.5 ? 0 : 1, place: [px, pz, hill(px, pz, roads) - 0.08, r * 6.28, 0.85 + r2 * 0.75, 0, 0, 0, 0, r] };
  }

  /** The woods on the hills: all of pine_a, then all of pine_b. */
  function makeWoods(roads) {
    const kinds = [[], []];
    const step = 1.9;
    for (let z = -64; z < MAP + 64; z += step) {
      for (let x = -64; x < MAP + 64; x += step) {
        const tree = treeAt(x, z, roads);
        if (tree) kinds[tree.kind].push(...tree.place);
      }
    }
    return kinds.map(list => new Float32Array(list));
  }

  // ---- Where a building has room ----

  function isRoom(open, left, top, size) {
    for (let y = top; y < top + size; y++) for (let x = left; x < left + size; x++) if (!open[y * MAP + x]) return false;
    return true;
  }

  /** Fills `room` with 255 wherever a square of `size` cells fits onto open ground: a gap too narrow for it stays 0. */
  function findRoom(open, size, room) {
    room.fill(0);
    for (let top = 0; top <= MAP - size; top++) {
      for (let left = 0; left <= MAP - size; left++) {
        if (isRoom(open, left, top, size)) for (let y = top; y < top + size; y++) room.fill(255, y * MAP + left, y * MAP + left + size);
      }
    }
  }

  // ---- Fire ----

  /** Sprites that are only a message of the rules: a blast, something on fire, a body in pieces. What it looks like is up to us. */
  const BLAST = 3, BURNING = 6, PIECES = 7;
  /** Shapes that only we draw. */
  const FLAME = 4, CLOUD = 5, WAVE = 14, STREAK = 2, PUFF = 0, DISC = 12;
  const MOST_BLASTS = 48;
  /** From this radius on a blast is a grand one: with a column of fire, and smoke that stays for long. */
  const GRAND = 2.9;
  const GOLDEN = 2.39996;
  /** Always the same number between 0 and 1 for the same two. */
  const speck = (seed, i) => fract(Math.sin(seed * 91.7 + i * 12.9898) * 43758.5453);

  /** Flames on whatever burns, with a spark, smoke that the wind takes, and light on the snow around it. */
  function addBurning({ add, light, clock, wind }, x, y, height, radius, strength, seed) {
    const wide = 0.5 + radius * 2.4, high = (0.42 + radius * 4.1) * (0.45 + 0.55 * strength);
    light(x, y, 0, -(2.2 + radius * 3), [1.05 * strength, 0.43 * strength, 0.10 * strength], 1);
    add(x, y, height, wide, high, 0, strength, 0, 0, 0, FLAME, seed);
    for (let i = 0; i < 2; i++) {
      const k = fract(clock * 0.5 + seed * 7 + i * 0.5), thick = 0.55 * strength * (1 - k) * smooth(0, 0.2, k), size = 0.45 + radius + k * 1.3;
      add(x + wind * k * 0.9, y, height + high * 0.75 + k * 2.2, size, size, 0, 0.07 * thick, 0.065 * thick, 0.065 * thick, thick, PUFF);
    }
    const k = fract(clock * 0.8 + seed * 13), e = strength * (1 - k);
    add(x + Math.sin(seed * 40 + k * 5) * 0.35 + wind * k * 0.5, y, height + 0.8 + k * 2.6, 0.06, 0.16, 1.4, 3.2 * e, 1.3 * e, 0.25 * e, 0, STREAK);
  }

  /** What a blast leaves of somebody: pieces and a red mist, the way the body flies. */
  function addPieces({ add }, x, y, size, flungX, flungY, age) {
    const seed = fract(x * 0.37 + y * 0.73), way = Math.atan2(flungY, flungX), far = Math.hypot(flungX, flungY);
    for (let i = 0; i < 7; i++) {
      const r1 = speck(seed, i), r2 = speck(seed, i + 9), turn = way + (r1 - 0.5) * 1.8, out = (0.6 + far) * (0.5 + 1.3 * r2) * age, high = 0.8 + (3 + 4 * r1) * age - 5.5 * age * age;
      if (high > 0) add(x + Math.cos(turn) * out, y + Math.sin(turn) * out, high, (0.13 + 0.12 * r2) * size, (0.3 + 0.35 * r1) * size, i + age * (6 + 9 * r1), 0.07, 0.006, 0.005, 0.95, STREAK);
    }
    const thick = 0.75 * (1 - age / 0.5);
    for (let i = 0; i < 3 && thick > 0; i++) {
      const out = far * age * (0.8 + i * 0.7), wide = size * (0.6 + age * 2.2);
      add(x + Math.cos(way) * out, y + Math.sin(way) * out, 0.8 + age, wide, wide, 0, 0.16 * thick, 0.006 * thick, 0.005 * thick, thick, PUFF);
    }
  }

  /**
   * The rules only say where something goes off, how large and how long ago. Here it lives on by the clock of the picture:
   * fire rolls up and turns to smoke, snow and splinters fly, a wave runs over the ground, a few flames stay in the crater.
   */
  function createBlasts() {
    const list = [], puffs = new Float32Array(48 * 8), order = [];
    let view = null, air = null, add = null, crowd = 1;

    /** One blast as the rules report it, in every frame while they still know of it. A bloater bursts with bile instead of fire. */
    function report(x, y, radius, age, bile, clock) {
      const known = list.find((b) => b.x === x && b.y === y && b.bile === bile && age >= b.told - 1e-3);
      if (known) { known.told = age; known.seen = clock; return; }
      if (list.length === MOST_BLASTS) list.shift();
      const grand = radius >= GRAND && !bile, size = radius * (grand ? 1.3 : bile ? 0.8 : 1.05);
      const smoke = bile ? 2.4 : 2.7 + radius * 0.4 + (grand ? 2 : 0);
      list.push({ x, y, size, grand, bile, smoke, start: clock - age, told: age, seen: clock, seed: fract(x * 0.37 + y * 0.73 + clock * 0.11) });
    }

    /** Where a puff is and what it looks like; false before it's born and after it's gone. The last twelve of a grand blast rise as a column. */
    function puffAt(b, i, n, t, o) {
      const r1 = speck(b.seed, i), r2 = speck(b.seed, i + 40), r3 = speck(b.seed, i + 80), s = b.size, column = b.grand ? Math.max(i - n + 13, 0) / 12 : 0;
      const age = t - r1 * (b.grand ? 0.26 : 0.12), life = b.smoke * (0.55 + 0.45 * r3) * (0.4 + 0.6 * crowd);
      if (age <= 0 || age >= life) return false;
      const ring = Math.sqrt((i + 0.5) / n) * (column ? 0.35 : 1), turn = i * GOLDEN + b.seed * 6.28;
      const push = 1 - Math.exp(-age * 7), rise = 1 - Math.exp(-age * 1.9), far = s * (0.08 + 0.95 * ring) * push;
      puffs[o] = b.x + Math.cos(turn) * far + air.wind * age * (0.12 + age * 0.13);
      puffs[o + 1] = b.y + Math.sin(turn) * far;
      puffs[o + 2] = s * (0.16 + (1 - ring) * 0.8 * push + column * 1.5 * rise) + age * (0.45 + 0.5 * r2) * (0.6 + s * 0.09);
      puffs[o + 3] = s * (0.68 + 0.5 * r2) * (0.3 + 0.7 * push) * (1 + age * 0.2);
      puffs[o + 4] = b.bile ? 0 : clamp(1.2 - age / ((0.5 + s * 0.08) * (0.6 + 0.8 * r3)), 0, air.calm ? 0.75 : 1.2);
      const hot = Math.min(puffs[o + 4] * 2, 1);
      puffs[o + 5] = (0.8 * crowd + hot * (0.97 - 0.8 * crowd)) * (1 - smooth(0.35, 1, age / life)) * (b.bile ? 0.75 : 1);
      puffs[o + 6] = age;
      puffs[o + 7] = puffs[o] * view.ahead[0] + puffs[o + 2] * view.ahead[1] + puffs[o + 1] * view.ahead[2];
      return true;
    }

    /** Fire and smoke, the furthest first. */
    function addCloud(b, t) {
      const n = Math.min(24, Math.round(8 + b.size * 1.7)) + (b.grand ? 12 : 0);
      order.length = 0;
      for (let i = 0; i < n; i++) if (puffAt(b, i, n, t, i * 8)) order.push(i * 8);
      order.sort((p, q) => puffs[q + 7] - puffs[p + 7]);
      for (const o of order) add(puffs[o], puffs[o + 1], puffs[o + 2], puffs[o + 3], puffs[o + 3], 0, puffs[o + 4], puffs[o + 5], puffs[o + 6], b.bile, CLOUD);
    }

    /** Glowing sparks, or drops of bile: thrown out, slowed by the air, pulled down, drawn along their way across the screen. */
    function addSparks(b, t, share) {
      const n = Math.min(80, Math.round(16 + b.size * 9)) * share, drag = 1.5, pull = 4.2;
      for (let i = 0; i < n; i++) {
        const r1 = speck(b.seed, i + 120), r2 = speck(b.seed, i + 210), e = 1 - t / (0.8 + r1 * r1 * 2.8);
        const up = 3.0 + b.size * (0.5 + 1.2 * r1), slow = Math.exp(-drag * t), gone = (1 - slow) / drag, height = 0.4 + (up + pull / drag) * gone - pull / drag * t;
        if (e <= 0 || height < 0.04) continue;
        const turn = i * GOLDEN, c = Math.cos(turn), q = Math.sin(turn), out = b.size * (1.0 + 2.4 * r2), vx = c * out * slow, vz = q * out * slow, vy = (up + pull / drag) * slow - pull / drag;
        const right = vx * view.right[0] + vy * view.right[1] + vz * view.right[2], high = vx * view.up[0] + vy * view.up[1] + vz * view.up[2];
        add(b.x + c * out * gone + air.wind * t * 0.4, b.y + q * out * gone, height, 0.09 + 0.07 * r2, 0.14 + Math.hypot(right, high) * 0.06, Math.atan2(-high, right),
          ...(b.bile ? [0.05, 0.085, 0.012, 0.9] : [3.4 * e, 1.5 * e * e, 0.3 * e * e * e, 0]), STREAK);
      }
    }

    /** Dark splinters that tumble, and clumps of snow that fall apart. Both come down again. */
    function addDebris(b, t, share) {
      const splinters = t < 1.6 ? (5 + b.size * 4) * share : 0, clumps = t < 1.25 ? (6 + b.size * 3) * share : 0;
      for (let i = 0; i < splinters; i++) {
        const r1 = speck(b.seed, i + 300), r2 = speck(b.seed, i + 340), turn = i * GOLDEN + 1, out = b.size * (0.6 + 1.7 * r2) * t, height = 0.5 + (4 + b.size * (0.6 + 1.1 * r1)) * t - 5.2 * t * t;
        if (height > 0) add(b.x + Math.cos(turn) * out, b.y + Math.sin(turn) * out, height, 0.12 + 0.1 * r1, 0.3 + 0.5 * r2, i + t * (5 + 11 * r1), 0.012, 0.010, 0.009, 1, STREAK);
      }
      for (let i = 0; i < clumps; i++) {
        const r1 = speck(b.seed, i + 400), r2 = speck(b.seed, i + 440), turn = i * GOLDEN + 2, out = b.size * (0.35 + 1.0 * r2) * (1 - Math.exp(-t * 2.4)), height = 0.2 + (3.4 + b.size * (0.5 + 0.8 * r1)) * t - 5 * t * t;
        const wide = b.size * (0.2 + 0.2 * r1) * (1 + t * 1.8), thick = 0.62 * (1 - t / 1.25);
        if (height > -0.2) add(b.x + Math.cos(turn) * out, b.y + Math.sin(turn) * out, Math.max(height, 0.15), wide, wide, 0, 0.72 * thick, 0.76 * thick, 0.84 * thick, thick, PUFF);
      }
    }

    /** What happens on the ground: the flash, the wave that runs outwards, and what goes on burning in the crater. */
    function addGround(b, t) {
      const flash = 1 - t / 0.25, k = t / (b.grand ? 0.8 : 0.5), glow = 1 - t / (0.9 + b.size * 0.12), soft = air.calm ? 0.35 : 1;
      if (glow > 0) air.light(b.x, b.y, 0, -b.size * 3.6, [3.4 * glow * soft, 1.5 * glow * soft, 0.4 * glow * soft], 0.3 * soft);
      if (flash > 0 && !air.calm) add(b.x, b.y, 0, b.size * 4.2, b.size * 4.2, 0, 0.55 * flash, 0.26 * flash, 0.08 * flash, 0, DISC);
      if (k < 1) {
        const wide = b.size * (1 + 4.6 * Math.sqrt(k)), thick = 0.75 * (1 - k) * (1 - k) * soft;
        add(b.x, b.y, 0, wide, wide, b.seed * 6, 0.78 * thick, 0.82 * thick, 0.9 * thick, thick, WAVE);
      }
      for (let i = 0; i < 2 + b.size * 0.8; i++) {
        const turn = i * GOLDEN + b.seed * 9, far = b.size * 0.62 * Math.sqrt(speck(b.seed, i + 520)), e = smooth(0, 0.35, 1 - t / (1.6 + speck(b.seed, i + 530) * b.size * 0.8));
        const high = (1.1 + speck(b.seed, i + 540) * 1.3) * (0.35 + 0.65 * e);
        if (e > 0) add(b.x + Math.cos(turn) * far, b.y + Math.sin(turn) * far, 0, high, high, 0, e, 0, 0, 0, FLAME, i * 0.37 + b.seed);
      }
    }

    return {
      report,
      forget() { list.length = 0; },
      /** `camera` has `right`, `up` and `ahead`; `into` has `add` for a sprite, `light` for a pool of light, `clock`, `wind` and `calm`. */
      draw(camera, into) {
        view = camera; air = into; add = into.add;
        // What the rules still report has to stay, or it would start again.
        for (let i = list.length - 1; i >= 0; i--) if (air.clock - list[i].start > list[i].smoke && list[i].seen < air.clock) list.splice(i, 1);
        // The more go off at once, the thinner the smoke of each: one must still see the battle.
        crowd = clamp(4 / list.length, 0.12, 1);
        const share = Math.min(1, 16 / list.length), depth = (b) => b.x * view.ahead[0] + b.y * view.ahead[2];
        for (const b of [...list].sort((p, q) => depth(q) - depth(p))) {
          const t = air.clock - b.start;
          if (!b.bile) { addGround(b, t); addDebris(b, t, share); }
          addCloud(b, t);
          addSparks(b, t, share);
        }
      },
    };
  }

  // ---- Small GL helpers ----

  function compileAll(gl, sources, eightBit) {
    const stage = (type, text) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      return s;
    };
    const jobs = Object.entries(sources).map(([name, [vs, fs, flags = '']]) => {
      const add = `#version 300 es\n${eightBit ? '#define EIGHT_BIT\n' : ''}${flags}`;
      const p = gl.createProgram();
      const v = stage(gl.VERTEX_SHADER, vs.replace('#version 300 es\n', add));
      const f = stage(gl.FRAGMENT_SHADER, fs.replace('#version 300 es\n', add));
      gl.attachShader(p, v);
      gl.attachShader(p, f);
      gl.linkProgram(p);
      return { name, p, v, f };
    });
    // Asking for results only now lets the browser compile them side by side.
    const programs = {};
    for (const { name, p, v, f } of jobs) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(`Shader "${name}" failed: ${gl.getShaderInfoLog(v) || gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p)}`);
      }
      gl.deleteShader(v);
      gl.deleteShader(f);
      const at = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) {
        const u = gl.getActiveUniform(p, i);
        at[u.name] = gl.getUniformLocation(p, u.name);
      }
      const block = gl.getUniformBlockIndex(p, 'Frame');
      if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0);
      gl.useProgram(p);
      for (const [unit, sampler] of UNITS.entries()) if (at[sampler]) gl.uniform1i(at[sampler], unit);
      programs[name] = { p, at };
    }
    return programs;
  }

  /** Every sampler has its own texture unit for good, so nothing is ever bound by mistake. */
  const UNITS = ['u_color', 'u_detail', 'u_noise', 'u_town', 'u_shadow', 'u_ground', 'u_road', 'u_stains', 'u_anim', 'u_depth',
    'u_from', 'u_scene', 'u_bloom', 'u_grid'];
  const UNIT = Object.fromEntries(UNITS.map((name, i) => [name, i]));

  const PROGRAMS = {
    ground: [GROUND_VS, GROUND_FS],
    still: [MESH_VS, MESH_FS, '#define MODEL\n'],
    moving: [MESH_VS, MESH_FS, '#define ANIMATED\n#define BODY\n'],
    stillShadow: [SHADOW_VS, SHADOW_FS],
    movingShadow: [SHADOW_VS, SHADOW_FS, '#define ANIMATED\n'],
    sprite: [SPRITE_VS, SPRITE_FS],
    snow: [SNOW_VS, SNOW_FS],
    smooth: [FULL_VS, SMOOTH_FS],
    copy: [FULL_VS, COPY_FS],
    pool: [POOL_VS, POOL_FS],
    stain: [STAIN_VS, STAIN_FS],
    bloom: [FULL_VS, BLOOM_FS],
    finish: [FULL_VS, FINISH_FS],
  };

  const SHADOW_SIZE = 2048;
  const SOFT = 512;             // size of the smoothed cell maps
  const STEPS = [1, 0.86, 0.74, 0.64, 0.55, 0.48];
  const MOST_PIXELS = 2560 * 1440;
  const FIRST_PIXELS = 2.7e6;

  // ---- Light of day ----

  const DAY = {
    sun: [1.36, 1.20, 0.98], sky: [0.27, 0.34, 0.45], earth: [0.15, 0.145, 0.145], fog: [0.27, 0.315, 0.37], far: 0.75, rim: 0.10,
    town: 0, dir: [-0.80, 0.52, 0.34], shade: 0.94,
  };
  const EVENING = {
    sun: [2.3, 0.86, 0.26], sky: [0.17, 0.165, 0.25], earth: [0.12, 0.085, 0.07], fog: [0.25, 0.135, 0.095], far: 1.0, rim: 0.35,
    town: 0.45, dir: [-0.90, 0.30, 0.26], shade: 0.95,
  };
  const DARK = {
    sun: [0.16, 0.24, 0.40], sky: [0.036, 0.056, 0.105], earth: [0.016, 0.018, 0.026], fog: [0.010, 0.016, 0.029], far: 1.35, rim: 1.0,
    town: 1.0, dir: [0.52, 0.74, -0.42], shade: 0.92,
  };

  MJ.createRenderer = (canvas, assets) => {
    const wanted = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', desynchronized: false };
    const gl = canvas.getContext('webgl2', wanted);
    if (!gl) throw new Error('This game needs WebGL2. Turn on hardware acceleration in the browser, or try another browser.');

    const pack = readPack(assets);
    const noisePixels = makeNoise();
    const frameData = new Float32Array(FRAME_FLOATS);
    const portraitData = new Float32Array(FRAME_FLOATS);
    const ground = new Uint8Array(MAP * MAP * 4);
    const light = new Uint8Array(MAP * MAP * 4);
    const roads = new Uint8Array(MAP * MAP);
    let woods = makeWoods(roads);
    let marks = new Float32Array(4096 * 4);
    let markCount = 0;
    let marksDrawn = 0;
    let marksShown = 0;
    let lightDirty = true;
    let R = null;            // everything that lives on the graphics card
    let width = 0, height = 0, cssWidth = 1, cssHeight = 1;
    let clock = 0;
    /** The grid while building: the open ground as last sent, for which size, and what the shader gets. */
    const plot = { open: new Uint8Array(MAP * MAP), room: new Uint8Array(MAP * MAP), size: 0, view: new Float32Array(4) };
    let wind = 0;
    const eye = new Float32Array(3), right = new Float32Array(3), up = new Float32Array(3), ahead = new Float32Array(3);
    const steady = { eye: new Float32Array(3), right: new Float32Array(3), up: new Float32Array(3), ahead: new Float32Array(3), fx: 1, fy: 1 };
    const planes = new Float32Array(16);
    const shadowBox = { x: 0, y: 0, half: 1, lx: new Float32Array(3), ly: new Float32Array(3), dir: new Float32Array(3) };

    // Lists for the frame, reused. A batch is one draw call: mesh, level of detail, first instance, how many.
    let seen = new Float32Array(9000 * OUT);
    let cast = new Float32Array(9000 * OUT);
    let place = new Uint8Array(9000);
    const extras = new Float32Array(8192 * SPRITE);
    const pools = new Float32Array(1024 * 8);
    const batches = { solid: new Int32Array(1024), ghost: new Int32Array(512), shade: new Int32Array(512), solids: 0, ghosts: 0, shades: 0 };
    let seenCount = 0, castCount = 0, extraCount = 0, poolCount = 0;

    const speed = { scale: 0, auto: true, late: 0, early: 0, wait: 240, since: 1e9, doubt: 0, last: 0, frame: 16.7, cpu: 0, gpu: 0, calls: 0, triangles: 0 };

    // ---- Building everything on the card ----

    function texture(unit, target, filter, wrap) {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(target, t);
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
      return t;
    }
    function bind(name, tex, target = gl.TEXTURE_2D) {
      gl.activeTexture(gl.TEXTURE0 + UNIT[name]);
      gl.bindTexture(target, tex);
    }
    function target(tex, attachment = gl.COLOR_ATTACHMENT0) {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, tex, 0);
      return f;
    }
    function flatTexture(unit, format, w, h, filter, wrap, levels = 1) {
      const t = texture(unit, gl.TEXTURE_2D, filter, wrap);
      gl.texStorage2D(gl.TEXTURE_2D, levels, format, w, h);
      return t;
    }

    function materials(kind, format) {
      const layers = Object.keys(assets.textures).map(Number);
      const depth = Math.max(15, ...layers.map(n => n + 1));
      const t = texture(UNIT[kind === 'color' ? 'u_color' : 'u_detail'], gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
      const S = 512;
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, format, S, S, depth);
      const plain = new Uint8Array(S * S * 4).fill(kind === 'color' ? 200 : 128);
      for (let n = 0; n < depth; n++) {
        let image = assets.textures[n] && assets.textures[n][kind];
        if (!image) {
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, n, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, plain);
          continue;
        }
        if (image.width !== S || image.height !== S) {
          const c = new OffscreenCanvas(S, S);
          c.getContext('2d').drawImage(image, 0, 0, S, S);
          image = c;
        }
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, n, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, image);
      }
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
      if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    }

    /** A growing vertex buffer that's thrown away and refilled each frame. */
    function stream() { return { buffer: gl.createBuffer(), size: 0 }; }
    function send(s, data, floats) {
      gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer);
      const bytes = floats * 4;
      if (bytes > s.size) s.size = Math.ceil(bytes * 1.5);
      gl.bufferData(gl.ARRAY_BUFFER, s.size, gl.STREAM_DRAW);
      if (floats) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, floats);
    }
    function quads(s, sizes) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer);
      const stride = sizes.reduce((a, b) => a + b, 0) * 4;
      let at = 0;
      sizes.forEach((n, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at);
        gl.vertexAttribDivisor(i, 1);
        at += n * 4;
      });
      gl.bindVertexArray(null);
      return vao;
    }

    function meshArray(instances) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.vertices);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.BYTE, true, VERTEX, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, VERTEX, 16);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, false, VERTEX, 20);
      for (let i = 4; i < 7; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.indices);
      gl.bindVertexArray(null);
      return { vao, instances };
    }

    function build() {
      const floats = !assets.eightBit && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      gl.getExtension('OES_texture_float_linear');
      const eightBit = !floats;
      R = { eightBit, hdr: eightBit ? gl.RGBA8 : gl.RGBA16F };
      R.programs = compileAll(gl, PROGRAMS, eightBit);
      R.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      R.asked = [];
      R.spare = [];

      R.color = materials('color', gl.SRGB8_ALPHA8);
      R.detail = materials('detail', gl.RGBA8);
      R.noise = flatTexture(UNIT.u_noise, gl.RGBA8, 256, 256, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT, 9);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, noisePixels);
      gl.generateMipmap(gl.TEXTURE_2D);
      R.anim = flatTexture(UNIT.u_anim, gl.RGBA16I, ANIM_WIDTH, pack.rows, gl.NEAREST, gl.CLAMP_TO_EDGE);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ANIM_WIDTH, pack.rows, gl.RGBA_INTEGER, gl.SHORT, pack.frames);

      // Cell maps as sent, and smoothed.
      R.cells = flatTexture(UNIT.u_from, gl.RGBA8, MAP, MAP, gl.LINEAR, gl.CLAMP_TO_EDGE);
      R.roadCells = flatTexture(UNIT.u_from, gl.R8, MAP, MAP, gl.LINEAR, gl.CLAMP_TO_EDGE);
      R.lightCells = flatTexture(UNIT.u_from, gl.RGBA8, MAP, MAP, gl.LINEAR, gl.CLAMP_TO_EDGE);
      R.ground = flatTexture(UNIT.u_ground, gl.RGBA8, SOFT, SOFT, gl.LINEAR, gl.CLAMP_TO_EDGE);
      R.road = flatTexture(UNIT.u_road, gl.R8, SOFT, SOFT, gl.LINEAR, gl.CLAMP_TO_EDGE);
      R.glow = flatTexture(UNIT.u_from, gl.RGBA8, SOFT, SOFT, gl.LINEAR, gl.CLAMP_TO_EDGE);
      R.town = flatTexture(UNIT.u_town, R.hdr, SOFT, SOFT, gl.LINEAR, gl.CLAMP_TO_EDGE);
      R.grid = flatTexture(UNIT.u_grid, gl.R8, MAP, MAP, gl.NEAREST, gl.CLAMP_TO_EDGE);
      plot.size = 0;
      R.groundTarget = target(R.ground);
      R.roadTarget = target(R.road);
      R.glowTarget = target(R.glow);
      R.townTarget = target(R.town);

      R.stainSize = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
      R.stains = flatTexture(UNIT.u_stains, gl.RG8, R.stainSize, R.stainSize, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE,
        Math.log2(R.stainSize) + 1);
      R.stainTarget = target(R.stains);

      R.shadow = flatTexture(UNIT.u_shadow, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, gl.LINEAR, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      R.shadowTarget = target(R.shadow, gl.DEPTH_ATTACHMENT);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);

      R.frame = gl.createBuffer();
      gl.bindBuffer(gl.UNIFORM_BUFFER, R.frame);
      gl.bufferData(gl.UNIFORM_BUFFER, FRAME_FLOATS * 4, gl.DYNAMIC_DRAW);

      R.vertices = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, R.vertices);
      gl.bufferData(gl.ARRAY_BUFFER, pack.vertices, gl.STATIC_DRAW);
      R.indices = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, pack.indices, gl.STATIC_DRAW);
      R.seen = meshArray(stream());
      R.cast = meshArray(stream());
      R.single = meshArray(stream());

      R.land = gl.createVertexArray();
      R.landVertices = gl.createBuffer();
      R.landIndices = gl.createBuffer();
      sendLand();

      R.sprites = stream();
      R.spriteArray = quads(R.sprites, [4, 4, 4]);
      R.marks = stream();
      R.markArray = quads(R.marks, [4]);
      R.pools = stream();
      R.poolArray = quads(R.pools, [4, 4]);
      R.empty = gl.createVertexArray();
      R.size = [0, 0];
      R.levels = [];

      marksDrawn = 0;
      marksShown = 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.stainTarget);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      bind('u_stains', R.stains);
      gl.generateMipmap(gl.TEXTURE_2D);
      sendGround(true);
      lightDirty = true;
    }

    function sendLand() {
      const { vertices, indices } = makeLand(roads);
      gl.bindVertexArray(R.land);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.landVertices);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.landIndices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      R.landCount = indices.length;
      gl.bindVertexArray(null);
    }

    function plainState() {
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);
    }

    /** Runs a full-screen program into a target. */
    function wash(program, into, w, h) {
      gl.useProgram(R.programs[program].p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, into);
      gl.viewport(0, 0, w, h);
      gl.bindVertexArray(R.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      speed.calls++;
    }
    function smoothInto(cells, into) {
      plainState();
      bind('u_from', cells);
      wash('smooth', into, SOFT, SOFT);
    }

    function sendGround(roadsToo) {
      bind('u_from', R.cells);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAP, MAP, gl.RGBA, gl.UNSIGNED_BYTE, ground);
      smoothInto(R.cells, R.groundTarget);
      if (!roadsToo) return;
      bind('u_from', R.roadCells);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAP, MAP, gl.RED, gl.UNSIGNED_BYTE, roads);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      smoothInto(R.roadCells, R.roadTarget);
    }

    function dropTargets() {
      for (const t of [R.scene, R.depth, ...R.levels.map(l => l.tex)]) if (t) gl.deleteTexture(t);
      for (const f of [R.manyTarget, R.sceneTarget, R.depthTarget, ...R.levels.map(l => l.target)]) if (f) gl.deleteFramebuffer(f);
      for (const b of [R.manyColor, R.manyDepth]) if (b) gl.deleteRenderbuffer(b);
    }

    /** Where the solid things are drawn, with several samples a pixel. */
    function makeManyTarget(w, h) {
      const counts = gl.getInternalformatParameter(gl.RENDERBUFFER, R.hdr, gl.SAMPLES) || [];
      const samples = Math.min(4, counts.length ? counts[0] : 0);
      const store = (format, attachment) => {
        const b = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, b);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, b);
        return b;
      };
      R.manyTarget = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.manyTarget);
      R.manyColor = store(R.hdr, gl.COLOR_ATTACHMENT0);
      R.manyDepth = store(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    }

    /** Smaller and smaller pictures for the glow around bright things. */
    function makeLevels(w, h) {
      R.levels = [];
      for (let i = 0; i < 6 && Math.min(w, h) > 12; i++) {
        w = Math.max(1, w >> 1);
        h = Math.max(1, h >> 1);
        const tex = flatTexture(UNIT.u_from, R.eightBit ? gl.RGBA8 : gl.R11F_G11F_B10F, w, h, gl.LINEAR, gl.CLAMP_TO_EDGE);
        R.levels.push({ tex, target: target(tex), w, h });
      }
    }

    /** Render targets for the current size and scale. */
    function fit() {
      const w = Math.max(16, Math.round(width * speed.scale)), h = Math.max(16, Math.round(height * speed.scale));
      if (R.size[0] === w && R.size[1] === h) return;
      R.size = [w, h];
      dropTargets();
      makeManyTarget(w, h);
      R.scene = flatTexture(UNIT.u_scene, R.hdr, w, h, gl.LINEAR, gl.CLAMP_TO_EDGE);
      R.sceneTarget = target(R.scene);
      R.depth = flatTexture(UNIT.u_depth, gl.DEPTH_COMPONENT24, w, h, gl.NEAREST, gl.CLAMP_TO_EDGE);
      R.depthTarget = target(R.depth, gl.DEPTH_ATTACHMENT);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      makeLevels(w, h);
    }

    // ---- Camera, light and the shadow box ----

    function aimCamera(camera, time, shake) {
      const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
      const cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw);
      ahead[0] = sy * cp; ahead[1] = -sp; ahead[2] = -cy * cp;
      right[0] = cy; right[1] = 0; right[2] = sy;
      up[0] = sy * sp; up[1] = cp; up[2] = -cy * sp;
      eye[0] = camera.x - ahead[0] * camera.distance;
      eye[1] = -ahead[1] * camera.distance;
      eye[2] = camera.y - ahead[2] * camera.distance;
      const fy = 1 / Math.tan(FOV / 2), fx = fy * height / width;
      steady.eye.set(eye); steady.right.set(right); steady.up.set(up); steady.ahead.set(ahead);
      steady.fx = fx; steady.fy = fy;
      if (shake > 0) {
        const far = shake * shake * camera.distance * 0.018;
        const a = far * (Math.sin(time * 47) + Math.sin(time * 31.7 + 1)) * 0.5;
        const b = far * (Math.sin(time * 53 + 2) + Math.sin(time * 37.3)) * 0.5;
        for (let i = 0; i < 3; i++) eye[i] += right[i] * a + up[i] * b;
      }
      writeView(frameData, fx, fy, NEAR, FAR);
    }

    /** Clip = the camera's axes times the distance from its eye. Matrices are stored column by column. */
    function writeView(out, fx, fy, near, far) {
      const a = (far + near) / (far - near), b = -2 * far * near / (far - near);
      const toEye = v => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
      for (let i = 0; i < 3; i++) {
        out[i * 4] = right[i] * fx;
        out[i * 4 + 1] = up[i] * fy;
        out[i * 4 + 2] = ahead[i] * a;
        out[i * 4 + 3] = ahead[i];
      }
      out[12] = toEye(right) * fx;
      out[13] = toEye(up) * fy;
      out[14] = toEye(ahead) * a + b;
      out[15] = toEye(ahead);
      out[70] = a;
      out[71] = b;
    }

    /** Side planes of the view, pointing inwards, for culling. */
    function writePlanes() {
      const m = frameData;
      for (let p = 0; p < 4; p++) {
        const row = p >> 1, sign = p & 1 ? -1 : 1;
        let l = 0;
        for (let i = 0; i < 4; i++) {
          planes[p * 4 + i] = m[i * 4 + 3] + sign * m[i * 4 + row];
          if (i < 3) l += planes[p * 4 + i] ** 2;
        }
        l = 1 / Math.sqrt(l);
        for (let i = 0; i < 4; i++) planes[p * 4 + i] *= l;
      }
    }
    const inView = (x, y, z, r) => {
      for (let p = 0; p < 16; p += 4) if (planes[p] * x + planes[p + 1] * y + planes[p + 2] * z + planes[p + 3] < -r) return false;
      return true;
    };

    const blend3 = (out, at, key, d, n, k = 1) => {
      for (let i = 0; i < 3; i++) out[at + i] = mix(mix(DAY[key][i], EVENING[key][i], d), DARK[key][i], n) * k;
    };
    const blend1 = (key, d, n) => mix(mix(DAY[key], EVENING[key], d), DARK[key], n);

    function writeLight(f) {
      const out = frameData;
      const n = clamp(f.night, 0, 1), d = clamp(f.dusk, 0, 1);
      const dark = smooth(0.05, 0.95, n);
      // The sun has set before the moon takes over the one shadow map.
      const moon = n > 0.5;
      const power = moon ? smooth(0.5, 0.85, n) : 1 - smooth(0.2, 0.5, n);
      const from = moon ? DARK : null;
      let l = 0;
      for (let i = 0; i < 3; i++) {
        shadowBox.dir[i] = from ? from.dir[i] : mix(DAY.dir[i], EVENING.dir[i], smooth(0, 1, d));
        l += shadowBox.dir[i] ** 2;
      }
      for (let i = 0; i < 3; i++) shadowBox.dir[i] /= Math.sqrt(l);
      const grey = 1 - 0.3 * clamp(f.weather, 0, 1);
      out.set(shadowBox.dir, 40);
      out[43] = moon ? DARK.shade : mix(DAY.shade, EVENING.shade, d);
      for (let i = 0; i < 3; i++) out[44 + i] = (moon ? DARK.sun[i] : mix(DAY.sun[i], EVENING.sun[i], d)) * power * grey;
      out[47] = d;
      blend3(out, 48, 'sky', d, dark);
      out[51] = clamp(f.weather, 0, 1);
      blend3(out, 52, 'earth', d, dark);
      out[55] = wind;
      blend3(out, 56, 'fog', d, dark);
      out[59] = blend1('far', d, dark) * (1 + 0.8 * out[51]);
      out.set(right, 60);
      const lights = Math.min(f.lightCount | 0, MAX_LIGHTS);
      out[63] = lights;
      out.set(up, 64);
      out[67] = blend1('town', d, dark);
      out[68] = R.size[0]; out[69] = R.size[1];
      out[72] = blend1('rim', d, dark);
      out[74] = 0;
      out[75] = f.calm ? 1 : 0;
      for (let i = 0; i < lights; i++) {
        const s = i * 7, a = 76 + i * 4, b = 124 + i * 4;
        out[a] = f.lights[s]; out[a + 1] = f.lights[s + 2]; out[a + 2] = f.lights[s + 1]; out[a + 3] = Math.max(f.lights[s + 3], 0.1);
        // Whoever asked for less motion gets no hard flashes either.
        const soft = f.calm ? Math.min(1, 2 / Math.max(f.lights[s + 4], f.lights[s + 5], f.lights[s + 6], 2)) : 1;
        out[b] = f.lights[s + 4] * soft; out[b + 1] = f.lights[s + 5] * soft; out[b + 2] = f.lights[s + 6] * soft;
      }
    }

    /** A square seen from the light that holds all visible ground. It moves in whole texels and grows in steps: no shimmer. */
    function writeShadowBox(camera) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < 4; i++) {
        const sx = (i & 1 ? 1 : -1) / steady.fx, sy = (i & 2 ? 1 : -1) / steady.fy;
        const dx = steady.ahead[0] + steady.right[0] * sx + steady.up[0] * sy;
        const dy = steady.ahead[1] + steady.right[1] * sx + steady.up[1] * sy;
        const dz = steady.ahead[2] + steady.right[2] * sx + steady.up[2] * sy;
        const t = dy < -0.05 ? Math.min(steady.eye[1] / -dy, camera.distance * 2.2) : camera.distance * 2.2;
        const x = steady.eye[0] + dx * t, z = steady.eye[2] + dz * t;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      }
      const { dir, lx, ly } = shadowBox;
      const flat = Math.hypot(dir[0], dir[2]);
      lx[0] = dir[2] / flat; lx[1] = 0; lx[2] = -dir[0] / flat;
      ly[0] = dir[1] * lx[2]; ly[1] = dir[2] * lx[0] - dir[0] * lx[2]; ly[2] = -dir[1] * lx[0];
      const wide = Math.hypot(x1 - x0, z1 - z0) / 2 + 1.5;
      const half = Math.max(14, Math.pow(1.15, Math.ceil(Math.log(wide) / Math.log(1.15))));
      const texel = half * 2 / SHADOW_SIZE;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      shadowBox.x = Math.round((mx * lx[0] + mz * lx[2]) / texel) * texel;
      shadowBox.y = Math.round((mx * ly[0] + mz * ly[2]) / texel) * texel;
      shadowBox.half = half;
      const middle = mx * dir[0] + mz * dir[2];
      const deep = half + 40;
      const m = frameData, k = 0.5 / half;
      for (let i = 0; i < 3; i++) {
        m[16 + i * 4] = lx[i] * k;
        m[17 + i * 4] = ly[i] * k;
        m[18 + i * 4] = -dir[i] * 0.5 / deep;
        m[19 + i * 4] = 0;
      }
      m[28] = 0.5 - shadowBox.x * k;
      m[29] = 0.5 - shadowBox.y * k;
      m[30] = 0.5 + middle * 0.5 / deep;
      m[31] = 1;
      m[73] = 1 / SHADOW_SIZE;
    }
    const inShadowBox = (x, y, z, r) => {
      const { lx, ly, half } = shadowBox;
      return Math.abs(x * lx[0] + z * lx[2] - shadowBox.x) < half + r
        && Math.abs(x * ly[0] + y * ly[1] + z * ly[2] - shadowBox.y) < half + r;
    };

    // ---- Sorting the game's instances into draw calls ----

    function room(count) {
      if (count * OUT <= seen.length) return;
      const n = Math.ceil(count * 1.5);
      seen = new Float32Array(n * OUT);
      cast = new Float32Array(n * OUT);
      place = new Uint8Array(n);
    }

    function put(out, o, from, s, mesh, wild) {
      const seed = from[s + 9];
      let scale = from[s + 4];
      if (wild) scale *= 0.93 + 0.14 * fract(seed * 7.31 + 0.13);
      out[o] = from[s];
      out[o + 1] = from[s + 2];
      out[o + 2] = from[s + 1];
      out[o + 3] = scale;
      out[o + 4] = Math.cos(from[s + 3]);
      out[o + 5] = Math.sin(from[s + 3]);
      out[o + 6] = from[s + 7] + clamp(from[s + 8], 0, 0.998);
      out[o + 7] = seed;
      out[o + 11] = mesh.snow;
      const clip = mesh.clips[from[s + 5] | 0] || mesh.clips[0];
      if (!clip) return;
      // Times run from 0; the fall plays once, the others go round.
      const t = Math.max(from[s + 6], 0) * clip.fps;
      const once = from[s + 5] === 4;
      const at = once ? Math.min(t, clip.frames - 1) : t % clip.frames;
      const a = Math.floor(at);
      const b = once ? Math.min(a + 1, clip.frames - 1) : (a + 1) % clip.frames;
      out[o + 8] = mesh.texel + (clip.first + a) * mesh.verts;
      out[o + 9] = mesh.texel + (clip.first + b) * mesh.verts;
      out[o + 10] = at - a;
    }

    const GONE = 9, GHOST = 8;
    const tally = new Int32Array(10);
    const starts = new Int32Array(10);

    function addBatch(list, count, mesh, lod, first, n) {
      const b = batches[list], o = count * 4;
      if (o + 4 > b.length) return count;
      b[o] = mesh.id; b[o + 1] = lod; b[o + 2] = first; b[o + 3] = n;
      return count + 1;
    }

    /** Buildings that aren't there yet, only shown where they'd go. */
    const isGhost = tint => tint === 3 || tint === 4;

    /** Which version of its mesh something in the picture gets, by its height on the screen. */
    function levelOf(mesh, x, y, z, size, pixels) {
      const lods = mesh.lods.length;
      if (lods === 1) return 0;
      const d = (x - eye[0]) * ahead[0] + (y - eye[1]) * ahead[1] + (z - eye[2]) * ahead[2];
      const tall = pixels * mesh.top * size / Math.max(d, 1);
      return tall > 74 ? 0 : tall > 26 || lods === 2 ? 1 : 2;
    }

    /** Whatever throws a shadow into the picture, as one batch. Wide texels don't show more than the simplest version has. */
    function addShades(mesh, start) {
      const last = mesh.lods.length - 1, wide = shadowBox.half * 2 / SHADOW_SIZE > 0.034;
      if (castCount > start) batches.shades = addBatch('shade', batches.shades, mesh, wide ? last : Math.min(1, last), start, castCount - start);
    }

    /** Notes in `place` which version every instance of a run gets, counts them in `tally`, and collects those that throw a shadow. */
    function sortRun(mesh, from, first, n, pixels, wild) {
      tally.fill(0);
      for (let i = 0; i < n; i++) {
        const s = (first + i) * IN;
        const x = from[s], z = from[s + 1], y = from[s + 2], size = from[s + 4];
        const r = mesh.reach * size;
        const ghost = isGhost(from[s + 7]);
        let to = GONE;
        if (inView(x, y, z, r)) to = ghost ? GHOST : levelOf(mesh, x, y, z, size, pixels);
        place[i] = to;
        tally[to]++;
        if (ghost || !inShadowBox(x, y, z, r)) continue;
        put(cast, castCount * OUT, from, s, mesh, wild);
        castCount++;
      }
    }

    /** One run of instances of one mesh: drop what can't be seen, split the rest by level of detail. */
    function gather(mesh, from, first, n, pixels) {
      const wild = isHorde(mesh.id), shades = castCount;
      sortRun(mesh, from, first, n, pixels, wild);
      addShades(mesh, shades);
      let at = seenCount;
      for (let k = 0; k < GONE; k++) {
        starts[k] = at;
        if (!tally[k]) continue;
        if (k === GHOST) batches.ghosts = addBatch('ghost', batches.ghosts, mesh, 0, at, tally[k]);
        else batches.solids = addBatch('solid', batches.solids, mesh, k, at, tally[k]);
        at += tally[k];
      }
      for (let i = 0; i < n; i++) {
        const to = place[i];
        if (to !== GONE) put(seen, starts[to]++ * OUT, from, (first + i) * IN, mesh, wild);
      }
      seenCount = at;
    }

    function addExtra(x, y, h, w, l, turn, r, g, b, a, shape, spare = 0) {
      if (extraCount * SPRITE + SPRITE > extras.length) return;
      const o = extraCount++ * SPRITE;
      extras[o] = x; extras[o + 1] = y; extras[o + 2] = h; extras[o + 3] = w; extras[o + 4] = l; extras[o + 5] = turn;
      extras[o + 6] = r; extras[o + 7] = g; extras[o + 8] = b; extras[o + 9] = a; extras[o + 10] = shape; extras[o + 11] = spare;
    }
    function addPool(x, y, turn, reach, color, flicker) {
      if (poolCount * 8 + 8 > pools.length) return;
      const o = poolCount++ * 8;
      pools[o] = x; pools[o + 1] = y; pools[o + 2] = turn; pools[o + 3] = reach;
      pools[o + 4] = color[0]; pools[o + 5] = color[1]; pools[o + 6] = color[2]; pools[o + 7] = flicker;
    }

    /** Light at the foot of each building, so that the town is made of lamps and shadows. */
    function addPools(f, id, first, n) {
      const lamp = LAMPS[id];
      for (let i = 0; i < n; i++) {
        const s = (first + i) * IN;
        if (isGhost(f.instances[s + 7])) continue;
        const seed = f.instances[s + 9], yaw = f.instances[s + 3];
        let x = f.instances[s] + Math.cos(yaw) * lamp.ahead, y = f.instances[s + 1] + Math.sin(yaw) * lamp.ahead;
        if (lamp.out) {
          const dx = x - MAP / 2, dy = y - MAP / 2, far = Math.hypot(dx, dy) || 1;   // HQ stands in the middle
          x += dx / far * lamp.out;
          y += dy / far * lamp.out;
        }
        // One lamp in eight has a loose wire.
        addPool(x + (seed - 0.5) * lamp.stray, y, 0, -lamp.reach, lamp.color, seed > 0.875 ? 0.8 : 0.06);
      }
    }

    /** The beam of a floodlight whose head is `top` high, and what it lights up. `dark` is 0 by day and 1 at night. */
    function addBeam(x, y, yaw, top, dark) {
      if (dark <= 0) return;
      addPool(x, y, yaw, 15, FLOOD, 0);
      if (!inView(x, 1, y, 10)) return;
      const lamp = top * 0.86, c = Math.cos(yaw), q = Math.sin(yaw);
      addExtra(x + c * 0.2, y + q * 0.2, lamp, 5.4, 8.5, yaw, 0.17 * dark, 0.18 * dark, 0.16 * dark, 0, 20);
      addExtra(x + c * 0.25, y + q * 0.25, lamp, 1.0, 1.0, 0, 1.0 * dark, 1.0 * dark, 0.9 * dark, 0, 0);
    }

    /** The fire in a barrel, day and night. */
    function addBarrelFire(x, y, top, dark) {
      if (dark > 0) addPool(x, y, 0, -4.4, FIRE, 1);
      if (!inView(x, 1, y, 3)) return;
      for (let k = 0; k < 4; k++) {
        const t = fract(clock * 1.25 + k * 0.25 + x * 0.37);
        const heat = 1 - t;
        addExtra(x + Math.sin(clock * 5 + k * 2 + x) * 0.05, y, top * 0.9 + t * 0.6, 0.22 + heat * 0.3, 0.3 + heat * 0.35, 0,
          1.5 * heat, 0.5 * heat * heat, 0.08 * heat, 0, 0);
      }
    }

    /** The light the game leaves to us: beams of the floodlights and fire in the barrels. */
    function addLamps(f, id, first, n) {
      const dark = smooth(0.15, 0.8, f.night), { top } = pack.byId[id];
      for (let s = first * IN; s < (first + n) * IN; s += IN) {
        const x = f.instances[s], y = f.instances[s + 1];
        if (isGhost(f.instances[s + 7])) continue;
        if (id === FLOOD_HEAD) addBeam(x, y, f.instances[s + 3], top, dark);
        else addBarrelFire(x, y, top, dark);
      }
    }

    const blasts = createBlasts();
    /** Makes pictures of what the rules only name: blasts, whatever burns, and what a blast leaves of somebody. */
    function addFires(f) {
      const into = { add: addExtra, light: addPool, clock, wind: 0.4 + clamp(f.weather, 0, 1) * 1.6, calm: f.calm }, m = f.sprites;
      for (let i = 0, o = 0; i < f.spriteCount; i++, o += SPRITE) {
        if (m[o + 10] === BLAST) blasts.report(m[o], m[o + 1], m[o + 3], m[o + 4], m[o + 6], clock);
        else if (m[o + 10] === BURNING) addBurning(into, m[o], m[o + 1], m[o + 2], m[o + 3], m[o + 4], m[o + 5]);
        else if (m[o + 10] === PIECES) addPieces(into, m[o], m[o + 1], m[o + 2], m[o + 3], m[o + 4], m[o + 6]);
      }
      blasts.draw(steady, into);
    }

    function sortFrame(f) {
      seenCount = 0; castCount = 0; extraCount = 0; poolCount = 0;
      batches.solids = 0; batches.ghosts = 0; batches.shades = 0;
      const all = f.instances.length / IN;
      room(all + woods[0].length / IN + woods[1].length / IN);
      const pixels = R.size[1] * steady.fy / 2;
      let first = 0;
      for (let id = 0; id < pack.byId.length; id++) {
        const n = Math.min(f.counts[id] | 0, all - first);
        const mesh = pack.byId[id];
        if (n > 0 && mesh) {
          gather(mesh, f.instances, first, n, pixels);
          if (id === FLOOD_HEAD || id === FIRE_BARREL) addLamps(f, id, first, n);
          if (LAMPS[id] && f.night + f.dusk > 0.02) addPools(f, id, first, n);
        }
        first += Math.max(n, 0);
      }
      for (let k = 0; k < 2; k++) {
        const mesh = pack.byId[20 + k];
        if (mesh) gather(mesh, woods[k], 0, woods[k].length / IN, pixels);
      }
      addFires(f);
    }

    // ---- Drawing ----

    function drawBatch(mesh, lod, first, n, programs) {
      const { p, at } = programs[mesh.anim ? 1 : 0];
      gl.useProgram(p);
      if (mesh.anim) {
        gl.uniform1i(at.u_base, mesh.base);
        gl.uniform3fv(at.u_animScale, mesh.anim.scale);
        gl.uniform3fv(at.u_animBias, mesh.anim.bias);
      }
      if (at.u_ghost) {
        gl.uniform1f(at.u_ghost, programs.ghost ? 1 : 0);
        gl.uniform1f(at.u_lift, mesh.id === 5 || mesh.id === 6 ? 3.6 : 1);
      }
      if (mesh.winding) {
        gl.enable(gl.CULL_FACE);
        gl.frontFace(mesh.winding > 0 ? gl.CCW : gl.CW);
      } else {
        gl.disable(gl.CULL_FACE);
      }
      const l = mesh.lods[lod];
      const o = first * OUT * 4;
      gl.vertexAttribPointer(4, 4, gl.FLOAT, false, OUT * 4, o);
      gl.vertexAttribPointer(5, 4, gl.FLOAT, false, OUT * 4, o + 16);
      gl.vertexAttribPointer(6, 4, gl.FLOAT, false, OUT * 4, o + 32);
      gl.drawElementsInstanced(gl.TRIANGLES, l.count, gl.UNSIGNED_INT, l.first * 4, n);
      speed.calls++;
      speed.triangles += l.count / 3 * n;
    }
    function drawList(list, count, array, programs) {
      gl.bindVertexArray(array.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, array.instances.buffer);
      const b = batches[list];
      for (let i = 0; i < count; i++) drawBatch(pack.byId[b[i * 4]], b[i * 4 + 1], b[i * 4 + 2], b[i * 4 + 3], programs);
    }

    function drawMarks() {
      if (marksDrawn < markCount) {
        plainState();
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
        gl.useProgram(R.programs.stain.p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, R.stainTarget);
        gl.viewport(0, 0, R.stainSize, R.stainSize);
        gl.bindVertexArray(R.markArray);
        while (marksDrawn < markCount) {
          const n = Math.min(markCount - marksDrawn, 2048);
          send(R.marks, marks.subarray(marksDrawn * 4, (marksDrawn + n) * 4), n * 4);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
          marksDrawn += n;
        }
      }
      // Smaller copies for the far view: a few times a second is enough.
      if (marksShown !== marksDrawn && clock - R.markTime > 0.2 || R.markTime === undefined || clock < R.markTime) {
        bind('u_stains', R.stains);
        gl.generateMipmap(gl.TEXTURE_2D);
        marksShown = marksDrawn;
        R.markTime = clock;
      }
    }

    function drawTown(f) {
      if (lightDirty) {
        bind('u_from', R.lightCells);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAP, MAP, gl.RGBA, gl.UNSIGNED_BYTE, light);
        smoothInto(R.lightCells, R.glowTarget);
        lightDirty = false;
        R.townStale = true;
      }
      if (!poolCount && !R.townStale) return;
      R.townStale = poolCount > 0;
      plainState();
      bind('u_from', R.glow);
      wash('copy', R.townTarget, SOFT, SOFT);
      if (!poolCount) return;
      send(R.pools, pools, poolCount * 8);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(R.programs.pool.p);
      gl.uniform1f(R.programs.pool.at.u_time, clock);
      gl.bindVertexArray(R.poolArray);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, poolCount);
      speed.calls++;
    }

    function drawShadows() {
      plainState();
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.shadowTarget);
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(2.2, 4);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      drawList('shade', batches.shades, R.cast, [R.programs.stillShadow, R.programs.movingShadow]);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    const solidPrograms = [null, null];
    const ghostPrograms = [null, null];
    ghostPrograms.ghost = true;

    function drawSolid() {
      const [w, h] = R.size;
      plainState();
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.manyTarget);
      gl.viewport(0, 0, w, h);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      solidPrograms[0] = ghostPrograms[0] = R.programs.still;
      solidPrograms[1] = ghostPrograms[1] = R.programs.moving;
      drawList('solid', batches.solids, R.seen, solidPrograms);
      gl.useProgram(R.programs.ground.p);
      gl.uniform4fv(R.programs.ground.at.u_build, plot.view);
      gl.bindVertexArray(R.land);
      gl.enable(gl.CULL_FACE);
      gl.frontFace(gl.CCW);
      gl.drawElements(gl.TRIANGLES, R.landCount, gl.UNSIGNED_INT, 0);
      speed.calls++;
      speed.triangles += R.landCount / 3;
      if (batches.ghosts) {
        // Depth first, so that only the front of a ghost shows.
        gl.colorMask(false, false, false, false);
        drawList('ghost', batches.ghosts, R.seen, ghostPrograms);
        gl.colorMask(true, true, true, true);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        drawList('ghost', batches.ghosts, R.seen, ghostPrograms);
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.manyTarget);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.sceneTarget);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.depthTarget);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    }

    function drawSoft(f) {
      const [w, h] = R.size;
      plainState();
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.sceneTarget);
      gl.viewport(0, 0, w, h);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const own = Math.min(f.spriteCount | 0, Math.floor(f.sprites.length / SPRITE));
      const n = own + extraCount;
      if (n > 0) {
        const s = R.sprites;
        gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer);
        s.size = Math.max(s.size, Math.ceil(n * SPRITE * 4 * 1.5));
        gl.bufferData(gl.ARRAY_BUFFER, s.size, gl.STREAM_DRAW);
        // A length of 0 would mean the whole array.
        if (extraCount) gl.bufferSubData(gl.ARRAY_BUFFER, 0, extras, 0, extraCount * SPRITE);
        if (own) gl.bufferSubData(gl.ARRAY_BUFFER, extraCount * SPRITE * 4, f.sprites, 0, own * SPRITE);
        gl.useProgram(R.programs.sprite.p);
        gl.bindVertexArray(R.spriteArray);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        speed.calls++;
        speed.triangles += n * 2;
      }
      const flakes = Math.round((f.calm ? 700 : 1100 + 5200 * clamp(f.weather, 0, 1)) * (f.weather > 0.01 ? 1 : 0));
      if (flakes) {
        const { p, at } = R.programs.snow;
        gl.useProgram(p);
        const out = Math.min(20, frameData[38] * 0.6);
        gl.uniform3f(at.u_middle, eye[0] + ahead[0] * out, eye[1] + ahead[1] * out, eye[2] + ahead[2] * out);
        gl.bindVertexArray(R.empty);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flakes);
        speed.calls++;
        speed.triangles += flakes * 2;
      }
    }

    function drawFinish() {
      const { bloom, finish } = R.programs;
      const [w, h] = R.size;
      plainState();
      gl.useProgram(bloom.p);
      let from = R.scene, fw = w, fh = h;
      R.levels.forEach((l, i) => {
        bind('u_from', from);
        gl.uniform4f(bloom.at.u_step, 1 / fw, 1 / fh, i === 0 ? 1 : 0, 0);
        wash('bloom', l.target, l.w, l.h);
        from = l.tex; fw = l.w; fh = l.h;
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = R.levels.length - 1; i > 0; i--) {
        const l = R.levels[i], to = R.levels[i - 1];
        bind('u_from', l.tex);
        gl.uniform4f(bloom.at.u_step, 1 / l.w, 1 / l.h, 0, 1);
        wash('bloom', to.target, to.w, to.h);
      }
      gl.disable(gl.BLEND);
      gl.useProgram(finish.p);
      gl.uniform4f(finish.at.u_finish, 1 / w, 1 / h, speed.scale < 0.99 ? 0.16 : 0.09, 0.2);
      wash('finish', null, width, height);
    }

    function bindFrame() {
      bind('u_color', R.color, gl.TEXTURE_2D_ARRAY);
      bind('u_detail', R.detail, gl.TEXTURE_2D_ARRAY);
      bind('u_noise', R.noise);
      bind('u_shadow', R.shadow);
      bind('u_ground', R.ground);
      bind('u_road', R.road);
      bind('u_stains', R.stains);
      bind('u_anim', R.anim);
      bind('u_town', R.town);
      bind('u_depth', R.depth);
      bind('u_scene', R.scene);
      bind('u_bloom', R.levels[0].tex);
      bind('u_grid', R.grid);
      gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, R.frame);
    }

    // ---- Keeping up the pace ----

    function startTimer() {
      if (!R.timer || R.asked.length > 6) return false;
      const q = R.spare.pop() || gl.createQuery();
      gl.beginQuery(R.timer.TIME_ELAPSED_EXT, q);
      R.asked.push(q);
      return true;
    }
    function readTimer() {
      while (R.asked.length && gl.getQueryParameter(R.asked[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = R.asked.shift();
        const took = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        // The clock also runs while other programs hold the GPU. A frame that takes longer than frames arrive was mostly waiting.
        const honest = !gl.getParameter(R.timer.GPU_DISJOINT_EXT) && took < speed.frame * 2;
        speed.doubt = honest ? 0 : speed.doubt + 1;
        if (honest) speed.gpu = mix(speed.gpu, took, speed.gpu ? 0.1 : 1);
        else if (speed.doubt > 10) speed.gpu = 0;   // unknown
        R.spare.push(q);
      }
    }
    /** Fewer pixels when frames keep coming late; more again, carefully, when there's room. */
    function keepPace(now) {
      const gap = now - speed.last;
      speed.last = now;
      if (gap <= 0 || gap > 250) return;
      speed.frame = mix(speed.frame, gap, 0.08);
      if (!speed.auto) return;
      const busy = speed.gpu || speed.frame;
      const late = speed.frame > 20.5 && busy > 12;
      speed.late = late ? speed.late + 1 : Math.max(0, speed.late - 2);
      const easy = speed.frame < 17.6;   // the GPU's own clock reads too high to ask it
      speed.early = easy ? speed.early + 1 : Math.max(0, speed.early - 4);
      speed.since++;
      const i = STEPS.findIndex(s => s * speed.top <= speed.scale + 1e-3);
      if (speed.late > 40 && i < STEPS.length - 1) {
        speed.scale = STEPS[i + 1] * speed.top;
        speed.late = 0;
        speed.early = 0;
        // A raise that didn't hold: try again later and later. A single hiccup costs nothing lasting.
        speed.wait = speed.since < 600 ? Math.min(speed.wait * 2, 7200) : 240;
        speed.since = 1e9;
      } else if (speed.early > speed.wait && i > 0) {
        speed.scale = STEPS[i - 1] * speed.top;
        speed.early = 0;
        speed.since = 0;
      }
    }

    // ---- What the page calls ----

    function resize(w, h, dpr = 1) {
      cssWidth = Math.max(1, w);
      cssHeight = Math.max(1, h);
      width = Math.max(16, Math.round(w * dpr));
      height = Math.max(16, Math.round(h * dpr));
      canvas.width = width;
      canvas.height = height;
      const all = width * height;
      speed.top = Math.min(1, Math.sqrt(MOST_PIXELS / all));
      const start = Math.min(1, Math.sqrt(FIRST_PIXELS / all));
      speed.scale = STEPS.map(s => s * speed.top).find(s => s <= start + 0.02) || STEPS[STEPS.length - 1] * speed.top;
    }

    function setGround(cells) {
      let changed = false;
      for (let i = 0; i < MAP * MAP && !changed; i++) changed = (cells[i * 4] > 127) !== (ground[i * 4] > 127);
      ground.set(cells.subarray(0, ground.length));
      if (changed) {
        roadDistance(ground, roads);
        woods = makeWoods(roads);
      }
      if (gl.isContextLost()) return;
      if (changed) sendLand();
      sendGround(changed);
    }

    function setLight(cells) {
      for (let i = 0; i < MAP * MAP; i++) {
        light[i * 4] = cells[i * 3];
        light[i * 4 + 1] = cells[i * 3 + 1];
        light[i * 4 + 2] = cells[i * 3 + 2];
        light[i * 4 + 3] = 255;
      }
      lightDirty = true;
    }

    function addStains(list, n) {
      if ((markCount + n) * 4 > marks.length) {
        const more = new Float32Array(Math.max(marks.length * 2, (markCount + n) * 4));
        more.set(marks.subarray(0, markCount * 4));
        marks = more;
      }
      marks.set(list.subarray(0, n * 4), markCount * 4);
      markCount += n;
    }

    /** Moves the grid under the pointer and brings it up or down within a moment. Its cells only change with the town. */
    function layGrid(grid, dt) {
      plot.view[3] = clamp(plot.view[3] + (grid ? dt : -dt) * 7, 0, 1);
      if (!grid) return;
      const { open, size, x, y } = grid;
      plot.view.set([x, y, 6.5 + size]);
      if (size === plot.size && open.every((cell, i) => cell === plot.open[i])) return;
      plot.open.set(open);
      plot.size = size;
      findRoom(open, size, plot.room);
      gl.activeTexture(gl.TEXTURE0 + UNIT.u_grid);
      gl.bindTexture(gl.TEXTURE_2D, R.grid);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAP, MAP, gl.RED, gl.UNSIGNED_BYTE, plot.room);
    }

    function clearStains() {
      markCount = 0;
      marksDrawn = 0;
      marksShown = -1;
      blasts.forget();
      if (gl.isContextLost()) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.stainTarget);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    function draw(f) {
      if (gl.isContextLost() || !R) return;
      if (!width) resize(canvas.clientWidth || 1280, canvas.clientHeight || 720, 1);
      const begun = performance.now();
      keepPace(begun);
      fit();
      const dt = clamp(f.time - clock, 0, 0.1);
      clock = f.time;
      wind += dt * (0.5 + 4.5 * clamp(f.weather, 0, 1)) * (f.calm ? 0.35 : 1);
      speed.calls = 0;
      speed.triangles = 0;

      aimCamera(f.camera, f.time, f.calm ? 0 : clamp(f.shake || 0, 0, 1));
      frameData.set(eye, 32);
      frameData[35] = f.time;
      frameData[36] = f.camera.x; frameData[37] = f.camera.y; frameData[38] = f.camera.distance; frameData[39] = clamp(f.night, 0, 1);
      writeLight(f);
      writeShadowBox(f.camera);
      writePlanes();
      sortFrame(f);
      layGrid(f.grid, dt);

      const timed = startTimer();
      bindFrame();
      gl.bindBuffer(gl.UNIFORM_BUFFER, R.frame);
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, frameData);
      send(R.seen.instances, seen, seenCount * OUT);
      send(R.cast.instances, cast, castCount * OUT);
      drawMarks();
      drawTown(f);
      drawShadows();
      drawSolid();
      drawSoft(f);
      drawFinish();
      gl.bindVertexArray(null);
      if (timed) gl.endQuery(R.timer.TIME_ELAPSED_EXT);
      if (R.timer) readTimer();
      speed.cpu = mix(speed.cpu, performance.now() - begun, speed.cpu ? 0.1 : 1);
    }

    function pick(px, py) {
      const nx = (px / cssWidth * 2 - 1) / steady.fx, ny = (1 - py / cssHeight * 2) / steady.fy;
      const s = steady;
      const x = s.ahead[0] + s.right[0] * nx + s.up[0] * ny;
      const y = s.ahead[1] + s.right[1] * nx + s.up[1] * ny;
      const z = s.ahead[2] + s.right[2] * nx + s.up[2] * ny;
      const t = y < -1e-3 ? s.eye[1] / -y : FAR;
      return [s.eye[0] + x * t, s.eye[2] + z * t];
    }

    function project(x, y, h = 0) {
      const s = steady;
      const dx = x - s.eye[0], dy = h - s.eye[1], dz = y - s.eye[2];
      const d = dx * s.ahead[0] + dy * s.ahead[1] + dz * s.ahead[2];
      const w = Math.max(Math.abs(d), 1e-3);
      const nx = (dx * s.right[0] + dz * s.right[2]) * s.fx / w;
      const ny = (dx * s.up[0] + dy * s.up[1] + dz * s.up[2]) * s.fy / w;
      return [(nx * 0.5 + 0.5) * cssWidth, (0.5 - ny * 0.5) * cssHeight, d > NEAR];
    }

    // ---- Portraits ----

    /** How a mesh stands for its portrait: people with their weapon up, seen from their own height; buildings from above. */
    function poseOf(mesh, body, options) {
      const usual = body ? { yaw: 0.45, pitch: 0.12 } : { yaw: 0.7, pitch: 0.5 };
      const o = { clip: isPerson(mesh.id) ? 3 : 0, time: 0.3, zoom: 1, rise: 0, seed: 0.42, fit: 'whole', ...usual, ...options };
      if (o.frame !== undefined && mesh.clips.length) o.time = o.frame / mesh.clips[o.clip].fps;
      return o;
    }

    /** What has to fit into the picture: how tall it is, the middle of the view, and how far it reaches from there. */
    function boundsOf(parts, body, o) {
      const [mesh] = parts;
      const highest = Math.max(...parts.map(p => p.top)), widest = Math.max(...parts.map(p => p.flat));
      if (!body) return { tall: highest, middle: highest * (0.5 + o.rise), reach: Math.hypot(highest * 0.5, widest) * 0.98 / o.zoom };
      if (o.fit !== 'bust') return { tall: highest, middle: highest * (0.5 + o.rise), reach: highest * 0.62 / o.zoom };
      // Flags and aerials don't count: everybody stands as tall as the guard.
      const tall = isPerson(mesh.id) && pack.byName.guard ? pack.byName.guard.top : mesh.top;
      return { tall, middle: tall * (0.76 + o.rise), reach: tall * 0.31 / o.zoom };
    }

    /** Fills `portraitData` with the camera and the lamps. The model faces +X; the camera stands in front of it. */
    function setStudio({ tall, middle, reach }, pitch, size) {
      const lens = 0.42;
      const far = reach / Math.tan(lens / 2);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      ahead.set([-cp, -sp, 0]);
      right.set([0, 0, -1]);
      up.set([-sp, cp, 0]);
      for (let i = 0; i < 3; i++) eye[i] = -ahead[i] * far + (i === 1 ? middle : 0);
      const wide = 1 / Math.tan(lens / 2);
      const u = portraitData;
      u.fill(0);
      writeView(u, wide, wide, Math.max(0.05, far - reach * 4), far + reach * 6);
      u.set(eye, 32);
      u.set([0, 0, far, 0], 36);
      u.set([0.60, 0.62, 0.50, 0], 40);
      u.set([2.3, 2.05, 1.74, 0], 44);
      u.set([0.42, 0.50, 0.64, 0], 48);
      u.set([0.20, 0.15, 0.12, 0], 52);
      u.set(right, 60);
      u[63] = 2;
      u.set(up, 64);
      u.set([size, size], 68);
      u.set([0.3, 0, 1, 0], 72);
      // A cold edge from behind and a rusty one from the other side.
      u.set([-reach * 2.2, tall * 1.3, -reach * 2.4, reach * 9], 76);
      u.set([-reach * 1.6, tall * 0.5, reach * 2.8, reach * 9], 80);
      const push = 0.35 + reach * reach * 1.5;
      u.set([0.55 * push, 0.80 * push, 1.15 * push, 0], 124);
      u.set([1.30 * push, 0.50 * push, 0.20 * push, 0], 128);
    }

    /**
     * One mesh in studio light on nothing. Options, all optional: `clip`, `time` (seconds into the clip) or `frame`, `yaw` (0
     * faces the viewer), `pitch`, `zoom` (1 fits the mesh), `rise` (moves the view up, in heights of the mesh), `seed`, `fit`
     * ('bust' for head and shoulders), `alone` (true leaves off the part that turns).
     */
    function portrait(name, size = 256, options = {}) {
      const mesh = pack.byName[name];
      if (!mesh || gl.isContextLost()) return '';
      const body = isPerson(mesh.id) || isHorde(mesh.id);
      const o = poseOf(mesh, body, options);
      const top = pack.byName[TOPS[name]];
      const parts = top && !o.alone ? [mesh, top] : [mesh];
      const camera = [eye, right, up, ahead], keep = camera.map(v => v.slice());
      setStudio(boundsOf(parts, body, o), o.pitch, size);
      const S = Math.min(size * 2, 2048);
      const image = studio(parts, o, S);
      camera.forEach((v, i) => v.set(keep[i]));
      return toPng(image, S, size);
    }

    function studio(parts, o, S) {
      const color = gl.createRenderbuffer(), depth = gl.createRenderbuffer();
      const many = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, many);
      gl.bindRenderbuffer(gl.RENDERBUFFER, color);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, S, S);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, S, S);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      const plain = gl.createFramebuffer(), flat = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, plain);
      gl.bindRenderbuffer(gl.RENDERBUFFER, flat);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, S, S);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, flat);

      const frame = gl.createBuffer();
      gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, frame);
      gl.bufferData(gl.UNIFORM_BUFFER, portraitData, gl.STATIC_DRAW);
      bind('u_color', R.color, gl.TEXTURE_2D_ARRAY);
      bind('u_detail', R.detail, gl.TEXTURE_2D_ARRAY);
      bind('u_noise', R.noise);
      bind('u_town', R.town);
      bind('u_shadow', R.shadow);
      bind('u_anim', R.anim);
      plainState();
      gl.bindFramebuffer(gl.FRAMEBUFFER, many);
      gl.viewport(0, 0, S, S);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const from = new Float32Array(IN), out = new Float32Array(OUT);
      gl.bindVertexArray(R.single.vao);
      for (const mesh of parts) {
        from.set([0, 0, 0, o.yaw, 1, o.clip, o.time, 0, 0, o.seed]);
        put(out, 0, from, 0, mesh, false);
        out[11] *= 0.7;
        send(R.single.instances, out, OUT);
        drawBatch(mesh, 0, 0, 1, [R.programs.still, R.programs.moving]);
      }
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, plain);
      gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, plain);
      const pixels = new Uint8ClampedArray(S * S * 4);
      gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(pixels.buffer));
      for (const f of [many, plain]) gl.deleteFramebuffer(f);
      for (const b of [color, depth, flat]) gl.deleteRenderbuffer(b);
      gl.deleteBuffer(frame);
      return pixels;
    }

    /** Turns the picture the right way up, undoes the darkened edges and shrinks it for smoothness. */
    function toPng(pixels, S, size) {
      const row = S * 4;
      const image = new ImageData(S, S);
      for (let y = 0; y < S; y++) image.data.set(pixels.subarray((S - 1 - y) * row, (S - y) * row), y * row);
      const d = image.data;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (a === 0 || a === 255) continue;
        for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, d[i + k] * 255 / a);
      }
      const big = document.createElement('canvas');
      big.width = big.height = S;
      big.getContext('2d').putImageData(image, 0, 0);
      const small = document.createElement('canvas');
      small.width = small.height = size;
      const c = small.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(big, 0, 0, size, size);
      return small.toDataURL('image/png');
    }

    /** `ms` between frames, `cpu` and `gpu` milliseconds per frame (gpu is 0 where the browser won't tell). */
    const stats = () => ({
      ms: speed.frame, cpu: speed.cpu, gpu: speed.gpu, scale: speed.scale, width: R ? R.size[0] : 0, height: R ? R.size[1] : 0,
      drawCalls: speed.calls, triangles: Math.round(speed.triangles), instances: seenCount, stains: markCount, hdr: !!R && !R.eightBit,
    });

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); R = null; });
    canvas.addEventListener('webglcontextrestored', build);

    for (const mesh of Object.values(pack.byName)) {
      mesh.snow = snowOn(mesh.id);
    }
    build();
    return { resize, setGround, setLight, addStains, clearStains, draw, pick, project, portrait, stats, loaded: pack.byId.flatMap((mesh, id) => mesh ? [id] : []) };
  };
})();
