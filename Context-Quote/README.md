# Context Quote

把内容引用到输入框：选中对话里的任意一段文字、选中右侧打开的代码文件里的片段，或者在右侧文件树里右键一个文件或目录，宿主菜单里就会出现 `引用`。点一下，内容就进入输入框，光标落到插入内容之后，可以直接接着写。

## 安装

需要 DSH（`@deepseek-ai/dsh`）宿主；`engines.dsh` 声明支持 `^0.4.0-rc.1`。对话选区接入宿主的 `conversation.chat.selection-actions` 扩展点，预览引用走 `shell.overlay` 与 `sidebar.right.tab.document.actions` 插槽，右键入口使用宿主提供的 `contextMenus` 扩展点。

一条命令装进目标 profile（下例为 `web`，换成其他 profile 名同理）：

```sh
dsh plugin --profile web add "github:hixuewen/DeepSeek-Plugin#path:Context-Quote"
```

`#path:Context-Quote` 不能省略：插件包位于仓库子目录，仓库根没有 `package.json`。

也可以先克隆仓库，再从本地目录安装：

```sh
git clone https://github.com/hixuewen/DeepSeek-Plugin.git
dsh plugin --profile web add link:/绝对路径/DeepSeek-Plugin/Context-Quote
```

两种方式都会把本包写进该 profile 的 `dsh.profile.bundles`，插件自带的 `cordis.patch.yml` 随
bundle 自动挂载，不需要手工编辑任何配置。

安装后**重启 `dsh web`**，刷新页面即可生效。

卸载：

```sh
dsh plugin --profile web remove @local/dsh-context-quote
```

## 行为

### 对话选区

- **只认对话正文**：对话正文的选区由宿主判定并显示原生 `引用文本` 胶囊；插件通过 `conversation.chat.selection-actions` 在同一颗胶囊里追加一个 `引用` 次级动作。输入框、设置页、侧边栏里的选中文字不会出现这个动作。
- **不打断选区**：按下按钮时不会清空浏览器选区，所以点击后取到的永远是你看中的那段文字；动作使用宿主提供的 `readText()` 读取选区。
- **原生引用显示**：写入的是宿主内置的引用节点（`insertQuote()`），和 DSH 自带的引用按钮完全一致——输入框里显示为引用胶囊：引号图标 + 单行省略，被截断时悬停可看全文，点 × 删除；胶囊后自动留一个空格，可以直接接着写问题。
- **发送仍是 Markdown**：提交时由宿主把引用节点序列化成每行一个 `>` 的引用块，模型收到的内容和内置引用相同：

  ```
  > 被引用的原话
  ```

- **相邻内容自动分隔**：引用与前后文字、以及多条引用之间，发送时由宿主统一用空行分隔，不需要手工加 `---` 分隔线。

### 右侧代码片段

- **只认代码与纯文本预览**：右侧文档预览里的代码文件（当前版本固定使用只读 CodeMirror 查看器）、纯文本文件选中后浮出 `引用`；Markdown、图片、PDF 等其他预览保持自己的选择行为。
- **引用 chip + 代码块**：先插入一个真正的 `@文件` 引用 chip（和手动 `@` 补全插入的 chip 完全一致：文件图标 + 文件名，不显示 `@` 字符；底层引用仍是完整路径），再插入带语言标注的围栏代码块：

  ````
  @src/foo.ts

  ```ts
  const answer = 42;
  ```
  ````

- **围栏自适应**：代码块的反引号数量会避开选中内容自带的连续反引号，不会提前闭合。
- **语言按扩展名**：`.ts`、`.py`、`.rs`、`.json` 等常见扩展名自动带上语言；未知扩展名用无标注代码块。

### 资源管理器右键

- **加进宿主自己的菜单**：插件通过宿主的共享右键菜单（`contextMenus` 的 `file` / `directory` 目标）注册 `引用`，所以右键右侧文件树里的文件行、目录行，`files` 页顶部的工作区路径栏，以及预览顶部的文件路径栏，都会在原生菜单里看到 `引用`。其余原生项（在应用中打开、复制路径、下载等）和菜单的关闭、键盘导航、点击外部关闭等行为保持不变；加载提示、失败提示与空白区域不会出现 `引用`。
- **文件与目录**：文件插入 `@文件` 引用 chip（文件图标 + 文件名）；目录插入目录引用 chip——文件夹图标、标签带尾斜杠（`src/`），底层引用为 `@src/`。这正是 `@` 补全语法里区分目录与文件的写法，提交后对话里的目录引用同样按文件夹渲染。目录行本身照常支持左键展开/收起。
- **路径处理**：本地工作区条目在工作区内时尽量使用工作区相对路径，工作区外保留绝对路径；文件来自非本机执行主机（菜单目标或预览带 `hostId`）时始终使用该主机上的绝对路径，避免用本地 `workingDirectory` 投影去相对化远程路径。路径含空格自动使用引用语法——文件为 `@"path with spaces"`，目录为 `@"path with spaces/"`（尾斜杠保留在引号内）。工作区路径栏右键插入的是工作区根目录的绝对路径引用。
- **输入框不可写入时禁用**：当前会话的输入框未挂载、正在提交/发送，或会话已不可继续时，`引用` 仍然显示，但处于禁用态，不会写入任何内容。

### 通用写入行为

- **追加而不是覆盖**：所有内容都通过输入框的公开动作面写入——`insertQuote()` 写入原生引用节点，`addReferences()` 在选区末尾追加引用 chip，`insertText()` 追加代码块；输入框里原有的文字、`@文件` / `@目录/` 引用 chip、以及正在进行的 `/命令` 状态都不会被破坏。
- **自动补空格**：`addReferences()` 会在需要时补上分隔空格，避免出现 `前文@file` 这样的粘连；代码块以空行分隔；目录保留尾斜杠与文件夹图标。
- **焦点回到输入框**：插入完成后把键盘交回输入框，光标停在插入内容之后。焦点通过会话输入门面 `conversation.input.for(binding.ctx).focus()` 归还——直接对 contenteditable 调 DOM `focus()` 会把光标丢到草稿开头。会话已提交/已销毁时静默跳过。
- **无会话时不写入**：没有选中会话（也就没有输入框）时不出现浮动按钮，右键菜单里的 `引用` 保持可见但禁用。

## 实现结构

浏览器半边注册三个插槽条目，并注册一组共享右键菜单贡献：

| 位置 | 作用域 | 内容 |
| --- | --- | --- |
| `shell.overlay` | root | 预览代码/纯文本选区旁可见的浮动 `引用` 按钮（跟随选区定位） |
| `conversation.chat.selection-actions` | session | 在宿主对话选区胶囊里追加 `引用` 次级动作 |
| `sidebar.right.tab.document.actions` | session | 不可见的锚点：把当前预览的文件路径与写入动作发布给浮动按钮 |
| `contextMenus`（`file` / `directory`） | root | 在宿主共享右键菜单里各注册一条 `引用`，点击后写入 `@` 引用 chip |

对话选区由宿主自己的 `conversation.chat.selection-actions` 胶囊渲染，插件只贡献一个动作；预览选区仍由 `shell.overlay` 里的浮动按钮处理。右键菜单在打开时通过 `conversation.input.for(binding.ctx)` 解析被点击会话的输入门面，并在执行时重新检查 `canInsertReferences()` 与绑定是否还是同一代；本地条目按会话当前的 `workingDirectory` 投影计算相对路径，带 `hostId` 的远程条目保留主机绝对路径。

右键入口不再依赖宿主 DOM：宿主把文件/目录行和路径栏都捕获成 `file` / `directory` 菜单目标，插件只贡献菜单行，因此宿主树结构变化不会让入口失效。预览浮动按钮仍通过宿主渲染的 `data-*` 属性定位（`data-textpreview-url` / `data-code-viewer` / `data-textpreview-plain`）；除预览锚点外不修改宿主 DOM。

样式只用宿主主题 token（`--dsw-alias-*`）。

## 兼容性

- 已对照 DeepSeek Harness `0.4.0-rc.1` 的宿主与客户端源码核对，`engines.dsh` 声明为 `^0.4.0-rc.1`。
- 代码预览固定使用只读 CodeMirror 查看器：浮动按钮通过 `[data-code-viewer]` 识别代码选区；对话选区、预览动作、上下文菜单与输入门面使用的插槽和服务在该版本中仍被提供。
- 本机运行中的 `0.4.0-rc.1` Desktop 上，宿主插件行 `include:context-quote` 为 active，`conversation.chat.selection-actions` 的 `context-quote-selection`、`sidebar.right.tab.document.actions` 的 `context-quote-document`、`shell.overlay` 的 `context-quote-action` 占用项均已注册。浏览器内的代码选区浮动按钮、右键菜单与写入交互未做截图或交互验证。

## 文件

```
package.json          包清单 + engines.dsh / dsh.bundle / dsh.client 声明
cordis.patch.yml      插入插件行（id: context-quote）
index.js              Host 半边：不注册任何东西（纯浏览器行为）
client.js             浏览器半边：选区动作、预览浮动按钮、共享右键菜单贡献、引用写入
locale/en.json        插件展示元数据（英文）
locale/zh.json        插件展示元数据（中文）
icon.svg              图标
```
