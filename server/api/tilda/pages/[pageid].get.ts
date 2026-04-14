import { tildaGet } from '../../../utils/tilda-api'

const HTML_PREVIEW_MAX = 80_000

export default defineEventHandler(async (event) => {
  requireSession(event)
  const pageid = getRouterParam(event, 'pageid')
  if (!pageid?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Missing page id' })
  }

  const row = await tildaGet<Record<string, unknown>>(event, 'getpage', {
    pageid: pageid.trim(),
  })

  const html =
    typeof row.html === 'string' ? row.html : ''
  const htmlPreview =
    html.length > HTML_PREVIEW_MAX ? `${html.slice(0, HTML_PREVIEW_MAX)}…` : html

  const { html: _drop, ...meta } = row

  return {
    ...meta,
    htmlPreview,
  } as Record<string, unknown> & {
    htmlPreview: string
  }
})
