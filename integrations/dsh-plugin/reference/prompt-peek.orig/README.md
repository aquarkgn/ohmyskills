# prompt-peek

输入关键词时，在输入框上方自动浮出联想面板：**提示 / 网页 / 图片 / 应用** 四个标签页。
点一行（或 `↑↓` 选中后按 `Enter`）把内容填进当前草稿。

这是一个 DSH Web 客户端插件原型，注册在 `conversation.input.overlay` 插槽上。

## 安装

1. 打开左侧 **Plugins**；
2. 点 **Add plugin** 右侧的箭头 → **Install a third-party plugin**；
3. 粘贴绝对路径：

   ```
   /Users/mac/Documents/deepseek-harness/default-workspace/prompt-peek
   ```

4. **Install** → 完成后点 **Enable now**（该插件默认启用）。

启用后刷新页面；输入 2–30 个字的关键词即可看到面板。卸载：Plugins → 该 bundle → Remove。

## 行为

| 触发 | 说明 |
| --- | --- |
| 草稿 2–30 字、单行、不以 `/` `@` 开头或结尾 | 自动浮出 |
| 正在输入 `/` 指令或 `@` 引用 | 自动让位给原生菜单 |
| `↑` `↓` | 移动高亮（进入键盘模式） |
| `Enter` | 仅在按过 `↑↓` 后填入，避免抢走"发送" |
| 点行 / 点图 | 直接填入 |
| `Esc` / `×` / 点面板外 | 关闭；草稿变化后重新出现 |

填入规则：**提示**整段替换草稿；**网页 / 图片 / 应用**追加到草稿末尾。

## 数据来源

- **提示**：本地规则库（登录、前端、接口、测试、文档、重构、部署、写作、图片、视频、周报等主题），无网络也一直有内容。
- **网页**：维基百科中文站 `generator=search`（CORS 开放，无需 key）。
- **图片**：Wikimedia Commons 图片搜索；网络不可用时退化为按关键词生成的渐变占位图。
- **应用**：DSH 里可用的指令 / 技能（`/plan`、`/goal`、`web_search`、`subagent`、`workflow`、`schedule`、office 技能等），按关键词筛选。

网络失败连续两次会熔断 60 秒，避免每次按键都打请求；面板底部会显示当前来源。

## 结构

```
package.json          # dsh.bundle.patch + dsh.client（平台 web）
cordis.patch.yml      # 把插件插入宿主树
lib/index.js          # 宿主半边：空 apply，只为成为合法 cordis 插件行
lib/client.js         # 浏览器半边：window.__ModuleLoader__ 注册工厂 + 面板组件
```

`lib/client.js` 是手写的自注册模块，不需要打包步骤：`require("react")` 走平台共享模块表。

## 已知限制

- 草稿通过 DOM 读取（`[data-composer-card] [contenteditable]`），不依赖内部 input hook；填入优先走 `inputActions.setDraft / insertText`，缺失时才退回 `execCommand`。
- 只对根会话生效；子智能体输入框不复用该插槽。
- 面板在任意 2 字以上草稿都会出现，属于演示行为；正式产品建议加"仅在停顿后 / 仅在空白会话 / 仅在特定前缀"的策略。
