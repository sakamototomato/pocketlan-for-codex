import { X } from 'lucide-react'
import { useEffect } from 'react'
import { imageFormatError, maxImages, validatedImageBytes } from '../../../shared/image.mjs'
import IconButton from '../../components/ui/IconButton'
import { useLanguage } from '../../i18n'

function ImagePreview({ item, index, dispatch }) {
  const { t } = useLanguage()
  const { id, file, url } = item
  useEffect(() => {
    let active = true
    const reader = new FileReader()
    const fail = (message) => {
      if (active) dispatch({ type: 'failed', id, error: { file: file.name, reason: message } })
    }
    reader.onerror = () => fail('无法读取图片，请重新选择。')
    reader.onload = async () => {
      try {
        const result = reader.result
        validatedImageBytes(result)
        const preview = new Image()
        preview.src = result
        await preview.decode()
        if (active) dispatch({ type: 'ready', id, url: result })
      } catch {
        fail(imageFormatError)
      }
    }
    reader.readAsDataURL(file)
    return () => {
      active = false
      reader.abort()
    }
  }, [id, file, dispatch])

  return (
    <li className="flex w-40 shrink-0 items-center gap-2 rounded-lg bg-base-200 p-1.5">
      {url && (
        <img
          src={url}
          alt={t('第 {n} 张待发送图片', { n: index + 1 })}
          className="size-12 shrink-0 rounded object-contain"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs" title={file.name}>
          {index + 1}. {url ? file.name : t('读取中…')}
        </p>
        <IconButton
          icon={X}
          variant="ghost"
          label={t('移除第 {n} 张图片', { n: index + 1 })}
          onClick={() => dispatch({ type: 'remove', ids: [id] })}
        />
      </div>
    </li>
  )
}

export default function ImageAttachments({ items, error, dispatch }) {
  const { t } = useLanguage()
  return (
    <>
      {!!items.length && (
        <div>
          <p className="text-xs text-secondary">
            {t('已选 {n}/{max} 张', { n: items.length, max: maxImages })}
          </p>
          <ul aria-label={t('待发送图片')} className="mt-1 flex min-w-0 gap-2 overflow-x-auto">
            {items.map((item, index) => (
              <ImagePreview key={item.id} item={item} index={index} dispatch={dispatch} />
            ))}
          </ul>
        </div>
      )}
      {error && (
        <p role="alert" className="break-words text-sm text-error-content">
          {t('未添加「{file}」。{reason}', { file: error.file, reason: t(error.reason, { max: maxImages }) })}
        </p>
      )}
    </>
  )
}
