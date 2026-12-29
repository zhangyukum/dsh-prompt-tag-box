// dsh-prompt-tag-box —— 常用提示词标签盒（DeepSeek Harness 插件）
// 把经常用到的提示句做成一张张「标签纸」，全部放在一个「提示词标签盒」里：点哪张标签纸，就把那句提示词发到当前对话。
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

export const name = 'dsh-prompt-tag-box'
export const inject = ['tools']

const COLORS = ['yellow', 'blue', 'green', 'pink', 'purple', 'orange']

function nowIso() { return new Date().toISOString() }
function newId() { return 'pt_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) }
function cleanColor(c) { const s = String(c || '').toLowerCase(); return COLORS.includes(s) ? s : 'yellow' }
function cleanLabel(label, text) {
  const raw = String(label || '').replace(/\s+/g, ' ').trim()
  if (raw) return raw.length > 16 ? raw.slice(0, 15) + '…' : raw
  const t = String(text || '').replace(/\s+/g, ' ').trim()
  return t ? (t.length > 10 ? t.slice(0, 9) + '…' : t) : '未命名标签'
}

function defaultTags() {
  return [
    { label: '开工必读', text: '请先读开篇必读（L0 全局底座 + 本会话专属卡）再开工，并回报：①当前主线 ②卡在哪 ③下一步做什么。', color: 'yellow' },
    { label: '继续', text: '继续：接着本会话当前话题与未完成项往下做，不要改做其他会话的主线；做完或受阻如实回报。', color: 'blue' },
    { label: '复盘', text: '请复盘刚才这轮：目标是什么、实际交付了什么、差距在哪、可复用的经验是什么（沉淀成 SOP 一句话）。', color: 'green' },
    { label: '先取证', text: '请先取证再结论：rc0≠成功，看产物读数；缺数据就写未取证，不得编造。', color: 'purple' },
    { label: '精简汇报', text: '请精简回答：结论先行（红色大字标题）+ 1/2/3 编号短句 + 表格带表头 + 细节放文档链接。', color: 'orange' },
    { label: '直接执行', text: '请直接执行下一步（按最合理默认先做并标注假设），不要停下来问我是否继续。', color: 'pink' },
  ]
}

export function apply(ctx, config = {}) {
  const dataDir = (config && config.dataDir) ? String(config.dataDir) : join(homedir(), '.dsh', 'prompt-tag-box')
  try { mkdirSync(dataDir, { recursive: true }) } catch {}
  const cfgPath = join(dataDir, 'tags.json')
  const logFile = join(dataDir, '_plugin_heartbeat.log')
  const beat = (m) => { try { appendFileSync(logFile, `${nowIso()} ${m}\n`, 'utf8') } catch {} }
  beat(`APPLY dataDir=${dataDir}`)

  function normalizeTag(raw) {
    if (!raw || typeof raw !== 'object') return null
    const text = String(raw.text || '').trim()
    if (!text) return null
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
      label: cleanLabel(raw.label, text),
      text: text.slice(0, 8000),
      color: cleanColor(raw.color),
      createdAt: raw.createdAt || nowIso(),
    }
  }
  function readCfg() {
    let j = null
    try { j = JSON.parse(readFileSync(cfgPath, 'utf8')) } catch { j = null }
    if (!j || !Array.isArray(j.tags)) j = { version: 1, tags: defaultTags().map(normalizeTag), seeded: true }
    const tags = []
    const seen = new Set()
    for (const raw of j.tags) {
      const t = normalizeTag(raw)
      if (!t || seen.has(t.id)) continue
      seen.add(t.id)
      tags.push(t)
    }
    return { version: 1, tags }
  }
  function writeCfg(c) {
    try {
      writeFileSync(cfgPath, JSON.stringify({ version: 1, tags: c.tags || [] }, null, 2) + '\n', 'utf8')
      return true
    } catch (e) { beat('FAIL writeCfg ' + String(e && e.message || e)); return false }
  }
  if (!existsSync(cfgPath)) writeCfg(readCfg())
  const getState = () => ({ ok: true, tags: readCfg().tags, colors: COLORS, dataDir })

  function addTag(body) {
    const text = String((body && body.text) || '').trim()
    if (!text) return { ok: false, error: '缺少提示词全文 text' }
    const cfg = readCfg()
    const t = normalizeTag({ id: newId(), label: body.label, text, color: body.color, createdAt: nowIso() })
    cfg.tags.push(t)
    if (!writeCfg(cfg)) return { ok: false, error: '写入失败（请检查数据目录权限）' }
    beat('ADD ' + t.id + ' ' + t.label)
    return { ok: true, tag: t, state: getState() }
  }
  function updateTag(body) {
    const id = String((body && body.id) || '').trim()
    const cfg = readCfg()
    const t = cfg.tags.find((x) => x.id === id)
    if (!t) return { ok: false, error: '没有这张标签纸：' + id }
    if (body.label != null) t.label = cleanLabel(body.label, t.text)
    if (body.text != null) {
      const nt = String(body.text).trim()
      if (!nt) return { ok: false, error: '提示词全文不能为空' }
      t.text = nt.slice(0, 8000)
    }
    if (body.color != null) t.color = cleanColor(body.color)
    if (!writeCfg(cfg)) return { ok: false, error: '写入失败（请检查数据目录权限）' }
    beat('UPDATE ' + id)
    return { ok: true, tag: t, state: getState() }
  }
  function removeTag(body) {
    const id = String((body && body.id) || '').trim()
    const cfg = readCfg()
    const n = cfg.tags.length
    cfg.tags = cfg.tags.filter((x) => x.id !== id)
    if (cfg.tags.length === n) return { ok: false, error: '没有这张标签纸：' + id }
    if (!writeCfg(cfg)) return { ok: false, error: '写入失败（请检查数据目录权限）' }
    beat('REMOVE ' + id)
    return { ok: true, state: getState() }
  }
  function moveTag(body) {
    const id = String((body && body.id) || '').trim()
    const dir = String((body && body.dir) || 'down').toLowerCase() === 'up' ? -1 : 1
    const cfg = readCfg()
    const i = cfg.tags.findIndex((x) => x.id === id)
    if (i < 0) return { ok: false, error: '没有这张标签纸：' + id }
    const j = i + dir
    if (j < 0 || j >= cfg.tags.length) return { ok: true, state: getState() }
    const t = cfg.tags[i]; cfg.tags[i] = cfg.tags[j]; cfg.tags[j] = t
    if (!writeCfg(cfg)) return { ok: false, error: '写入失败（请检查数据目录权限）' }
    beat('MOVE ' + id + ' ' + dir)
    return { ok: true, state: getState() }
  }
  function searchTags(body) {
    const q = String((body && body.query) || '').trim().toLowerCase()
    const cfg = readCfg()
    const tags = q ? cfg.tags.filter((t) => (t.label + ' ' + t.text).toLowerCase().includes(q)) : cfg.tags
    return { ok: true, tags, state: getState() }
  }

  // ---------- AI 工具（供对话内管理提示词标签盒） ----------
  try {
    if (ctx && ctx.tools && typeof ctx.tools.register === 'function') {
      ctx.tools.register({
        name: 'prompt_tag',
        description: '管理「常用提示词标签盒」：把常用提示句做成标签纸放在盒子里。action=list 查看全部标签纸（id/短标签/全文）；action=add（label 短标签、text 提示词全文、可选 color=yellow|blue|green|pink|purple|orange）新增；action=update（id + label/text/color）修改；action=remove（id）移除；action=move（id + dir=up|down）调整顺序；action=search（query 关键词）检索。注：点击标签纸把提示词发到当前对话由界面完成。',
        parameters: {
          type: 'object',
          properties: {
            action: { type: 'string', description: 'list | add | update | remove | move | search' },
            id: { type: 'string', description: '标签纸 id（update/remove/move 用）' },
            label: { type: 'string', description: '可选：标签纸上的短标签（≤16字）' },
            text: { type: 'string', description: '提示词全文（add 必填）' },
            color: { type: 'string', description: '可选颜色：yellow|blue|green|pink|purple|orange' },
            dir: { type: 'string', description: 'move 用：up | down' },
            query: { type: 'string', description: 'search 用：关键词' },
          },
          required: ['action'],
          additionalProperties: false,
        },
        output: { schema: { type: 'object', properties: { result: { type: 'string' } }, required: ['result'], additionalProperties: false }, render: (_a, v) => [{ type: 'text', text: v.result }] },
        async execute(args = {}) {
          const a = String(args.action || '').toLowerCase()
          try {
            if (a === 'list') {
              const tags = readCfg().tags
              const lines = tags.map((t, i) => `${i + 1}. [${t.id}] ${t.label}（${t.color}）\n   ${String(t.text).slice(0, 200)}`).join('\n') || '（标签盒为空）'
              return { result: `【常用提示词标签盒】共 ${tags.length} 张标签纸：\n${lines}` }
            }
            if (a === 'add') { const r = addTag({ label: args.label, text: args.text, color: args.color }); return { result: r.ok ? `已新增标签纸「${r.tag.label}」，现共 ${r.state.tags.length} 张。` : `新增失败：${r.error}` } }
            if (a === 'update') { const r = updateTag({ id: args.id, label: args.label, text: args.text, color: args.color }); return { result: r.ok ? `已更新标签纸「${r.tag.label}」。` : `更新失败：${r.error}` } }
            if (a === 'remove') { const r = removeTag({ id: args.id }); return { result: r.ok ? `已移除标签纸，现共 ${r.state.tags.length} 张。` : `移除失败：${r.error}` } }
            if (a === 'move') { const r = moveTag({ id: args.id, dir: args.dir }); return { result: r.ok ? '已调整顺序。' : `调整失败：${r.error}` } }
            if (a === 'search') { const r = searchTags({ query: args.query }); return { result: r.tags.length ? r.tags.map((t) => `[${t.id}] ${t.label}：${String(t.text).slice(0, 120)}`).join('\n') : '没有匹配的标签纸。' } }
            return { result: '未知 action，支持 list|add|update|remove|move|search。' }
          } catch (e) { return { result: 'prompt_tag 失败：' + String(e && e.message || e) } }
        },
      })
      beat('OK 1 tool registered (prompt_tag)')
    }
  } catch (e) { beat('SKIP tool registration-failed ' + String(e && e.message || e)) }

  // ---------- HTTP 路由（给 Web 提示词标签盒用） ----------
  try {
    const wss = (ctx && typeof ctx.get === 'function') ? (ctx.get('webServer') || ctx.webServer) : (ctx && ctx.webServer)
    if (wss && typeof wss.register === 'function') {
      const send = (res, code, obj) => {
        const body = JSON.stringify(obj)
        res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(body) })
        res.end(body)
      }
      const readBody = (req) => new Promise((resolveBody) => {
        let buf = ''
        req.on('data', (c) => { buf += c; if (buf.length > 300000) buf = buf.slice(0, 300000) })
        req.on('end', () => { try { resolveBody(buf ? JSON.parse(buf) : {}) } catch { resolveBody({}) } })
        req.on('error', () => resolveBody({}))
      })
      const dispose = wss.register({
        kind: 'exact', path: '/dsh-prompt-tag-box/api',
        handler: async (req, res) => {
          try {
            if (req.method === 'GET') return send(res, 200, getState())
            if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method not allowed' })
            const body = await readBody(req)
            const action = String(body.action || '').toLowerCase()
            let r
            if (action === 'add') r = addTag(body)
            else if (action === 'update') r = updateTag(body)
            else if (action === 'remove') r = removeTag(body)
            else if (action === 'move') r = moveTag(body)
            else if (action === 'search') r = searchTags(body)
            else if (action === 'list') r = getState()
            else r = { ok: false, error: 'unknown action: ' + action }
            return send(res, r.ok ? 200 : 400, r)
          } catch (e) { return send(res, 500, { ok: false, error: String(e && e.message || e) }) }
        },
      })
      beat('OK route /dsh-prompt-tag-box/api registered')
      try { if (typeof ctx.effect === 'function') ctx.effect(() => dispose) } catch {}
    } else beat('SKIP no webServer.register')
  } catch (e) { beat('ROUTE_ERR ' + String(e && e.message || e)) }

  beat('OK apply done')
}
