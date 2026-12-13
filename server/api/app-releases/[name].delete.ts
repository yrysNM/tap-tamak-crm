import { promises as fs } from "node:fs";
import { join } from "node:path";

/** Delete a build and its notes. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  const name = checkApkName(getRouterParam(event, "name"));
  const dir = apkDir(event);
  await fs.rm(join(dir, name), { force: true });
  await fs.rm(join(dir, `${name}.json`), { force: true });
  return { ok: true };
});
