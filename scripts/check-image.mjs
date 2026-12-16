import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'

// A large PNG exercises the attachment transport. Only the pixels contain the answer.
async function selectTestImages(numbers, paste) {
  const canvas = document.createElement('canvas')
  canvas.width = 500
  canvas.height = 240
  const ctx = canvas.getContext('2d')
  const noise = ctx.createImageData(500, 100)
  for (let offset = 0; offset < noise.data.length; offset += 4) {
    for (let i = 0; i < 3; i++) noise.data[offset + i] = Math.floor(Math.random() * 256)
    noise.data[offset + 3] = 255
  }
  ctx.putImageData(noise, 0, 140)
  const files = new DataTransfer()
  let size = 0
  for (const digits of numbers) {
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, 140)
    ctx.fillStyle = 'black'
    ctx.font = 'bold 96px monospace'
    ctx.fillText(digits, 60, 112)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    files.items.add(new File([blob], 'example.png', { type: blob.type }))
    size += blob.size
  }
  if (paste) {
    document.querySelector('#draft').dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData: files }))
    return size
  }
  const input = document.querySelector('#image-file')
  input.files = files.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
  return size
}

export async function checkImage({ js, wait, pc, thread }) {
  const digits = [1, 2, 3].map(n => String(randomInt(n * 100000, (n + 1) * 100000)))
  const pick = (numbers, paste = false) => js('(' + selectTestImages.toString() + ')(' + JSON.stringify(numbers) + ',' + paste + ')')
  assert.equal(await js('document.querySelector("#image-file").multiple'), true)
  assert.ok(await pick([digits[0], '000000']) > 2 * 96 * 1024)
  await wait('multiple image previews', 'document.querySelectorAll("#compose img").length === 2')
  await js('document.querySelector("button[aria-label=\'移除第 2 张图片\']").click()')
  await wait('only selected image removed', 'document.querySelectorAll("#compose img").length === 1')
  await pick(digits.slice(1), true)
  await wait('two pasted images appended', 'document.querySelectorAll("#compose img").length === 3 && !document.querySelector("#send").disabled && !document.querySelector("#draft").value')
  await js('document.querySelector("#send").click()')
  await wait('image acknowledged', '!document.querySelector("#compose img")')
  await wait('model read all three images in order', 'Array.from(document.querySelectorAll(".agentMessage p")).some(p => /' + digits.join('[\\s\\S]*') + '/.test(p.textContent))')
  const result = await pc.call('thread/read', { threadId: thread, includeTurns: true })
  assert.ok(result.thread.turns.some(t => t.items.some(i => i.type === 'userMessage' &&
    i.content.filter(c => c.type === 'image' || c.type === 'localImage').length === digits.length)))
}
