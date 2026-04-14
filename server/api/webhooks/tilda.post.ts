import { upsertByTranid } from '../../utils/submissions-store'

function decodeTildaValue(raw: string): string {
  try {
    return decodeURIComponent(String(raw).replace(/\+/g, ' '))
  } catch {
    return String(raw)
  }
}

export default defineEventHandler(async (event) => {
  const configured = getServerEnv(event).tildaWebhookSecret
  if (!configured) {
    throw createError({
      statusCode: 500,
      statusMessage: 'TILDA_WEBHOOK_SECRET is not configured',
    })
  }
  // const q = getQuery(event)
  // if (q.secret !== configured) {
  //   throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  // }

  const raw = await readBody<Record<string, string | string[] | undefined>>(event)
  if (!raw || typeof raw !== 'object') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid body' })
  }

  const body: Record<string, string> = {}
  for (const [key, val] of Object.entries(raw)) {
    const v = Array.isArray(val) ? val[val.length - 1] : val
    if (v === undefined || v === null) continue
    body[key] = decodeTildaValue(String(v))
  }

  const tranid = body.tranid
  if (!tranid?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Missing tranid' })
  }

  const formid = body.formid?.trim() || null
  const payload: Record<string, string> = { ...body }
  delete payload.tranid
  delete payload.formid

  upsertByTranid({
    tranid: tranid.trim(),
    formid,
    payload,
    receivedAt: new Date(),
  })

  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  return 'ok'
})
