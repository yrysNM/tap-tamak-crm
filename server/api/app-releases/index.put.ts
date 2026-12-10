import { createWriteStream, promises as fs } from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";

const MAX_BYTES = 300 * 1024 * 1024;

/**
 * Upload a build: PUT /api/app-releases?name=taptamaq-1.1.1-21.apk&notes=...
 * The request body is the raw APK file. It is streamed to disk, not kept in memory.
 */
export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  const q = getQuery(event);
  const name = checkApkName(q.name);
  const notes = typeof q.notes === "string" ? q.notes.slice(0, 2000) : "";

  const declared = Number(getHeader(event, "content-length") || 0);
  if (declared > MAX_BYTES) throw createError({ statusCode: 413, statusMessage: "File too large" });

  const dir = apkDir(event);
  await fs.mkdir(dir, { recursive: true });
  const tmp = join(dir, `.${name}.${Date.now()}.part`);

  let total = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      total += chunk.length;
      if (total > MAX_BYTES) cb(new Error("too large"));
      else cb(null, chunk);
    },
  });

  try {
    await pipeline(event.node.req, limiter, createWriteStream(tmp));
    // An APK is a zip: check the "PK" signature so a wrong file isn't offered for install.
    const fh = await fs.open(tmp, "r");
    const head = Buffer.alloc(2);
    await fh.read(head, 0, 2, 0);
    await fh.close();
    if (total < 1024 || head.toString("latin1") !== "PK") {
      throw createError({ statusCode: 400, statusMessage: "Not an APK file" });
    }
    await fs.rename(tmp, join(dir, name));
    await fs.writeFile(join(dir, `${name}.json`), JSON.stringify({ notes }, null, 2));
  } catch (e) {
    await fs.rm(tmp, { force: true });
    if ((e as { statusCode?: number }).statusCode) throw e;
    if (total > MAX_BYTES) throw createError({ statusCode: 413, statusMessage: "File too large" });
    throw createError({ statusCode: 500, statusMessage: "Upload failed" });
  }

  return { name, size: total };
});
