/** List Android builds on the server, newest first (CRM admins only). */
export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  return listApks(event);
});
