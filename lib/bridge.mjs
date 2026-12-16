import { randomUUID } from 'node:crypto'
import { CodexClient } from './codex.mjs'
import { webUrl } from '../shared/web-link.mjs'
import { imageCountError, imageTotalSizeError, maxImages, maxTotalImageBytes, validatedImageBytes } from '../shared/image.mjs'

export function replyInput({ text, image, images }) {
  if (typeof text !== 'string' || text.length > 16000) throw new Error('文字最多为 16000 个字符。')
  const content = []
  if (text.trim()) content.push({ type: 'text', text })
  if (images !== undefined && image !== undefined) throw new Error('图片附件格式不正确。')
  const urls = images === undefined ? (image === undefined ? [] : [image]) : images
  if (!Array.isArray(urls)) throw new Error('图片附件格式不正确。')
  if (urls.length > maxImages) throw new Error(imageCountError)
  let bytes = 0
  for (const url of urls) {
    bytes += validatedImageBytes(url)
    if (bytes > maxTotalImageBytes) throw new Error(imageTotalSizeError)
    content.push({ type: 'image', url })
  }
  if (!content.length) throw new Error('请输入文字或添加图片。')
  return content
}

export function displayItem(item, turnId) {
  const row = { id: item.id, kind: item.type }
  switch (item.type) {
    case 'userMessage':
      row.text = (item.content ?? []).map(c => c.text ?? (c.type === 'image' || c.type === 'localImage' ? '〔图片〕' : '')).join('\n')
      break
    case 'agentMessage':
      row.turnId = turnId
      row.text = item.text ?? ''
      break
    case 'webSearch': {
      const pages = []
      function collect(result) {
        if (!result || typeof result !== 'object') return
        const url = webUrl(result.url)
        const ref = result.ref_id ?? result.refId ?? result.id
        if (url) {
          const page = { href: url.href, title: typeof result.title === 'string' ? result.title : '' }
          if (typeof ref === 'string' && /^turn\d+[a-z]+\d+$/.test(ref)) page.ref = ref
          pages.push(page)
        }
        for (const child of Object.values(result)) {
          if (child && typeof child === 'object') collect(child)
        }
      }
      collect(item.results)
      const url = webUrl(item.action?.url)
      if (url) pages.push({ href: url.href, visited: true })
      return turnId && pages.length ? { ...row, turnId, pages } : null
    }
    case 'plan':
      row.text = item.text ?? ''
      break
    case 'commandExecution':
      row.text = item.command
      row.detail = [item.cwd, item.aggregatedOutput?.slice(-4000)].filter(Boolean).join('\n')
      break
    case 'fileChange':
      row.text = (item.changes ?? []).map(c => c.path).join('\n')
      row.detail = (item.changes ?? []).map(c => c.diff).filter(Boolean).join('\n')
      break
    default: return null
  }
  return row
}

const command = 'item/commandExecution/requestApproval'
const file = 'item/fileChange/requestApproval'
const input = 'item/tool/requestUserInput'

export async function attachBrowser(socket, sessionValid) {
  const rpc = new CodexClient('home_pc_web')
  const pending = new Map()
  const visible = new Set()
  let threadId, activeTurn, ready = false, busy = false
  const send = (type, fields = {}) => {
    if (socket.readyState === 1 && sessionValid()) socket.send(JSON.stringify({ type, ...fields }))
  }
  socket.once('close', () => rpc.close())
  rpc.events.on('failure', () => socket.close(1011, 'Codex disconnected'))
  rpc.events.on('message', msg => {
    const p = msg.params ?? {}
    if (!threadId || threadId !== p.threadId) return
    if (msg.id != null) {
      if (![command, file, input].includes(msg.method)) {
        send('notice', { text: '此请求需要在 PC 上处理。' })
        return
      }
      const key = randomUUID()
      const choices = (p.availableDecisions ?? ['accept', 'decline']).filter(v => v === 'accept' || v === 'decline' || v === 'cancel')
      pending.set(key, { id: msg.id, method: msg.method, p, choices })
      send('request', { key, kind: msg.method === input ? 'questions' : 'approval',
        command: p.command, cwd: p.cwd, reason: p.reason, grantRoot: p.grantRoot,
        network: p.networkApprovalContext, questions: p.questions, choices, itemId: p.itemId })
    } else if (msg.method === 'serverRequest/resolved') {
      for (const [key, entry] of pending) if (entry.id === p.requestId) {
        pending.delete(key)
        send('resolved', { key })
      }
    } else if (msg.method === 'turn/started' || msg.method === 'turn/completed') {
      activeTurn = msg.method === 'turn/started' ? p.turn.id : undefined
      send('activity', { active: !!activeTurn, error: p.turn.error?.message })
      if (!activeTurn) for (const [key, entry] of pending) if (entry.p.turnId === p.turn.id) {
        pending.delete(key)
        send('resolved', { key })
      }
    } else if (msg.method === 'item/started' || msg.method === 'item/completed') {
      const item = displayItem(p.item, p.turnId)
      if (item) send('item', { item })
    } else if (msg.method === 'item/agentMessage/delta') {
      send('delta', { id: p.itemId, turnId: p.turnId, text: p.delta })
    }
  })
  async function list() {
    const ids = []
    let cursor
    do {
      const page = await rpc.call('thread/loaded/list', { cursor, limit: 100 })
      ids.push(...page.data)
      cursor = page.nextCursor
    } while (cursor)
    const rows = await Promise.allSettled(ids.map(async id => {
      const { thread: t } = await rpc.call('thread/read', { threadId: id })
      return { id, name: t.name || t.preview?.slice(0, 80) || '', cwd: t.cwd, updated: t.updatedAt }
    }))
    const threads = rows.filter(r => r.status === 'fulfilled').map(r => r.value).sort((a,b) => b.updated - a.updated)
    visible.clear()
    threads.forEach(t => visible.add(t.id))
    send('threads', { threads })
  }
  async function action(m) {
    if (m.type === 'list') return list()
    if (m.type === 'open') {
      if (threadId || !visible.has(m.id)) throw new Error('请重新选择运行中的会话。')
      threadId = m.id
      const { thread } = await rpc.call('thread/resume', { threadId })
      const turns = thread.turns ?? []
      const last = turns.at(-1)
      activeTurn = last?.status === 'inProgress' ? last.id : undefined
      send('snapshot', { id: threadId, active: !!activeTurn,
        items: turns.flatMap(t => t.items.map(item => displayItem(item, t.id)).filter(Boolean)) })
      return
    }
    if (!threadId) throw new Error('请先选择会话。')
    if (m.type === 'reply') {
      const params = { threadId, input: replyInput(m) }
      if (activeTurn) await rpc.call('turn/steer', { ...params, expectedTurnId: activeTurn })
      else activeTurn = (await rpc.call('turn/start', params)).turn.id
      send('sent')
      return
    }
    if (m.type !== 'answer') throw new Error('未知操作。')
    const entry = pending.get(m.key)
    if (!entry) throw new Error('这项请求已经处理。')
    let result
    if (entry.method === input) {
      const answers = Object.create(null)
      for (const q of entry.p.questions) {
        const value = m.answers?.[q.id]
        if (typeof value !== 'string' || !value.trim() || value.length > 16000 ||
          (q.options?.length && !q.isOther && !q.options.some(o => o.label === value))) throw new Error('请完成所有问题。')
        answers[q.id] = { answers: [value] }
      }
      result = { answers }
    } else {
      if (!entry.choices.includes(m.decision)) throw new Error('无效的审批选项。')
      result = { decision: m.decision }
    }
    rpc.send({ id: entry.id, result })
    pending.delete(m.key)
    send('resolved', { key: m.key })
  }
  socket.on('message', async data => {
    if (socket.readyState !== 1 || !sessionValid()) return socket.close(1008, 'Login expired')
    if (!ready || busy) return send('error', { text: '连接正在同步，请稍后重试。' })
    busy = true
    try {
      const message = JSON.parse(data)
      const hasImages = typeof message.image === 'string' || (Array.isArray(message.images) && message.images.length > 0)
      if (data.length > 96 * 1024 && !(message.type === 'reply' && hasImages)) {
        throw new Error('消息过大。')
      }
      await action(message)
    }
    catch (error) { send('error', { text: error.message }) }
    finally { busy = false }
  })
  try {
    await rpc.initialize()
    ready = true
    await list()
  } catch (error) {
    send('error', { text: error.message })
    socket.close(1011)
  }
}
