import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { initialSession, sessionReducer } from './session.mjs'

export function useSession(onExpired, notice, onSent) {
  const [state, dispatch] = useReducer(sessionReducer, undefined, initialSession)
  const [connection, setConnection] = useState(() => ({ threadId: sessionStorage.getItem('thread') }))
  const current = useRef(null)

  const reconnect = useCallback((id) => {
    if (id !== undefined) sessionStorage.setItem('thread', id)
    current.current?.close()
    current.current = null
    dispatch({ type: 'connecting' })
    setConnection({ threadId: sessionStorage.getItem('thread') })
  }, [])

  useEffect(() => {
    const url = new URL('/live', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(url)
    current.current = socket
    let retry,
      frame,
      batch = []
    const flush = () => {
      cancelAnimationFrame(frame)
      frame = undefined
      if (batch.length) dispatch({ type: 'messages', messages: batch })
      batch = []
    }
    notice('')
    socket.onmessage = ({ data }) => {
      if (current.current !== socket) return
      const event = JSON.parse(data)
      if (event.type === 'item' || event.type === 'delta') {
        batch.push(event)
        frame ??= requestAnimationFrame(flush)
        return
      }
      flush()
      if (event.type === 'threads') {
        const thread = event.threads.find((t) => t.id === connection.threadId) ?? event.threads[0]
        event.selected = thread?.id || ''
        if (thread) {
          sessionStorage.setItem('thread', thread.id)
          socket.send(JSON.stringify({ type: 'open', id: thread.id }))
        }
      }
      if (event.type === 'notice' || event.type === 'error') notice(event.text)
      if (event.type === 'activity' && event.error) notice(event.error)
      if (event.type === 'sent') onSent()
      dispatch(event)
    }
    socket.onclose = async () => {
      if (current.current !== socket) return
      flush()
      dispatch({ type: 'disconnected' })
      try {
        const result = await fetch('/session')
        if (result.status === 401 && current.current === socket) return onExpired()
      } catch {}
      if (current.current === socket) retry = setTimeout(reconnect, 1600)
    }
    return () => {
      clearTimeout(retry)
      cancelAnimationFrame(frame)
      current.current = null
      socket.close()
    }
  }, [connection, notice, onExpired, onSent, reconnect])

  function send(event) {
    if (current.current?.readyState !== WebSocket.OPEN) {
      notice('连接已断开，请稍后重试。')
      return false
    }
    current.current.send(JSON.stringify(event))
    dispatch(event)
    notice('')
    return true
  }
  return { state, send, reconnect }
}
