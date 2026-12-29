// dsh-prompt-tag-box — 常用提示词标签盒（Client 端）
// 右侧会话面板「提示词标签盒」分区：常用提示句做成一张张标签纸放在盒子里，点哪张就把提示词发到当前对话；可新增/编辑/调序/删除/筛选。
window.__ModuleLoader__.load({
  id: 'dsh-prompt-tag-box',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    function apiUrl() {
      try {
        const u = new URL('dsh-prompt-tag-box/api', document.baseURI)
        return u.pathname + u.search
      } catch { return '/dsh-prompt-tag-box/api' }
    }
    async function apiGet() {
      const r = await fetch(apiUrl(), { cache: 'no-store', credentials: 'same-origin' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok && !j.error) throw new Error('HTTP ' + r.status)
      return j
    }
    async function apiPost(body) {
      const r = await fetch(apiUrl(), { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok && !j.error) throw new Error('HTTP ' + r.status)
      return j
    }
    async function promptSession(ctx, sessionId, text) {
      const sessions = ctx && ctx.get ? ctx.get('sessions') : null
      if (!sessions || typeof sessions.retain !== 'function') return { ok: false, error: 'sessions 服务不可用' }
      let ref = null
      try {
        ref = sessions.retain(sessionId, { source: 'controllerOperation' })
        const binding = await ref.ready
        const res = await binding.session.prompt([{ type: 'text', text }], 'queue')
        return res && res.ok ? { ok: true } : { ok: false, error: (res && res.error && res.error.message) || '宿主未确认' }
      } catch (e) { return { ok: false, error: String(e && e.message || e) } }
      finally { try { if (ref) ref.release() } catch {} }
    }

    const COLOR_NAMES = { yellow: '黄', blue: '蓝', green: '绿', pink: '粉', purple: '紫', orange: '橙' }
    const COLORS = ['yellow', 'blue', 'green', 'pink', 'purple', 'orange']

    const CSS = `
.ptb-root{width:100%;box-sizing:border-box;padding:6px 0 2px;font-size:12px;line-height:1.45;color:#374151;}
.ptb-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;}
.ptb-filter{flex:1;min-width:70px;background:#ffffff;color:#111827;border:1px solid #d1d5db;border-radius:7px;padding:2px 8px;font-size:11px;box-sizing:border-box;}
.ptb-btn{border:1px solid #e5e7eb;background:#ffffff;color:#374151;border-radius:8px;padding:1px 9px;font-size:11px;cursor:pointer;white-space:nowrap;}
.ptb-btn:hover{border-color:#f59e0b;color:#b45309;background:#fffbeb;}
.ptb-btn.primary{border-color:#f59e0b;color:#b45309;background:#fffbeb;}
.ptb-btn:disabled{opacity:.55;cursor:default;}
.ptb-msg{font-size:11px;color:#b45309;}
.ptb-box{display:flex;flex-wrap:wrap;gap:6px;align-items:flex-start;padding:8px;border:1px solid #e5e7eb;border-radius:10px;background:#fafaf9;min-height:34px;box-sizing:border-box;}
.ptb-empty{font-size:11px;color:#6b7280;}
.ptb-tag{display:inline-flex;align-items:center;max-width:100%;border:1px solid;border-radius:6px;padding:3px 10px;font-size:12px;line-height:1.4;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 1px 2px rgba(15,23,42,.06);font-family:inherit;}
.ptb-tag:hover{filter:brightness(.97);box-shadow:0 2px 5px rgba(15,23,42,.12);}
.ptb-tag:disabled{opacity:.6;cursor:default;}
.ptb-yellow{background:#fef3c7;border-color:#fcd34d;color:#92400e;}
.ptb-blue{background:#dbeafe;border-color:#93c5fd;color:#1e40af;}
.ptb-green{background:#dcfce7;border-color:#86efac;color:#166534;}
.ptb-pink{background:#fce7f3;border-color:#f9a8d4;color:#9d174d;}
.ptb-purple{background:#ede9fe;border-color:#c4b5fd;color:#5b21b6;}
.ptb-orange{background:#ffedd5;border-color:#fdba74;color:#9a3412;}
.ptb-form{margin-top:8px;border:1px solid #e5e7eb;border-radius:10px;padding:8px 10px;background:#ffffff;color:#111827;box-sizing:border-box;}
.ptb-input{width:100%;box-sizing:border-box;background:#ffffff;color:#111827;border:1px solid #d1d5db;border-radius:7px;padding:4px 8px;font-size:12px;margin-bottom:5px;font-family:inherit;}
.ptb-area{width:100%;box-sizing:border-box;background:#ffffff;color:#111827;border:1px solid #d1d5db;border-radius:7px;padding:5px 8px;font-size:12px;margin-bottom:5px;font-family:inherit;resize:vertical;min-height:60px;}
.ptb-colors{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:6px;}
.ptb-swatch{width:20px;height:20px;border-radius:5px;border:1px solid rgba(15,23,42,.15);cursor:pointer;box-sizing:border-box;}
.ptb-swatch.sel{outline:2px solid #111827;outline-offset:1px;}
.ptb-actions{display:flex;align-items:center;gap:6px;}
.ptb-panel{margin-top:8px;border:1px solid #e5e7eb;border-radius:10px;padding:6px 10px;background:#ffffff;color:#111827;max-height:40vh;overflow:auto;box-sizing:border-box;}
.ptb-item{display:flex;align-items:center;gap:5px;flex-wrap:wrap;border-bottom:1px solid #f1f5f9;padding:4px 0;}
.ptb-item:last-child{border-bottom:none;}
.ptb-item-label{font-size:12px;font-weight:600;color:#111827;}
.ptb-item-text{font-size:10px;color:#6b7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:46%;}
.ptb-dot{width:10px;height:10px;border-radius:3px;flex:none;border:1px solid rgba(15,23,42,.12);box-sizing:border-box;}
.ptb-spacer{flex:1;}
`

    function PromptTagBox(props) {
      const ctx = props._ctx
      const sessionId = props.sessionId
      const [data, setData] = useState({ tags: [], colors: COLORS })
      const [q, setQ] = useState('')
      const [manage, setManage] = useState(false)
      const [formOpen, setFormOpen] = useState(false)
      const [editId, setEditId] = useState('')
      const [fLabel, setFLabel] = useState('')
      const [fText, setFText] = useState('')
      const [fColor, setFColor] = useState('yellow')
      const [msg, setMsg] = useState('')
      const [busy, setBusy] = useState(false)
      const [sending, setSending] = useState('')
      const alive = useRef(true)
      const msgTimer = useRef(null)
      const flash = useCallback((s) => {
        setMsg(s)
        clearTimeout(msgTimer.current)
        msgTimer.current = setTimeout(() => { if (alive.current) setMsg('') }, 4500)
      }, [])
      const load = useCallback(async () => {
        try {
          const r = await apiGet()
          if (!alive.current) return
          if (r && r.ok) setData({ tags: Array.isArray(r.tags) ? r.tags : [], colors: Array.isArray(r.colors) && r.colors.length ? r.colors : COLORS })
          else flash((r && r.error) || '读取失败')
        } catch (e) { if (alive.current) flash('标签盒连接失败: ' + (e.message || e)) }
      }, [flash])
      useEffect(() => {
        alive.current = true
        load()
        const tm = setInterval(() => { if (alive.current) load() }, 5000)
        return () => { alive.current = false; clearInterval(tm); clearTimeout(msgTimer.current) }
      }, [load])

      const post = useCallback(async (body, okMsg) => {
        setBusy(true)
        try {
          const r = await apiPost(body)
          if (!alive.current) return null
          if (!r || !r.ok) { flash((r && r.error) || '操作失败'); return null }
          if (r.state && Array.isArray(r.state.tags)) setData({ tags: r.state.tags, colors: Array.isArray(r.state.colors) && r.state.colors.length ? r.state.colors : COLORS })
          if (okMsg) flash(okMsg)
          return r
        } catch (e) { if (alive.current) flash('操作失败: ' + (e.message || e)) ; return null }
        finally { if (alive.current) setBusy(false) }
      }, [flash])

      const resetForm = () => { setFormOpen(false); setEditId(''); setFLabel(''); setFText(''); setFColor('yellow') }
      const openAdd = () => { setEditId(''); setFLabel(''); setFText(''); setFColor('yellow'); setFormOpen(true) }
      const openEdit = (t) => { setEditId(t.id); setFLabel(t.label || ''); setFText(t.text || ''); setFColor(t.color || 'yellow'); setFormOpen(true) }
      const save = async () => {
        const text = String(fText || '').trim()
        if (!text) { flash('请填写提示词全文'); return }
        const r = editId
          ? await post({ action: 'update', id: editId, label: fLabel, text, color: fColor }, '已保存修改')
          : await post({ action: 'add', label: fLabel, text, color: fColor }, '已新增标签纸：' + (fLabel || text.slice(0, 10)))
        if (r) resetForm()
      }
      const send = async (t) => {
        if (sending) return
        setSending(t.id)
        try {
          const r = await promptSession(ctx, sessionId, String(t.text || ''))
          if (alive.current) flash(r.ok ? `已发送：${t.label}` : '发送失败：' + (r.error || '未知错误'))
        } catch (e) { if (alive.current) flash('发送失败：' + (e.message || e)) }
        finally { if (alive.current) setSending('') }
      }

      const ql = q.trim().toLowerCase()
      const tags = data.tags.filter((t) => !ql || ((t.label || '') + ' ' + (t.text || '')).toLowerCase().includes(ql))

      const head = h('div', { className: 'ptb-head' },
        h('input', { className: 'ptb-filter', value: q, placeholder: '筛选提示句…', onChange: (e) => setQ(e.target.value), title: '按标签或提示词全文筛选标签纸' }),
        h('button', { className: 'ptb-btn primary', disabled: busy, onClick: openAdd, title: '把一句常用提示词做成一张新标签纸' }, '＋ 新标签'),
        h('button', { className: 'ptb-btn', disabled: busy, onClick: () => { setManage((v) => !v) }, title: '管理标签纸：改文字 / 调顺序 / 删除' }, manage ? '收起管理' : '管理'),
        msg ? h('span', { className: 'ptb-msg' }, msg) : null
      )

      const box = h('div', { className: 'ptb-box' },
        tags.length
          ? tags.map((t) => h('button', {
              key: t.id, className: `ptb-tag ptb-${t.color || 'yellow'}`, disabled: !!sending,
              title: `${String(t.text || '')}\n\n（点击把这条提示词发送到当前对话）`,
              onClick: () => send(t),
            }, t.label || String(t.text || '').slice(0, 10)))
          : h('div', { className: 'ptb-empty' }, ql ? '没有匹配的标签纸' : '标签盒是空的，点「＋ 新标签」把常用提示句做成标签纸。')
      )

      const form = formOpen ? h('div', { className: 'ptb-form' },
        h('input', { className: 'ptb-input', value: fLabel, maxLength: 16, placeholder: '标签纸短标签（≤16字），如：精简汇报', onChange: (e) => setFLabel(e.target.value) }),
        h('textarea', { className: 'ptb-area', value: fText, rows: 3, placeholder: '提示词全文：点击标签纸时发到当前对话的内容', onChange: (e) => setFText(e.target.value) }),
        h('div', { className: 'ptb-colors' },
          h('span', { style: { fontSize: '11px', color: '#6b7280' } }, '纸色：'),
          COLORS.map((c) => h('button', { key: c, type: 'button', title: COLOR_NAMES[c] || c, className: `ptb-swatch ptb-${c}` + (fColor === c ? ' sel' : ''), onClick: () => setFColor(c) })),
          editId ? null : h('span', { style: { fontSize: '10px', color: '#6b7280' } }, '（留空自动取前10字）')
        ),
        h('div', { className: 'ptb-actions' },
          h('button', { className: 'ptb-btn primary', disabled: busy, onClick: save }, editId ? '保存修改' : '保存为新标签纸'),
          h('button', { className: 'ptb-btn', onClick: resetForm }, '取消')
        )
      ) : null

      const panel = manage ? h('div', { className: 'ptb-panel' },
        data.tags.length ? data.tags.map((t) => h('div', { key: t.id, className: 'ptb-item' },
          h('span', { className: `ptb-dot ptb-${t.color || 'yellow'}` }),
          h('span', { className: 'ptb-item-label' }, t.label),
          h('span', { className: 'ptb-item-text', title: t.text }, t.text),
          h('span', { className: 'ptb-spacer' }),
          h('button', { className: 'ptb-btn', title: '编辑标签与提示词', onClick: () => openEdit(t) }, '✎'),
          h('button', { className: 'ptb-btn', title: '上移', onClick: () => post({ action: 'move', id: t.id, dir: 'up' }) }, '↑'),
          h('button', { className: 'ptb-btn', title: '下移', onClick: () => post({ action: 'move', id: t.id, dir: 'down' }) }, '↓'),
          h('button', { className: 'ptb-btn', title: '删除这张标签纸', onClick: () => post({ action: 'remove', id: t.id }, '已移除：' + t.label) }, '✕')
        )) : h('div', { className: 'ptb-empty' }, '暂无标签纸')
      ) : null

      return h('div', { className: 'ptb-root' }, h('style', null, CSS), head, box, form, panel)
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        try { window.__dshPromptTagBox = { version: '1.0.0' }; window.dispatchEvent(new Event('dsh-prompt-tag-box-ready')) } catch (e) {}
        ctx.slots.inject('conversation.session.panel.section', () => ctx.slots.register({
          name: 'conversation.session.panel.section', id: 'prompt-tag-box', order: 6, label: '提示词标签盒',
        }, (props) => h(PromptTagBox, Object.assign({}, props, { _ctx: ctx }))))
      },
    }
  },
})
