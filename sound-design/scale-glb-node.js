// Multiplies one node's animated scale (every animation) and its rest scale by a factor.
// Used to make the FireBlade hero's built-in fire shield 2x bigger (node FX_Shield; its 16 flame
// children follow). Usage: node sound-design/scale-glb-node.js <in.glb> <out.glb> <nodeName> <factor>
// Each of that node's scale tracks gets its OWN scaled copy of the keyframe data (appended to the
// binary buffer), because the exporter shares identical key data between nodes (e.g. hair / fire).
const fs = require('fs')
const [inFile, outFile, nodeName, factorStr] = process.argv.slice(2)
const factor = parseFloat(factorStr)
const src = fs.readFileSync(inFile)
const jsonLen = src.readUInt32LE(12)
const j = JSON.parse(src.slice(20, 20 + jsonLen).toString())
const binLen = src.readUInt32LE(20 + jsonLen)
let bin = Buffer.from(src.slice(20 + jsonLen + 8, 20 + jsonLen + 8 + binLen))
const node = j.nodes.findIndex((n) => n.name === nodeName)
if (node < 0) throw new Error('node not found: ' + nodeName)

// samplers used by more than one channel would make a copy affect others too: refuse those
for (const an of j.animations || []) {
  const uses = {}
  for (const ch of an.channels) uses[ch.sampler] = (uses[ch.sampler] || 0) + 1
  for (const ch of an.channels)
    if (ch.target.node === node && ch.target.path === 'scale' && uses[ch.sampler] > 1) throw new Error('shared sampler in ' + an.name)
}

const extra = []
let extraLen = bin.length
let tracks = 0
for (const an of j.animations || [])
  for (const ch of an.channels) {
    if (ch.target.node !== node || ch.target.path !== 'scale') continue
    const s = an.samplers[ch.sampler]
    const a = j.accessors[s.output]
    if (a.componentType !== 5126 || a.type !== 'VEC3') throw new Error('unexpected accessor format')
    const bv = j.bufferViews[a.bufferView]
    const stride = bv.byteStride || 12
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0)
    const data = Buffer.alloc(a.count * 12)
    for (let k = 0; k < a.count; k++) for (let c = 0; c < 3; c++) data.writeFloatLE(bin.readFloatLE(off + k * stride + c * 4) * factor, k * 12 + c * 4)
    const pad = (4 - (extraLen % 4)) % 4
    if (pad) {
      extra.push(Buffer.alloc(pad))
      extraLen += pad
    }
    j.bufferViews.push({ buffer: 0, byteOffset: extraLen, byteLength: data.length })
    extra.push(data)
    extraLen += data.length
    const copy = { bufferView: j.bufferViews.length - 1, componentType: 5126, count: a.count, type: 'VEC3' }
    if (a.min) copy.min = a.min.map((v) => v * factor)
    if (a.max) copy.max = a.max.map((v) => v * factor)
    j.accessors.push(copy)
    s.output = j.accessors.length - 1
    tracks++
  }
bin = Buffer.concat([bin, ...extra])
const binPad = (4 - (bin.length % 4)) % 4
bin = Buffer.concat([bin, Buffer.alloc(binPad)])
j.buffers[0].byteLength = bin.length
const n = j.nodes[node]
n.scale = (n.scale || [1, 1, 1]).map((v) => v * factor)

let json = Buffer.from(JSON.stringify(j))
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
fs.writeFileSync(outFile, Buffer.concat([header, jh, json, bh, bin]))
console.log(`${nodeName}: ${tracks} scale tracks copied and scaled x${factor}; rest scale ${n.scale.map((v) => v.toFixed(2)).join(',')}`)
