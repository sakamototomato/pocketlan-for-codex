import { useCallback, useEffect, useState } from 'react'

export function useAuth() {
  const [signedIn, setSignedIn] = useState(false)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const signedOut = useCallback(() => {
    setSignedIn(false)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetch('/session', { signal: controller.signal })
      .then((response) => {
        setSignedIn(response.ok)
      })
      .catch(() => {
        if (!controller.signal.aborted) setNotice('无法连接 PC。')
      })
      .finally(() => {
        if (!controller.signal.aborted) setReady(true)
      })
    return () => controller.abort()
  }, [])

  async function login(event) {
    event.preventDefault()
    if (busy || !ready) return
    const form = event.currentTarget
    const password = form.elements.password.value
    setBusy(true)
    try {
      const response = await fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (!response.ok)
        throw new Error(
          response.status === 401
            ? '密码不正确。'
            : response.status === 429
              ? '尝试次数过多，请一分钟后再试。'
              : '登录失败，请重试。',
        )
      form.reset()
      setSignedIn(true)
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBusy(false)
    }
  }
  async function logout() {
    try {
      if (!(await fetch('/logout', { method: 'POST' })).ok) throw new Error()
      signedOut()
      setNotice('')
    } catch {
      setNotice('退出失败，请重试。')
    }
  }
  return {
    signedIn,
    ready,
    busy,
    notice,
    setNotice,
    signedOut,
    login,
    logout,
  }
}
