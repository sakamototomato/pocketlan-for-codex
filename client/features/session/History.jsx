import { memo, useLayoutEffect, useRef } from 'react'
import { useLanguage } from '../../i18n'
import { itemText } from './itemText'
import MessageText from './MessageText'

const labels = {
  agentMessage: 'Codex',
  userMessage: '你',
  commandExecution: '终端命令',
  fileChange: '文件变更',
  plan: '计划',
}

const Message = memo(function Message({ item, sources }) {
  const { t } = useLanguage()
  const tool = item.kind === 'commandExecution' || item.kind === 'fileChange'
  return (
    <article
      className={`${item.kind} mb-4 max-w-full [overflow-wrap:anywhere] ${item.kind === 'userMessage' ? 'ml-auto w-fit rounded-2xl rounded-br-md bg-success px-4 py-2.5 text-success-content' : 'px-1'}`}
    >
      {tool ? (
        <details className="rounded-xl border border-base-300 bg-base-200 px-3 py-2">
          <summary className="cursor-pointer text-sm font-semibold">{t(labels[item.kind])}</summary>
          <pre className="mt-2 whitespace-pre-wrap font-mono text-xs leading-6">{itemText(item)}</pre>
        </details>
      ) : (
        <>
          <strong className="text-xs font-semibold text-primary">{t(labels[item.kind])}</strong>
          <p className="mt-1 whitespace-pre-wrap text-[0.95rem] leading-7">
            <MessageText text={itemText(item)} isReply={item.kind === 'agentMessage'} sources={sources} />
          </p>
        </>
      )}
    </article>
  )
})

const History = memo(function History({ items }) {
  const { t } = useLanguage()
  const list = useRef(null)
  const following = useRef(true)
  useLayoutEffect(() => {
    if (!items.size) following.current = true
    if (following.current) list.current.scrollTop = list.current.scrollHeight
  }, [items])
  function scroll({ currentTarget: el }) {
    following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }
  const sourcesByTurn = new Map()
  const messages = []
  for (const item of items.values()) {
    if (item.kind !== 'webSearch') {
      messages.push(item)
      continue
    }
    const sources = sourcesByTurn.get(item.turnId) ?? { byRef: new Map(), visited: [], results: [] }
    for (const page of item.pages) {
      if (page.ref) sources.byRef.set(page.ref, page)
      if (page.visited) sources.visited.push(page)
      else sources.results.push(page)
    }
    sourcesByTurn.set(item.turnId, sources)
  }
  return (
    <section
      id="history"
      className="min-h-12 flex-1 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-gutter:stable] sm:px-6"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users scroll this overflow region independently of the composer.
      tabIndex={0}
      aria-label={t('会话记录')}
      ref={list}
      onScroll={scroll}
    >
      {messages.map((item) => (
        <Message
          key={item.id}
          item={item}
          sources={item.text?.includes('\uE200cite') ? sourcesByTurn.get(item.turnId) : undefined}
        />
      ))}
    </section>
  )
})

export default History
