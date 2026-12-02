/**
 * 零依赖 QR 矩阵编码与 SVG 生成器（byte 模式，版本 1-10 自动选择，ECC M/L 降级）
 *
 * 与 `public/scripts/remote-server.mjs` 保持相同 ISO 18004 Reed-Solomon 与掩码评分实现，
 * 供桌面端内置遥控服务直接生成内联 SVG Data URI 及 /qr.svg 响应。
 */

const QR_TOTAL_CODEWORDS = [-1, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346]
const QR_EC_PER_BLOCK: Record<"L" | "M", number[]> = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
}
const QR_NUM_BLOCKS: Record<"L" | "M", number[]> = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
}
const QR_ALIGNMENT_POS: number[][] = [
  [-1],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
]

const GF_EXP = new Array<number>(512)
const GF_LOG = new Array<number>(256)
;(function initGf() {
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
})()

function gfMul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGenerator(deg: number): number[] {
  let poly = [1]
  for (let i = 0; i < deg; i++) {
    const next = new Array<number>(poly.length + 1).fill(0)
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gfMul(poly[j], GF_EXP[i])
      next[j + 1] ^= poly[j]
    }
    poly = next
  }
  return poly.reverse()
}

/** 计算 Reed-Solomon 纠错码字余数 */
export function rsRemainder(data: number[], deg: number): number[] {
  const divisor = rsGenerator(deg)
  const buf = new Array<number>(data.length + deg).fill(0)
  for (let i = 0; i < data.length; i++) buf[i] = data[i]
  for (let i = 0; i < data.length; i++) {
    const factor = buf[i]
    if (factor === 0) continue
    for (let j = 1; j < divisor.length; j++) buf[i + j] ^= gfMul(divisor[j], factor)
  }
  return buf.slice(data.length)
}

function qrEncodeSegments(dataBytes: number[], version: number, ecl: "L" | "M"): number[] {
  const bits: number[] = []
  const pushBits = (val: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }
  pushBits(0b0100, 4)
  pushBits(dataBytes.length, version >= 10 ? 16 : 8)
  for (const b of dataBytes) pushBits(b, 8)
  const totalDataCodewords = QR_TOTAL_CODEWORDS[version] - QR_EC_PER_BLOCK[ecl][version] * QR_NUM_BLOCKS[ecl][version]
  const capacityBits = totalDataCodewords * 8
  for (let i = 0; i < 4 && bits.length < capacityBits; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)
  const codewords: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]
    codewords.push(b)
  }
  for (let pad = 0xec; codewords.length < totalDataCodewords; pad ^= 0xec ^ 0x11) codewords.push(pad)

  const numBlocks = QR_NUM_BLOCKS[ecl][version]
  const shortLen = Math.floor(codewords.length / numBlocks)
  const blocks: { data: number[]; ec: number[] }[] = []
  for (let i = 0; i < numBlocks; i++) {
    const len = shortLen + (i < codewords.length % numBlocks ? 1 : 0)
    const off = blocks.reduce((acc, blk) => acc + blk.data.length, 0)
    blocks.push({ data: codewords.slice(off, off + len), ec: [] })
  }
  const ecLen = QR_EC_PER_BLOCK[ecl][version]
  for (const blk of blocks) blk.ec = rsRemainder(blk.data, ecLen)
  const maxDataLen = Math.max(...blocks.map(b => b.data.length))
  const out: number[] = []
  for (let i = 0; i < maxDataLen; i++) for (const blk of blocks) if (i < blk.data.length) out.push(blk.data[i])
  for (let i = 0; i < ecLen; i++) for (const blk of blocks) out.push(blk.ec[i])
  return out
}

function qrFormatBits(ecl: "L" | "M", mask: number): number {
  const eclBits = ecl === "L" ? 1 : 0
  const data = (eclBits << 3) | mask
  let rem = data
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  return ((data << 10) | rem) ^ 0x5412
}

function qrBuildMatrix(finalCodewords: number[], version: number, ecl: "L" | "M", mask: number): boolean[][] {
  const size = 17 + 4 * version
  const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const isFunction = Array.from({ length: size }, () => new Array<boolean>(size).fill(false))
  const setFn = (x: number, y: number, dark: boolean) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return
    modules[y][x] = dark
    isFunction[y][x] = true
  }
  const drawFinder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy))
        setFn(cx + dx, cy + dy, dist !== 2 && dist !== 4)
      }
    }
  }
  drawFinder(3, 3)
  drawFinder(size - 4, 3)
  drawFinder(3, size - 4)
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0
    if (!isFunction[6][i]) setFn(i, 6, dark)
    if (!isFunction[i][6]) setFn(6, i, dark)
  }
  const pos = QR_ALIGNMENT_POS[version]
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue
      const cy = pos[i]
      const cx = pos[j]
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
        }
      }
    }
  }
  const fmt = qrFormatBits(ecl, mask)
  const bit = (i: number) => ((fmt >>> i) & 1) !== 0
  for (let i = 0; i <= 5; i++) setFn(8, i, bit(i))
  setFn(8, 7, bit(6))
  setFn(8, 8, bit(7))
  setFn(7, 8, bit(8))
  for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(i))
  for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(i))
  for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(i))
  setFn(8, size - 8, true)
  if (version >= 7) {
    let rem = version
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
    const vbits = (version << 12) | rem
    for (let i = 0; i < 18; i++) {
      const b = ((vbits >>> i) & 1) !== 0
      const a = size - 11 + (i % 3)
      const c = Math.floor(i / 3)
      setFn(a, c, b)
      setFn(c, a, b)
    }
  }
  let bi = 0
  const totalBits = finalCodewords.length * 8
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const upward = ((right + 1) & 2) === 0
        const y = upward ? size - 1 - vert : vert
        if (!isFunction[y][x]) {
          modules[y][x] = bi < totalBits && ((finalCodewords[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0
          bi++
        }
      }
    }
  }
  const maskApplies = (x: number, y: number): boolean => {
    switch (mask) {
      case 0: return (x + y) % 2 === 0
      case 1: return y % 2 === 0
      case 2: return x % 3 === 0
      case 3: return (x + y) % 3 === 0
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0
      case 5: return ((x * y) % 2) + ((x * y) % 3) === 0
      case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0
      default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isFunction[y][x] && maskApplies(x, y)) modules[y][x] = !modules[y][x]
    }
  }
  return modules
}

function qrPenalty(modules: boolean[][]): number {
  const size = modules.length
  let result = 0
  for (let y = 0; y < size; y++) {
    let run = 1
    for (let x = 1; x < size; x++) {
      if (modules[y][x] === modules[y][x - 1]) {
        run++
        if (run === 5) result += 3
        else if (run > 5) result += 1
      } else run = 1
    }
  }
  for (let x = 0; x < size; x++) {
    let run = 1
    for (let y = 1; y < size; y++) {
      if (modules[y][x] === modules[y - 1][x]) {
        run++
        if (run === 5) result += 3
        else if (run > 5) result += 1
      } else run = 1
    }
  }
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = modules[y][x]
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) result += 3
    }
  }
  let dark = 0
  for (const row of modules) for (const cell of row) if (cell) dark++
  const total = size * size
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 10
  return result + Math.max(0, k) * 10
}

/** 将 UTF-8 文本编码为 QR 布尔矩阵；超出 v10-L 容量时返回 null */
export function qrEncodeText(text: string): boolean[][] | null {
  const dataBytes = Array.from(new TextEncoder().encode(text))
  for (let version = 1; version <= 10; version++) {
    for (const ecl of ["M", "L"] as const) {
      const totalData = QR_TOTAL_CODEWORDS[version] - QR_EC_PER_BLOCK[ecl][version] * QR_NUM_BLOCKS[ecl][version]
      const overheadBits = 4 + (version >= 10 ? 16 : 8)
      const capacityBytes = Math.floor((totalData * 8 - overheadBits) / 8)
      if (dataBytes.length > capacityBytes) continue
      const codewords = qrEncodeSegments(dataBytes, version, ecl)
      let best: boolean[][] | null = null
      let bestPenalty = Infinity
      for (let mask = 0; mask < 8; mask++) {
        const modules = qrBuildMatrix(codewords, version, ecl, mask)
        const p = qrPenalty(modules)
        if (p < bestPenalty) {
          bestPenalty = p
          best = modules
        }
      }
      return best
    }
  }
  return null
}

/** 将 QR 矩阵渲染为带白底静区的高对比度 SVG 字符串 */
export function qrModulesToSvg(modules: boolean[][], scale = 4): string {
  const size = modules.length
  const quiet = 4
  const dim = (size + quiet * 2) * scale
  const pathParts: string[] = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[y][x]) {
        pathParts.push(`M${(x + quiet) * scale},${(y + quiet) * scale}h${scale}v${scale}h-${scale}z`)
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${pathParts.join("")}" fill="#000000"/></svg>`
}
