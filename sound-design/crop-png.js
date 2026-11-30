// Crops a rectangle out of an 8-bit RGBA, non-interlaced PNG and writes it as a new PNG (no dependencies).
// Usage: node sound-design/crop-png.js <in.png> <out.png> <x> <y> <width> <height>
//    or: node sound-design/crop-png.js <in.png> <out.png> auto [zoom] [grey]
//        (tight square around the visible pixels, round mask; zoom 0.9 keeps the middle 90%; grey = dimmed)
// Used 2026-11-30 to cut the fireball out of assets/Images/Fireball.png for the phone's F-button icon and the
// How To Play row on phones: node sound-design/crop-png.js assets/Images/Fireball.png
//   assets/Images/ui/howto/icon_fireball.png 296 52 226 204
const fs = require('fs')
const zlib = require('zlib')

const [, , inPath, outPath, ...nums] = process.argv
const [cx, cy, cw, ch] = nums.map(Number)
const png = fs.readFileSync(inPath)
let pos = 8
let width = 0
let height = 0
const idat = []
while (pos < png.length) {
  const len = png.readUInt32BE(pos)
  const type = png.toString('ascii', pos + 4, pos + 8)
  const data = png.slice(pos + 8, pos + 8 + len)
  if (type === 'IHDR') {
    width = data.readUInt32BE(0)
    height = data.readUInt32BE(4)
    if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) throw new Error('only 8-bit RGBA non-interlaced PNGs')
  } else if (type === 'IDAT') idat.push(data)
  pos += 12 + len
}
const raw = zlib.inflateSync(Buffer.concat(idat))
const bpp = 4
const stride = width * bpp
const img = Buffer.alloc(stride * height)
for (let y = 0; y < height; y++) {
  const f = raw[y * (stride + 1)]
  const src = y * (stride + 1) + 1
  for (let x = 0; x < stride; x++) {
    const a = x >= bpp ? img[y * stride + x - bpp] : 0
    const b = y > 0 ? img[(y - 1) * stride + x] : 0
    const c = x >= bpp && y > 0 ? img[(y - 1) * stride + x - bpp] : 0
    let v = raw[src + x]
    if (f === 1) v += a
    else if (f === 2) v += b
    else if (f === 3) v += (a + b) >> 1
    else if (f === 4) {
      const pp = a + b - c
      const pa = Math.abs(pp - a)
      const pb = Math.abs(pp - b)
      const pc = Math.abs(pp - c)
      v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
    }
    img[y * stride + x] = v & 255
  }
}
// "auto" instead of numbers: crop to the visible pixels (alpha > 24), made square around their centre
// (transparent padding where the square runs past the image) - so a round button icon fills its button.
let [ax, ay, aw, ah] = [cx, cy, cw, ch]
if (nums[0] === 'auto') {
  let x0 = width
  let y0 = height
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (img[(y * width + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  const side = Math.max(x1 - x0 + 1, y1 - y0 + 1)
  ax = Math.round((x0 + x1 + 1) / 2 - side / 2)
  ay = Math.round((y0 + y1 + 1) / 2 - side / 2)
  aw = ah = side
  console.log(`visible box ${x0},${y0} - ${x1},${y1} -> square ${side}`)
  // optional zoom (e.g. 0.9): keep only the middle 90% - trims the outer ring so the artwork fills the button
  const zoom = Number(nums[1] || 1)
  if (zoom > 0 && zoom < 1) {
    const s2 = Math.round(side * zoom)
    ax += Math.round((side - s2) / 2)
    ay += Math.round((side - s2) / 2)
    aw = ah = s2
  }
}
const out = Buffer.alloc((aw * 4 + 1) * ah) // zero = transparent
for (let y = 0; y < ah; y++) {
  out[y * (aw * 4 + 1)] = 0
  for (let x = 0; x < aw; x++) {
    const sx = ax + x
    const sy = ay + y
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue
    img.copy(out, y * (aw * 4 + 1) + 1 + x * 4, (sy * width + sx) * 4, (sy * width + sx) * 4 + 4)
  }
}
// auto mode: round mask (1 px soft edge) so a zoomed icon stays a clean circle; "grey" = dimmed greyscale copy
if (nums[0] === 'auto') {
  const grey = nums.includes('grey')
  const r = aw / 2
  for (let y = 0; y < ah; y++)
    for (let x = 0; x < aw; x++) {
      const o = y * (aw * 4 + 1) + 1 + x * 4
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r)
      out[o + 3] = Math.round(out[o + 3] * Math.max(0, Math.min(1, r - d)))
      if (grey) {
        const l = Math.round((0.3 * out[o] + 0.59 * out[o + 1] + 0.11 * out[o + 2]) * 0.55)
        out[o] = out[o + 1] = out[o + 2] = l
      }
    }
}
const [cwOut, chOut] = [aw, ah]
const T = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = T[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const l = Buffer.alloc(4)
  l.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([l, td, c])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(cwOut, 0)
ihdr.writeUInt32BE(chOut, 4)
ihdr[8] = 8
ihdr[9] = 6
fs.writeFileSync(
  outPath,
  Buffer.concat([png.slice(0, 8), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(out)), chunk('IEND', Buffer.alloc(0))])
)
console.log(`cropped ${cwOut}x${chOut} at ${ax},${ay} from ${width}x${height} -> ${outPath}`)
