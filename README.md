# dsh-prompt-tag-box · 常用提示词标签盒（常用提示句做成标签纸）

**把经常用到的提示句做成一张张彩色「标签纸」，全部放在右侧会话面板的「提示词标签盒」里；点哪张标签纸，就把那句提示词发送到当前对话。支持新增、编辑、调序、删除、筛选，本地保存。**

## 功能

- **提示词标签盒**：在右侧会话面板注册 `conversation.session.panel.section` 分区（`id: 'prompt-tag-box'`，`order: 6`，`label: '提示词标签盒'`，位于「整理框」（order 5）与「上下文」（order 10）之间），与右侧卡片同宽对齐。
- **标签纸**：每张常用提示句显示为一张彩色纸签（黄/蓝/绿/粉/紫/橙，浅色实底、细边深字）；鼠标悬停显示整句提示词，**点击即把整句提示词发到当前对话**（排队进入当前会话下一轮）。
- **新增标签**：点 `＋ 新标签` → 填短标签（≤16字，可留空自动取前10字）、提示词全文、选纸色 → 保存为新标签纸。
- **管理**：点 `管理` → 列表显示每张标签纸的短标签与全文摘要，可 `✎` 编辑、`↑ ↓` 调序、`✕` 删除。
- **筛选**：输入关键词实时筛选标签纸（匹配标签名或提示词全文）。
- **自带 6 张示例标签纸**（首次使用自动生成，可改可删）：开工必读 / 继续 / 复盘 / 先取证 / 精简汇报 / 直接执行。
- **AI 工具**：`prompt_tag`（action=`list|add|update|remove|move|search`），AI 可在对话内帮你维护标签盒。
- **宿主 API**：`/dsh-prompt-tag-box/api`（GET 状态；POST add/update/remove/move/search/list）。
- **纯本地**：无网络、无账号、无密钥；配置在 `~/.dsh/prompt-tag-box/tags.json`（可用插件配置 `dataDir` 覆盖）。

## 安装

```bash
dsh plugin --profile <你的profile> add dsh-prompt-tag-box
```
或在 DSH 插件页搜索 `dsh-prompt-tag-box`。

## 数据

- `~/.dsh/prompt-tag-box/tags.json`：`{ version: 1, tags: [{ id, label, text, color, createdAt }] }`
- 纸色可选：`yellow | blue | green | pink | purple | orange`

## 自测

```powershell
node --check index.js
node --check client.js
node smoke_test.mjs
```
