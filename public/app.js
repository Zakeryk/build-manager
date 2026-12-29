const $ = id => document.getElementById(id)
const STATUSES = ['idea', 'design', 'build', 'done']
const VIEW = document.documentElement.classList.contains('view') // wifi share or website: look, don't touch
const DATA = document.documentElement.classList.contains('site') ? '.json' : '' // the website has files, no server
let builds = [], current = null, status = null, viewer = null, viewing = 0

function el(tag, props = {}, ...kids) {
  const { cls, aria, ...rest } = props, n = Object.assign(document.createElement(tag), rest)
  if (cls) n.className = cls
  if (aria) { n.setAttribute('aria-label', aria); n.title = aria }
  n.append(...kids.filter(k => k != null)); return n
}
let toastTimer
function toast(msg) { $('toast').textContent = msg; ($('detail').open ? $('picker').open ? $('picker') : $('detail') : document.body).append($('toast')); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').textContent = '', 5000) }
async function api(method, url, body, type) {
  const raw = body instanceof Blob
  const r = await fetch(`api/${url}${DATA}`, { method, headers: { 'x-build-manager': '1', ...(body && { 'content-type': type ?? (raw ? 'application/octet-stream' : 'application/json') }) }, body: raw ? body : body && JSON.stringify(body) })
  const d = await r.json(); if (!r.ok) throw Error(d.error); return d
}
const guard = fn => async (...a) => { try { return await fn(...a) } catch (e) { toast(e.message) } }
const enc = encodeURIComponent
const fileUrl = (b, ...p) => `files/${[b.id, ...p].map(enc).join('/')}`
const thumb = b => b.thumb ? el('img', { src: `${fileUrl(b, b.thumb)}?${enc(b.updated ?? '')}`, alt: '' }) : b.name[0].toUpperCase()
const size = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.ceil(n / 1e3) + ' KB'
const day = s => new Date(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

function drawGrid() {
  const words = $('search').value.toLowerCase().split(/\s+/)
  $('filters').replaceChildren(...STATUSES.map(s => {
    const b = el('button', { onclick: () => { status = status === s ? null : s; drawGrid() } }, el('span', { cls: `dot ${s}` }), s)
    b.setAttribute('aria-pressed', status === s); return b
  }))
  $('grid').replaceChildren(...builds.filter(b => (!status || b.status === status) && words.every(w => `${b.name} ${b.client} ${b.assignee}`.toLowerCase().includes(w)))
    .sort((a, b) => (b.updated ?? b.created).localeCompare(a.updated ?? a.created))
    .map(b => el('button', { cls: 'card', onclick: guard(() => open(b.id)) }, el('span', { cls: 'shot' }, thumb(b)),
      el('span', { cls: 'info' }, el('span', { cls: `dot ${b.status}`, aria: b.status }), el('b', {}, b.name), b.master ? el('span', { cls: 'copy', aria: 'Copy of a master' }, '⧉') : '', el('small', {}, [b.client, b.assignee].filter(Boolean).join(' · '))))))
}
async function refresh() { builds = await api('GET', 'builds'); drawGrid() }
function closeViewer() { viewing++; viewer?.close(); viewer = null }
async function open(id) { current = await api('GET', `builds/${id}`); drawDetail(); if (!$('detail').open) $('detail').showModal() }
async function update(next) { current = await next; await refresh(); drawDetail() }

const show3d = guard(async f => {
  closeViewer(); const turn = viewing, stage = $('detail').querySelector('.stage')
  const { view } = await import('./viewer.js'), holder = el('div', { style: 'position:absolute;inset:0' })
  const v = await view(holder, fileUrl(current, 'files', f.name))
  if (turn !== viewing || !stage.isConnected) return v.close()
  viewer = v
  stage.replaceChildren(holder, VIEW ? '' : el('button', { cls: 'snap', aria: 'Use this view as the thumbnail', onclick: guard(async () => setThumb(await v.snap())) }, '📷'))
})
const setThumb = blob => update(api('PUT', `builds/${current.id}/thumb`, blob, blob.type))
const attach = guard(async files => { for (const f of files) current = await api('PUT', `builds/${current.id}/files/${enc(f.name)}`, f); await update(current) })

function field(key, label, props = {}) {
  if (VIEW && !current[key]) return null
  return el('input', { disabled: VIEW, value: current[key] ?? '', placeholder: label, aria: label, ...props, onchange: guard(async e => {
    try { current = await api('PATCH', `builds/${current.id}`, { [key]: e.target.value }); await refresh() } catch (err) { e.target.value = current[key] ?? ''; throw err }
    if (key === 'artifact') drawDetail()
  }) })
}
const launch = session => guard(() => api('POST', `builds/${current.id}/open`, { session }))

function drawDetail() {
  closeViewer()
  const b = current, model = b.files.find(f => /\.(stl|glb)$/i.test(f.name))
  const stage = el('div', { cls: 'stage shot' }, thumb(b))
  const pick = el('input', { type: 'file', multiple: true, hidden: true, onchange: e => attach([...e.target.files]) })
  const state = el('select', { disabled: VIEW, aria: 'Status', onchange: guard(e => update(api('PATCH', `builds/${b.id}`, { status: e.target.value }))) }, ...STATUSES.map(s => el('option', { value: s, selected: s === b.status }, s)))
  const side = el('div', { cls: 'side' },
    el('div', { cls: 'bar' }, field('name', 'Name'), el('button', { cls: 'icon', aria: 'Close', onclick: () => $('detail').close() }, '✕')),
    el('div', { cls: 'fields' }, field('client', 'Client'), field('assignee', 'Person'), state, field('cost', 'Cost $', { type: 'number', min: 0, step: 'any' }), field('artifact', 'Claude artifact link', { cls: 'wide', type: 'url' })),
    VIEW ? null : el('div', { cls: 'acts' },
      el('button', { cls: 'main', onclick: launch() }, 'Open Claude'),
      b.artifact ? el('button', { onclick: () => window.open(b.artifact, '_blank', 'noopener') }, 'Open 3D Build') : null,
      el('button', { onclick: pickSession }, 'Pull session'),
      el('button', { onclick: guard(async () => { await update(api('POST', `builds/${b.id}/duplicate`, { client: '' })); $('detail').querySelector('.fields input').focus() }) }, 'Duplicate'),
      el('button', { onclick: guard(async e => {
        if (e.target.textContent !== 'Sure?') { e.target.textContent = 'Sure?'; return }
        await api('DELETE', `builds/${b.id}`); $('detail').close(); await refresh()
      }) }, 'Delete')),
    el('div', {}, ...b.files.map(f => el('div', { cls: 'row' },
      /\.(stl|glb)$/i.test(f.name) ? el('button', { cls: 'link', onclick: () => show3d(f) }, f.name) : f.dir ? el('span', {}, f.name + '/') : el('a', { href: fileUrl(b, 'files', f.name), target: '_blank', rel: 'noopener' }, f.name),
      el('small', {}, f.dir ? '' : size(f.size)),
      VIEW ? null : el('button', { cls: 'icon', aria: `Remove ${f.name}`, onclick: guard(() => update(api('DELETE', `builds/${b.id}/files/${enc(f.name)}`))) }, '✕'))),
      ...(VIEW ? [] : [el('button', { cls: 'icon', aria: 'Attach files', onclick: () => pick.click() }, '📎'), pick])),
    VIEW ? null : el('div', {}, ...b.sessions.map(s => el('div', { cls: 'row' },
      el('a', { href: fileUrl(b, 'sessions', s.id, 'transcript.md'), target: '_blank', rel: 'noopener' }, s.title),
      el('small', {}, day(s.updated)),
      el('button', { cls: 'icon', aria: `Continue ${s.title} in Claude`, onclick: launch(s.id) }, '▶')))))
  $('detail').replaceChildren(stage, side)
  if (model && !b.thumb) show3d(model)
}
const pickSession = guard(async () => {
  const all = await api('GET', 'sessions'), mine = s => s.cwd === current.path, have = new Map(current.sessions.map(s => [s.id, s]))
  all.sort((a, b) => mine(b) - mine(a))
  const list = el('div', { cls: 'list' }), search = el('input', { type: 'search', aria: 'Search sessions', oninput: draw })
  function draw() {
    const w = search.value.toLowerCase()
    list.replaceChildren(...all.filter(s => `${s.title} ${s.cwd} ${s.id}`.toLowerCase().includes(w)).slice(0, 80).map(s => el('button', { cls: 'pick' + (mine(s) ? ' mine' : ''), onclick: guard(async e => {
      const row = e.currentTarget; row.disabled = true
      try { await update(api('POST', `builds/${current.id}/sessions/${s.id}`)); $('picker').close() } finally { row.disabled = false }
    }) }, (have.has(s.id) ? '✓ ' : '') + s.title, el('small', {}, `${day(s.updated)} · ${size(s.size)} · ${s.cwd.replace(/^\/Users\/[^/]+/, '~')}`))))
  }
  draw(); $('picker').replaceChildren(search, list); $('picker').showModal()
})

$('add').hidden = VIEW
$('add').onclick = guard(async () => { const b = await api('POST', 'builds', { name: 'New build' }); await refresh(); await open(b.id); $('detail').querySelector('.bar input').select() })
$('search').oninput = drawGrid
$('detail').addEventListener('close', closeViewer)
for (const d of [$('detail'), $('picker')]) d.addEventListener('click', e => { if (e.target === d) d.close() })
if (!VIEW) for (const t of ['dragover', 'dragleave', 'drop']) addEventListener(t, e => {
  if (!e.dataTransfer?.types.includes('Files')) return
  e.preventDefault(); const on = $('detail').open, stage = $('detail').querySelector('.stage'), overStage = on && stage.contains(e.target)
  stage?.classList.toggle('over', overStage && t === 'dragover'); $('detail').querySelector('.side')?.classList.toggle('over', on && !overStage && t === 'dragover')
  if (t !== 'drop' || !on) return
  const files = [...e.dataTransfer.files]
  if (overStage && files.length === 1 && files[0].type.startsWith('image/')) guard(setThumb)(files[0]); else attach(files)
})
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f && !VIEW && $('detail').open) guard(setThumb)(f) })
guard(refresh)()
