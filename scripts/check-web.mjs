import { CodexClient } from '../lib/codex.mjs'
import { checkHistory } from './check-history.mjs'
import { checkImage } from './check-image.mjs'
import { checkTheme, checkHeader, checkComposerAlignment } from './check-appearance.mjs'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
const site='https://' + (process.env.CODEX_LAN_NAME || 'codex') + '.local'
const profile=await mkdtemp(join(tmpdir(),'home-pc-edge-'))
const browser=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--remote-debugging-pipe','--disable-gpu','--no-first-run','--no-proxy-server','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']})
const pending=new Map()
let seq=0,buffer='',sid
browser.stdio[4].setEncoding('utf8')
browser.stdio[4].on('data',s=>{
 buffer+=s; let pos
 while((pos=buffer.indexOf('\0'))>=0){
 const msg=JSON.parse(buffer.slice(0,pos)); buffer=buffer.slice(pos+1)
 const p=pending.get(msg.id);if(p){pending.delete(msg.id);clearTimeout(p.timer); if(msg.error)p.reject(Error(msg.error.message));else p.resolve(msg.result)}
 }
})
function call(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>reject(Error('Browser timed out: '+method)),10000);pending.set(id,{resolve,reject,timer});browser.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0')})}
async function js(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sid);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);return r.result.value}
async function wait(label,expr){for(let i=0;i<200;i++){try{if(await js(expr)){console.log(label);return}}catch{} await sleep(300)}console.log('requests',await js('document.querySelector("#requests")?.textContent?.slice(0,400)'), 'selected correct',await js('document.querySelector("#threads")?.value==='+JSON.stringify(thread)));throw Error(label+' failed; '+ await js('JSON.stringify([document.querySelector("#status")?.textContent, document.querySelector("#notice")?.textContent])'))}
const pc=new CodexClient('home_pc_web_check')
let thread,turn,scoped=[]
pc.events.on('message',m=>{if(thread && m.params?.threadId===thread)scoped.push(m)})
try{
 assert.equal((await fetch(site+'/session')).status,401)
 await pc.initialize()
 thread=(await pc.call('thread/start',{cwd:process.cwd(),approvalPolicy:'on-request',approvalsReviewer:'user',sandbox:'read-only'})).thread.id
 turn=(await pc.call('turn/start',{threadId:thread,input:[{type:'text',text:'Browser approval test. Use exec_command once with require_escalated to run exactly Write-Output PC_WEB_CHECK and request permission. If declined, reply DONE and stop. No other commands.'}]})).turn.id
 for(let i=0;i<240 && !scoped.some(m=>m.method==='item/commandExecution/requestApproval');i++) await sleep(400)
 const wanted=scoped.find(m=>m.method==='item/commandExecution/requestApproval')
 if(!wanted)throw Error('PC did not request approval: '+JSON.stringify(scoped.slice(-5).map(m=>[m.method,m.params?.turn?.status,m.params?.turn?.error?.message])))
 console.log('PC asked', JSON.stringify(wanted.params.availableDecisions))
 const {targetId}=await call('Target.createTarget',{url:'about:blank'})
 sid=(await call('Target.attachToTarget',{targetId,flatten:true})).sessionId
 await call('Page.addScriptToEvaluateOnNewDocument',{source:"if (!localStorage.getItem('home-pc-language')) localStorage.setItem('home-pc-language','zh-CN')"},sid)
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,mobile:true,deviceScaleFactor:2},sid)
 await call('Page.navigate',{url:site},sid)
 await wait('login screen', 'document.querySelector("#password") && !document.querySelector("#gate").hidden && !document.querySelector("#login button").disabled')
 assert.ok(await js('document.querySelector("#login button").getBoundingClientRect().height >= 44'), 'login touch target is too small')
 assert.ok(await js('document.querySelector("#gate").getBoundingClientRect().right <= innerWidth'), 'login card exceeds phone width')
 await checkTheme({call, js, wait, sid})
 await js('document.querySelector("#password").value="wrong";document.querySelector("#login").requestSubmit()')
 await wait('wrong password rejected','document.querySelector("#notice").textContent.length>0')
 await js('sessionStorage.setItem("thread",'+JSON.stringify(thread)+');document.querySelector("#password").value='+JSON.stringify(process.env.WEB_TEST_PASSWORD)+';document.querySelector("#login").requestSubmit()')
 await wait('signed in','!document.querySelector("#workspace").hidden && !!document.querySelector("#threads")?.dataset.value')
 await js('document.querySelector("#threads").click()')
 const option = `document.querySelector('[role="option"][data-value="${thread}"]')`
 await wait('thread menu open', `!!${option}`)
 await js(option+'.click()')
 await wait('approval is visible','!!document.querySelector("#requests button[value=cancel], #requests button[value=decline]")')
 await checkHeader({call, js, wait, sid})
 await wait('approval restored on reload','!!document.querySelector("#requests button[value=cancel], #requests button[value=decline]")')
 for (const [width, height] of [[320, 568], [1280, 800], [390, 844]]) {
   await call('Emulation.setDeviceMetricsOverride', {width, height, mobile:width < 600, deviceScaleFactor:1}, sid)
   assert.ok(await js('document.documentElement.scrollWidth <= innerWidth'), 'horizontal overflow at '+width)
   assert.ok(await js('document.querySelector("#send").getBoundingClientRect().bottom <= innerHeight'), 'composer below viewport at '+width)
   await checkComposerAlignment(js)
 }
 console.log('PASS narrow phone, desktop and phone layouts')
 await js('document.querySelector("#requests button[value=cancel], #requests button[value=decline]").click()')
 await wait('approval resolved','!document.querySelector(".request")')
 for(let i=0;i<180 && !scoped.some(m=>m.method==='turn/completed' && m.params.turn.id===turn);i++) await sleep(300)
 assert.ok(scoped.some(m=>m.method==='turn/completed' && m.params.turn.id===turn))
 assert.ok(scoped.some(m=>m.method==='item/commandExecution/requestApproval'))
 await js('document.querySelector("#draft").focus()')
 await call('Input.insertText',{text:'Reply exactly WEB_REPLY_OK now. When my next message contains images, transcribe the six digits from each image in attachment order, separated by spaces. No tools.'},sid)
 await wait('reply enabled','!document.querySelector("#send").disabled')
 await js('document.querySelector("#send").click()')
 await wait('web reply rendered','Array.from(document.querySelectorAll(".agentMessage p")).some(p=>p.textContent.includes("WEB_REPLY_OK"))')
 const h=await pc.call('thread/read',{threadId:thread,includeTurns:true})
 assert.ok(h.thread.turns.some(t=>t.items.some(i=>i.type==='userMessage' && i.content.some(c=>c.text?.includes('WEB_REPLY_OK')))))
 await checkImage({js, wait, pc, thread})
 await checkHistory({js, wait})
 await js('document.querySelector("#logout").click()')
 await wait('logout','!document.querySelector("#gate").hidden && document.querySelector("#workspace").hidden')
 console.log('PASS login, approval replay, decision, reply, shared history, logout')
}finally{
 if(thread){await pc.call('thread/archive',{threadId:thread}).catch(()=>{})}
 pc.close()
 const closed=once(browser,'exit')
 await call('Browser.close').catch(()=>browser.kill())
 await closed
 await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200}).catch(()=>{})
}
