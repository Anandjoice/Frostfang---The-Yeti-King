// Makes chosen meshes of a GLB visible from both sides by adding a reversed-winding copy of every triangle.
// Why: the Decentraland Explorer culls back faces on every scene GLB, whatever the material's doubleSided says,
// so a flat effect (the hero's fire shield, the fire on the weapon) vanished when seen from behind.
// The copy reuses the same vertices (so skinning and animation are unchanged); only the index list grows.
//
// Usage: node sound-design/double-side-glb.js <in.glb> <out.glb> <meshName> [meshName...]
// Used 2026-11-30: DCL_Player_FireBlade.glb, meshes FX_Shield + FX_Fire (backup of the input in
// sound-design/model-originals/DCL_Player_FireBlade.before-doublesided.glb).
const fs = require('fs')

const [, , inPath, outPath, ...meshNames] = process.argv
if (!inPath || !outPath || meshNames.length === 0) {
  console.error('usage: node double-side-glb.js <in.glb> <out.glb> <meshName> [meshName...]')
  process.exit(1)
}
const glb = fs.readFileSync(inPath)
if (glb.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB')
const jsonLen = glb.readUInt32LE(12)
const json = JSON.parse(glb.slice(20, 20 + jsonLen).toString('utf8'))
const binLen = glb.readUInt32LE(20 + jsonLen)
let bin = glb.slice(28 + jsonLen, 28 + jsonLen + binLen)

const SIZE = { 5121: 1, 5123: 2, 5125: 4 }
function readIndices(acc) {
  const bv = json.bufferViews[acc.bufferView]
  const size = SIZE[acc.componentType]
  const start = (bv.byteOffset || 0) + (acc.byteOffset || 0)
  const out = new Array(acc.count)
  for (let i = 0; i < acc.count; i++) {
    const o = start + i * size
    out[i] = size === 1 ? bin.readUInt8(o) : size === 2 ? bin.readUInt16LE(o) : bin.readUInt32LE(o)
  }
  return out
}

const done = new Map() // old accessor index -> new accessor index (primitives can share one)
let added = 0
for (const name of meshNames) {
  const mesh = json.meshes.find((m) => m.name === name)
  if (!mesh) throw new Error('mesh not found: ' + name)
  for (const prim of mesh.primitives) {
    if ((prim.mode ?? 4) !== 4) throw new Error(name + ': only triangle lists are supported')
    if (done.has(prim.indices)) {
      prim.indices = done.get(prim.indices)
      continue
    }
    const acc = json.accessors[prim.indices]
    const idx = readIndices(acc)
    const both = idx.slice()
    for (let t = 0; t < idx.length; t += 3) both.push(idx[t], idx[t + 2], idx[t + 1]) // reversed winding
    const big = Math.max(...both) > 65535
    const size = big ? 4 : 2
    const data = Buffer.alloc(both.length * size)
    both.forEach((v, i) => (big ? data.writeUInt32LE(v, i * size) : data.writeUInt16LE(v, i * size)))
    const pad = (4 - (bin.length % 4)) % 4
    const offset = bin.length + pad
    bin = Buffer.concat([bin, Buffer.alloc(pad), data])
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length, target: 34963 })
    const newAcc = { bufferView: json.bufferViews.length - 1, componentType: big ? 5125 : 5123, count: both.length, type: 'SCALAR' }
    if (acc.min) newAcc.min = acc.min
    if (acc.max) newAcc.max = acc.max
    json.accessors.push(newAcc)
    const ni = json.accessors.length - 1
    done.set(prim.indices, ni)
    prim.indices = ni
    added += idx.length / 3
  }
}
const binPad = (4 - (bin.length % 4)) % 4
bin = Buffer.concat([bin, Buffer.alloc(binPad)])
json.buffers[0].byteLength = bin.length
let jsonBuf = Buffer.from(JSON.stringify(json), 'utf8')
jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc((4 - (jsonBuf.length % 4)) % 4, 0x20)])
const header = Buffer.alloc(12)
header.writeUInt32LE(0x46546c67, 0)
header.writeUInt32LE(2, 4)
header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8)
const jh = Buffer.alloc(8)
jh.writeUInt32LE(jsonBuf.length, 0)
jh.writeUInt32LE(0x4e4f534a, 4)
const bh = Buffer.alloc(8)
bh.writeUInt32LE(bin.length, 0)
bh.writeUInt32LE(0x004e4942, 4)
fs.writeFileSync(outPath, Buffer.concat([header, jh, jsonBuf, bh, bin]))
console.log(`added ${added} back-face triangles to ${meshNames.join(', ')} -> ${outPath}`)
