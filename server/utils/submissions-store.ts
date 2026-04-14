import { createHash, randomUUID } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Submissions come from:
 * - `.data/sub.csv` (optional): `tranid` (or synthetic from row), `formid`, `receivedAt` or `created`,
 *   plus any other columns → payload (`created`/`formid` are not duplicated in payload).
 * - Tilda webhook: appended in memory; same `tranid` as a CSV row replaces the CSV row in the merged list.
 */
export type StoredSubmission = {
  id: string
  tranid: string
  formid: string | null
  payload: Record<string, string>
  receivedAt: string
}

/** Lowercase column names stored on the row object, not repeated in `payload`. */
const RESERVED = new Set([
  'id',
  'tranid',
  'formid',
  'receivedat',
  'created',
])

const submissions: StoredSubmission[] = []

let csvCache: { mtimeMs: number; rows: StoredSubmission[] } | null = null

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let i = 0
  let inQuotes = false
  const len = text.length
  while (i < len) {
    const c = text[i]!
    if (inQuotes) {
      if (c === '"') {
        if (i + 1 < len && text[i + 1] === '"') {
          cur += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      cur += c
      i++
      continue
    }
    if (c === '"') {
      inQuotes = true
      i++
      continue
    }
    if (c === ',') {
      row.push(cur)
      cur = ''
      i++
      continue
    }
    if (c === '\r') {
      i++
      continue
    }
    if (c === '\n') {
      row.push(cur)
      rows.push(row)
      row = []
      cur = ''
      i++
      continue
    }
    cur += c
    i++
  }
  row.push(cur)
  if (row.some((cell) => cell.length > 0) || rows.length === 0) {
    rows.push(row)
  }
  return rows
}

function rowGet(
  header: string[],
  cells: string[],
  key: string,
): string {
  const want = key.toLowerCase()
  for (let j = 0; j < header.length; j++) {
    if (header[j]!.toLowerCase() === want) {
      return (cells[j] ?? '').trim()
    }
  }
  return ''
}

function parseRowDateTime(receivedRaw: string, createdRaw: string): string {
  const raw = (receivedRaw && receivedRaw.trim()) || (createdRaw && createdRaw.trim()) || ''
  if (!raw) return new Date(0).toISOString()
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw)
    ? raw.replace(' ', 'T')
    : raw
  const t = Date.parse(normalized)
  if (Number.isNaN(t)) return new Date(0).toISOString()
  return new Date(t).toISOString()
}

/** Stable per row content so reordering the CSV does not change ids. */
function syntheticTranid(header: string[], cells: string[]): string {
  const parts = header.map((h, j) => `${h}=${(cells[j] ?? '').trim()}`)
  const h = createHash('sha256')
    .update(parts.join('\n'))
    .digest('hex')
    .slice(0, 24)
  return `csv-${h}`
}

function stableCsvId(params: {
  tranid: string
  receivedAt: string
  payload: Record<string, string>
  rowIndex: number
}): string {
  const payloadKey = Object.keys(params.payload)
    .sort()
    .map((k) => `${k}=${params.payload[k]}`)
    .join('&')
  const h = createHash('sha256')
    .update(
      `${params.tranid}\n${params.receivedAt}\n${payloadKey}\n${params.rowIndex}`,
    )
    .digest('hex')
  return `csv-${h.slice(0, 32)}`
}

function parseCsvToSubmissions(text: string): StoredSubmission[] {
  const raw = text.replace(/^\uFEFF/, '').trim()
  if (!raw) return []
  const table = parseCsvRows(raw)
  if (table.length < 2) return []

  const header = table[0]!.map((h) => h.trim())
  const out: StoredSubmission[] = []

  for (let i = 1; i < table.length; i++) {
    const cells = table[i]!
    if (cells.every((c) => !String(c).trim())) continue

    const idRaw = rowGet(header, cells, 'id')
    let tranid = rowGet(header, cells, 'tranid').trim()
    if (!tranid) tranid = syntheticTranid(header, cells)

    const formidRaw = rowGet(header, cells, 'formid')
    const receivedRaw = rowGet(header, cells, 'receivedAt')
    const createdRaw = rowGet(header, cells, 'created')

    const payload: Record<string, string> = {}
    for (let j = 0; j < header.length; j++) {
      const col = header[j]!
      if (!col || RESERVED.has(col.toLowerCase())) continue
      const v = (cells[j] ?? '').trim()
      if (v) payload[col] = v
    }

    const receivedAt = parseRowDateTime(receivedRaw, createdRaw)

    const id =
      idRaw ||
      stableCsvId({
        tranid,
        receivedAt,
        payload,
        rowIndex: i,
      })

    out.push({
      id,
      tranid,
      formid: formidRaw || null,
      payload,
      receivedAt,
    })
  }

  return out
}

function loadCsvSubmissions(): StoredSubmission[] {
  const path = join(process.cwd(), '.data', 'sub.csv')
  if (!existsSync(path)) {
    csvCache = null
    return []
  }
  const st = statSync(path)
  if (csvCache && csvCache.mtimeMs === st.mtimeMs) {
    return csvCache.rows
  }
  const text = readFileSync(path, 'utf8')
  const rows = parseCsvToSubmissions(text)
  csvCache = { mtimeMs: st.mtimeMs, rows }
  return rows
}

function mergedList(): StoredSubmission[] {
  const fromCsv = loadCsvSubmissions()
  const memory = [...submissions]
  const memoryTran = new Set(memory.map((s) => s.tranid))
  const merged: StoredSubmission[] = []
  for (const r of fromCsv) {
    if (!memoryTran.has(r.tranid)) merged.push(r)
  }
  merged.push(...memory)
  merged.sort(
    (a, b) =>
      new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
  )
  return merged
}

export function loadSubmissions(): StoredSubmission[] {
  return mergedList()
}

export function upsertByTranid(params: {
  tranid: string
  formid: string | null
  payload: Record<string, string>
  receivedAt: Date
}): StoredSubmission {
  const idx = submissions.findIndex((s) => s.tranid === params.tranid)
  let row: StoredSubmission
  if (idx >= 0) {
    const prev = submissions.splice(idx, 1)[0]!
    row = {
      ...prev,
      formid: params.formid,
      payload: params.payload,
      receivedAt: params.receivedAt.toISOString(),
    }
  } else {
    row = {
      id: randomUUID(),
      tranid: params.tranid,
      formid: params.formid,
      payload: params.payload,
      receivedAt: params.receivedAt.toISOString(),
    }
  }
  submissions.unshift(row)
  return row
}

export function getSubmissionById(id: string): StoredSubmission | undefined {
  const m = submissions.find((s) => s.id === id)
  if (m) return m
  return loadCsvSubmissions().find((s) => s.id === id)
}
