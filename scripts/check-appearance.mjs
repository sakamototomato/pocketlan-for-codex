import assert from 'node:assert/strict'

export async function checkTheme({ call, js, wait, sid }) {
  const system = value => call('Emulation.setEmulatedMedia', {
    features: [{name: 'prefers-color-scheme', value}]
  }, sid)
  const select = async value => {
    await js('document.querySelector("#theme-mode").click()')
    const option = `document.querySelector('[role="option"][data-value="${value}"]')`
    await wait('theme menu open', `!!${option}`)
    await js(`${option}.click()`)
  }
  const expectScheme = color => wait('theme ' + color, `getComputedStyle(document.documentElement).colorScheme === '${color}'`)

  assert.equal(await js('document.querySelector("#theme-mode").dataset.value'), 'system')
  await system('light')
  await expectScheme('light')
  const lightSurface = await js('getComputedStyle(document.body).backgroundColor')
  await system('dark')
  await expectScheme('dark')
  assert.notEqual(await js('getComputedStyle(document.body).backgroundColor'), lightSurface)
  await select('light')
  await expectScheme('light')
  assert.equal(await js('getComputedStyle(document.body).backgroundColor'), lightSurface)
  await js('window.beforeThemeReload = true')
  await call('Page.reload', {}, sid)
  await wait('manual theme survives reload', '!window.beforeThemeReload && document.querySelector("#theme-mode")?.dataset.value === "light" && getComputedStyle(document.documentElement).colorScheme === "light"')
  await select('dark')
  await system('light')
  await expectScheme('dark')
  await select('system')
  await expectScheme('light')
  await wait('login ready after reload', 'document.querySelector("#login button")?.disabled === false')
}

export async function checkHeader({ call, js, wait, sid }) {
  const toggle = 'document.querySelector("#toggle-thread-panel")'
  const toolbar = 'document.querySelector("#thread-toolbar")'
  const headerLayout = () => js(`['header', '#header-content', '#theme-mode', '#logout', '#toggle-thread-panel'].map(selector => {
    const {x, y, width, height} = document.querySelector(selector).getBoundingClientRect()
    return [x, y, width, height]
  })`)
  const historyHeight = () => js('document.querySelector("#history").clientHeight')
  await js('document.querySelector("#draft").focus()')
  await call('Input.insertText', { text: '保留草稿' }, sid)
  const expanded = await historyHeight()
  const layout = await headerLayout()
  assert.ok(layout.every(([, , width, height]) => width > 0 && height > 0))
  await js(`${toggle}.click()`)
  await wait('session panel collapsed', `${toolbar}.getBoundingClientRect().height === 0 && ${toggle}.getAttribute("aria-expanded") === "false"`)
  assert.ok(await js(`(() => {
    const status = document.querySelector('#compose #status').getBoundingClientRect()
    return status.height > 0 && status.top >= 0 && status.bottom <= document.querySelector('#draft').getBoundingClientRect().top
  })()`), 'session status should remain visible above the draft')
  assert.deepEqual(await headerLayout(), layout, 'header and controls should stay in place')
  assert.ok(await historyHeight() > expanded)
  await js(`${toggle}.click()`)
  await wait('restored session panel and draft', `${toolbar}.getBoundingClientRect().height > 0 && document.querySelector("#draft").value === "保留草稿"`)
  await js(`${toggle}.click()`)
  await js('window.beforeHeaderReload = true')
  await call('Page.reload', {}, sid)
  await wait('collapsed session panel survives reload', `!window.beforeHeaderReload && ${toggle}?.getAttribute("aria-expanded") === "false" && ${toolbar}?.hidden`)
  await js(`${toggle}.click()`)
  await wait('session panel reopened', `${toolbar}.getBoundingClientRect().height > 0`)
}

export async function checkComposerAlignment(js) {
  assert.equal(await js('getComputedStyle(document.querySelector("#draft")).resize'), 'none')
  const rects = await js(`['button[aria-label="添加图片"]', '#draft', '#send'].map(selector => {
    const { top, bottom } = document.querySelector(selector).getBoundingClientRect()
    return [top, bottom]
  })`)
  assert.deepEqual(rects[0], rects[1], 'image button and draft should align')
  assert.deepEqual(rects[1], rects[2], 'draft and send button should align')
}
