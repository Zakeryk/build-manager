// node test.mjs : runs the real server against throwaway folders.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { execFileSync, spawn } from 'node:child_process'

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bm-'))), PORT = 8799, sid = '11111111-2222-4333-8444-555555555555'
const work = path.join(tmp, "it's work"), proj = path.join(tmp, 'claude/projects/-work')
fs.mkdirSync(path.join(proj, sid, 'subagents'), { recursive: true }); fs.mkdirSync(work)
fs.writeFileSync(path.join(work, 'part.json'), '{"a":1}'); fs.writeFileSync(path.join(work, '.env'), 'KEY=x'); fs.writeFileSync(path.join(work, 'sub.md'), 'sub')
const use = (name, input) => ({ type: 'assistant', cwd: work, message: { content: [{ type: 'tool_use', name, input }] } })
fs.writeFileSync(path.join(work, 'shell.stl'), 'solid')
fs.writeFileSync(path.join(work, 'old.txt'), 'x'); fs.utimesSync(path.join(work, 'old.txt'), 1, 1)
const lines = [{ type: 'user', timestamp: new Date(Date.now() - 60000).toISOString(), cwd: work, message: { content: 'make a cart https://claude.ai/artifact/NpDxaxWEaiYkjoAkPRjxkZ' } }, use('Write', { file_path: path.join(work, 'part.json'), content: 'old' }), use('Write', { file_path: path.join(work, 'gone.md'), content: 'saved me' }), use('Edit', { file_path: path.join(work, '.env') }), use('Bash', { command: `cd "${work}" && cat old.txt > shell.stl` }), { type: 'ai-title', aiTitle: 'Cart session' }]
fs.writeFileSync(path.join(proj, `${sid}.jsonl`), lines.map(l => JSON.stringify(l)).join('\n') + '\n{"broken')
fs.writeFileSync(path.join(proj, sid, 'subagents/a.jsonl'), JSON.stringify(use('Write', { file_path: path.join(work, 'sub.md'), content: 'x' })))
const srv = spawn('node', [new URL('server.mjs', import.meta.url).pathname], { env: { ...process.env, BM_PORT: PORT, BM_BUILDS: path.join(tmp, 'builds'), BM_CLAUDE: path.join(tmp, 'claude'), BM_DRY: '1' }, stdio: ['ignore', 'pipe', 'inherit'] })
const call = async (method, url, body, headers = { 'x-build-manager': '1' }) => { const r = await fetch(`http://127.0.0.1:${PORT}${url}`, { method, headers, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) }); const t = await r.text(); let d; try { d = JSON.parse(t) } catch { d = t } return { s: r.status, d, h: r.headers } }
let share
try {
  await new Promise(r => srv.stdout.once('data', r))
  assert.equal((await call('POST', '/api/builds', { name: 'x' }, {})).s, 403)
  assert.equal(await new Promise(r => http.get({ port: PORT, host: '127.0.0.1', path: '/api/builds', headers: { host: 'evil.com' } }, x => { x.resume(); r(x.statusCode) })), 403)
  assert.equal((await call('POST', '/api/builds', { name: ' ' })).s, 400)
  const link = 'https://claude.ai/artifact/NpDxaxWEaiYkjoAkPRjxkZ'
  const a = (await call('POST', '/api/builds', { name: 'Snowie Cart', artifact: link + '?x=1' })).d
  assert.equal(a.artifact, link)
  for (const bad of [{ artifact: 'javascript:alert(1)' }, { cost: -1 }, { cost: 'abc' }, { status: 'nope' }]) assert.equal((await call('PATCH', `/api/builds/${a.id}`, bad)).s, 400)
  assert.equal((await call('PATCH', `/api/builds/${a.id}`, { cost: '12.5', client: 'Acme', thumb: '../x' })).d.cost, 12.5)
  const f = `/api/builds/${a.id}/files/`
  await call('PUT', f + 'spec.md', 'one'); await call('PUT', f + 'spec.md', 'two'); await call('PUT', f + 'x.html', '<script>1</script>')
  assert.equal((await call('GET', `/files/${a.id}/files/spec.md`)).d, 'two')
  assert.equal(fs.readdirSync(path.join(a.path, '.trash')).length, 1) // old version kept
  const page = await call('GET', `/files/${a.id}/files/x.html`)
  assert.match(page.h.get('content-type'), /text\/plain/); assert.equal(page.h.get('content-security-policy'), 'sandbox')
  assert.equal((await call('GET', `/files/${a.id}/..%2f..%2f..%2fclaude%2fprojects`)).s, 404)
  assert.equal((await call('PUT', f + '..%2f..%2fbuild.json', 'x')).s, 200); assert.equal((await call('GET', `/api/builds/${a.id}`)).d.name, 'Snowie Cart')

  assert.equal((await call('GET', '/api/sessions')).d[0].title, 'Cart session')
  const m = (await call('POST', `/api/builds/${a.id}/sessions/${sid}`)).d.sessions[0], sd = path.join(a.path, 'sessions', sid)
  assert.deepEqual(m.artifacts, [link]); assert.deepEqual(m.files.sort(), [path.join(work, 'part.json'), path.join(work, 'shell.stl'), path.join(work, 'sub.md')])
  assert.equal(m.recovered.length, 1); assert.deepEqual(m.skipped, [path.join(work, '.env')])
  assert.equal(fs.readFileSync(path.join(sd, 'files', path.join(work, 'part.json').slice(1)), 'utf8'), '{"a":1}')
  assert.equal(fs.readFileSync(path.join(sd, 'recovered', path.join(work, 'gone.md').slice(1)), 'utf8'), 'saved me')
  assert.match(fs.readFileSync(path.join(sd, 'transcript.md'), 'utf8'), /## You\n\nmake a cart/)
  assert.equal(fs.readFileSync(path.join(sd, 'transcript.jsonl'), 'utf8'), fs.readFileSync(path.join(proj, `${sid}.jsonl`), 'utf8'))

  fs.rmSync(path.join(proj, `${sid}.jsonl`)) // Claude cleaned it up
  const sh = (await call('POST', `/api/builds/${a.id}/open`, { session: sid })).d.script
  assert.match(sh, /it'\\''s work' && exec claude '--resume' '1111/); assert.ok(fs.existsSync(path.join(proj, `${sid}.jsonl`)))

  const c = (await call('POST', `/api/builds/${a.id}/duplicate`, { client: 'Bob' })).d
  assert.equal(c.client, 'Bob'); assert.equal(c.artifact, ''); assert.equal(c.cost, null); assert.equal(c.sessions.length, 0); assert.deepEqual(c.master, { id: a.id, artifact: link })
  await call('PUT', `/api/builds/${c.id}/files/spec.md`, 'client edit')
  assert.equal(fs.readFileSync(path.join(a.path, 'files/spec.md'), 'utf8'), 'two')
  assert.match((await call('POST', `/api/builds/${c.id}/open`, {})).d.script, /separate copy of the master/)

  assert.equal((await call('DELETE', `/api/builds/${c.id}`)).s, 200)
  assert.equal((await call('GET', `/api/builds/${c.id}`)).s, 404); assert.deepEqual((await call('GET', '/api/builds')).d.map(b => b.id), [a.id])
  assert.equal(fs.readdirSync(path.join(tmp, 'builds/.trash')).length, 1)

  // Wifi share: needs its key, reads only, never shows sessions, cost or paths
  const V = 8798
  share = spawn('node', [new URL('server.mjs', import.meta.url).pathname], { env: { ...process.env, BM_PORT: V, BM_BUILDS: path.join(tmp, 'builds'), BM_CLAUDE: path.join(tmp, 'claude'), BM_DRY: '1', BM_SHARE: '1', BM_HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] })
  const key = String(await new Promise(r => share.stdout.once('data', r))).trim().split('k=')[1]
  const see = (url, o = {}) => fetch(`http://127.0.0.1:${V}${url}`, { redirect: 'manual', headers: { cookie: `bm=${key}`, 'x-build-manager': '1' }, ...o })
  for (const u of ['/', '/api/builds', '/app.js', '/?k=nope']) assert.equal((await see(u, { headers: {} })).status, 403)
  assert.match((await see(`/?k=${key}`, { headers: {} })).headers.get('set-cookie'), new RegExp(key))
  assert.match(await (await see('/')).text(), /<html class="view"/)
  for (const d of [(await (await see('/api/builds')).json()).find(b => b.id === a.id), await (await see(`/api/builds/${a.id}`)).json()]) { assert.equal(d.name, 'Snowie Cart'); for (const k of ['cost', 'path', 'sessions', 'artifact']) assert.ok(!(k in d), k) }
  assert.equal(await (await see(`/files/${a.id}/files/spec.md`)).text(), 'two')
  for (const u of ['/api/sessions', `/files/${a.id}/build.json`, `/files/${a.id}/sessions/${sid}/transcript.md`, `/files/${a.id}/files/..%2fsessions%2f${sid}%2ftranscript.md`, `/files/${a.id}/files/..%2fbuild.json`]) assert.equal((await see(u)).status, 404, u)
  for (const [method, u] of [['POST', `/api/builds/${a.id}/open`], ['PATCH', `/api/builds/${a.id}`], ['DELETE', `/api/builds/${a.id}/files/spec.md`]]) assert.equal((await see(u, { method })).status, 403)

  // Website: plain files, no sessions, cost or paths
  const site = path.join(tmp, 'site')
  execFileSync('node', [new URL('server.mjs', import.meta.url).pathname], { env: { ...process.env, BM_BUILDS: path.join(tmp, 'builds'), BM_SITE: site } })
  const one = JSON.parse(fs.readFileSync(path.join(site, `api/builds/${a.id}.json`)))
  assert.equal(one.name, 'Snowie Cart'); for (const k of ['cost', 'path', 'sessions', 'artifact']) assert.ok(!(k in one), k)
  assert.equal(fs.readFileSync(path.join(site, `files/${a.id}/files/spec.md`), 'utf8'), 'two')
  assert.ok(!fs.readdirSync(site, { recursive: true }).some(f => /session|transcript|\.trash/.test(f)))
  console.log('all good')
} finally { share?.kill(); srv.kill(); fs.rmSync(tmp, { recursive: true, force: true }) }
