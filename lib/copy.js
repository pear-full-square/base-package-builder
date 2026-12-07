// A folder copied as a unit: what package-assemble.js copies a module and
// third-party code by. Bare's own modules only.
import { lstatSync, mkdirSync, copyFileSync, symlinkSync, chmodSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { walk } from 'base-engineering-platform'

// A copy of a folder (or a file), symlinks kept as links, the exec bit kept.
export function copy (from, to, opts = {}) {
  const st = lstatSync(from)
  if (!st.isDirectory()) { mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to); chmodSync(to, st.mode & 0o777); return }
  mkdirSync(to, { recursive: true })
  for (const f of walk(from, opts)) {
    const dest = join(to, f.path)
    mkdirSync(dirname(dest), { recursive: true })
    if (f.link !== undefined) symlinkSync(f.link, dest)
    else { copyFileSync(join(from, f.path), dest); chmodSync(dest, f.exec ? 0o755 : 0o644) }
  }
}
