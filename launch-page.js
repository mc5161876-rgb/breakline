import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'

export function hostAddress(lobby) {
  if (
    typeof lobby !== 'string' ||
    !/^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/friends\/[A-Za-z0-9_-]{28}\/$/.test(lobby)
  )
    throw Error('The lobby address was invalid.')
  return lobby + '?host-room'
}

// Only the host sees this progress tab. It uses a different, loopback-only
// listener from the game and never accepts a redirect supplied by the browser.
export async function launchPage() {
  const key = '/' + randomBytes(24).toString('base64url') + '/'
  const nonce = randomBytes(18).toString('base64')
  let stage = 'Preparing the game'
  let next, timer
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; style-src 'nonce-" +
        nonce +
        "'; script-src 'nonce-" +
        nonce +
        "'; img-src data:",
    )
    if (
      req.method !== 'GET' ||
      req.headers.host !== '127.0.0.1:' + server.address()?.port ||
      ![key, key + 'status'].includes(req.url)
    ) {
      res.writeHead(404)
      return res.end()
    }
    if (req.url === key + 'status') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ stage, next }))
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(screen(nonce))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const close = () => {
    clearTimeout(timer)
    server.close()
    server.closeAllConnections()
  }
  return {
    address: 'http://127.0.0.1:' + server.address().port + key,
    show(text) {
      stage = text
    },
    enter(lobby) {
      next = hostAddress(lobby)
      stage = 'Opening your room'
      timer = setTimeout(close, 60000)
      timer.unref()
    },
    close,
  }
}
function screen(nonce) {
  return `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Breakline · Starting your room</title>
<link rel="icon" href="data:,">
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;background:#09161c;color:#fffdf4;font:500 18px/1.5 system-ui;min-height:100svh;display:grid;place-items:center;padding:32px}
main{width:min(520px,100%)}strong,h1{font-family:Impact,"Arial Narrow","Avenir Next Condensed",system-ui;font-weight:900;text-transform:uppercase;font-style:italic;letter-spacing:-.025em;line-height:1.08}
strong{display:flex;align-items:center;gap:12px;font-size:27px}strong:before{content:"";width:31px;height:21px;margin-left:4px;background:repeating-linear-gradient(90deg,#d3fb52 0 7px,transparent 7px 12px);transform:skewX(-22deg)}
h1{font-size:clamp(36px,6vw,62px);margin:36px 0 18px}
p{color:#bdcfd5;max-width:47ch;margin:16px 0}b{color:#fffdf4}div{height:5px;background:#2b3a40;overflow:hidden;margin:28px 0 18px}
div:after{display:block;content:"";height:100%;width:41%;background:#d3fb52;animation:wait 1.6s ease-in-out infinite alternate}
@keyframes wait{to{transform:translateX(144%)}}@media(prefers-reduced-motion:reduce){div:after{animation:none}}
small{color:#d3fb52;font-size:17px;font-weight:620}
</style>
<main><strong>Breakline</strong><h1>Starting your room</h1>
<p>Keep the launcher window open. Your room will open here automatically. This can take a few minutes.</p>
<div></div><small role="status">Preparing the game…</small>
<p id="hint">Once you see <b>Copy link</b>, choose a team size and send the link privately to your friends.</p></main>
<script nonce="${nonce}">
const statusText=document.querySelector('small')
let failures=0
async function poll(){
 try{
   const r=await fetch('./status',{cache:'no-store'})
   if(!r.ok)throw Error()
   const {stage,next}=await r.json()
   failures=0
   statusText.textContent=stage+'…'
   if(next){location.replace(next);return}
 }catch{
   if(++failures>=4){
     document.querySelector('h1').textContent='Launcher disconnected'
     document.querySelector('p').textContent='Check the launcher window for a message. If it closed, open Play Breakline again.'
     document.querySelector('div').hidden=true
     document.querySelector('#hint').hidden=true
     statusText.textContent='Keep that window open while you play.'
     return
   }
 }
 setTimeout(poll,750)
}
poll()
</script></html>`
}
