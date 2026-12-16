// Pulls plain text out of an uploaded resume. No extra dependency: PDF content
// streams are inflated with zlib, DOCX is a zip that holds word/document.xml,
// and plain runs are used as the last resort. Scanned PDFs hold no text, so the
// caller gets an empty string and must fall back to human review.

import { promises as fs } from 'node:fs'
import { inflateRawSync, inflateSync } from 'node:zlib'

const MAX_BYTES = 8 * 1024 * 1024

export async function extractResumeText(filePath: string): Promise<string> {
  let buffer: Buffer
  try {
    buffer = await fs.readFile(filePath)
  } catch {
    return ''
  }
  return extractResumeTextFromBuffer(buffer, filePath)
}

export function extractResumeTextFromBuffer(buffer: Buffer, fileName: string): string {
  if (buffer.length === 0 || buffer.length > MAX_BYTES) return ''

  const ext = fileName.split('.').pop()?.toLowerCase() ?? ''
  let text = ''
  if (ext === 'pdf') text = pdfText(buffer)
  else if (ext === 'docx') text = docxText(buffer)
  else if (ext === 'rtf') text = rtfText(buffer.toString('latin1'))
  else text = printableRuns(buffer.toString('latin1'))

  return tidy(text)
}

function tidy(input: string) {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/* ------------------------------------------------------------------ PDF ---- */

function pdfText(buffer: Buffer): string {
  const raw = buffer.toString('latin1')
  const chunks: string[] = []
  const streamRe = /stream\r?\n/g
  let match: RegExpExecArray | null

  while ((match = streamRe.exec(raw))) {
    const start = match.index + match[0].length
    const end = raw.indexOf('endstream', start)
    if (end < 0) break
    streamRe.lastIndex = end

    const data = buffer.subarray(start, end)
    let decoded: string | null = null
    try {
      decoded = inflateSync(data).toString('latin1')
    } catch {
      decoded = null
    }
    // Some writers leave the content stream uncompressed.
    if (!decoded) {
      const plain = data.toString('latin1')
      decoded = /(?:^|[\s\]>])(?:BT|Tj|TJ)(?:[\s[(<]|$)/.test(plain) ? plain : null
    }
    if (decoded) {
      const text = pdfContentText(decoded)
      if (text.trim()) chunks.push(text)
    }
  }

  if (chunks.length === 0) return pdfContentText(raw)
  return chunks.join('\n')
}

function pdfContentText(content: string): string {
  if (!/BT|Tj|TJ/.test(content)) return ''
  let out = ''
  const tokenRe = /\(((?:\\.|[^\\()])*)\)|(<[0-9A-Fa-f\s]+>)|(T[dD*])|(ET)/g
  let match: RegExpExecArray | null

  while ((match = tokenRe.exec(content))) {
    if (match[1] !== undefined) {
      out += pdfUnescape(match[1])
    } else if (match[2]) {
      const hex = match[2].slice(1, -1).replace(/\s+/g, '')
      if (hex.length % 4 === 0) {
        for (let i = 0; i < hex.length; i += 4) out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16))
      } else if (hex.length % 2 === 0) {
        out += Buffer.from(hex, 'hex').toString('latin1')
      }
    } else if (match[3] || match[4]) {
      out += '\n'
    }
  }
  return out
}

function pdfUnescape(value: string) {
  return value
    .replace(/\\([0-7]{1,3})/g, (_, oct: string) => String.fromCharCode(parseInt(oct, 8)))
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\([()\\])/g, '$1')
}

/* ----------------------------------------------------------------- DOCX ---- */

type ZipEntry = { name: string; method: number; start: number; size: number }

function docxText(buffer: Buffer): string {
  const entry = zipEntries(buffer).find((e) => e.name === 'word/document.xml')
  if (!entry) return ''

  let xml = ''
  try {
    const data = buffer.subarray(entry.start, entry.start + entry.size)
    xml = entry.method === 0 ? data.toString('utf8') : inflateRawSync(data).toString('utf8')
  } catch {
    return ''
  }

  return xml
    .replace(/<w:tab[^>]*\/>/g, '\t')
    .replace(/<w:(?:br|cr)[^>]*\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function zipEntries(buffer: Buffer): ZipEntry[] {
  let eocd = -1
  const stop = Math.max(0, buffer.length - 70_000)
  for (let i = buffer.length - 22; i >= stop; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) return localEntries(buffer)

  const count = buffer.readUInt16LE(eocd + 10)
  let offset = buffer.readUInt32LE(eocd + 16)
  const entries: ZipEntry[] = []

  for (let i = 0; i < count; i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) break
    const method = buffer.readUInt16LE(offset + 10)
    const size = buffer.readUInt32LE(offset + 20)
    const nameLen = buffer.readUInt16LE(offset + 28)
    const extraLen = buffer.readUInt16LE(offset + 30)
    const commentLen = buffer.readUInt16LE(offset + 32)
    const localOffset = buffer.readUInt32LE(offset + 42)
    const name = buffer.subarray(offset + 46, offset + 46 + nameLen).toString('utf8')

    if (localOffset + 30 <= buffer.length && buffer.readUInt32LE(localOffset) === 0x04034b50) {
      const localNameLen = buffer.readUInt16LE(localOffset + 26)
      const localExtraLen = buffer.readUInt16LE(localOffset + 28)
      entries.push({ name, method, start: localOffset + 30 + localNameLen + localExtraLen, size })
    }
    offset += 46 + nameLen + extraLen + commentLen
  }

  return entries.length > 0 ? entries : localEntries(buffer)
}

/** Fallback for a zip without a central directory. */
function localEntries(buffer: Buffer): ZipEntry[] {
  const entries: ZipEntry[] = []
  for (let i = 0; i + 30 < buffer.length; i++) {
    if (buffer.readUInt32LE(i) !== 0x04034b50) continue
    const method = buffer.readUInt16LE(i + 8)
    const size = buffer.readUInt32LE(i + 18)
    const nameLen = buffer.readUInt16LE(i + 26)
    const extraLen = buffer.readUInt16LE(i + 28)
    const name = buffer.subarray(i + 30, i + 30 + nameLen).toString('utf8')
    if (size > 0) entries.push({ name, method, start: i + 30 + nameLen + extraLen, size })
    i += 30 + nameLen + extraLen
  }
  return entries
}

/* ------------------------------------------------------------------ RTF ---- */

function rtfText(input: string): string {
  return input
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\{\\\*[^{}]*\}/g, ' ')
    .replace(/\\par[d]?\b/g, '\n')
    .replace(/\\line\b/g, '\n')
    .replace(/\\tab\b/g, '\t')
    .replace(/\\[a-zA-Z]+-?\d* ?/g, ' ')
    .replace(/\\\\([{}\\])/g, '$1')
    .replace(/[{}]/g, ' ')
}

/* --------------------------------------------------------------- generic ---- */

function printableRuns(input: string): string {
  const runs = input.match(/[\x20-\x7E]{4,}/g)
  return runs ? runs.join('\n') : ''
}
