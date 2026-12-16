import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
export async function promptPassword() {
  const { stdin, stdout } = process
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('Open start.cmd in an interactive terminal on your PC to set the password.')
  const silent = new Writable({ write(_chunk, _encoding, done) { done() } })
  const rl = createInterface({ input: stdin, output: silent, terminal: true, historySize: 0 })
  const cancel = new AbortController()
  rl.once('SIGINT', () => cancel.abort())
  rl.once('close', () => cancel.abort())
  async function ask(label) {
    stdout.write(label)
    try { return await rl.question('', { signal: cancel.signal }) }
    finally { stdout.write('\n') }
  }
  try {
    for (;;) {
      const password = await ask('Set an access password and press Enter (input is hidden): ')
      if (password.length) return password
      stdout.write('The password cannot be empty. Please try again.\n')
    }
  } finally { rl.close() }
}

export async function createPasswordVerifier(password) {
  if (typeof password !== 'string' || !password.length) throw new Error('The password cannot be empty.')
  const loginBodyLimit = Math.max(1024, Buffer.byteLength(JSON.stringify({ password })))
  const salt = randomBytes(16)
  const hash = value => derive(createHash('sha256').update(value, 'utf16le').digest(), salt, 32)
  const expected = await hash(password)
  async function verifyPassword(candidate) {
    if (typeof candidate !== 'string' || !candidate.length) return false
    return timingSafeEqual(await hash(candidate), expected)
  }
  return { verifyPassword, loginBodyLimit }
}
