// Run on the PC with Node.js. The default check only reads session metadata.
import assert from 'node:assert/strict'
import { on } from 'node:events'
import { randomUUID } from 'node:crypto'
import { CodexClient } from '../lib/codex.mjs'

class Client extends CodexClient {
  constructor(name) {
    super(name)
    this.observed = []
    this.events.on('message', msg => {
      if (this.threadId && msg.params?.threadId === this.threadId) {
        this.observed.push(msg)
        this.events.emit('change')
      }
    })
    this.events.on('failure', () => this.events.emit('change'))
  }
  async waitFor(label, predicate, timeout = 90000) {
    const changes = on(this.events, 'change', { signal: AbortSignal.timeout(timeout) })
    try {
      for (;;) {
        if (this.failure) throw this.failure
        const match = this.observed.find(predicate)
        if (match) return match
        await changes.next()
      }
    } catch (error) {
      if (error.name === 'AbortError') throw new Error(this.name + ' timed out waiting for ' + label)
      throw error
    } finally { await changes.return() }
  }
}

const desktop = new Client('lan_probe_pc')
let phone
let testThread
let activeTurn
const turn = (client, message) => client.call('turn/start', {
  threadId: testThread, input: [{ type: 'text', text: message }]
})
const completed = id => msg => msg.method === 'turn/completed' && msg.params.turn.id === id
const approval = msg => msg.method === 'item/commandExecution/requestApproval'
try {
  await desktop.initialize()
  const ids = new Set()
  let cursor
  do {
    const page = await desktop.call('thread/loaded/list', { cursor, limit: 100 })
    for (const id of page.data) ids.add(id)
    cursor = page.nextCursor
  } while (cursor)
  console.log('Loaded threads:', ids.size)
  const current = process.env.CODEX_THREAD_ID
  if (current) {
    console.log('Current PC thread is loaded:', ids.has(current))
    const { thread } = await desktop.call('thread/read', { threadId: current, includeTurns: true })
    assert.equal(thread.id, current)
    console.log('Current PC thread history is readable; turns:', thread.turns.length)
  }
  if (process.argv.includes('--live')) {
    const { thread } = await desktop.call('thread/start', {
      cwd: process.cwd(), approvalPolicy: 'on-request', approvalsReviewer: 'user', sandbox: 'read-only'
    })
    desktop.threadId = testThread = thread.id
    const marker = 'LAN_PROBE_' + randomUUID()
    const command = 'Write-Output ' + marker
    const first = await turn(desktop, 'Local two-client approval test. Use the shell tool once with require_escalated to run exactly ' + command + ' and ask for permission. After the decision, just reply DONE. Do not run any other command.')
    activeTurn = first.turn.id
    const firstEvent = await desktop.waitFor('PC approval', msg => approval(msg) || completed(activeTurn)(msg))
    assert.ok(approval(firstEvent), 'Test turn ended before an approval was requested: ' + (firstEvent.params.turn?.error?.message || firstEvent.params.turn?.status))
    console.log('PC received test approval')
    phone = new Client('lan_probe_phone')
    phone.threadId = testThread
    await phone.initialize()
    const snapshot = await phone.call('thread/resume', { threadId: testThread })
    assert.equal(snapshot.thread.id, testThread)
    const replay = await phone.waitFor('late approval', msg => approval(msg) &&
      msg.params.itemId === firstEvent.params.itemId && msg.params.turnId === activeTurn, 10000)
    const allow = process.argv.includes('--allow-marker')
    if (allow) {
      const wrappers = ['', 'C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe -Command ',
        '"C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -Command ']
      const displayWrappers = wrappers.flatMap(prefix => [prefix, prefix.replaceAll('\\', '\\\\')])
      const exactCommands = displayWrappers.flatMap(prefix =>
        [prefix + command, prefix + '"' + command + '"', prefix + "'" + command + "'"])
      assert.ok(exactCommands.includes(replay.params.command), 'Unexpected test command; did not approve: ' + replay.params.command)
      assert.equal(replay.params.kind ?? 'command', 'command')
      assert.equal(replay.params.command, firstEvent.params.command)
    }
    phone.send({ id: replay.id, result: { decision: allow ? 'accept' : 'decline' } })
    const finished = await desktop.waitFor('PC turn completion', completed(activeTurn))
    assert.equal(finished.params.turn.status, 'completed')
    activeTurn = undefined
    if (allow) {
      const executed = await desktop.waitFor('approved command output', msg =>
        msg.method === 'item/completed' && msg.params.item.id === replay.params.itemId &&
        msg.params.item.exitCode === 0 && msg.params.item.aggregatedOutput?.includes(marker), 5000)
      assert.equal(executed.params.turnId, first.turn.id)
    }
    console.log('Late client received pending approval; PC verified:', allow ? 'command output' : 'turn finished after denial')
    const reply = await turn(phone, 'Reply exactly ' + marker + '. Do not use tools.')
    activeTurn = reply.turn.id
    const replyDone = await desktop.waitFor('phone reply on PC', completed(activeTurn))
    assert.equal(replyDone.params.turn.status, 'completed')
    assert.ok(desktop.observed.some(m => m.method === 'item/agentMessage/delta' && m.params.turnId === activeTurn), 'No streaming text on PC')
    const history = await desktop.call('thread/read', { threadId: testThread, includeTurns: true })
    const replyItems = history.thread.turns.find(t => t.id === activeTurn)?.items ?? []
    assert.ok(replyItems.some(item => item.type === 'agentMessage' && item.text.includes(marker)))
    activeTurn = undefined
    console.log('Phone reply, live PC stream and shared history verified')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  if (activeTurn) await desktop.call('turn/interrupt', { threadId: testThread, turnId: activeTurn }).catch(() => {})
  if (testThread) await desktop.call('thread/archive', { threadId: testThread }).catch(error => console.error('Archive:', error.message))
  phone?.close()
  desktop.close()
}
