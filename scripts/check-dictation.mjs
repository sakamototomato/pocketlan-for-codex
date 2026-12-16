import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// Runs with the history fixture's simulated socket. No microphone or live thread is used.
export async function checkDictation({ js, wait }) {
  const features = JSON.parse(await readFile(new URL('../features.json', import.meta.url), 'utf8'))
  if (features.dictation !== true) {
    assert.equal(await js('document.querySelector("#dictate, #compose p[role=status]") === null'), true)
    return
  }
  const click = () => js('document.querySelector("#dictate").click()')
  if (!await js('window.isSecureContext')) {
    await click()
    await wait('dictation HTTPS entry', '!!document.querySelector("#compose a[href^=\'https://\']")')
    return
  }
  await js(`window.savedRecognition = window.SpeechRecognition
    window.SpeechRecognition = class {
      start() { window.dictationTest = this; this.onstart() }
      stop() { this.onend() }
      abort() { this.onend() }
      hear(text, isFinal) { this.onresult({results: [{0:{transcript:text}, isFinal}]}) }
    }`)
  const draft = 'document.querySelector("#draft")'
  const lastSent = 'window.testConnections.at(-1).lastSent'
  try {
    await js(`{
      const field = ${draft}
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, '前后')
      field.dispatchEvent(new Event('input', {bubbles: true}))
      field.setSelectionRange(1, 1)
    }`)
    const previous = await js(lastSent)
    await click()
    await js("window.dictationTest.hear('早', false)")
    await wait('interim transcription in draft', draft + '.value === "前早后"')
    await js("window.dictationTest.hear('早上好', true)")
    await click()
    await wait('editable final transcription', draft + '.value === "前早上好后" && !' + draft + '.readOnly')
    assert.deepEqual(await js(lastSent), previous, 'stopping dictation must not send')
    await js('document.querySelector("#send").click()')
    await wait('dictated reply sent manually', lastSent + '?.text === "前早上好后"')
    await js('window.testConnections.at(-1).emit({type:"sent"})')
    await wait('sent draft cleared', draft + '.value === ""')
    await js("window.dictationTest.hear('迟到结果', true)")
    assert.equal(await js(draft + '.value'), '')
    await click()
    await js('window.dictationTest.onerror({error:"not-allowed"})')
    await wait('microphone permission explanation', 'document.querySelector("#compose").textContent.includes("允许使用麦克风")')
    await click()
    await js(`window.failedDictation = window.dictationTest
      window.failedDictation.abort = () => { window.failedDictation.released = true }
      window.failedDictation.onerror({error:'aborted'})`)
    await wait('aborted recognition released', 'window.failedDictation.released && document.querySelector("#dictate").getAttribute("aria-pressed") === "false"')
    await click()
    await js("window.failedDictation.onend(); window.failedDictation.hear('旧结果',true); window.dictationTest.hear('重试成功',true)")
    await wait('retry recognizes in the same draft', draft + '.value === "重试成功"')
    await js('window.dictationTest.stop = () => {}')
    await click()
    await wait('stalled stop recovers', '!document.querySelector("#dictate").disabled && document.querySelector("#compose").textContent.includes("未确认结束")')
    await js('document.querySelector("#compose p[role=status] button").click()')
    assert.ok(await js('document.activeElement === ' + draft))
    assert.equal(await js(draft + '.value'), '重试成功')
    assert.deepEqual(await js(lastSent), {type:'reply', text:'前早上好后', images:[]})
  } finally {
    await js('window.SpeechRecognition = window.savedRecognition; delete window.savedRecognition; delete window.dictationTest; delete window.failedDictation')
  }
}
