import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import features from '../../../features.json'
import { useLanguage } from '../../i18n'

const enabled = features.dictation === true

const errors = {
  aborted: '浏览器取消了本次识别，请重试或改用输入法听写。',
  'not-allowed': '请在浏览器的网站设置中允许使用麦克风。',
  'service-not-allowed': '浏览器的语音服务不可用，可使用系统键盘听写。',
  'audio-capture': '未能使用麦克风，请检查设备后重试。',
  'no-speech': '没有听到声音，点麦克风可以重试。',
  network: '语音服务连接失败，请检查网络或使用系统键盘听写。',
  'language-not-supported': '语音服务不支持所选语言，可使用系统键盘听写。',
}

export function useDictation(setDraft) {
  const { language, t } = useLanguage()
  const active = useRef(null)
  const timer = useRef(null)
  const [phase, setPhase] = useState('idle')
  const [feedback, setFeedback] = useState('')
  const release = useCallback((abort) => {
    clearTimeout(timer.current)
    const session = active.current
    active.current = null
    if (session && abort) {
      try {
        session.abort()
      } catch {
        // Some engines already closed the microphone before reporting the error.
      }
    }
    setPhase('idle')
  }, [])
  const cancel = useCallback(() => {
    if (!enabled) return
    release(true)
    setFeedback('')
  }, [release])

  function timeout(session, delay, message) {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (active.current !== session) return
      release(true)
      setFeedback(message)
    }, delay)
  }

  useLayoutEffect(() => {
    if (!enabled) return
    window.addEventListener('pagehide', cancel)
    return () => {
      window.removeEventListener('pagehide', cancel)
      cancel()
    }
  }, [cancel])

  useLayoutEffect(() => {
    if (phase !== 'listening') return
    function onHidden() {
      if (document.hidden) cancel()
    }
    document.addEventListener('visibilitychange', onHidden)
    return () => document.removeEventListener('visibilitychange', onHidden)
  }, [phase, cancel])

  function toggle(field) {
    if (!enabled) return
    if (active.current) {
      if (phase !== 'stopping') {
        setPhase('stopping')
        const session = active.current
        session.onstart = null
        timeout(session, 2500, '语音服务未确认结束，已保留草稿。')
        try {
          session.stop()
        } catch {
          release(true)
          setFeedback('语音服务已中断，已保留草稿。')
        }
      }
      return
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!window.isSecureContext) {
      setFeedback('请使用受信任的 HTTPS 入口，或使用系统键盘听写。')
      return
    }
    if (!Recognition) {
      setFeedback('此浏览器未提供网页语音识别，可点输入框使用系统键盘听写。')
      return
    }
    const fieldAtStart = field.value
    const before = fieldAtStart.slice(0, field.selectionStart)
    const after = fieldAtStart.slice(field.selectionEnd)
    const room = field.maxLength - before.length - after.length
    if (room <= 0) {
      setFeedback('草稿已达字数上限，请先删减文字。')
      return
    }
    setFeedback('')
    try {
      const session = new Recognition()
      active.current = session
      session.lang = language
      session.continuous = true
      session.interimResults = true
      let heard = false
      session.onstart = () => {
        if (active.current !== session) return
        clearTimeout(timer.current)
        setPhase('listening')
      }
      session.onresult = ({ results }) => {
        if (active.current !== session) return
        // Each event includes earlier segments and can revise the current one.
        const words = Array.from(results, (result) => result[0].transcript).join('')
        if (words) heard = true
        setDraft(words ? before + words.slice(0, room) + after : fieldAtStart)
        if (words.length > room) {
          cancel()
          setFeedback('草稿已达字数上限，听写已停止。')
        }
      }
      session.onerror = ({ error, message }) => {
        if (active.current !== session) return
        release(true)
        setFeedback(
          errors[error] || t('语音服务返回错误：{error}。', { error: error || message || t('未提供原因') }),
        )
      }
      session.onend = () => {
        if (active.current !== session) return
        release(false)
        if (!heard) setFeedback('听写已结束，未收到文字。请重试或改用输入法听写。')
      }
      setPhase('starting')
      timeout(session, 15000, '语音服务启动超时，请检查麦克风权限或改用输入法听写。')
      session.start()
    } catch (error) {
      release(true)
      setFeedback(
        t('无法启动语音识别（{error}），请检查麦克风权限或改用输入法听写。', {
          error: error.name || t('未知错误'),
        }),
      )
    }
  }
  return { enabled, phase, feedback, toggle, cancel }
}
