import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const release = join(root, 'release')
mkdirSync(release, { recursive: true })
const stage = mkdtempSync(join(release, 'package-'))
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
const copied = new Set()
function copyPackage(name, from = root) {
  let dir = from
  while (!existsSync(join(dir, 'node_modules', name, 'package.json'))) {
    if (resolve(dir) === resolve(root)) throw new Error('Missing release dependency: ' + name)
    dir = dirname(dir)
  }
  const path = join(dir, 'node_modules', name)
  if (copied.has(path)) return
  copied.add(path)
  const relative = path.slice(resolve(root).length + 1)
  const spec = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'))
  if (spec.version !== lock.packages[relative.replaceAll('\\', '/')]?.version) throw new Error('Dependency differs from lock: ' + name)
  cpSync(path, join(stage, relative), { recursive: true, filter: source => basename(source) !== 'node_modules' })
  for (const child of Object.keys(spec.dependencies || {})) copyPackage(child, path)
}
try {
  for (const entry of ['start.cmd', 'README.md', 'README.en.md', 'README.ja.md', 'LICENSE', 'CONTRIBUTING.md', 'SECURITY.md', 'server.mjs', 'lib', 'shared', 'dist'])
    cpSync(join(root, entry), join(stage, entry), { recursive: true })
  for (const name of ['ws', '@homebridge/ciao', '@peculiar/x509', '@peculiar/asn1-schema', '@peculiar/asn1-x509']) copyPackage(name)
  const zip = join(release, 'pocketlan-for-codex-windows-online.zip')
  execFileSync('tar.exe', ['-a', '-cf', zip, '-C', stage, '.'])
  console.log(zip)
} finally { rmSync(stage, { recursive: true, force: true }) }
