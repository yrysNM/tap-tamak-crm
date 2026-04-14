import { tildaGet } from '../../utils/tilda-api'

export type TildaPageListItem = {
  id: string
  projectid: string
  title: string
  descr: string
  img: string
  featureimg: string
  alias: string
  date: string
  sort: string
  published: string
  filename: string
}

export default defineEventHandler(async (event) => {
  requireSession(event)

  const q = getQuery(event)
  const env = getServerEnv(event)
  const projectid = String(q.projectid || env.tildaProjectId || '').trim()
  if (!projectid) {
    throw createError({
      statusCode: 400,
      statusMessage:
        'Missing Tilda project id: set TILDA_PROJECT_ID or pass ?projectid=',
    })
  }

  const page = Math.max(1, Number(q.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(q.limit) || 50))
  const offset = (page - 1) * limit

  const raw = await tildaGet<TildaPageListItem[]>(event, 'getpageslist', {
    projectid,
  })
  const items = Array.isArray(raw) ? raw : []
  const total = items.length
  const pageItems = items.slice(offset, offset + limit)

  return {
    items: pageItems,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
    projectid,
  }
})
