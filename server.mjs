import http from 'node:http'
import https from 'node:https'
import { join } from 'node:path'
import { localTLS } from './lib/local-tls.mjs'
import { createPasswordVerifier, promptPassword } from './lib/password.mjs'
import { networkInterfaces } from 'node:os'
import ciao from '@homebridge/ciao'
import { readFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { WebSocketServer } from 'ws'
import { attachBrowser } from './lib/bridge.mjs'
import { installedCodex } from './lib/codex.mjs'
import { maxTotalImageBytes } from './shared/image.mjs'

if (!installedCodex()) process.exit(1)
const label = process.env.CODEX_LAN_NAME || 'codex'
if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) throw new Error('Invalid CODEX_LAN_NAME')
const interfaces = networkInterfaces()
const lan = Object.values(interfaces).flat()
  .find(ip => ip.family === 'IPv4' && !ip.internal)
const host = process.env.CODEX_LAN_ADDRESS || lan?.address
const port = 80
const address = label.toLowerCase() + '.local'
const rpID = address
const dataDir = process.env.CODEX_LAN_DATA || join(process.env.LOCALAPPDATA, 'HomePcAgent')
const { verifyPassword, loginBodyLimit } = await createPasswordVerifier(await promptPassword())
console.log('Password set. Starting the service...')
if (!host) throw new Error('Connect your PC to the local network and restart the service.')
const tls = await localTLS(dataDir, rpID)
const sessions = new Map()
const attempts = new Map()
let pendingVerifications = 0
const lifetime = 7 * 24 * 3600
const ws = new WebSocketServer({ noServer: true, maxPayload: 4 * Math.ceil(maxTotalImageBytes / 3) + 128 * 1024 })
const dist = new URL('./dist/', import.meta.url)
const assetPath = /^\/assets\/[A-Za-z0-9_-]+\.(js|css)$/
function token(req) {
  return cookie(req, '__Host-home_pc')
}
function cookie(req, name) {
  return (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1)
}
function valid(req) {
  return sessions.get(token(req))?.until > Date.now()
}
function sameOrigin(req) { return req.headers.origin === 'https://' + address }
function sessionCookie(key, age) {
  return '__Host-home_pc=' + key + '; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + age
}
function login(res) {
  const key = randomBytes(32).toString('hex')
  sessions.set(key, { until: Date.now() + lifetime * 1000 })
  res.setHeader('Set-Cookie', sessionCookie(key, lifetime))
}
function invalidate(key) {
  sessions.delete(key)
  for (const client of ws.clients) if (client.session === key) client.close(1008, 'Login expired')
}
async function handle(req, res) {
  const end = (code, body = '') => { res.statusCode = code; res.end(body) }
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; connect-src 'self' wss://" + address + "; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  try {
    if (req.headers.host !== address) return end(403)
    if (req.method === 'GET' && req.url === '/codex-lan-ca.cer') {
      res.setHeader('Content-Type', 'application/x-x509-ca-cert')
      res.setHeader('Content-Disposition', 'attachment; filename="codex-lan-ca.cer"')
      return end(200, tls.ca)
    }
    if (!req.socket.encrypted) {
      if (req.method !== 'GET' || req.url !== '/') return end(403)
      res.setHeader('Location', 'https://' + address + '/')
      return end(302)
    }
    if (req.method === 'GET' && (req.url === '/' || assetPath.test(req.url))) {
      const file = req.url === '/' ? 'index.html' : req.url.slice(1)
      const type = file === 'index.html' ? 'text/html' : file.endsWith('.js') ? 'text/javascript' : 'text/css'
      try {
        const body = await readFile(new URL(file, dist))
        res.setHeader('Content-Type', type + '; charset=utf-8')
        return end(200, body)
      } catch (error) {
        if (error.code === 'ENOENT') return end(404)
        throw error
      }
    }
    if (req.method === 'GET' && req.url === '/session') {
      return end(valid(req) ? 204 : 401)
    }
    if (req.method !== 'POST' || !sameOrigin(req)) return end(403)
    if (req.url === '/logout') {
      invalidate(token(req))
      res.setHeader('Set-Cookie', sessionCookie('', 0))
      return end(204)
    }
    if (req.url !== '/login') return end(404)
    if (req.headers['content-type'] !== 'application/json') return end(415)
    const ip = req.socket.remoteAddress
    let bucket = attempts.get(ip)
    if (!bucket || bucket.until <= Date.now()) {
      bucket = { count: 0, until: Date.now() + 60000 }
      attempts.set(ip, bucket)
    }
    if (++bucket.count > 8) return end(429)
    const chunks = []
    let bytes = 0
    for await (const chunk of req) {
      bytes += chunk.length
      if (bytes > loginBodyLimit) return end(413)
      chunks.push(chunk)
    }
    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    const { password } = payload
    if (typeof password !== 'string') return end(400)
    if (pendingVerifications >= 4) return end(429)
    pendingVerifications++
    try {
      if (!await verifyPassword(password)) return end(401)
    } finally { pendingVerifications-- }
    attempts.delete(ip)
    login(res)
    end(204)
  } catch { end(400) }
}
const server = http.createServer(handle)
const secure = https.createServer({ key: tls.key, cert: tls.cert }, handle)
function upgrade(req, socket, head) {
  if (req.url !== '/live' || req.headers.host !== address || !sameOrigin(req) || !valid(req)) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    return
  }
  ws.handleUpgrade(req, socket, head, client => {
    client.session = token(req)
    client.alive = true
    client.on('pong', () => { client.alive = true })
    client.on('error', () => client.terminate())
    attachBrowser(client, () => sessions.get(client.session)?.until > Date.now()).catch(() => client.close(1011))
  })
}
secure.on('upgrade', upgrade)
function startupFailed(error) {
  console.error(address, error.message)
  process.exit(1)
}
secure.on('error', startupFailed)
setInterval(() => {
  for (const [key, s] of sessions) if (s.until <= Date.now()) invalidate(key)
  for (const [ip, bucket] of attempts) if (bucket.until <= Date.now()) attempts.delete(ip)
  for (const client of ws.clients) {
    if (!client.alive) client.terminate()
    else { client.alive = false; client.ping() }
  }
}, 30000).unref()
server.on('error', startupFailed)
secure.listen(443, host, () => server.listen(port, host, async () => {
  const responder = ciao.getResponder({ interface: host, disableIpv6: true })
  const service = responder.createService({ name: label, type: 'https', hostname: label, port: 443 })
  function updateAddress() {
    if (service.getHostname().replace(/\.$/, '').toLowerCase() !== address)
      startupFailed(new Error('This name is already in use on your network. Change CODEX_LAN_NAME and restart the service.'))
    console.log('Service started. On any device on the same local network, open https://' + address)
    console.log('Sign in with the password you just set. Keep this window open while using the service.')
    console.log('For first-time setup, install this certificate on the device you use to connect:', join(dataDir, rpID, 'codex-lan-ca.cer'))
    console.log('Certificate download: http://' + address + '/codex-lan-ca.cer')
    console.log('Verify this SHA-256 fingerprint before installing the certificate:', tls.fingerprint)
  }
  service.on('hostname-change', updateAddress)
  try {
    await service.advertise()
    updateAddress()
  } catch (error) {
    await responder.shutdown()
    startupFailed(error)
  }
}))
