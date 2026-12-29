// A small WebGL2 viewer for contact sheets. Runs inside the page opened by sheet.mjs; it is not part of the game.
const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 col; layout(location=3) in vec2 mat;
uniform mat4 view, light; uniform vec4 place; uniform float turn; uniform bool shadow;
out vec3 P, N, O, ON; out vec4 C; flat out int L; out vec4 S;
vec3 spin(vec3 v) { float c = cos(turn), s = sin(turn); return vec3(v.x*c - v.z*s, v.y, v.x*s + v.z*c); }
void main() {
  O = pos; ON = nor; N = spin(nor); P = spin(pos) * place.w + place.xyz; C = col; L = int(mat.x * 255.0 + 0.5);
  S = light * vec4(P + normalize(N) * 0.02, 1);
  gl_Position = (shadow ? light : view) * vec4(P, 1);
}`
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 P, N, O, ON; in vec4 C; flat in int L; in vec4 S;
uniform sampler2DArray colour, detail; uniform sampler2DShadow depth; uniform vec3 eye, sun; uniform float night, tiles; uniform bool shadow;
out vec4 result;
vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  if (shadow) { result = vec4(1); return; }
  vec3 a = abs(normalize(ON)); vec3 n = normalize(N); vec2 uv; vec3 t, b;
  if (a.y > a.x && a.y > a.z) { uv = O.xz * vec2(1, -1); t = vec3(1,0,0); b = vec3(0,0,-1); }
  else if (a.x > a.z) { uv = vec2(-O.z * sign(ON.x), O.y); t = vec3(0,0,-sign(ON.x)); b = vec3(0,1,0); }
  else { uv = vec2(O.x * sign(ON.z), O.y); t = vec3(sign(ON.z),0,0); b = vec3(0,1,0); }
  vec4 tex = texture(colour, vec3(uv * tiles, L)); vec3 det = texture(detail, vec3(uv * tiles, L)).xyz;
  n = normalize(n + (t * (det.x*2.0-1.0) + b * (det.y*2.0-1.0)) * 0.8);
  vec3 base = linear(tex.rgb) * linear(C.rgb);
  float lit = 0.0; vec3 s = S.xyz / S.w * 0.5 + 0.5;
  for (int i = 0; i < 9; i++) lit += texture(depth, vec3(s.xy + (vec2(i % 3, i / 3) - 1.0) / 2048.0, s.z - 0.0012)) / 9.0;
  vec3 v = normalize(eye - P), h = normalize(v + sun); float rough = det.z;
  float spec = pow(max(dot(n, h), 0.0), mix(90.0, 6.0, rough)) * (1.0 - rough) * 0.9;
  vec3 day = vec3(3.0, 2.75, 2.4) * max(dot(n, sun), 0.0) * lit + mix(vec3(0.30,0.28,0.28), vec3(0.62,0.72,0.88), n.y * 0.5 + 0.5);
  vec3 dark = vec3(0.10,0.14,0.24) * (max(dot(n, sun), 0.0) * lit * 2.0 + 0.55);
  vec3 c = base * mix(day, dark, night) + spec * lit * mix(1.0, 0.1, night);
  c += base * C.a * mix(0.6, 5.0, night);
  c = c * 0.82; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  result = vec4(pow(c, vec3(1.0 / 2.2)), 1);
}`

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const minus = (a, b) => a.map((v, i) => v - b[i])
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => a.map((v) => v / Math.hypot(...a))
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const times = (a, b) => Float32Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0))

function lookAt(eye, at) {
  const z = unit(minus(eye, at))
  const x = unit(cross([0, 1, 0], z))
  const y = cross(z, x)
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]
}
const perspective = (fov, aspect, n, f) => {
  const k = 1 / Math.tan(fov / 2)
  return [k / aspect, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]
}
const ortho = (r, n, f) => [1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]

function program(gl) {
  const p = gl.createProgram()
  for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  return p
}

async function textureArray(gl, images) {
  const t = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, t)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, images.length)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  for (let i = 0; i < images.length; i++) {
    const bitmap = await createImageBitmap(new Blob([bytes(images[i])], { type: 'image/webp' }), { imageOrientation: 'flipY' })
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
  }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
  const more = gl.getExtension('EXT_texture_filter_anisotropic')
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  if (more) gl.texParameterf(gl.TEXTURE_2D_ARRAY, more.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  return t
}

/** One frame of an animated mesh, written over the 24-byte vertices. */
function posed(pack, bin, name, clip, time) {
  const m = pack.meshes[name]
  const v = bin.slice(pack.vertices.offset + m.base * 24, pack.vertices.offset + (m.base + m.verts) * 24)
  if (!m.anim) return v
  const c = m.anim.clips[clip]
  const at = clip === 4 ? Math.min(c.frames - 1, time * c.fps) : (time * c.fps) % c.frames
  const f0 = Math.floor(at)
  const f1 = clip === 4 ? Math.min(c.frames - 1, f0 + 1) : (f0 + 1) % c.frames
  const read = new DataView(bin.buffer, m.anim.offset)
  const put = new DataView(v.buffer)
  for (let i = 0; i < m.verts; i++) {
    const [a, b] = [f0, f1].map((f) => ((c.first + f) * m.verts + i) * 8)
    for (let k = 0; k < 3; k++) {
      const q = read.getInt16(a + k * 2, true) * (1 - (at - f0)) + read.getInt16(b + k * 2, true) * (at - f0)
      put.setFloat32(i * 24 + k * 4, (q / 32767) * m.anim.scale[k] + m.anim.bias[k], true)
    }
    let [x, y] = [read.getInt8(a + 7) / 127, read.getInt8(a + 6) / 127]
    const z = 1 - Math.abs(x) - Math.abs(y)
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]
    unit([x, y, z]).forEach((n, k) => put.setInt8(i * 24 + 12 + k, Math.round(n * 127)))
  }
  return v
}

function upload(gl, pack, vertices, indices) {
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  const attribute = (i, size, type, norm, at) => {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, size, type, norm, 24, at)
  }
  attribute(0, 3, gl.FLOAT, false, 0)
  attribute(1, 3, gl.BYTE, true, 12)
  attribute(2, 4, gl.UNSIGNED_BYTE, true, 16)
  attribute(3, 2, gl.UNSIGNED_BYTE, true, 20)
  return { vao, count: indices.length }
}

function ground(size) {
  const v = new DataView(new ArrayBuffer(96))
  ;[[-size, size], [size, size], [size, -size], [-size, -size]].forEach(([x, z], i) => {
    v.setFloat32(i * 24, x, true)
    v.setFloat32(i * 24 + 8, z, true)
    v.setInt8(i * 24 + 13, 127)
    ;[215, 212, 208, 0].forEach((c, k) => v.setUint8(i * 24 + 16 + k, c))
    v.setUint8(i * 24 + 20, 2)
  })
  return { vertices: new Uint8Array(v.buffer), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) }
}

/** scene: { width, height, night, camera: { at, distance, yaw, pitch, fov }, things: [{ name, x, z, y, yaw, scale, clip, time, lod }] } */
window.drawSheet = async ({ pack, bin, colours, details, scene }) => {
  const raw = bytes(bin)
  const canvas = Object.assign(document.createElement('canvas'), { width: scene.width, height: scene.height })
  document.body.append(canvas)
  const gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true })
  const p = program(gl)
  gl.useProgram(p)
  const at = (name) => gl.getUniformLocation(p, name)
  gl.activeTexture(gl.TEXTURE0)
  await textureArray(gl, colours)
  gl.activeTexture(gl.TEXTURE1)
  await textureArray(gl, details)

  const all = new Uint32Array(raw.buffer, pack.indices.offset, pack.indices.count)
  const models = scene.things.map((t) => {
    const m = pack.meshes[t.name]
    const range = t.lod ? m.lod[t.lod - 1] : m
    const idx = all.slice(range.first, range.first + range.count).map((i) => i - m.base)
    return { ...upload(gl, pack, posed(pack, raw, t.name, t.clip ?? 0, t.time ?? 0), idx), t }
  })
  const floor = ground(60)
  models.push({ ...upload(gl, pack, floor.vertices, floor.indices), t: { x: 0, z: 0 } })

  const cam = scene.camera
  const away = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)]
  const eye = cam.at.map((v, i) => v + away[i] * cam.distance)
  const view = times(perspective(cam.fov ?? 0.5, scene.width / scene.height, 0.2, 200), lookAt(eye, cam.at))
  const sun = unit([-0.55, 0.75, 0.45])
  const reach = scene.reach ?? 14
  const light = times(ortho(reach, 1, 90), lookAt(cam.at.map((v, i) => v + sun[i] * 40), cam.at))

  const map = gl.createTexture()
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D, map)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR)
  const target = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, target)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0)

  gl.uniformMatrix4fv(at('view'), false, view)
  gl.uniformMatrix4fv(at('light'), false, light)
  gl.uniform3fv(at('eye'), eye)
  gl.uniform3fv(at('sun'), sun)
  gl.uniform1f(at('night'), scene.night ?? 0)
  gl.uniform1i(at('colour'), 0)
  gl.uniform1i(at('detail'), 1)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  const pass = (shadow, buffer, w, h) => {
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, shadow ? null : map)
    gl.uniform1i(at('depth'), 2)
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    gl.viewport(0, 0, w, h)
    gl.clearColor(0.05, 0.06, 0.08, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform1i(at('shadow'), shadow ? 1 : 0)
    for (const m of models) {
      gl.uniform4f(at('place'), m.t.x, m.t.y ?? 0, m.t.z, m.t.scale ?? 1)
      gl.uniform1f(at('turn'), m.t.yaw ?? 0)
      gl.uniform1f(at('tiles'), m.t.tiles ?? 1)
      gl.bindVertexArray(m.vao)
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0)
    }
  }
  pass(true, target, 2048, 2048)
  pass(false, null, scene.width, scene.height)
  return { error: gl.getError(), image: canvas.toDataURL('image/png').split(',')[1] }
}
