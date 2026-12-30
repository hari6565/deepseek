import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname } from 'node:path'

// Reads a screenshot from disk: its pixel size (to turn the model's 0..1000 boxes into grid rows)
// and a data: URL to send to the vision model.

export interface Screenshot { width: number, height: number, dataUrl: string }

const MIME: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' }
const MAX_BYTES = 8 * 1024 * 1024

/** Pixel size from the file header. PNG, GIF, JPEG and WebP (lossy, lossless, extended). */
export function imageSize(b: Buffer): { width: number, height: number } | undefined {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
  if (b.length > 10 && b.toString('ascii', 0, 3) === 'GIF') return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) }
  if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = b.toString('ascii', 12, 16)
    if (chunk === 'VP8X') return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 }
    if (chunk === 'VP8L') {
      const bits = b.readUInt32LE(21)
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
    }
    if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue }
      const marker = b[i + 1]
      // Start-of-frame markers carry the size; C4/C8/CC are tables, not frames.
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) }
      }
      if (marker === 0xff) { i++; continue }
      i += 2 + b.readUInt16BE(i + 2)
    }
  }
  return undefined
}

export function loadScreenshot(path: string): Screenshot {
  if (!existsSync(path)) throw new Error(`screenshot_to_ui: no such image file: ${path}`)
  const mime = MIME[extname(path).toLowerCase()]
  if (!mime) throw new Error(`screenshot_to_ui: "${path}" is not a supported image (use png, jpg, webp or gif).`)
  if (statSync(path).size > MAX_BYTES) throw new Error(`screenshot_to_ui: "${path}" is larger than 8 MB; save a smaller screenshot.`)
  const bytes = readFileSync(path)
  const size = imageSize(bytes)
  if (!size || !size.width || !size.height) throw new Error(`screenshot_to_ui: could not read the size of "${path}" (is the file really an image?).`)
  return { ...size, dataUrl: `data:${mime};base64,${bytes.toString('base64')}` }
}
