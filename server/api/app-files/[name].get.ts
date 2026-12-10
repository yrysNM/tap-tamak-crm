import { createReadStream, promises as fs } from "node:fs";
import { join } from "node:path";

/** Streams an APK for a signed link from POST /api/app-releases/:name/link. */
export default defineEventHandler(async (event) => {
  const name = checkApkName(getRouterParam(event, "name"));
  const q = getQuery(event);
  verifyApkLink(event, name, q.exp, q.sig);

  const path = join(apkDir(event), name);
  let size: number;
  try {
    size = (await fs.stat(path)).size;
  } catch {
    throw createError({ statusCode: 404, statusMessage: "File not found" });
  }

  setResponseHeaders(event, {
    "Content-Type": "application/vnd.android.package-archive",
    "Content-Length": String(size),
    "Content-Disposition": `attachment; filename="${name}"`,
    "Cache-Control": "private, no-store",
  });
  return sendStream(event, createReadStream(path));
});
