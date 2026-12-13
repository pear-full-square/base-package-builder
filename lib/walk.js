// Every file under a folder, as a unit: what lib/copy.js copies a module
// and third-party code by, and what external/validate compares a module
// in a bundle with its folder by. Bare's own modules only.
//   walk(root, { skip }) -> [{ path, link } | { path, exec, size }...]
//     skip   (relative path, base name) -> whether it is left out, with
//            all below it (lib/layers.js: skipModule, skipThirdParty)
import { readdirSync, lstatSync, readlinkSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'

// Every file under a folder (relative paths, sorted), with its kind.
export function walk (root, { skip = () => false } = {}) {
  const out = []
  const visit = rel => {
    for (const name of readdirSync(join(root, rel)).sort()) {
      const r = rel ? `${rel}/${name}` : name
      if (skip(r, name)) continue
      const st = lstatSync(join(root, r))
      if (st.isSymbolicLink()) out.push({ path: r, link: readlinkSync(join(root, r)) })
      else if (st.isDirectory()) visit(r)
      else out.push({ path: r, exec: (st.mode & 0o111) !== 0, size: st.size })
    }
  }
  if (existsSync(root)) visit('')
  return out
}
