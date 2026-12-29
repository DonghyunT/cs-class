import { realpath } from "node:fs/promises";
import path from "node:path";

// A new credential file goes only inside this repository's git-ignored private directory. The parent is resolved
// first to reject symlink escapes. Directory ACLs are the operator's duty.
export async function privateOutput(file) {
  const parent = await realpath(path.dirname(path.resolve(file)));
  const relative = path.relative(await realpath(path.resolve("private")), parent);
  if (relative.startsWith("..") || path.isAbsolute(relative)) throw Error("Output must be inside this repository's ignored private directory.");
  return path.join(parent, path.basename(file));
}
