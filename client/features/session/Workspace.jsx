import { Input, Textarea } from '@headlessui/react'
import { ArrowUp, ImagePlus, Mic, RefreshCw, Square } from 'lucide-react'
import { useCallback, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { imageTypes, maxImages } from '../../../shared/image.mjs'
import ChoiceField from '../../components/ui/ChoiceField'
import IconButton from '../../components/ui/IconButton'
import { useLanguage } from '../../i18n'
import { attachmentReducer, emptyAttachments } from './attachments.mjs'
import History from './History'
import ImageAttachments from './ImageAttachments'
import RequestCard from './RequestCard'
import { useDictation } from './useDictation'
import { useSession } from './useSession'

export default function Workspace({ onExpired, notice, panelCollapsed }) {
  const { t } = useLanguage()
  const [draft, setDraft] = useState('')
  const draftField = useRef(null)
  const { enabled: dictationEnabled, phase, feedback, toggle, cancel } = useDictation(setDraft)
  const [attachments, dispatch] = useReducer(attachmentReducer, emptyAttachments)
  const nextId = useRef(0)
  function addFiles(files) {
    const items = Array.from(files, (file) => ({ file, id: nextId.current++ }))
    if (items.length) dispatch({ type: 'add', items })
  }
  const picker = useRef(null)
  const submitted = useRef(null)
  const draftThread = useRef(null)
  const onSent = useCallback(() => {
    const sent = submitted.current
    if (!sent) return
    submitted.current = null
    setDraft((value) => (value === sent.text ? '' : value))
    dispatch({ type: 'remove', ids: sent.ids })
  }, [])
  const { state, reconnect, send } = useSession(onExpired, notice, onSent)
  const thread = state.threads.find((t) => t.id === state.selected)
  useLayoutEffect(() => {
    if (!state.selected) return
    if (draftThread.current && draftThread.current !== state.selected) {
      cancel()
      setDraft('')
      dispatch({ type: 'clear' })
    }
    draftThread.current = state.selected
  }, [state.selected, cancel])
  const canSend =
    state.online &&
    !state.sending &&
    attachments.items.every((item) => item.url) &&
    (!!draft.trim() || attachments.items.length > 0)
  function reply(event) {
    event.preventDefault()
    const text = event.currentTarget.elements.draft.value
    if (canSend && send({ type: 'reply', text, images: attachments.items.map((item) => item.url) })) {
      cancel()
      submitted.current = { text, ids: attachments.items.map((item) => item.id) }
    }
  }
  return (
    <section
      id="workspace"
      aria-label={t('会话工作区')}
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-box border border-base-300 bg-base-100 shadow-sm"
    >
      <div
        id="thread-toolbar"
        hidden={panelCollapsed}
        className="shrink-0 border-b border-base-300 px-4 py-3 sm:px-6"
      >
        <label className="mb-2 block text-sm font-semibold" htmlFor="threads">
          {t('当前会话')}
        </label>
        <div className="flex gap-2">
          <ChoiceField
            id="threads"
            label={t('选择 PC 会话')}
            options={state.threads.map((thread) => ({
              value: thread.id,
              label: thread.name || t('未命名会话'),
              description: thread.cwd,
            }))}
            value={state.selected}
            onChange={(id) => {
              if (id === state.selected) return
              cancel()
              setDraft('')
              dispatch({ type: 'clear' })
              reconnect(id)
            }}
          />
          <IconButton id="refresh" icon={RefreshCw} label={t('刷新会话')} onClick={() => reconnect()} />
        </div>
        <div id="path" className="mt-1.5 break-all font-mono text-xs text-secondary empty:hidden">
          {thread?.cwd}
        </div>
      </div>
      <History items={state.items} />
      <div id="requests" className="max-h-[40%] shrink-0 overflow-auto px-4 empty:hidden sm:px-6">
        {Array.from(state.requests.values(), (request) => (
          <RequestCard
            key={request.key}
            request={request}
            item={state.items.get(request.itemId)}
            pending={state.pending.has(request.key)}
            send={send}
          />
        ))}
      </div>
      <form
        id="compose"
        className="shrink-0 space-y-2 border-t border-base-300 bg-base-100 px-3 py-3 sm:px-5"
        onSubmit={reply}
      >
        <ImageAttachments items={attachments.items} error={attachments.error} dispatch={dispatch} />
        <div
          id="status"
          role="status"
          aria-label={t('当前会话状态')}
          className={`badge flex h-auto w-fit gap-1.5 border-0 px-2 py-1 text-xs ${state.online ? 'bg-success text-success-content' : 'bg-base-200 text-secondary'}`}
        >
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
          {t(state.status)}
        </div>
        {dictationEnabled && (
          <p role="status" className="text-xs leading-5 text-secondary empty:hidden">
            {t(feedback) ||
              t(
                {
                  starting: '正在启动麦克风…',
                  listening: '正在听写，点方块结束。',
                  stopping: '正在结束听写…',
                }[phase],
              )}
            {feedback && !window.isSecureContext && (
              <a
                className="link link-primary ml-1"
                href={`https://${location.host}/`}
                target="_blank"
                rel="noreferrer"
              >
                {t('打开 HTTPS 入口')}
              </a>
            )}
            {feedback && (
              <button
                type="button"
                className="link link-primary ml-1"
                onClick={() => draftField.current.focus()}
              >
                {t('点此输入，再点输入法麦克风')}
              </button>
            )}
          </p>
        )}
        <div className="flex items-stretch gap-2">
          <Input
            id="image-file"
            ref={picker}
            type="file"
            multiple
            accept={imageTypes.join(',')}
            hidden
            onChange={(event) => {
              addFiles(event.target.files)
              event.target.value = ''
            }}
          />
          <IconButton
            icon={ImagePlus}
            label={t('添加图片')}
            title={t('添加图片（最多 {max} 张，单张 8 MiB，合计 10 MiB）', { max: maxImages })}
            onClick={() => picker.current.click()}
          />
          <Textarea
            ref={draftField}
            className="textarea textarea-bordered max-h-28 min-h-11 min-w-0 flex-1 resize-none py-[11px] text-base leading-5 [field-sizing:content]"
            id="draft"
            name="draft"
            aria-label={t('回复会话')}
            placeholder={t('回复这段会话…')}
            rows={1}
            maxLength={16000}
            value={draft}
            onChange={(e) => {
              cancel()
              setDraft(e.target.value)
            }}
            onPaste={(event) => {
              const pasted = Array.from(event.clipboardData.files).filter((item) =>
                item.type.startsWith('image/'),
              )
              if (pasted.length) {
                event.preventDefault()
                addFiles(pasted)
              }
            }}
          />
          {dictationEnabled && (
            <IconButton
              id="dictate"
              label={t(phase === 'idle' ? '语音输入' : '结束听写')}
              icon={phase === 'idle' ? Mic : Square}
              variant={phase === 'idle' ? 'secondary' : 'primary'}
              aria-pressed={phase !== 'idle'}
              disabled={state.sending || phase === 'stopping'}
              onClick={() => toggle(draftField.current)}
            />
          )}
          <IconButton
            id="send"
            icon={ArrowUp}
            label={t('发送')}
            type="submit"
            variant="primary"
            disabled={!canSend}
          />
        </div>
      </form>
    </section>
  )
}
