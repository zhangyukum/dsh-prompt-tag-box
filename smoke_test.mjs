// dsh-prompt-tag-box 冒烟测试：mock ctx + 临时数据目录，校验默认标签纸、工具、HTTP 路由与增删改查/调序/持久化
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Readable } from 'node:stream'
import { apply } from './index.js'

let pass = 0, fail = 0
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('PASS', name, extra === undefined ? '' : extra) } else { fail++; console.log('FAIL', name, extra === undefined ? '' : extra) } }

function makeCtx() {
  const reg = { tools: [], routes: [] }
  const ctx = {
    tools: { register(t) { reg.tools.push(t) } },
    get(k) { return k === 'webServer' ? ctx.webServer : undefined },
    webServer: { register(r) { reg.routes.push(r); return () => {} } },
    effect() {},
  }
  return { ctx, reg }
}

async function callHttp(route, method, body) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body), 'utf8')])
  req.method = method
  const res = {
    code: 0, headers: {}, body: '',
    writeHead(code, headers) { this.code = code; this.headers = headers || {} },
    end(s) { this.body = s || '' },
  }
  await route.handler(req, res)
  let json = null
  try { json = JSON.parse(res.body) } catch {}
  return { code: res.code, json, raw: res.body }
}

const dir = mkdtempSync(join(tmpdir(), 'ptb-smoke-'))
const { ctx, reg } = makeCtx()
apply(ctx, { dataDir: dir })

const tool = reg.tools.find((t) => t.name === 'prompt_tag')
ok('tool prompt_tag registered', !!tool)
ok('route /dsh-prompt-tag-box/api registered', reg.routes.length === 1 && reg.routes[0].path === '/dsh-prompt-tag-box/api')
const route = reg.routes[0]

let r = await callHttp(route, 'GET')
ok('GET state ok', r.code === 200 && r.json && r.json.ok === true)
ok('6 default tags seeded', Array.isArray(r.json.tags) && r.json.tags.length === 6, r.json.tags && r.json.tags.length)
ok('default includes 开工必读', r.json.tags.some((t) => t.label === '开工必读'))
ok('default includes 精简汇报', r.json.tags.some((t) => t.label === '精简汇报'))

let tr = await tool.execute({ action: 'list' })
ok('tool list mentions 常用提示词标签盒', /常用提示词标签盒/.test(tr.result) && /开工必读/.test(tr.result))

tr = await tool.execute({ action: 'add', label: '查代码', text: '请先在代码里定位根因，给出文件与行号，再动手修。', color: 'blue' })
ok('tool add ok', /已新增标签纸/.test(tr.result), tr.result)
r = await callHttp(route, 'GET')
ok('count 7 after add', r.json.tags.length === 7)
const added = r.json.tags.find((t) => t.label === '查代码')
ok('added color blue', added && added.color === 'blue')

tr = await tool.execute({ action: 'add', label: '空文本' })
ok('add empty text rejected', /新增失败/.test(tr.result))

tr = await tool.execute({ action: 'update', id: added.id, label: '定位根因', text: '请先定位根因再改代码，给出文件与行号。', color: 'purple' })
ok('tool update ok', /已更新标签纸/.test(tr.result))
r = await callHttp(route, 'GET')
const upd = r.json.tags.find((t) => t.id === added.id)
ok('update persisted', upd && upd.label === '定位根因' && upd.color === 'purple' && /定位根因再改代码/.test(upd.text))

const beforeLast = r.json.tags.slice(-2).map((t) => t.id)
tr = await tool.execute({ action: 'move', id: beforeLast[1], dir: 'up' })
ok('move up ok', /已调整顺序/.test(tr.result))
r = await callHttp(route, 'GET')
ok('order swapped', r.json.tags.slice(-2).map((t) => t.id).join(',') === [beforeLast[1], beforeLast[0]].join(','))

tr = await tool.execute({ action: 'search', query: '根因' })
ok('search finds updated tag', /定位根因/.test(tr.result))
tr = await tool.execute({ action: 'search', query: '不存在的关键词xyz' })
ok('search no match', /没有匹配/.test(tr.result))

let h = await callHttp(route, 'POST', { action: 'add', label: 'HTTP标签', text: '这是通过 HTTP 新增的提示词', color: 'pink' })
ok('HTTP POST add ok', h.code === 200 && h.json.ok === true)
const httpTag = h.json.tag
ok('HTTP added label/text/color', httpTag && httpTag.label === 'HTTP标签' && httpTag.color === 'pink')

let nw = r.json.tags.find((t) => t.label === '直接执行')
h = await callHttp(route, 'POST', { action: 'update', id: nw.id, label: '立即执行', text: '请直接执行，不要问是否继续。', color: 'weird-color' })
ok('HTTP update + color normalized to yellow', h.code === 200 && h.json.tag.label === '立即执行' && h.json.tag.color === 'yellow')

h = await callHttp(route, 'POST', { action: 'remove', id: httpTag.id })
ok('HTTP remove ok', h.code === 200 && h.json.ok === true)
ok('count back to 7', h.json.state.tags.length === 7)

h = await callHttp(route, 'POST', { action: 'nope' })
ok('unknown action 400', h.code === 400 && h.json.ok === false)
h = await callHttp(route, 'DELETE')
ok('DELETE method 405', h.code === 405 && h.json.ok === false)
h = await callHttp(route, 'POST', { action: 'add', label: '', text: '   ', color: 'yellow' })
ok('HTTP empty text rejected 400', h.code === 400 && h.json.ok === false)

// 长标签截断（16 → 15 + …）
h = await callHttp(route, 'POST', { action: 'add', text: '这是一条用于测试标签长度截断的提示词', label: '一二三四五六七八九十一二三四五六七八九十', color: 'green' })
ok('long label truncated', h.code === 200 && h.json.tag.label.length <= 16 && h.json.tag.label.endsWith('…'), h.json.tag && h.json.tag.label)

// 空标签自动取前10字
h = await callHttp(route, 'POST', { action: 'add', text: '自动取标签名的一段提示词内容', color: 'orange' })
ok('empty label auto from text', h.code === 200 && h.json.tag.label.length <= 11 && h.json.tag.label.startsWith('自动取标签名'), h.json.tag && h.json.tag.label)

// 重新 apply 同一目录不重置
const { ctx: ctx2, reg: reg2 } = makeCtx()
apply(ctx2, { dataDir: dir })
const r2 = await callHttp(reg2.routes[0], 'GET')
ok('reload does not reseed', r2.json.tags.length === 9, r2.json.tags.length)

// 新目录重新播种
const dir2 = mkdtempSync(join(tmpdir(), 'ptb-smoke2-'))
const { ctx: ctx3, reg: reg3 } = makeCtx()
apply(ctx3, { dataDir: dir2 })
const r3 = await callHttp(reg3.routes[0], 'GET')
ok('fresh dir seeds 6', r3.json.tags.length === 6)

// 写盘文件检查
tr = await tool.execute({ action: 'unknown' })
ok('tool unknown action message', /未知 action/.test(tr.result))

try { rmSync(dir, { recursive: true, force: true }); rmSync(dir2, { recursive: true, force: true }) } catch {}
console.log(`SMOKE RESULT: ${pass} PASS / ${fail} FAIL`)
process.exit(fail ? 1 : 0)
