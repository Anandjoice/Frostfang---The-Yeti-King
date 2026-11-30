// Builds assets/Models/BlobShadow/blob_shadow.glb: a 1 x 1 m flat square lying on the ground (facing UP),
// textured with a soft black circle that fades out at the edge (alpha blend). Used as the "blob shadow" under
// the hero, the Yeti and Squeak (src/game/shadows.ts). Real shadows in Decentraland only come from spot lights
// (max 3, gone past ~20 m), so a soft disc is the reliable way to ground the characters.
// Usage: node sound-design/make-blob-shadow.js
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

// ---------- texture: 128 x 128 RGBA PNG, black, alpha = soft radial falloff ----------
const N = 128
const MAX_ALPHA = 0.6
const raw = Buffer.alloc((N * 4 + 1) * N)
for (let y = 0; y < N; y++) {
  raw[y * (N * 4 + 1)] = 0 // filter: none
  for (let x = 0; x < N; x++) {
    const dx = (x + 0.5) / N - 0.5
    const dy = (y + 0.5) / N - 0.5
    const r = Math.sqrt(dx * dx + dy * dy) / 0.5 // 0 centre .. 1 edge
    const k = Math.max(0, Math.min(1, (1 - r) / 0.55)) // solid core, soft outer 55%
    const a = Math.round(255 * MAX_ALPHA * k * k * (3 - 2 * k))
    const o = y * (N * 4 + 1) + 1 + x * 4
    raw[o] = 0
    raw[o + 1] = 0
    raw[o + 2] = 0
    raw[o + 3] = a
  }
}
const CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return (buf) => {
    let c = 0xffffffff
    for (const b of buf) c = t[(c ^ b) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
})()
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(CRC(td))
  return Buffer.concat([len, td, crc])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(N, 0)
ihdr.writeUInt32BE(N, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 6 // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0))
])

// ---------- geometry: quad in the XZ plane, triangles wound so the face points UP (+Y) ----------
const pos = new Float32Array([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5])
const nrm = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0])
const uv = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1])
const idx = new Uint16Array([0, 2, 1, 0, 3, 2])
const parts = [Buffer.from(pos.buffer), Buffer.from(nrm.buffer), Buffer.from(uv.buffer), Buffer.from(idx.buffer), png]
const views = []
let bin = Buffer.alloc(0)
for (const p of parts) {
  const pad = (4 - (bin.length % 4)) % 4
  bin = Buffer.concat([bin, Buffer.alloc(pad)])
  views.push({ buffer: 0, byteOffset: bin.length, byteLength: p.length })
  bin = Buffer.concat([bin, p])
}
bin = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)])
views[0].target = views[1].target = views[2].target = 34962
views[3].target = 34963
const gltf = {
  asset: { version: '2.0', generator: 'FROSTFANG make-blob-shadow.js' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: 'BlobShadow', mesh: 0 }],
  meshes: [{ name: 'BlobShadow', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
  materials: [
    {
      name: 'BlobShadow_Mat',
      alphaMode: 'BLEND',
      pbrMetallicRoughness: { baseColorTexture: { index: 0 }, baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 }
    }
  ],
  textures: [{ source: 0, sampler: 0 }],
  samplers: [{ magFilter: 9729, minFilter: 9729, wrapS: 33071, wrapT: 33071 }],
  images: [{ bufferView: 4, mimeType: 'image/png' }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3', min: [-0.5, 0, -0.5], max: [0.5, 0, 0.5] },
    { bufferView: 1, componentType: 5126, count: 4, type: 'VEC3' },
    { bufferView: 2, componentType: 5126, count: 4, type: 'VEC2' },
    { bufferView: 3, componentType: 5123, count: 6, type: 'SCALAR' }
  ],
  bufferViews: views,
  buffers: [{ byteLength: bin.length }]
}
let json = Buffer.from(JSON.stringify(gltf), 'utf8')
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)])
const header = Buffer.alloc(12)
header.writeUInt32LE(0x46546c67, 0)
header.writeUInt32LE(2, 4)
header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8)
const jh = Buffer.alloc(8)
jh.writeUInt32LE(json.length, 0)
jh.writeUInt32LE(0x4e4f534a, 4)
const bh = Buffer.alloc(8)
bh.writeUInt32LE(bin.length, 0)
bh.writeUInt32LE(0x004e4942, 4)
const out = path.join(__dirname, '..', 'assets', 'Models', 'BlobShadow', 'blob_shadow.glb')
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, Buffer.concat([header, jh, json, bh, bin]))
console.log('wrote', out, Buffer.concat([header, jh, json, bh, bin]).length, 'bytes')
