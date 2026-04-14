import { loadSubmissions } from '../../utils/submissions-store'

export default defineEventHandler((event) => {
  requireSession(event)

  const q = getQuery(event)
  const page = Math.max(1, Number(q.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(q.limit) || 50))
  const offset = (page - 1) * limit

  const items = loadSubmissions()
  const total = items.length
  const pageItems = items.slice(offset, offset + limit)

  return {
    items: pageItems,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  }
})
