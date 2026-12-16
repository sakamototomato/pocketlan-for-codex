import { spawn } from 'node:child_process'
import { EventEmitter, once } from 'node:events'
import { Duplex } from 'node:stream'
import { existsSync } from 'node:fs'
import { delimiter, isAbsolute, join } from 'node:path'
import WebSocket from 'ws'
export function installedCodex() {
  if (process.platform !== 'win32') return 'codex'
  const dirs = [...process.env.PATH.split(delimiter), join(process.env.USERPROFILE, '.local', 'bin'), join(process.env.APPDATA, 'npm')]
  const candidates = [process.env.HOME_PC_CODEX]
  for (const dir of dirs) {
    const absolute = dir.replace(/^"|"$/g, '')
    if (isAbsolute(absolute)) candidates.push(join(absolute, 'codex.exe'), join(absolute, 'node_modules', '@openai', 'codex', 'bin', 'codex.js'))
  }
  return candidates.find(path => path && existsSync(path))
}
export class CodexClient {
  constructor(name) {
    this.name = name
    this.events = new EventEmitter()
    this.sequence = 0
    this.pending = new Map()
    const cli = installedCodex()
    if (!cli) throw new Error('未找到本机 Codex CLI。')
    const js = cli.endsWith('.js')
    this.child = spawn(js ? process.execPath : cli, [...(js ? [cli] : []), 'app-server', 'proxy'], { windowsHide: true })
    this.child.stderr.on('data', chunk => process.stderr.write(chunk))
    const fail = error => {
      this.failure = error
      for (const request of this.pending.values()) request.reject(error)
      this.events.emit('failure', error)
    }
    this.child.once('error', fail)
    this.child.stdin.on('error', fail)
    this.child.once('close', code => fail(new Error(name + ' proxy closed (' + code + ')')))
    const stream = Duplex.from({ readable: this.child.stdout, writable: this.child.stdin })
    this.socket = new WebSocket('ws://localhost/', {
      createConnection: () => stream, handshakeTimeout: 10000
    })
    this.socket.on('error', fail)
    this.socket.on('close', () => fail(new Error(name + ' socket closed')))
    this.socket.on('message', line => {
      try {
        const msg = JSON.parse(line)
        const request = !msg.method && this.pending.get(msg.id)
        if (request) {
          if (msg.error) request.reject(new Error(request.method + ': ' + msg.error.message))
          else request.resolve(msg.result)
        } else if (msg.method) {
          this.events.emit('message', msg)
        }
      } catch (error) { fail(error) }
    })
  }
  send(message) { this.socket.send(JSON.stringify(message)) }
  async call(method, params) {
    if (this.failure) throw this.failure
    const id = ++this.sequence
    let timer
    try {
      return await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error(method + ' timed out')), 30000)
        this.pending.set(id, { method, resolve, reject })
        this.send({ id, method, params })
      })
    } finally {
      clearTimeout(timer)
      this.pending.delete(id)
    }
  }
  async initialize() {
    if (this.socket.readyState !== WebSocket.OPEN) {
      await once(this.socket, 'open')
    }
    await this.call('initialize', {
      clientInfo: { name: this.name, version: '0.1.0' },
      capabilities: { experimentalApi: true }
    })
    this.send({ method: 'initialized', params: {} })
  }
  close() { this.socket.terminate(); this.child.stdin.end() }
}
