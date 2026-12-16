export function initialSession() {
  return {
    threads: [],
    selected: '',
    status: '正在连接',
    online: false,
    items: new Map(),
    requests: new Map(),
    pending: new Set(),
    sending: false,
  }
}

export function sessionReducer(state, event) {
  switch (event.type) {
    case 'connecting':
      return initialSession()
    case 'disconnected':
      return {
        ...state,
        status: '连接中断，正在重连',
        online: false,
        sending: false,
        requests: new Map(),
        pending: new Set(),
      }
    case 'threads':
      return {
        ...state,
        threads: event.threads,
        selected: event.selected,
        status: event.selected ? '正在同步' : '没有运行中的会话',
      }
    case 'snapshot': {
      const items = new Map(event.items.map((item) => [item.id, item]))
      // A resumed thread can emit new rows before its history arrives.
      for (const [id, live] of state.items) {
        const saved = items.get(id)
        if (
          !saved ||
          (live.kind === 'agentMessage' &&
            live.text.startsWith(saved.text) &&
            live.text.length > saved.text.length)
        ) {
          items.set(id, live)
        }
      }
      return { ...state, items, online: true, status: event.active ? '正在执行' : '已同步' }
    }
    case 'messages': {
      const items = new Map(state.items)
      for (const message of event.messages) {
        if (message.type === 'item') items.set(message.item.id, message.item)
        else {
          const item = items.get(message.id) ?? {
            id: message.id,
            kind: 'agentMessage',
            turnId: message.turnId,
            text: '',
          }
          items.set(item.id, { ...item, text: item.text + message.text })
        }
      }
      return { ...state, items }
    }
    case 'activity':
      return { ...state, status: event.active ? '正在执行' : '已同步' }
    case 'request':
      return { ...state, requests: new Map(state.requests).set(event.key, event) }
    case 'answer':
      return { ...state, pending: new Set(state.pending).add(event.key) }
    case 'resolved': {
      const requests = new Map(state.requests)
      const pending = new Set(state.pending)
      requests.delete(event.key)
      pending.delete(event.key)
      return { ...state, requests, pending }
    }
    case 'reply':
      return { ...state, sending: true }
    case 'sent':
      return { ...state, sending: false }
    case 'error':
      return { ...state, sending: false, pending: new Set() }
    default:
      return state
  }
}
