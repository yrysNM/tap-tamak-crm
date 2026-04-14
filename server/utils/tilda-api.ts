import type { H3Event } from 'h3'

const TILDA_BASE = 'https://api.tildacdn.info/v1'

type TildaSuccess<T> = { status: 'FOUND'; result: T }
type TildaError = { status: 'ERROR'; message?: string }

export async function tildaGet<T>(
  event: H3Event,
  method: string,
  params: Record<string, string>,
): Promise<T> {
  const { tildaPublicKey, tildaSecretKey } = getServerEnv(event)
  if (!tildaPublicKey?.trim() || !tildaSecretKey?.trim()) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Tilda API keys are not configured (TILDA_PUBLIC_KEY, TILDA_SECRET_KEY)',
    })
  }

  const q = new URLSearchParams({
    ...params,
    publickey: tildaPublicKey.trim(),
    secretkey: tildaSecretKey.trim(),
  })
  const url = `${TILDA_BASE}/${method}/?${q}`

  let res: Response
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } })
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Tilda API unreachable' })
  }

  const data = (await res.json()) as TildaSuccess<T> | TildaError
  if (data.status === 'FOUND') {
    return data.result
  }
  throw createError({
    statusCode: 502,
    statusMessage: data.message || 'Tilda API returned an error',
  })
}
