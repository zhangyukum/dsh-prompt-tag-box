## Add plugin: dsh-prompt-tag-box

**Repo:** https://github.com/zhangyukum/dsh-prompt-tag-box
**Release:** https://github.com/zhangyukum/dsh-prompt-tag-box/releases/tag/v1.0.1
**Category:** workflow

### 简介
**常用提示词标签盒（dsh-prompt-tag-box）**：把经常用到的提示句做成一张张彩色「标签纸」，全部放进右侧会话面板的「提示词标签盒」里；点哪张标签纸，就把那句提示词发送到当前对话。

### v1.0.1 兼容性
- 依赖声明 `inject` 增加 `webServer`，与面板路由所用宿主服务对齐（DSH 0.4.0-rc.1）。无行为/配置变更。

### 功能（v1.0.1）
- 右侧会话面板分区 `conversation.session.panel.section`（id `prompt-tag-box`，order 6，label `提示词标签盒`），与右侧卡片同宽对齐
- 标签纸：黄/蓝/绿/粉/紫/橙六色浅色实底、细边深字；悬停显示整句提示词，**点击即把提示词发到当前对话**
- `＋ 新标签`：短标签（≤16字，留空自动取前10字）+ 提示词全文 + 选纸色
- `管理`：列表中 `✎` 编辑、`↑ ↓` 调序、`✕` 删除；顶部输入关键词实时筛选
- 自带 6 张示例标签纸：开工必读 / 继续 / 复盘 / 先取证 / 精简汇报 / 直接执行
- AI 工具 `prompt_tag`（list|add|update|remove|move|search）+ 宿主 API `/dsh-prompt-tag-box/api`
- 纯本地：`~/.dsh/prompt-tag-box/tags.json`，无网络、无账号、无密钥

### 验证
- `node --check index.js`、`client.js` rc=0；`node smoke_test.mjs` **30 PASS / 0 FAIL**
- DSH 0.4.0-rc.1（Windows）真实界面：右侧面板显示提示词标签盒与 6 张标签纸；点「管理」展开编辑/调序/删除面板；真实点击「复盘」标签纸→面板提示「已发送：复盘」，排队消息 3→4
- 脱敏扫描 0 隐私命中

### 兼容
DSH `>=0.4.0-rc.1 <0.5.0-0`，Node ≥18；MIT License。
