import { getSubmissionById } from '../../utils/submissions-store'

export default defineEventHandler((event) => {
  requireSession(event)
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Missing id' })
  }

  const row = getSubmissionById(id)
  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }
  return row
})
