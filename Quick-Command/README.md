# 快捷命令（dsh-quick-commands）

任务执行完成后，在输入框上方浮出一排快捷命令。点一下，按钮上的文字会直接作为消息发送给 Agent——比如点「提交」，等同于你在输入框里敲下「提交」并回车。新建但还没发过消息的会话不显示这一排：此时没有对话上下文，一键回复没有可承接的内容，等第一轮对话结束后它才出现。

最前面还会自动出现「下一步建议」：从 Agent 最后一条回答里提取动作。除有问号的收尾提问外，它也会读懂“登录完成后告诉我，我读取结果”这类没有问号的等待条件，并生成「登录完成」，以及“需要我发版的话说一声”这种提出代做的收尾句，生成「发版」。当回答列出多个下一步并问你要做哪一项时，它会把 `①②③` / `1. 2. 3.` / 项目符号列表里的每一项、以及 markdown 表格（如“下一步可继续的方向”下的 `| 项 | 可行性 |`）的每一行各生成一个 chip（最多 5 个，表格取第一列），点哪个就发哪个，不会再生成「接着做哪一项」这种没有信息量的按钮。整条回答的最后一段就是一份编号清单（后面没有再问）时也一样逐项成 chip。比如 Agent 说“直接说「继续修复编译」即可”，或“你只需要确认一句：「写这个工具」”，这一条就会作为建议 chip 排在所有命令之前，点一下即发送「继续修复编译」/「写这个工具」。建议是临时推导出来的，不写入你的命令列表。本地规则是启发式的；打开「管理」里的「AI 解析建议」后，会改用 DSH 当前默认模型理解最后一条回答（默认关闭，见下文「AI 解析」）。

## 安装

### 从 GitHub 安装（推荐）

本插件位于 [`hixuewen/DeepSeek-Plugin`](https://github.com/hixuewen/DeepSeek-Plugin) 仓库的 `Quick-Command` 子目录。在 DSH 侧边栏的 **Plugins** 页选择安装，填入：

```
github:hixuewen/DeepSeek-Plugin#path:Quick-Command
```

或让 Agent 调用：

```text
plugin_manager install_bundle target: "github:hixuewen/DeepSeek-Plugin#path:Quick-Command"
```

`#path:Quick-Command` 不能省略：插件包位于仓库子目录，仓库根没有 `package.json`。

安装后 bundle 默认启用。替换运行中的插件后通常需要重启 DSH 进程。想锁定版本时按仓库标签安装，例如 `github:hixuewen/DeepSeek-Plugin#vX.Y.Z&path:Quick-Command`（把 `vX.Y.Z` 换成已发布的标签）。

> 如果你之前用 `link:` 方式装过本地目录版本（旧包名 `@local/dsh-quick-commands`），请先在 Plugins 页移除它，再安装 GitHub 版本，避免两个同名 bundle 冲突。

### 从本地目录安装（开发用）

```text
plugin_manager install_bundle target: "/absolute/path/to/DeepSeek-Plugin/Quick-Command"
```

本地目录以 `link:` 方式接入，修改 `client.js` 后由 HMR 重新加载；源目录不能移动或删除。

## 行为

- **会话空闲且已有对话时出现**：当前会话打开、Agent 不在运行、输入框里没有草稿时显示；运行中自动收起。
- **新会话与首页欢迎页不显示**：新建但还没发过消息的空白会话没有对话上下文，快捷行保持隐藏，首轮对话结束后出现；DSH 启动后连空白会话都还没创建时，宿主不渲染这个插槽，同样没有快捷行。
- **下一步建议置顶**：任务完成后，从 Agent 最后一条回答里提取动作，作为品牌色描边的箭头 chip 排在最前面；回答列出多个下一步时，每个选项各占一个 chip（最多 5 个）。每轮回答后自动更新，提取不到或与已有命令重复时隐藏。它只存在于当前渲染中，不写入 `localStorage`，也不出现在管理面板。
- **AI 解析（可选）**：打开开关后，建议改由 DSH 默认模型判断，模型返回的一句或多句回复替换本地规则结果；失败、超时或接口不可用时自动回退本地规则。开关状态写入 `localStorage` 的 `dsh-quick-commands.ai`。
- **点一下即发送**：通过公开的 `InputActions.setDraft()` 写入按钮文字，再调用 `InputActions.submit()` 提交，与手动输入后回车走同一条提交链路。
- **输入文字即收起**：输入框里一旦有草稿（包括手动输入、粘贴、`@` 引用等），快捷行立即隐藏；这次输入期间不再出现，直到下一轮任务完成后重新可用。
- **与输入框对齐**：快捷行使用宿主输入框卡片的宽度变量，同宽居中显示在其正上方。

## 预制命令

| 按钮 | 发送给 Agent 的内容 |
| --- | --- |
| 提交 | `提交` |
| 继续 | `继续` |
| 确认 | `确认` |

预制命令的文字固定，但可以在「管理」面板里删除；删除后永久消失，没有恢复入口（需要时清除站点数据，或编辑 `client.js` 顶部的 `BUILTIN` 后重新加载）。

## 下一步建议

快捷行最前面的那条建议不需要配置，它来自当前会话最后一条 Assistant 消息的收尾提问，或它等待你完成的前置事项。提取在浏览器内完成，不额外调用模型，也不改变你的命令列表。

### 多个选项

回答给出多个下一步、并在结尾问你要做哪一项时，列表里的每一项各生成一个 chip，按原文顺序排在最前面；结尾那句“需要我接着做哪一项”本身不会再变成 chip。整条回答的最后一段就是一份编号清单时（后面没有别的正文，也没再反问），同样逐项生成 chip，不需要它再问一句“选哪个”。

| Agent 的收尾语 | 建议 chips |
| --- | --- |
| `下一步建议按这个顺序：① 剪贴板 1 字节兼容（改动小、可测）；② 多会话槽支持 chat/voice；③ 继续用 /file /shutdown 的动作把剩余命令字节逐个定名。需要我接着做哪一项？` | `剪贴板 1 字节兼容` / `多会话槽支持 chat/voice` / `继续用 /file /shutdown 的动作把剩余命令字节逐个定名` |
| `可选方案：` + `1. 剪贴板兼容` `2. 多会话槽` `3. 命令定名` + `需要我按哪一个来？` | `剪贴板兼容` / `多会话槽` / `命令定名` |
| `请选择：` + `1、先修剪贴板` `2、先做多会话槽` | `先修剪贴板` / `先做多会话槽` |
| `登录已经成功，接下来可以这样做：` + `1、写一个 Python 版旧版客户端` `2、重启 VM` | `写一个 Python 版旧版客户端` / `重启 VM` |
| `1、写一个 Python 版旧版客户端；2、重启 VM`（同一段里连写，结尾没有提问） | `写一个 Python 版旧版客户端` / `重启 VM` |
| `Options:` + `1. Fix the clipboard path` `2. Add multi-session slots` + `Which one should I do next?` | `Fix the clipboard path` / `Add multi-session slots` |
| `下一步可继续的方向` + 表格 `\| 项 \| 可行性 \|` 四行（`0x20 state=0` 的触发条件 / `0xFC` 138B 报文 / 原版 Viewer 对我们服务端 `0x90`（无 15B 尾）的兼容性 / 服务端多显示器广告（真实两块屏而不是 fake）） + `要我接着做哪一项？` | `0x20 state=0 的触发条件` / `0xFC 138B 报文` / `原版 Viewer 对我们服务端 0x90（无 15B 尾）的兼容性` / `服务端多显示器广告（真实两块屏而不是 fake）` |

规则与边界：

- 只认“让你挑一项”的语境：列表前有 `下一步 / 接下来 / 后续 / 选项 / 可选 / 备选 / 方案 / 顺序 / 选择 / 做法 / 两条路` 这类引导词（通常以冒号收尾），或列表后问 `哪一项 / 哪条 / 选哪个 / 先做哪 / 你决定 / which one`，或列表就是整条回答的最后一段且每一项都以动作开头（`写 / 重启 / 修改 / 提交 / 继续…`）。状态、改动清单、输出目录这类普通列表不会变成按钮：引导词含 `改动 / 变更 / 已完成 / 证据 / 结论 / 输出 / 状态 / 清单` 等，或有一项不是动作，整列都不生成。
- markdown 表格同样按行生成 chip：表头下一行必须是 `| --- | --- |` 分隔行，取**第一列**的每个数据行作为一项，其余列（如「可行性」）只作说明、不进 chip；表格里的括号保留（`服务端多显示器广告（真实两块屏而不是 fake）`），不像列表项那样剥掉末尾括号。表格的准入比列表更严：引导行要以 `下一步 / 接下来 / 方向 / 方案 / 做法 / 可选…` 收尾（如 `## 下一步可继续的方向`、`可选方案：`），或者表格正下方紧跟一句真正的选择疑问（`哪一项 / 要继续哪个 / which one`，以问号或“吗/呢”收尾）。只在正文里顺带出现“原版用哪个消息类型”这种陈述不算；`实现`、`改动清单`、`已修`、`测试结果` 这类报告型表格一律不生成，即使回答后面又问了“接着做哪一项”。
- 只有“选择疑问”本身时不出建议：抽出的文字是 `接着做哪一项 / 做哪一条 / 选哪个 / which one` 这类问题时直接丢弃，宁可这一条不出现，也不生成把问题原样发回去的 chip。
- 支持 `①②③`（含同一行里连写）、`1.` `1、` `1)` `（1）`、`-` `*` `•` 和 `A.` 列表；同一段里连写的 `1、甲；2、乙`（编号从 1 连续）也按多项处理。只取最后一个通过判断的列表或表格（结尾的提问属于它上方最近的那一个）。
- 去重后最多 5 项；不足 2 项就退回单条「下一步建议」的逻辑。每个列表项去掉编号、引号、加粗和句末标点；末尾括号注释（如“（改动小、可测）”）在剩余文字仍有 2 字以上时去掉。代码块里的编号行不算选项。
- chip 的发送内容就是这一项的文字，与手打后回车走同一条链路（`InputActions.setDraft()` + `submit()`）；与已有预制或自定义命令完全同名的选项不显示。

支持的常见写法（单条建议）：

| Agent 的收尾句 | 建议 chip |
| --- | --- |
| `需要我继续把工程修到可编译状态的话，直接说“继续修复编译”即可。` | `继续修复编译` |
| `如果需要我继续修复，请回复「继续修复编译」。` | `继续修复编译` |
| `` 如果要继续，直接说 `npm test` 即可 `` | `npm test` |
| `直接回复 **继续修复编译**` | `继续修复编译` |
| `直接回复：继续修复编译` | `继续修复编译` |
| `你只需要确认一句：“写这个工具”。` | `写这个工具` |
| `你只需要确认一句「写这个工具」即可。` | `写这个工具` |
| `确认一下：写这个工具，我就开始实现。` | `写这个工具` |
| `我只需要你说一句“继续”。` | `继续` |
| `需要我继续把工程修到可编译状态吗？` | `继续把工程修到可编译状态` |
| `需要我继续修复吗？` | `继续修复` |
| `要不要我部署一下？` | `部署一下` |
| `要继续吗？` / `是否继续？` | `继续` |
| `需要我发版的话说一声。` | `发版` |
| `需要我继续修复的话告诉我` | `继续修复` |
| `还没打标签或推送（v1.3.0 + git push origin main --tags）。需要我发版的话说一声。` | `发版` |
| `登录完成后告诉我，我读取 C:\temp\frida 的结果。` | `登录完成` |
| `你登录好了跟我说一声` / `如果登录成功了，请告诉我` | `登录完成` |
| `等授权完成之后通知我` | `授权完成` |
| `装好依赖后告诉我` | `装好依赖` |
| `完成后告诉我` | `完成` |
| `If you'd like me to continue, reply "continue".` | `continue` |
| `Should I proceed with the fix?` | `Proceed with the fix` |
| `Let me know once you're logged in.` | `Logged in` |

规则与边界：

- 只读取最后一条带文字的 Assistant 消息，并从最后一句往前找；更早的回合不参与，避免把已经回答过的问题又提出来。
- 优先取“说 / 回复 / 回答 / 答复 / 确认 / 回 / 输入 / 发送 / say / reply / answer / confirm”等指令词后面、被 `“”`、`「」`、`『』`、反引号或 `**` 包住的动作；也接受引号后跟“即可 / 就行”，或以冒号直接给出回复的写法。指令词与回复之间的“一句 / 一句话 / 一下”和随后的冒号、逗号都算收尾。
- 冒号后面没有引号时，取冒号到第一个标点之间的短回复（最多 24 字，例如“确认一句：写这个工具，我就开始实现”取「写这个工具」）；中间含“是否 / 是不是 / 要不要 / 能不能 / 怎么样 / 如何 / 吗 / 呢”这类疑问词时不生成。
- 没有引号时，先解析“需要我……吗 / 要不要……吗 / 是否…… / Should I……?”这类问句，取其中的动作短语。
- 没有问号时，再识别等待条件：`X 完成 / 成功 / 好了 / 就绪（之后），告诉我 / 跟我说一声 / 通知我 / 回我 / 叫我`，以及 `完成 / 做完 / 搞定 X 后`、`X 后` 等句式；生成 `X 完成`（例如「登录完成」「授权完成」）。若 X 本身已含“装好 / 配好 / 弄好”这类完成词，则原样保留（例如「装好依赖」）。
- 没有问号时也识别“Agent 提出代做、等你一句话”的句式：`需要我 X / 要不要我 X / 我帮你 X 的话说一声 / 告诉我 / 跟我说一声 / 通知我`，直接取 X 作为回复（例如“需要我发版的话说一声”取「发版」），不会像等待条件那样补“完成”。
- 英文只处理 `Let me know / tell me / notify me once|when|after …` 中的登录类条件；其他英文等待句暂不生成。
- 结果会去掉引号、加粗符号和句末标点，最长 40 字；超长、纯标点、与现有预制或自定义命令完全相同的动作不会显示。以 `@` 开头的引用本身（例如 `@Quick-Command/`）不是一句回复，不会被提取成建议。
- 纯启发式匹配，不保证覆盖所有措辞；提不出可靠动作时这一条直接不出现，不会把整段回答当成命令塞进来。

## AI 解析（可选）

「管理」面板顶部有「AI 解析建议」开关，默认关闭。打开后：

- 每次新的 Assistant 回答都会请求宿主接口 `POST /plugins/dsh-quick-commands/analyze`。接口使用 DSH 当前的默认模型（与聊天同一条路由和凭证），不需要另填 API key，且只接受已登录的同源请求。
- 模型返回 0～5 条回复（JSON 的 `replies` 数组）：一条时替换本地规则的结果，多条时每个回复各占一个 chip，本地结果整体被替换；模型判断不需要回复时，建议直接不出现。
- 同一条回答只请求一次（内存缓存 20 条）；失败、超时（宿主 8 秒）或宿主接口不可用时回退本地规则，不影响其他快捷命令。
- 开启后，最后一条回答的文本会发送给模型服务；关闭时不会发出任何请求。
- 宿主接口由 `index.js` 注册。修改 `index.js` 需要重启 DSH 进程才生效；`client.js` 的改动由 HMR 重载。

## 管理命令

点「管理」后，面板顶部是「AI 解析建议」开关，下面按「预制命令 → 自定义命令」的顺序列出当前所有命令：

- **添加**：点「+ 添加」，输入文字后按 `Enter` 或「确定」；`Esc` 或「取消」放弃。空内容和与已有命令重复的文字会被拒绝，最长 40 字。
- **编辑**：自定义命令上点 `✎` 修改文字，`Enter` 保存、`Esc` 取消；预制命令不可编辑。
- **排序**：自定义命令上点 `↑` / `↓` 调整顺序；预制命令顺序固定。
- **删除**：任意命令上点 `×` 移除；预制命令删除后不会再出现。

预制命令的删除记录保存在 `localStorage` 的 `dsh-quick-commands.hidden`，自定义命令保存在 `dsh-quick-commands.custom`。两者都只属于当前浏览器配置，刷新或重启 DSH 后仍在；换浏览器、换设备或清除站点数据后不会保留。

## 测试

提取逻辑是 `client.js` 里的纯函数，Host 端的模型调用与回复清洗在 `index.js`。测试用 Node 自带 runner（当前 DSH 要求 Node 24.22.3+ 或 26.13.1+，已在 Node 24.22.3 上跑通）：`test/suggestion.test.mjs` 把 `client.js` 中标记为“leading suggestion”的纯函数段落求值后直接断言；`test/analyze.test.mjs` 直接 `import` `index.js`，用假的 `ctx` 模拟模型流。两者都不启动浏览器、不访问网络：

```bash
cd Quick-Command
npm test
```

新增措辞时先补一条用例，确认它在旧实现上失败，再改对应源码。

## 分发与发版

本包是标准 DSH bundle，跟随 [`hixuewen/DeepSeek-Plugin`](https://github.com/hixuewen/DeepSeek-Plugin) 主仓库发版，无构建步骤：

1. 修改 `Quick-Command/package.json` 的 `version`。
2. （可选）在 `Quick-Command/` 下运行 `npm pack --dry-run` 确认打包文件列表。
3. 在仓库根目录提交并打标签：

   ```bash
   git add -A
   git commit -m "发布 Quick Command vX.Y.Z"
   git tag vX.Y.Z
   git push origin main --tags
   ```

4. 使用者按新标签安装（标签作用于整个仓库，`#path:` 仍须保留）：

   ```
   github:hixuewen/DeepSeek-Plugin#vX.Y.Z&path:Quick-Command
   ```

不写标签则跟随默认分支：`github:hixuewen/DeepSeek-Plugin#path:Quick-Command`。

包名和 `cordis.patch.yml`、`client.js` 中的模块 id 必须保持一致（当前均为 `dsh-quick-commands`）；改包名时三处要同步修改。

## 兼容性

- 已对照 DeepSeek Harness `0.4.0-rc.1` 的宿主与客户端源码逐项核对，`npm test` 全部通过（63 项）；宿主插件行 `include:quick-commands` 与 `conversation.input.dock` 的 `quick-commands` 占用项在本机运行中的 `0.4.0-rc.1` Desktop 上均为 active，未登录的 analyze 请求实测返回 401（由 WebServer 路由准入拒绝，未进入 handler）。浏览器内带登录态的 AI 解析、快捷行渲染与点击发送未做截图或交互验证。
- `package.json` 通过 `engines.dsh` 声明 `^0.4.0-rc.1`；不满足时安装会被拒绝。该范围接受 `0.4.0-rc.1` 及后续 0.4.x 版本。
- 浏览器半个只使用当前版本仍在提供、且未标记废弃的接口：`conversation.input.dock` 插槽（`kind: list`、`scope: session`）及其实例标准 props `useInput` / `useSession` / `useChat` / `inputActions`，`InputActions.setDraft()` / `submit()`，`ctx.slots.inject()` / `register({ name, id, order, locale })`，`ctx.locale.register(ns, { zh, en })`。
- `dsh.client.inject` 声明 `@deepseek-ai/dsh-client-locale`、`@deepseek-ai/dsh-client-ui-chat`、`@deepseek-ai/dsh-client-ui-conversation`：词典、`useChat` 与插槽分别由这三者提供，模块图据此先加载依赖；依赖缺失时只是不渲染对应内容，不会装载失败。
- 客户端运行在 React 19 上：插件直接从共享模块表 `require('react')`，只用 `React.createElement` 与 hooks，不用 React 19 已移除的 API。标准 props 由插槽提供，插件不手工构造，也不读取媒体查询或主题 hook。
- 下一步建议读取 Chat 快照的键控节点：按 `snapshot.order` 从后向前遍历可见行，用 `snapshot.nodes.get(key)` 读取 `assistant-step` 行的 `blocks`（已定稿时优先读 `finalNode.blocks`），并跳过仍在流式生成的 `status === 'running'` 行。当前版本已移除 `ChatSnapshot.legacy`，插件不再读取该切片；Chat 目标或键控节点不存在时建议为空，预制/自定义命令照常显示，不会抛错。
- 样式只依赖当前版本存在的主题 token（`--dsw-alias-*`、`--dsw-font-xs-strong-13`、`--dsw-font-family`）与输入框宽度变量（`--dsh-composer-side-clearance`、`--dsh-composer-card-max-width`）。
- AI 解析依赖 web profile 的 `webServer`、`llm` 与 `agentDefaultModel` 服务，以及已配置的默认模型；`POST /plugins/dsh-quick-commands/analyze` 由 WebServer 的路由准入把关（`auth: 'required'`，未登录或非同源请求在进入 handler 前被拒绝），handler 只限制请求体大小与媒体类型。当前版本已移除 `connection.requestRejection()`，插件不再注入 `connection`。在 CLI / ACP 等没有 Web 服务的 profile 下接口不注册，插件继续按本地规则工作。修改 `index.js` 后需要重启 DSH。
- `ctx.llm.stream()` 的 `purpose: 'quick-commands'` 是辅助用途标记：当前版本只在类型层要求生产方声明用途（`LlmRequestPurposeMap`），运行时仍接受字符串，纯 JS bundle 无需额外声明。

## 实现结构

| 插槽 | 作用域 | 内容 |
| --- | --- | --- |
| `conversation.input.dock` | session | 输入框卡片上方、与卡片同宽居中的条目，渲染快捷命令行 |
| `POST /plugins/dsh-quick-commands/analyze` | host | 同源、鉴权的分析接口，用默认模型把最后一条回答提取成 0～5 条回复（`{ replies }`） |

- 可见性来自 `useSession()`（`running` / `openState` / `blank`）和 `useInput()`（`phase` / `draft`），只订阅需要的切片；宿主的 `blank`（新会话标记）为真时整行不渲染，首轮对话结束后随 `blank` 变为 `false` 自动出现。
- 下一步建议用插槽自带的 `useChat()` 订阅键控快照，按 `order` + `nodes.get(key)` 读出“最后一条已定稿的 Assistant 文本”作为 selector 结果（Chat 目标或键控节点缺席时退回空文本，只隐藏建议）；提取函数是纯函数，文本不变就不重新计算，也不轮询。先看收尾处是否列了多个选项（`extractSuggestedOptions` 拆成 2～5 个 chip）：列表或 markdown 表格被“选一项”的引导词或反问句包围，或者列表本身就是整条回答的最后一段且每项都以动作开头，都算；表格先由 `tableBlocksOf` 按“表头 + 分隔行”识别、取第一列，再把这些行从文本里抹掉，避免同一批内容又被当成列表。没有这种列表时，再按单条规则提取：引号动作、冒号后的短回复、问句（“接着做哪一项”这类纯选择疑问会被 `CHOICE_ASK` 丢弃），最后回退到“完成后告诉我”这类等待条件。
- 开启 AI 解析时，客户端在回答变化后向同源接口发一次请求（`AbortController` 超时、按回答文本缓存 20 条），模型返回前先显示本地结果；失败、404 或超时回退本地结果。Host 端用 `agentDefaultModel.currentSelection()` 选路、`ctx.llm.stream()` 调用，`maxTokens` 320、超时 8 秒，返回 `{ replies }` 数组。
- 预制命令的删除记录与自定义命令各由一个模块级 store + `useSyncExternalStore` 在各会话实例间共享，写入 `localStorage`；监听 `storage` 事件做跨标签页同步。AI 开关同样走这套 store。
- 样式只使用宿主主题 token（`--dsw-alias-*`）与输入框宽度变量，明暗主题自动适配。
- 不使用定时轮询，也不写宿主 DOM。

## 许可证

[MIT](LICENSE) © 2026 lanxuewen

## 文件

```
package.json          包清单 + dsh.bundle / dsh.client / engines 声明
cordis.patch.yml      插入插件行（id: quick-commands）
index.js              Host 半边：注册同源分析接口，用默认模型提取回复
client.js             浏览器半边：快捷命令行、下一步建议（单条动作 / 多个选项）、AI 解析开关、自定义命令管理与发送逻辑
test/suggestion.test.mjs  下一步建议与选项提取的单元测试（node:test，只求值 client.js 的纯函数段落）
test/analyze.test.mjs     Host 分析接口的单元测试（node:test，假的 ctx 模拟模型流，断言 replies 数组）
locale/zh.json        插件展示元数据（中文）
locale/en.json        插件展示元数据（英文）
icon.svg              图标
LICENSE               MIT 许可证
```
