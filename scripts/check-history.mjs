import assert from 'node:assert/strict'
import { displayItem } from '../lib/bridge.mjs'
import { checkDictation } from './check-dictation.mjs'

// Inject only into the temporary browser tab to control snapshot and stream timing.
function installSocket() {
  window.testConnections = []
  window.WebSocket = class {
    static OPEN = 1
    readyState = 1
    constructor() { window.testConnections.push(this) }
    emit(message) { this.onmessage({ data: JSON.stringify(message) }) }
    send(data) { this.lastSent = JSON.parse(data) }
    close() {
      if (this.readyState === 3) return
      this.readyState = 3
      this.onclose?.()
    }
  }
}

export async function checkHistory({ js, wait }) {
  await js('window.originalWebSocket = window.WebSocket')
  await js('(' + installSocket.toString() + ')()')
  try {
    await js('document.querySelector("#refresh").click()')
    await wait('history fixture connected', 'window.testConnections?.length === 1')
    const emit = message => js('window.testConnections.at(-1).emit(' + JSON.stringify(message) + ')')
    const name = '长会话标题'.repeat(15)
    const cwd = 'Y:/' + 'long-folder-name/'.repeat(14)
    const threads = { type: 'threads', threads: [
      { id: 'fixture', name, cwd },
      ...Array.from({length: 12}, (_, i) => ({id: 'extra-' + i, name: '会话 ' + i, cwd}))
    ] }
    const items = Array.from({ length: 100 }, (_, n) => ({ id: String(n), kind: 'agentMessage', text: '历史消息 ' + n }))
    const citation = '\uE200cite\uE202turn616330view0\uE202turn257853view0\uE201'
    items[0].text = '说明。' + citation + '后续文字。'
    items[0].turnId = 'with-refs'
    items[1] = { ...items[1], kind: 'userMessage', text: citation }
    items[2] = { ...items[2], kind: 'commandExecution', text: citation }
    items[3] = { ...items[3], kind: 'userMessage', text: '[指南](https://example.org/docs) 和 https://example.org/wiki/A_(B)。' }
    items.push(displayItem({ id: 'search', type: 'webSearch', results: [
      { ref_id: 'turn616330view0', url: 'https://lucide.dev/license', title: 'Lucide' },
      { ref_id: 'turn257853view0', url: 'https://headlessui.com/react/listbox', title: 'Listbox' },
      { ref_id: 'turn616330view0', url: 'javascript:alert(1)' }
    ] }, 'with-refs'))
    const visited = displayItem({ id: 'visited', type: 'webSearch', action: { type: 'openPage', url: 'https://vite.dev/guide/' } }, 'legacy')
    items.push(visited)
    await emit(threads)
    await emit({ type: 'delta', id: 'live', turnId: 'legacy', text: '新消息' })
    await emit({ type: 'snapshot', id: 'fixture', active: true, items })
    await wait('early live row preserved', 'document.querySelectorAll("#history article").length === 101')
    assert.equal(await js('document.querySelector("#history .agentMessage p").textContent'), '说明。〔Lucide、Listbox〕后续文字。')
    assert.deepEqual(await js('Array.from(document.querySelectorAll("#history .agentMessage:first-child a"), a => [a.href,a.target])'), [
      ['https://lucide.dev/license','_blank'], ['https://headlessui.com/react/listbox','_blank']
    ])
    assert.deepEqual(await js('Array.from(document.querySelectorAll("#history .userMessage a"), a => [a.textContent,a.href])'), [
      ['指南','https://example.org/docs'], ['https://example.org/wiki/A_(B)','https://example.org/wiki/A_(B)']
    ])
    assert.equal(await js('document.querySelector("#history .userMessage p").textContent'), citation)
    assert.equal(await js('document.querySelector("#history .commandExecution pre").textContent'), citation)
    await js('document.querySelector("#threads").click()')
    await wait('long thread menu open', '!!document.querySelector("[role=option]")')
    const layout = await js(`(() => {
      const option = document.querySelector('[role=option]')
      const r = option.getBoundingClientRect()
      const menu = option.closest('[role=listbox]')
      return { text: option.textContent, fits: r.width > 100 && r.left >= 0 && r.right <= innerWidth && option.scrollWidth <= option.clientWidth, size: getComputedStyle(option).fontSize, scrollable: menu.scrollHeight > menu.clientHeight }
    })()`)
    assert.ok(layout.fits && layout.text.includes(name) && layout.text.includes(cwd))
    assert.equal(layout.size, '14px')
    assert.ok(layout.scrollable)
    await js('document.querySelector("[role=option]").click()')
    await emit({ type:'request', key:'test-form', kind:'questions', questions:[
      {id:'choice', question:'选择方案', options:[{label:'方案 A', description:'使用已有设置'}]},
      {id:'custom', question:'补充说明', isOther:true, options:[{label:'建议', description:'或填写其他内容'}]},
    ]})
    await wait('question fields displayed', '!!document.querySelector("input[name=custom]")')
    await js(`{const input = document.querySelector("input[name=custom]"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,"自定义内容"); input.dispatchEvent(new Event("input",{bubbles:true})); input.blur()}`)
    await js('document.querySelector("#requests button[value=submit]").click()')
    await wait('required listbox validated','!!document.querySelector("#requests [role=alert]")')
    await js('document.querySelector("[data-question=choice] button").click()')
    await wait('question options open','!!document.querySelector("[role=option][data-value]")')
    await js('document.querySelector("[role=option][data-value]").click()')
    await js('document.querySelector("#requests button[value=submit]").click()')
    await wait('answers submitted','window.testConnections[0].lastSent?.type === "answer"')
    assert.deepEqual(await js('window.testConnections[0].lastSent.answers'), {choice:'方案 A', custom:'自定义内容'})
    await emit({type:'resolved', key:'test-form'})
    const el = 'document.querySelector("#history")'
    assert.ok(await js(el + '.scrollTop > 0'))
    await js(el + '.scrollTop = 20')
    await js('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
    await emit({ type: 'delta', id: 'live', text: '继续' + citation.slice(0, -5) })
    await wait('stream updated', 'document.querySelector("#history article:last-child p").textContent === "新消息继续"')
    await emit({ type: 'delta', id: 'live', text: citation.slice(-5) })
    const rendered = '新消息继续本轮查阅：vite.dev/guide'
    await wait('streamed citation rendered', 'document.querySelector("#history article:last-child p").textContent === ' + JSON.stringify(rendered))
    assert.equal(await js(el + '.scrollTop'), 20)
    await js('window.testConnections[0].close()')
    await wait('automatic reconnection', 'window.testConnections.length === 2')
    await emit(threads)
    const latest = { id: 'live', kind: 'agentMessage', turnId: 'legacy', text: '新消息继续' + citation }
    await emit({ type: 'item', item: latest })
    await emit({ type: 'snapshot', id: 'fixture', active: false, items: [...items, latest] })
    await js('window.testConnections[0].emit({type:"delta",id:"stale",text:"旧连接"})')
    await wait('reconnected history synchronized', 'document.querySelector("#status").textContent === "已同步"')
    assert.equal(await js(el + '.children.length'), 101)
    assert.equal(await js(el + '.lastElementChild.querySelector("p").textContent'), rendered)
    assert.equal(await js(el + '.lastElementChild.querySelector("a").href'), 'https://vite.dev/guide/')
    await checkDictation({ js, wait })
    console.log('PASS scroll position, early live events, reconnect snapshot and stale socket isolation')
  } finally {
    await js('window.WebSocket = window.originalWebSocket')
  }
}
