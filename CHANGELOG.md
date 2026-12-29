# Changelog

## 1.0.0 — 2026-12-29

- First release: **常用提示词标签盒**（prompt tag box）— put frequently used prompt sentences on colored tag papers inside one box in the right session panel (`conversation.session.panel.section`, id `prompt-tag-box`, order 6, label `提示词标签盒`).
- Click a tag paper to send its full prompt sentence to the current conversation (queued into the session).
- `＋ 新标签` add form (short label ≤16 chars, full prompt text, 6 paper colors), `管理` panel (edit / move up / move down / delete), live keyword filter.
- 6 built-in starter tags: 开工必读 / 继续 / 复盘 / 先取证 / 精简汇报 / 直接执行.
- AI tool `prompt_tag` (list | add | update | remove | move | search) and host HTTP API `/dsh-prompt-tag-box/api`.
- Local-only storage at `~/.dsh/prompt-tag-box/tags.json`; no network, no account, no key.
