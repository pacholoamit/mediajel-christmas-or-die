// Writes small .glb files for the tests: the other half of tools/lib/glb.mjs.
const CODES = new Map([[Uint8Array, 5121], [Uint16Array, 5123], [Uint32Array, 5125], [Float32Array, 5126]])
const padded = (data, fill) => Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4, fill)])
const chunk = (type, data) => {
  const head = Buffer.alloc(8)
  head.writeUInt32LE(data.length, 0)
  head.write(type, 4, 'latin1')
  return Buffer.concat([head, data])
}

export class GlbWriter {
  constructor() {
    this.data = []
    this.size = 0
    this.json = { asset: { version: '2.0' }, accessors: [], bufferViews: [], nodes: [], meshes: [], materials: [], skins: [], animations: [] }
  }

  /** Bytes as they are, answered as the number of their view. */
  view(bytes, more = {}) {
    const data = padded(bytes, 0)
    this.data.push(data)
    this.size += data.length
    return this.json.bufferViews.push({ buffer: 0, byteOffset: this.size - data.length, byteLength: bytes.length, ...more }) - 1
  }

  /** Rows of numbers, answered as the number of their accessor. */
  store(rows, type, Kind = Float32Array, more = {}) {
    const bufferView = this.view(Buffer.from(Kind.from(rows.flat()).buffer))
    return this.json.accessors.push({ bufferView, componentType: CODES.get(Kind), count: rows.length, type, ...more }) - 1
  }

  material(name) {
    const at = this.json.materials.findIndex((m) => m.name === name)
    return at < 0 ? this.json.materials.push({ name }) - 1 : at
  }

  bytes() {
    const body = Buffer.concat([chunk('JSON', padded(Buffer.from(JSON.stringify({ ...this.json, buffers: [{ byteLength: this.size }] })), ' ')), chunk('BIN\0', Buffer.concat(this.data))])
    const head = Buffer.alloc(12)
    head.write('glTF', 0, 'latin1')
    head.writeUInt32LE(2, 4)
    head.writeUInt32LE(12 + body.length, 8)
    return Buffer.concat([head, body])
  }
}
