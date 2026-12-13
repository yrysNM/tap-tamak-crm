import { promises as fs } from "node:fs";
import { join } from "node:path";

/** POST { name } -> a download link valid for 15 minutes, usable without the Bearer header. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  const body = await readBody<{ name?: string }>(event);
  const name = checkApkName(body?.name);
  try {
    await fs.access(join(apkDir(event), name));
  } catch {
    throw createError({ statusCode: 404, statusMessage: "File not found" });
  }
  return { url: signedApkUrl(event, name) };
});
