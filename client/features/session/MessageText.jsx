import { webUrl } from '../../../shared/web-link.mjs'
import { useLanguage } from '../../i18n'

// Keep code literal. The other alternatives match citations, named links and bare web URLs.
const tokens =
  /(`+)[\s\S]*?\1|\uE200cite((?:\uE202\w+)+)\uE201|\[([^\]\n]+)\]\((https?:\/\/(?:[^\s()<>]|\([^\s()<>]*\))+)\)|(https?:\/\/[^\s<>"'`\uE200，。；！？、（）【】《》]+)/gi

function link(href, label, key) {
  return (
    <a
      key={key}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline decoration-current underline-offset-2"
    >
      {label}
    </a>
  )
}

function pageLinks(pages, prefix) {
  const links = []
  const seen = new Set()
  for (const page of pages) {
    const url = webUrl(page.href)
    if (!url || seen.has(url.href)) continue
    seen.add(url.href)
    if (links.length) links.push('、')
    links.push(link(url.href, page.title || url.host + url.pathname.replace(/\/$/, ''), prefix + url.href))
  }
  return links
}

export default function MessageText({ text, isReply, sources }) {
  const { t } = useLanguage()
  // A delta may stop anywhere in the opening marker or its reference IDs.
  const body = isReply ? text.replace(/\uE200(?:c(?:i(?:t(?:e(?:\uE202\w*)*)?)?)?)?$/i, '') : text
  const parts = []
  let end = 0
  let missing = false
  for (const match of body.matchAll(tokens)) {
    const [raw, code, refs, label, namedUrl, bareUrl] = match
    parts.push(body.slice(end, match.index))
    end = match.index + raw.length
    if (refs && isReply) {
      const pages = []
      for (const ref of refs.slice(1).split('\uE202')) {
        const page = sources?.byRef.get(ref)
        if (page) pages.push(page)
        else missing = true
      }
      if (pages.length) parts.push('〔', ...pageLinks(pages, String(match.index)), '〕')
    } else if (code || refs) {
      parts.push(raw)
    } else {
      let address = namedUrl || bareUrl.replace(/[.,;:!?]+$/, '')
      if (bareUrl) {
        for (const [open, close] of [
          ['(', ')'],
          ['[', ']'],
        ]) {
          const extra = address.split(close).length - address.split(open).length
          if (extra > 0) address = address.replace(new RegExp(`\\${close}{1,${extra}}$`), '')
        }
      }
      const url = webUrl(address)
      parts.push(url ? link(url.href, label || address, match.index) : raw)
      if (url && bareUrl) parts.push(raw.slice(address.length))
    }
  }
  parts.push(body.slice(end))
  if (missing) {
    const hasVisits = Boolean(sources?.visited.length)
    const links = pageLinks((hasVisits ? sources.visited : sources?.results) ?? [], 'related-')
    parts.push(
      <span key="visited" className="mt-1 block text-xs leading-5 text-secondary">
        {t(links.length ? (hasVisits ? '本轮查阅：' : '本轮搜索结果：') : '此引用未附网址')}
        {links}
      </span>,
    )
  }
  return parts
}
