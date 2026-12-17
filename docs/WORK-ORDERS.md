# M骑D 工单池

规划方：MiniMax-M4（本页作者）。执行方：DeepSeek-V4.1-Flash。

> 用法：一次只发一张工单。发的时候把「通用规则」和那一张工单一起交给执行方，不要把整份文件贴过去。
> 派发方式二选一：① 在 DSH 里由规划方用子代理（`deepseek-official/deepseek-flash`）派发；② 手动复制粘贴。
> 本页是执行方的唯一输入。背景与取舍看 [IMPORT-PLAN](IMPORT-PLAN.md)，字段看 [DATA-CONTRACT](DATA-CONTRACT.md)，现状看 [HANDOFF](HANDOFF.md)。
> 2026-12-17 建。行号是当时的近似值，以 `rg -n` 定位为准。

## 通用规则（每张工单都适用）

1. 只改「允许改动」列出的文件。其他文件一律不碰，包括看起来顺手能改的。
2. 先读「必读」里的定位锚点再动手。不要整份读 `renderer.js`、`app.js`、`scenes.js`，用 `rg -n` 定位到函数后只读那几十行。
3. 不新增依赖、不升级依赖、不改 `package.json`、不装全局软件。
4. 不动 `exports/` 下的三个交付物（成片、项目 JSON、原文），不重渲染全片。
5. 不启动、不重启 `http://127.0.0.1:4316` 的演示服务。验收脚本自己起临时端口。
6. 不重构已有函数，不改已有测试的预期，只追加。
7. 界面文案、注释、提示语用中文；标识符、路径、命令保持英文原样。
8. 锚点找不到、代码行为与工单描述不符：立刻停止，原样汇报，不要自行发挥。
9. 验收失败最多修 2 次；仍失败就停下汇报，不要扩大改动范围，不要放宽验收标准。
10. 仓库已启用 Git。执行方只改工作区，不执行 `git add/commit/push/restore/reset/checkout` 等版本控制命令；由规划方验收、经 M4 审阅通过后提交推送。

## 汇报格式（固定 5 行）

```
改动：<文件路径 + 每个文件改了什么，各一句>
验收：<命令 + 结果，例如 npm test 全部通过（比基线多 3 条）、npm run check:ui 全部通过（比基线多 1 条）>
未完成：<没有就写"无">
不符：<与工单描述不一致的地方；没有就写"无">
建议：<下一张工单编号或需要规划方决定的事；没有就写"无">
```

## 工单状态

| 编号 | 名称 | 依赖 | 状态 |
|---|---|---|---|
| W1 | 打开项目 JSON | 无 | 已完成（2026-12-17，M4 复审通过） |
| W2 | 文本导入的编码与体积 | 无 | 已完成（2026-12-17，M4 复审通过） |
| W3a | 图片占位节点（数据层） | 无 | 已完成（2026-12-17，M4 审阅通过） |
| W3b | 图片占位画面与右栏 | W3a | 已完成（2026-12-17，M4 审阅通过） |
| W3c | 图片占位小修与断言补强（新增） | W3a、W3b 已完成 | 已完成（2026-12-17，M4 审阅通过） |
| W4 | 单文件 HTML 线性化 | 无（占位符约定见 W3a） | 已完成；真实样本核对不符，见 W4R 返工 |
| W4R | W4 返工：骨碌碌读者页楼层与去噪 | W4、真实样本核对 | 已完成（2026-12-17，M4 审阅通过） |
| W5 | 楼层过滤与去噪 | — | 已取消（2026-12-17，M4 同意：前提失效，去噪已由 W4R 吸收） |
| W6 | 格式区间 | W4 | 推后（2026-12-17 真实样本实测：有效格式约 1%；见 ROADMAP） |
| W7a | 图片文件夹绑定与位置互跳（仍显示占位卡） | W3b、W4、W4R | 已完成（2026-12-17，M4 审阅通过） |
| W7b | 真实图片预览与导出 | W7a | 已完成（2026-12-17，M4 复审通过） |
| W7c | 重拆保留图片 src 元信息（R1 回归修复） | W7a、W7b | 已完成（2026-12-17，M4 通过） |
| R2a | 坏项目全量校验与加载事务（数据安全） | W7c（R1 已通过） | 已完成（2026-12-17 晚，M4 通过） |
| R2b | 自动保存失败可感知 + 图片解码失败状态 | R2a | 已完成（2026-12-17 晚，M4 通过） |
| W4b | HTML 线性化 origin.offset 去字符串搜索（契约正确性小修） | W4R、R2b | 已完成（2026-12-17 晚，M4 通过、无必须项） |
| W7d | 本地图片绑定持久化到 IndexedDB（素材随行前置） | W7c、R2b | 已完成（2026-12-17 晚，M4 通过） |
| W7e | 导出带图项目包（客户端 ZIP store，零依赖） | W7d | 已完成（2026-12-17 晚，M4 通过） |
| W7f | 导入带图项目包（读取侧校验→现有 loadProject/bindImageFile） | W7e | 已完成（2026-12-17 晚，M4 通过） |
| W7g | NGA 保存页 HTML 适配（仅楼主、文件导入、无网络） | W7f | ✅ 2026-12-17 M4 二次复审通过，已 commit/push；四档 62/62、48/48、70/70、22/22 |
| W7p | NGA 登录态真机探针（W7h/W8 前置，无产品代码） | W7g | ✅ 2026-12-17 M4 唯一最终结论通过；A/A'/B/C/D 全接受；已清理；W7h/W8 放行（先 W7h 后 W8） |
| W7h | NGA 正文图片代理 + 前端「拉取正文图片」 | W7p | ✅ 2026-12-18 M4 唯一最终结论通过；commit 6e70161 已 push；四档 77/59/81/22；真实 30 URL/35 图通过 |
| W8 | 链接导入（NGA、仅楼主、多页；CDP + 用户登录） | W7h | ✅ 2026-12-18 M4 实现复审通过；commit 14d54a2 + 验收修正 d6ba2e4；四档 96/82/104/22；真实 1–2 页通过（13 楼/115 图） |
| W9 | 书签脚本（参考） | W4 | 纲要 |
| M1 系列 | 解析器规则扩展 | 需要真实样本 | 暂缓 |

2026-12-17 重审后按 [docs/ROADMAP.md](ROADMAP.md) 收敛为单线，已走过 W3c → W4 → W4R → W7a → W7b → W7c → **R2a → R2b → W4b → W7d → W7e → W7f**。W4R 后 M4 同意 **取消 W5**（原「只看作者楼层」前提不成立，去噪已由 W4R 吸收）；W7a/W7b/W7c 已完成（本地图片 ID 段匹配 + 手动绑定、真图预览导出、重拆保留 src）；**W6 实测推后**（有效格式约 1%，见 ROADMAP）。**R1 真素材验收已通过（2026-12-17 晚；真实样本 17 张正文图下载到本机、自动匹配 17/17；切 3–5 楼 123.3s 导出与抽帧通过；仅骨碌碌前 12 楼样本）；用户新增后续需求：素材随行（W7d本地绑定缓存→W7e导出→W7f导入，导出→换机→导入→落库闭环；远程拉取仍未做）+ 多站点（骨碌碌/NGA/贴吧）文本与素材支持（未开工）。R2a 坏项目校验与事务加载已完成（2026-12-17 晚，M4 通过、无必须项）。R2b 自动保存失败可感知 + 图片解码失败状态已完成（2026-12-17 晚，M4 通过）。W4b origin.offset 去字符串搜索已完成（2026-12-17 晚，M4 通过）。W7d 本地图片绑定 IndexedDB 持久化已完成（2026-12-17 晚，M4 通过；刷新/重拆按 src key 自动恢复、来源标签、20MB/300MB 与清除入口）。W7e 导出带图项目包已完成（2026-12-17 晚，M4 通过；客户端 store ZIP、project/manifest/安全 assets、缺图不拦、400MB）。W7f 导入带图项目包已完成（2026-12-17 晚，M4 通过；读取侧逐名校验/512MB/2000条、两阶段校验后 loadProject+bindImageFile、坏包不动现状、缺图+本机缓存恢复；素材随行 导出→换机→导入→落库 闭环）。远程拉取与多站点未做；下一张未派（等用户点名）。** W8/W9 在 R2 之后按需，范围按新需求重议。同一时间只跑一张。

> 2026-12-17 晚最新状态请以 [docs/HANDOFF.md](HANDOFF.md) 顶部「2026-12-17 晚 W7f 导入带图项目包通过（最新）」与 [docs/ROADMAP.md](ROADMAP.md) 为准：没有未关闭的 M4 必须项；R1 真素材验收已通过（骨碌碌）；R2a、R2b、W4b、W7d、W7e、W7f 已完成；远程拉取与多站点尚未开工。

**2026-12-17 真实样本核对（骨碌碌书 88，前 12 楼）。** 用户给出 <https://www.gululu.world/book/88>；规划方把浏览器已渲染的前 12 楼 DOM 存为 `samples/gululu-book88-floor1-12.html`（约 356 KB，只在本机，`.gitignore` 排除 `samples/`）。真实结构：楼层卡 `div[class*="ContentCard_card"][id="floorN"]`，作者 `[class*="AuthorDetails_infoWrapper"] strong`，正文 `[class*="FloorContent_richText"]`（直接子元素为 `RichTextParagraph_container` 与独立 `img`）；段内有 `RichTextParagraph_inlineCommentNumber`（评论数字）与 `RichTextParagraph_menuBtn`（菜单）。旧 `extractBlocks` 实跑：0 个 `article` → body 兜底 → 1 个楼层、author null；文本混入导航/书名/作者/日期/评论数字/`N条评论`；29 张 asset 里 12 张是头像。**因此做 W4R，已完成并通过 M4。** 另：12 层显示作者全是「王子2326」，页面作者名/头像每层相同；**M4 2026-12-17 判定取消 W5，直接做 W7a。**

验收里写的条数一律按“比派发前多 N 条”理解：派发前先跑一遍基线命令，记下条数；完成后条数 = 基线 + N，且全部通过。不要按绝对数字验收，因为别的工单会先加断言。

---

## W1 打开项目 JSON

**目标**：让"保存项目"下载的 JSON 能重新打开，节点、骰值、皮肤、时长原样还原。

**必读**（每处只读几十行）
- `src/web/app.js`：`loadSaved`（约 98–108 行，看 schema 校验写法）、`loadProject`（约 139–157 行）、`handleFile`（约 725–741 行）、`downloadProjectJson`（约 743 行起）、事件绑定区（约 876–892 行）。
- `src/web/index.html`：顶部按钮区（约 44–46 行）和左栏导入区（约 82–91 行）。
- `scripts/check-ui.mjs`：`ok()` 的写法（约 30–34 行）和结尾（约 102–103 行）。

**允许改动**：`src/web/app.js`、`src/web/index.html`、`scripts/check-ui.mjs`。

**实施步骤**
1. `index.html`：在 `#saveButton` 后面加一个 `#openButton`（`class="button-ghost"`，`title="打开已保存的项目 JSON"`，文字"打开项目"）。在左栏 `#fileInput` 后面加 `<input id="projectInput" type="file" accept=".json,application/json" hidden />`。
2. `app.js`：新增 `async function handleProjectFile(file)`：
   - `!file` 直接返回；`file.size === 0` 提示“这个文件是空的”并返回。
   - 超过 12 MB：提示“这份项目文件超过 12 MB”，返回。
   - `JSON.parse(await file.text())` 失败：提示"这不是有效的 JSON 文件"，返回。
   - 校验 `project.schema === "dice-reel.project/0.1"` 且 `Array.isArray(project.nodes)`，否则提示"这不是骰幕项目文件"，返回。
   - `if (!askDiscardEdits("打开项目")) return;`
   - 调用 `loadProject(project)`。**不要**清空 `state.selectedId`，保持 `loadProject` 原有的选择逻辑。
   - 提示成功：`已打开项目《${state.project.title}》：${state.project.nodes.length} 段内容。`
3. `app.js` 事件绑定：`#openButton` 点击触发 `#projectInput.click()`；`#projectInput` 的 `change` 里**先**取 `const file = e.target.files?.[0]`、**再** `e.target.value = ""`、**然后** `await handleProjectFile(file)`（顺序照 `#fileInput` 现有写法）。
4. `check-ui.mjs`：在"整个回归期间页面无脚本错误"这条断言之前，插入下面这段（可按实际选择器微调，但断言内容不要放宽）：

```js
const [download] = await Promise.all([page.waitForEvent("download"), page.click("#saveButton")]);
const savedProject = JSON.parse(fs.readFileSync(await download.path(), "utf8"));
savedProject.nodes[0].text = "打开项目自检：字幕已改";
await page.locator("#projectInput").setInputFiles({
  name: "自检项目.json",
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(savedProject), "utf8")
});
await page.waitForTimeout(500);
await page.locator('.shot-card[data-shot-id="line-001"]').click();
await page.waitForTimeout(200);
await ok("打开项目 JSON 能还原节点与字幕",
  (await page.locator("#fieldText").inputValue()) === "打开项目自检：字幕已改" &&
  (await page.locator("#sourceInput").inputValue()).includes("雾港的雨"));
const reopened = JSON.parse(await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")));
await ok("打开后的项目与上传的 JSON 逐字段相同（节点、骰值、皮肤、时长都还原）",
  JSON.stringify(reopened) === JSON.stringify(savedProject));
```

   上面第二条要求整份相等，所以 `loadProject` 之后不能再改项目对象，自动保存也要已经落盘（等待 500 ms 足够）。如果这条因为 `normalizeProject` 补了字段而不相等，先看补了什么，在汇报里写出来，不要直接放宽。

**验收**
- `npm test` → 全部通过、条数不变。
- `npm run check:ui` → 全部通过，比基线多 2 条。

**完成定义**：两条命令都通过；改动文件只有上面三个；原有断言一条没删没改。

---

## W2 文本导入的编码与体积

**目标**：GBK 编码的 TXT 能读成中文；非文本 / UTF-16 文件被拒绝并给出明确提示，当前项目不被改动。

**必读**
- `src/web/app.js`：`handleFile`（约 725–757 行）、`toast`（约 48–58 行）。
- `scripts/check-ui.mjs`：结尾（约 102 行）和 `--export` 分支里"重新拆解"的写法（约 80–84 行）。

**允许改动**：`src/web/app.js`、`scripts/check-ui.mjs`。

**实施步骤**
1. `handleFile` 改为先读 `const buffer = await file.arrayBuffer()`，再解码：
   - 先试 `new TextDecoder("utf-8", { fatal: true }).decode(buffer)`。
   - 抛错则改用 `new TextDecoder("gb18030").decode(buffer)`；若该解码抛错，提示"无法识别这份文件的编码"，返回。
   - 内容检查（在弹出 GBK 提示与 `askDiscardEdits` 之前）：若解码文本命中 `/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD]/`，提示"这看起来不是文本文件；若是 UTF-16 文本请另存为 UTF-8"并返回，不改动当前项目。
   - 通过内容检查后，再提示"这份文本不是 UTF-8，已按 GBK 读取；若出现乱码请另存为 UTF-8"。
2. 体积上限仍为 2 MB，文案保留。文件名、标题、拆解流程不变。
3. `check-ui.mjs`：在"整个回归期间页面无脚本错误"之前插入：

```js
await page.locator("#fileInput").setInputFiles({
  name: "gbk.txt",
  mimeType: "text/plain",
  // GBK 编码的"年糕：测试"
  buffer: Buffer.from([0xC4, 0xEA, 0xB8, 0xE2, 0xA3, 0xBA, 0xB2, 0xE2, 0xCA, 0xD4])
});
await page.waitForTimeout(500);
await ok("GBK 文本文件能读成中文并拆解",
  (await page.locator("#sourceInput").inputValue()).includes("年糕：测试") &&
  (await page.locator("#sourceStats").innerText()).includes("1 段内容"));
```

   紧跟其后加一条非文本拒绝断言：用 PNG 头 10 字节 `[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00]`（文件名"图片.png"，`mimeType:"image/png"`）灌入 `#fileInput`，等 400 ms，断言 `#sourceInput` 仍含"年糕：测试"且 `#toastStack` 含"这看起来不是文本文件"。GBK 断言之后，后续依赖示例项目状态的断言必须排在它之前或限定 `!withExport`。

**验收**：`npm test` 全部通过、条数不变；`npm run check:ui` 全部通过，比派发前基线多 2 条（GBK 1 条 + 非文本拒绝 1 条）；因共用脚本，`npm run check:export` 也要通过（同样多 2 条）。

**完成定义**：上述验收通过；只改 `handleFile`（不外扩）与 `check-ui.mjs` 断言；原有断言一条没删没改。

> 2026-12-17 复审返工：最初目标写了“非文本给出提示”，但非 fatal `gb18030` 几乎能解任何字节，目标与步骤矛盾。按 M4 审阅意见补上控制字符 / 替换符检查、PNG 拒绝断言与上述验收口径。「无法识别这份文件的编码」分支保留：它覆盖运行环境不支持 `gb18030`（构造 `TextDecoder` 抛 `RangeError`）的情形，不是可随手删的死代码。UTF-16 友好解码留后续工单。

---

## W3a 图片占位节点（数据层）

**目标**：原文里独占一行的 `{{img:001}}` 变成一个 `image` 节点，位置锚定到原文。只改数据，不动画面。

**约定（后续工单都依赖它）**：图片占位符写作 `{{img:NNN}}`，`NNN` 是三位数字，从 `001` 起。整行恰好是占位符时生成一个图片节点；占位符夹在文字中间时不拆节点，原样留在该段文字里。

**必读**
- `src/core/parser.mjs`：`parseSource` 主循环开头（约 133–155 行，看 `if (!trimmed) continue;` 之后、`heading` 之前的位置）和 `makeNode`（约 157–178 行）。
- `src/core/timeline.mjs`：`autoDuration`（约 4–16 行）。
- `src/core/sample.mjs`：`KIND_LABELS`（约 69–77 行）。
- `tests/parser.test.mjs`：前 40 行，照它的风格追加用例。

**允许改动**：`src/core/parser.mjs`、`src/core/timeline.mjs`、`src/core/sample.mjs`、`tests/parser.test.mjs`。

**实施步骤**
1. `parser.mjs`：在循环体内的 `makeNode` 定义之后加一支（`makeNode` 是 `const`，不能放在 `if (!trimmed) continue;` 紧后调用，否则触发 TDZ `ReferenceError`）：

```js
const imageLine = trimmed.match(/^\{\{img:(\d{3})\}\}$/);
if (imageLine) {
  nodes.push(makeNode("image", { assetId: imageLine[1], text: "" }));
  continue;
}
```

   不加 warning，不改 `raw`、`sourceStart`、`sourceEnd`（`makeNode` 已保证不变量）。行内占位符不要特殊处理。
2. `sample.mjs`：`KIND_LABELS` 加 `image: "图片"`。
3. `timeline.mjs`：`autoDuration` 加 `if (node.kind === "image") return 3.2;`。
4. `tests/parser.test.mjs` 追加 3 条：
   - 整行占位 → 得到一个 `kind === "image"`、`assetId === "001"`、`raw === "{{img:001}}"` 的节点。
   - 行内占位（`雨下了整晚。{{img:002}}`）→ 不产生 image 节点，该段 `text` 原样包含占位符。
   - 含占位符的原文：每个节点的 `source.text.slice(node.sourceStart, node.sourceEnd) === node.raw` 都成立。

**验收**：`node --check src/core/parser.mjs && node --check src/core/timeline.mjs && npm test` → 全部通过，比基线多 3 条。

**完成定义**：三条新用例通过；没有改 `renderer.js` 和 `app.js`；在汇报的"不符"里说明预览里图片镜头现在是什么样子。

**已知状态（2026-12-17 M4 审阅）**：`renderer.js` 的 `drawNode` 没有 `image` 分支，会落到 `drawEmpty`，实测显示深色底 + 两行空状态提示「还没有可以放映的分镜」「在左侧放入一段原文，再拆解为分镜。」（无剧情字幕），不是“只有背景”。W3b 是修复该误导性画面的必需收尾，不是可选增强；W3b 完成前，含图片占位符的项目不要导出成片、不要当交付。

---

## W3b 图片占位画面与右栏

**目标**：图片节点在预览和导出里画出一张"素材未绑定"的占位卡，右栏给出只读说明，不再是空镜头。

**依赖**：W3a 已完成。

**要求**：W3b 不是可选增强。它修复 W3a 已知的误导性空状态画面，该画面也会进入导出成片；W3b 完成前不得导出含图片占位符的项目。另外，现有右栏 `editableInspector` 会把 `image` 节点的 kind 改成 narrative / dialogue，破坏占位符约定，本单必须一并挡掉。

**必读**
- `src/web/renderer.js`：用 `rg -n "function drawAside|node.kind === \"aside\"|drawFrame" src/web/renderer.js` 定位，读 `drawAside` 的签名和分发链（约 1405–1415 行）。
- `src/web/app.js`：用 `rg -n "inspectorBody|inspector-tip" src/web/app.js` 定位右栏渲染，看它怎样按 `kind` 分支。

**允许改动**：`src/web/renderer.js`、`src/web/app.js`、`scripts/check-ui.mjs`。

**实施步骤**
1. `renderer.js`：加 `drawImagePlaceholder(ctx, project, node, lt, duration)`，放在 `drawAside` 旁边。画面内容：沿用现有底图，画一张居中的卡片，标题"图片 {{assetId}}"，副标题"素材尚未绑定 · 原文第 N 行"（N 用 `node.line`）。只用文件里已有的 `label`、`roundRect` 等基础函数，不新增美术，不引入新依赖。在分发链加 `else if (node.kind === "image") drawImagePlaceholder(ctx, project, node, lt, duration);`。
2. `app.js`：右栏对 `kind === "image"` 显示一段只读说明（图片编号、原文行号、"素材绑定将在后续工单提供"），不提供任何可编辑字段。
3. `check-ui.mjs`：加 2 条断言。镜头卡带 `kind-${kind}` 类和 `KIND_LABELS` 文字（见 `app.js` 约 295–297 行），所以可以直接用 `.shot-card.kind-image` 定位：

```js
const beforeImage = await hashCanvas();
await page.locator("#sourceInput").fill("# 占位自检\n\n雨下了整晚。\n{{img:001}}");
await page.click("#parseButton");
await page.waitForTimeout(500);
await page.locator(".shot-card.kind-image").click();
await page.waitForTimeout(300);
await ok("图片占位节点能上屏并画出占位卡",
  (await page.locator(".shot-card.kind-image").count()) === 1 && (await hashCanvas()) !== beforeImage);
```

   必须先点那张图片卡再比哈希：拆解完默认停在第一段叙事上，不点的话画布不会变成占位卡。

   紧接着（同一张图片卡仍选中）加右栏断言：

```js
await ok("图片节点右栏只读，不出现可编辑的类型 / 字幕字段",
  (await page.locator("#fieldKind").count()) === 0 &&
  (await page.locator("#fieldText").count()) === 0 &&
  (await page.locator("#inspectorBody").innerText()).includes("素材绑定将在后续工单提供"));
```

**验收**：`npm test` 全部通过、条数不变；`npm run check:ui` 全部通过，比基线多 2 条；因共用脚本，`npm run check:export` 也必须通过（同样多 2 条）。

**完成定义**：上述验收通过；`drawImagePlaceholder` 之外没有改 `renderer.js` 的其他绘制函数。

---

## W3c 图片占位小修与断言补强

**目标**：收口 W3a/W3b 审阅留下的三条非阻塞欠账：编号 `000` 不是图片；时间线 image 卡不再显示「（空段落）」「原文叙事」；用真实画面文字断言锁住占位卡，不再只靠画布哈希。

**依赖**：W3a、W3b 已完成。

**必读**
- `src/core/parser.mjs` 的 `imageLine`（约 180–185 行，W3a 加的整行分支）。
- `src/web/app.js` 的 `shotCardLabel`（约 260–271 行）与 `renderTimeline` 的 footer 分支（约 284–294 行）。
- `tests/parser.test.mjs` 的图片用例（约 184–208 行）。
- `scripts/check-ui.mjs` 的 W3b 图片占位断言（约 121–132 行）与 `hashCanvas`（约 35 行）。

**允许改动**：`src/core/parser.mjs`、`src/web/app.js`、`tests/parser.test.mjs`、`scripts/check-ui.mjs`。不改 `renderer.js`。

**实施步骤**
1. `parser.mjs`：把整行图片正则改为 `/^\{\{img:(?!000)(\d{3})\}\}$/`。`{{img:000}}` 不生成 image 节点，与行内占位一致按普通文本保留，不加 warning；001–999 行为不变。
2. `app.js`：`shotCardLabel` 在最后 fallback 前加 `if (node.kind === "image") return \`图片 {{${node.assetId}}}\`;`；`renderTimeline` 的 footer 最内层 fallback 改为 `node.kind === "image" ? "占位符 · 素材未绑定" : "原文叙事"`。其它类型卡文案不变。
3. `tests/parser.test.mjs`：追加 1 条：`parseSource("{{img:000}}")` → 不产生 image 节点；有 1 个普通节点；其 `text` 保留 `{{img:000}}`；无新增 warning（可顺带断言锚点）。
4. `scripts/check-ui.mjs`：保持 W3b 原有两条断言不变，在它们之后、GBK 断言之前加两条。
   - 在 `page.waitForTimeout(500);`（解析完、点图片卡前，约 124 行后）注入 `fillText` 捕获包装并清空记录；不要还原、不影响 `toDataURL`：

```js
await page.evaluate(() => {
  const originalFillText = CanvasRenderingContext2D.prototype.fillText;
  window.__drawnText = [];
  CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
    window.__drawnText.push(String(text));
    return originalFillText.call(this, text, ...args);
  };
});
```

   - 在 W3b 的右栏只读断言之后追加上面两条“图片镜头时间线卡”“图片占位卡真正写入画布文案”断言：

```js
const imageCardText = (await page.locator(".shot-card.kind-image").innerText()).replace(/\s+/g, " ");
await ok("图片镜头时间线卡不再显示空段落",
  imageCardText.includes("图片 {{001}}") &&
  imageCardText.includes("占位符 · 素材未绑定") &&
  !imageCardText.includes("（空段落）") &&
  !imageCardText.includes("原文叙事"));
const drawnImageText = await page.evaluate(() => (window.__drawnText || []).join("|"));
await ok("图片占位卡真正写入画布文案",
  drawnImageText.includes("素材尚未绑定") && drawnImageText.includes("图片占位符"));
```

**验收**：三条命令都必须通过。派发前基线为 `npm test` 18 条、`npm run check:ui` 16 条、`npm run check:export` 16 条；完成后 `npm test` 19 条（+1）、`npm run check:ui` 18 条（+2，两个新断言名见上）、`npm run check:export` 18 条（同样 +2）。因共用脚本，导出模式也必须跑。

**完成定义**：三条验收全部通过；只改四个允许文件；不改 renderer 或渲染画面；原有断言一条没删没改；`{{img:000}}` 的普通文本不会被当图片上屏也不再触发“素材未绑定”占位。

---

## W4 单文件 HTML 线性化

**目标**：把"另存为网页"的单文件 HTML 变成线性化原文：保留页面顺序、楼层和图片占位符。不下载图片，不识别格式。

**必读**
- `src/web/app.js`：`handleFile`（约 725–741 行，或 W2 改后的版本）、事件绑定区。
- `src/web/index.html`：`#fileInput`（约 90 行）。
- `scripts/check-ui.mjs`：开头（约 1–27 行，看怎样起服务和浏览器）和 `--export` 分支（约 79–101 行）。

**允许改动**：新建 `src/core/html-blocks.js`、`src/web/app.js`、`src/web/index.html`、`scripts/check-ui.mjs`。

**关键约束**：只用浏览器自带的 `DOMParser`，不引入 jsdom、cheerio 等任何依赖。核心函数写成接收 `document` 的纯函数，这样既能在页面里跑，也能在验收脚本里跑。

**实施步骤**
1. 新建 `src/core/html-blocks.js`，导出两个函数：

```js
// 返回 { blocks, floors }
// block: { type: "text" | "image", floor, text?, src?, alt?, width?, height?, inline? }
// floor: { index, author }   ← 只有元信息，没有偏移
export function extractBlocks(doc) { /* … */ }

// 参数：blocks 数组 + extractBlocks 返回的 floors 元信息数组。返回 { text, assets, floors }
// assets[i]: { id: "001", src, alt, width, height, origin: { floor, blockIndex, offset } }
// floors[i]: { index, author, start, end }   ← 这里的 floors 才带偏移
export function linearize(blocks, floors) { /* … */ }
```

   规则（照此实现，不要自行扩展）：
   - 容器：先取 `doc.querySelectorAll("article")`；一个都没有就退到 `doc.body`。
   - 每个 `article` 是一个楼层。`index` 取 `Number(article.dataset.floor)`，没有这个属性或不是数字时按出现顺序从 1 起；`author` 取 `article.dataset.author || null`。退到 `body` 时整个 body 算一个楼层，`index` 为 1，`author` 为 `null`。block 的 `floor` 字段用楼层的 `index`。
   - 遍历时先判跳过：`script`、`style`、`noscript`、`iframe`、`video`、`audio`、`svg`、`nav`、`footer`，以及 `class` 含 `signature` 的元素，整棵子树都不进入。
   - 再判块级：`p`、`div`、`h1`–`h6`、`li`、`blockquote`、`pre`、`table` 各产出一个块。产出一个块后**不再下钻**它内部的块级子元素（只取其中的文字和图片），避免重复计数。
   - 块内文字把连续空白折叠成一个空格并去掉首尾空白。块里既没有文字也没有图片时不产出块。**`<br>` 是显式换行**（2026-12-17 审阅退回补充）：它保留为 `text` 里的 `\n`；源码文本里的普通换行和缩进仍按空白折叠成空格。每段文字各自折叠，`<br>` 分段，去掉首尾空段后用 `\n` 连接，`<br><br>` 自然得到空行；带行内图片的文字也要保留换行，不能对拼好的整串再 `fold`（会把换行折叠成空格）。`collectParts` 对 `<br>` push `{ br: true }`，`emitBlock` 的文字分支按 br 分段；`hasText` 仍只看非 br 文字。
   - `img`：所在块里没有别的文字时，它是独立图片块；否则是行内图片，在该块文字的原位置插入 `{{img:NNN}}`。
   - 不在任何块级元素里的 `img`（例如直接挂在楼层容器下）算独立图片块。楼层容器下的裸文字节点（通常是换行和缩进）忽略，不产出块。
   - 字段类型：`src`、`alt` 取属性值，缺省 `""`；`width`、`height` 取 `Number(getAttribute(...))`，缺属性或不是数字时为 `null`；`inline` 是布尔值。
   - 编号从 `001` 起，按出现顺序。
   - 线性化：块与块之间用 `\n`，楼层与楼层之间用 `\n\n`。
   - 楼层区间：`floors[i].start` 是该楼层首块在 `text` 里的偏移（第一个为 0）；`floors[i].end` 等于下一个楼层的 `start`，最后一个楼层的 `end` 等于 `text.length`。也就是区间首尾相接，楼层之间的 `\n\n` 算在前一个楼层头上。
   - `linearize` 按传入的 `floors` 元信息的原顺序生成带偏移的楼层区间；元信息里有的楼层即使一个块都没有也要保留，`start` 和 `end` 都等于下一个楼层的 `start`（最后一个为 `text.length`）。
   - `assets[i].origin`：`floor` 是楼层的 `index`，`blockIndex` 是该图片所在块在 `blocks` 数组里的下标（从 0 起），`offset` 是占位符 `{{img:NNN}}` 在 `text` 里的起始偏移。

2. `index.html`：`#fileInput` 的 `accept` 加上 `.html,.htm,text/html`。
3. `app.js`：`handleFile` 里按扩展名分流：`.html`/`.htm` 走 `new DOMParser().parseFromString(text, "text/html")` → `extractBlocks(doc)` → `linearize(blocks, floors)`；把得到的 `text` 放进 `sourceInput` 并照常 `splitSource`。其它扩展名保持原逻辑。解码沿用 `handleFile` 现有方式（W2 完成后就是它的新写法），不要另起一套。体积上限：HTML 分支放宽到 20 MB（另存的单文件网页常超过 2 MB），文本分支仍是 2 MB。
4. `check-ui.mjs`：加 `--import` 分支（照 `--export` 的写法，开头加 `const withImport = process.argv.includes("--import")`）。分支里直接用现有的 `page`（它已经停在 `origin + "/"` 上，同源），不要 `newPage()`，也不要 `setContent()`：`setContent` 会把页面变成 `about:blank`，从那里动态 `import()` 属于跨源模块请求，`server.mjs` 的静态响应没有 CORS 头，会被拦。夹具用 `DOMParser` 在页面里解析，不碰现有 DOM：

```js
const result = await page.evaluate(async ({ origin, html }) => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const mod = await import(origin + "/src/core/html-blocks.js");
  const { blocks, floors } = mod.extractBlocks(doc);
  return mod.linearize(blocks, floors);
}, { origin, html: FIXTURE_HTML });
```

   夹具（内联为 `FIXTURE_HTML` 常量）：

```html
<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>测试帖 · 第 1 页</title></head>
<body>
<nav class="pager">上一页 下一页</nav>
<article class="post" data-floor="1" data-author="楼主甲">
  <h2>第一章 雨夜</h2>
  <p>雨下了整晚。<img src="images/01.png" alt="雨夜街口" width="640" height="360"></p>
  <p>年糕的夜视【1d100：57+15=72】（高于60就能看清）</p>
  <img src="images/02.png" alt="独立插图" width="800" height="450">
  <div class="signature">签名档：我的论坛签名</div>
</article>
<article class="post" data-floor="2" data-author="路人乙">
  <p>路人回复：催更！</p>
</article>
<article class="post" data-floor="3" data-author="楼主甲">
  <blockquote>引用 2 楼：催更！</blockquote>
  <p>【场景：旧邮局 · 柜台】</p>
  <p>年糕：今日收信一封……</p>
</article>
<footer>页脚版权</footer>
<script>console.log("不应被抓取")</script>
</body>
</html>
```

   断言 6 条：
   - 楼层 3 个，作者依次为 楼主甲、路人乙、楼主甲。
   - 图片 2 个：第一个 `src === "images/01.png"`、`alt === "雨夜街口"`、`width === 640`；第二个 `src === "images/02.png"`。
   - 文本里 `{{img:001}}` 紧跟在"雨下了整晚。"之后；`{{img:002}}` 独占一行。
   - 文本里没有"签名档"、没有"上一页"、没有"页脚版权"、没有"不应被抓取"。
   - 楼层区间首尾相接：`floors[0].start === 0`，每个 `floors[i].end === floors[i + 1].start`，最后一个 `end === text.length`。
   - `assets[0].origin.floor === 1`，`assets[1].origin.floor === 1`，且 `assets[0].origin.offset === text.indexOf("{{img:001}}")`。
   - **`<br>` 换行（审阅退回补充第 7 条）**：另起一小段独立夹具，不动 `FIXTURE_HTML` 与上面 6 条。夹具：`<!doctype html><html><body><article data-floor="1"><div>角色甲：台词<br>角色乙：台词</div><p>甲<br><br>乙</p></article></body></html>`。断言 `text` 含 `"角色甲：台词\n角色乙：台词"` 与 `"甲\n\n乙"`；源码里的换行缩进仍不应变出额外换行。

**验收**
- `node --check src/core/html-blocks.js && npm test` → 全部通过、条数不变。
- `node scripts/check-ui.mjs --import` → 全部通过，比默认的 `npm run check:ui` 多 7 条（当前基线 18 → 25 条）。
- `npm run check:ui` → 全部通过、条数不变。
- `npm run check:export` → 全部通过、条数不变（本单改了共用脚本，必须连跑导出回归）。

**真实样本复核（2026-12-17 重审要求）**：当前没有拿到真实单文件 HTML 样本，先用合成夹具开工。真实样本到位后必须复核 `extractBlocks` 的容器（`article` → `body` 兜底）与跳过标签规则，不符则返工；真实样本不入公开仓库，夹具只用自制合成内容。

**完成定义**：四条验收命令都通过；没有新增依赖；没有改 `package.json`。

**审阅记录（2026-12-17）**：M4 初审判“退回”1 条必须项——`<br>` 无换行会把多句对白/骰点静默粘成一行（原工单规则缺口，不是执行方擅自出错）。补“`<br>` 保留为换行、每段分别折叠、首尾空段去掉、行内图不受影响”和独立第 7 条夹具断言后，执行方返工，规划方复跑 `--import` 25 项；M4 复审通过，无新增必须项；其余非阻塞记 HANDOFF。

---

## W4R 返工：骨碌碌读者页楼层与去噪

**为什么返工**：用户给了真实样本 <https://www.gululu.world/book/88>。规划方只把浏览器已渲染的前 12 楼 DOM 存为 `samples/gululu-book88-floor1-12.html`（本机、已 git 忽略，不入公开仓库）。用现行 `extractBlocks` 实跑：0 个 `article` → 退回 `body`，只得到 1 个楼层（author null）；文本混入站点导航、书名、作者名/日期、每段评论数字、`74条评论`、关注/分享等；29 张图里 12 张是楼层头像。**W4 的“article → body 兜底”在真实站点不成立，按 W4 完成定义返工。**

**真实样本的形态（规划方已核对；执行方不必读真实样本，也不要把它放进代码或夹具）**
- 楼层卡：`div[class*="ContentCard_card"]`，且 `id="floor1"`、`floor2`……（样本 1–12）。
- 作者：卡片内 `[class*="AuthorDetails_infoWrapper"] strong` 的文本（例：王子2326）。
- 正文根：卡片内 `[class*="FloorContent_richText"]`；其直接子元素是 `div[class*="RichTextParagraph_container"]`（里面一个 `<p>`，可含 `b/i/br/span`）与独立 `<img>`。
- 段内噪声：每个 `p` 末尾有 `<span class="RichTextParagraph_inlineCommentNumber__…">`（含 svg 与评论数字）；每个段落容器还有一个 `div[class*="RichTextParagraph_menuBtn"]`。
- 卡片还有 `h1` 书名（仅第 1 楼）、头像 `<img>`、`button`「N条评论」、作者栏/日期/`NF` 楼层标——这些都不属于正文。
- 正文图：`img` 只有 `src,alt,class,loading,resize`，无 width/height，alt 为空；样本 17 张正文图全是独立图片块。

**必读**（只读相关函数）
- `src/core/html-blocks.js`：`isSkipped`、`walkFloor`、`emitBlock`、`collectParts`、`extractBlocks`（全文 212 行，读这几处即可）。
- `scripts/check-ui.mjs`：`--import` 分支（约 108–168 行，看现有 7 条断言与 `page.evaluate` 写法）。

**允许改动**：`src/core/html-blocks.js`、`scripts/check-ui.mjs`。不改 `app.js`、`index.html` 或其它文件。

**实施步骤**
1. `extractBlocks(doc)` 在 `article` 分支之前增加骨碌碌楼层卡分支：
   - `const cards = Array.from(doc.querySelectorAll('[class*="ContentCard_card"]')).filter((card) => /^floor\d+$/.test(card.id));`
   - 只有 `cards.length > 0` 才走此分支；否则原来的 article → body 逻辑保持完全不变。
   - 每个 card 按文档顺序：`index = Number(card.id.slice(5))`；`author = card.querySelector('[class*="AuthorDetails_infoWrapper"] strong')?.textContent.trim() || null`（写等价判断也可以）；先 `floors.push({ index, author })`，即使没有正文根也保留这个楼层。
   - 正文根 `const rich = card.querySelector('[class*="FloorContent_richText"]')`；有就 `walkFloor(rich, index, blocks, nextId)`。**不要从 card 或 body 走**，否则会把书名、作者栏、头像、按钮吞进来。
2. `isSkipped(node)` 的类名判定再加两条：`className.includes("RichTextParagraph_inlineCommentNumber")` 或 `className.includes("RichTextParagraph_menuBtn")` 命中就整棵子树跳过。其它规则不动（`svg` 仍跳过；`br` 仍保留换行；独立 img 仍按出现顺序编号）。
3. 不改 `linearize`，不改函数签名或返回结构。
4. `scripts/check-ui.mjs` 的 `--import` 分支在 `br` 断言之后、`}` 之前追加一个独立夹具与 4 条断言（不要动 `FIXTURE_HTML` 与已有断言）。夹具用**自制内容**，类名照骨碌碌形态带哈希后缀，至少含：2 个楼层卡、书名 h1、头像、作者栏/日期/楼层标、段落评论数字、菜单按钮、「条评论」按钮、1 张正文独立图。可照下面这份精简：

```html
<!doctype html><html><body>
<header>首页 安科 互动小说</header>
<div class="ContentCard_card__fixture" id="floor7">
  <h1>书名标题</h1>
  <div class="AuthorDetails_infoWrapper__fixture"><strong>楼主甲</strong><span>2022-01-22 20:38</span></div>
  <div class="AuthorDetails_extrasWrapper__fixture"><strong>7F</strong></div>
  <div class="Avatar_container__fixture"><img src="https://image.example/头像.png" alt=""></div>
  <div class="FloorContent_richText__fixture">
    <div class="RichTextParagraph_container__fixture">
      <p><span>第一段<b>加粗</b>文字</span><span class="RichTextParagraph_inlineCommentNumber__fixture"><span>23</span></span></p>
      <div class="RichTextParagraph_menuBtn__fixture"><span>菜单</span></div>
    </div>
    <img resize="900" src="https://image.example/正文一.png" alt="" loading="lazy">
    <div class="RichTextParagraph_container__fixture">
      <p><span>第二段</span><br><span>换行</span><span class="RichTextParagraph_inlineCommentNumber__fixture"><span>4</span></span></p>
      <div class="RichTextParagraph_menuBtn__fixture"><span>菜单</span></div>
    </div>
  </div>
  <button class="ContentCard_comment__fixture">12条评论</button>
</div>
<div class="ContentCard_card__fixture" id="floor8">
  <div class="AuthorDetails_infoWrapper__fixture"><strong>路人乙</strong><span>2022-01-22 20:39</span></div>
  <div class="FloorContent_richText__fixture">
    <div class="RichTextParagraph_container__fixture">
      <p><span>第三段</span></p>
      <div class="RichTextParagraph_menuBtn__fixture"><span>菜单</span></div>
    </div>
  </div>
  <button class="ContentCard_comment__fixture">1条评论</button>
</div>
</body></html>
```

   断言 4 条（意思不能放宽；用与现有 `br` 夹具相同的 `page.evaluate` 写法）：
   - 「骨碌碌式楼层卡按 floor 编号与作者栏提取」：`floors.map(f => f.index).join("|") === "7|8"` 且 `floors.map(f => f.author).join("|") === "楼主甲|路人乙"`。
   - 「骨碌碌式正文保留段落、加粗文字与 br 换行」：`text === "第一段加粗文字\n{{img:001}}\n第二段\n换行\n\n第三段"`（按 W4 原规则：块与块之间一个 `\n`，楼层与楼层之间 `\n\n`；2026-12-17 规划方修正原工单笔误，不改 `linearize`）。
   - 「骨碌碌式站点控件、作者栏与评论数字不进正文」：`!text.includes("首页") && !text.includes("书名标题") && !text.includes("2022-01-22") && !text.includes("7F") && !text.includes("23") && !text.includes("菜单") && !text.includes("条评论")`。
   - 「骨碌碌式正文素材只有正文图、不含头像」：`assets.length === 1 && assets[0].src === "https://image.example/正文一.png" && assets[0].origin.floor === 7 && assets[0].origin.offset === text.indexOf("{{img:001}}")`。

**验收**
- `node --check src/core/html-blocks.js && npm test` → 全部通过、条数不变（基线 19）。
- `node scripts/check-ui.mjs --import` → 全部通过，比原来多 4 条（25 → 29）。
- `npm run check:ui` → 全部通过、条数不变（18）。
- `npm run check:export` → 全部通过、条数不变（18；本单改了共用脚本，必跑）。
- 规划方另用本机真实样本独立复核（不进仓库）：12 个楼层、floor 1–12、作者均为王子2326、assets 17、正文无导航/作者栏/评论数字/菜单、首段为「(本文已内置自动战斗系统…」。**此步不写进仓库脚本。**

**完成定义**：四条验收全过；只改两个允许文件；原有断言一条没删没改；通用 `article` / `body` 分支不回归。

**审阅记录（2026-12-17）**：M4 结论**通过，无必须项**。它用自建 DOM 桩独立复算新 4 条 + 原 6 条 + br 1 条，并用 Python 独立解析本机真实样本交叉核对（12 个卡片、12 个 richText、作者唯一「王子2326」、正文图 17 张 src 全唯一、段落容器 101 个、段落容器内 img=0、卡片内非正文 img 12 张只有 1 个头像 src）。M4 非阻塞：站点规则硬编码进 `html-blocks.js`（以后站点多了再集中，现在不重构）；`id` 不匹配 `floorN` 的卡片会被过滤后静默走 body 兜底吞噪声（以后考虑可感知提示，至少记行为）；`author` 在骨碌碌实际是「书籍作者」不是楼层作者，下游别误用；本会话整脚本未跑，建议有权限环境补跑一次，尤其 `check:export`。

**验证环境记录**：本会话沙箱拦截 Node 子进程（`spawn EPERM`），仓库自带 `--import` / `check:ui` 未能整脚本起浏览器；规划方用 Playwright MCP 按同页面同夹具重放：原 6 + br 1 + 新 4 = 11/11、默认界面 18/18，页面无脚本错误；`node --test --test-isolation=none tests/parser.test.mjs tests/server.test.mjs`（TEMP 指到可写目录）19/19。`check:export` 无法复跑：导出到 #exportStart 后服务端返回 500「导出没有启动：服务端错误：spawn EPERM」，非断言失败；上一轮整跑基线 18 仍在。规划方真实样本复核：12 层、index 1..12、作者均王子2326、assets 17（无头像）、2298 字、17 个占位、区间首尾相接且与界面 sourceInput 一致；界面导入拆出 90 段内容/10 段对白/8 条骰点。

---

## W7a 图片绑定：本地文件夹匹配、手动兜底与位置互跳（画面仍占位）

**目标**：导入后的 image 占位镜头可以绑定用户本地图片——左栏图片面板显示缩略图/绑定状态，点条目跳到对应分镜，右栏「在原文中定位」选中原文占位符；选本地文件夹按真实 CDN `src` 的图片 ID 段自动匹配，匹配不到或歧义时手动选图兜底。**画面仍是 W3b 的占位卡**（W7b 才画真图），不下载任何远程图片。

**背景（2026-12-17 真实样本后 M4 重定）**：骨碌碌正文图 `src` 是 CDN URL，如 `https://image.gululu.world/old/url-pic-931e1ce0ec0a49808001ab0790ee8cf3.jpg~tplv-4e5doqvu2n-compressed:900:900:q30.webp` 或 `https://image.gululu.world/gululu-default/2022-12-09/d38d0f47-2aab-4a4a-9978-ada3b9d61f52.jpg~tplv-...webp`。basename 含 `~`/`:` 且另存会改名，压缩 webp 与另存原图字节不同 → 旧「src basename 匹配 + 内容哈希去重」作废。本单按 M4 建议：从 src 取 **图片 ID 段**（pathname basename 截掉 `~` 及之后、去掉扩展名、小写）在本地文件名里做**子串匹配**；恰好 1 个文件才自动绑定，多个=歧义不猜，0 个=未匹配；手动绑定兜底。**不做内容哈希；不发任何网络请求。**

**必读**
- `src/web/app.js`：`state`（约 23–43）、`normalizeProject`（61–71）、`loadProject`（140–158）、`renderAll`（634–645）、`imageInspector`（566–575）、`renderInspector`（609–622）、`splitSource`（714–742）、`handleFile`（744–790）、`bindEvents` 的 inspector 事件委托（约 1015/1059 起）。
- `src/web/index.html`：左栏 `source-actions`/`source-stats`（约 83–95）、右栏 `#inspectorBody`（约 167）。
- `scripts/check-ui.mjs`：W3b 的「图片节点右栏只读…」断言（搜索 `素材绑定将在后续工单提供`）、`if (!withExport)` 块（搜索 `打开项目 JSON 能还原节点与字幕`，其末尾在 `打开后的项目与上传的 JSON 逐字段相同` 两条断言之后）、最终「整个回归期间页面无脚本错误」。

**允许改动**：新建 `src/core/image-bindings.js`、新建 `tests/image-bindings.test.mjs`、改 `src/web/app.js`、`src/web/index.html`、`src/web/styles.css`、`scripts/check-ui.mjs`。**不要改 `renderer.js`**、不改 parser/timeline 或其它文件。

**实施步骤**
1. 新建纯函数模块 `src/core/image-bindings.js`（无依赖、无 DOM）：
   - `export function imageMatchKey(src)` → `string | null`。用 `new URL(src, "https://example.invalid/")` 取 pathname 最后一段并安全 decode；截掉第一个 `~` 及其后全部；去掉最后一个 `.扩展名`；`trim().toLowerCase()`。空、少于 6 个字符、`data:`/`blob:`、无法解析 → `null`。例：`.../url-pic-931e1ce0ec0a49808001ab0790ee8cf3.jpg~tplv...webp` → `url-pic-931e1ce0ec0a49808001ab0790ee8cf3`；`.../d38d0f47-2aab-4a4a-9978-ada3b9d61f52.jpg~tplv...webp` → `d38d0f47-2aab-4a4a-9978-ada3b9d61f52`。
   - `export function matchImageNames(assets, fileNames)`：`assets` 为 `[{ id, src }]`，`fileNames` 为字符串数组；返回 `{ matched: [{ id, name }], ambiguous: [{ id, key, names }], unmatched: [{ id, key }] }`。每个 asset 取 key；key 为 null → unmatched（key 为 null）。候选 = `fileNames.filter(name => name.toLowerCase().includes(key))`；恰 1 → matched，多个 → ambiguous（**不绑定**），0 → unmatched。不读文件内容、不哈希。
2. 新建 `tests/image-bindings.test.mjs`（node:test + assert，可参考 `tests/parser.test.mjs` 风格），至少 5 条：两种真实 ID 段的 key 抽取（`url-pic-…` 与 UUID 形；去 `~tplv…`、扩展名、小写）；data:/blob:/空/短 key → null；唯一子串命中；多候选 → ambiguous 且不进 matched；0 候选或无 src → unmatched。
3. `app.js` 数据接线：
   - `normalizeProject` 保证 `project.assets` 是数组（缺则 `[]`）。
   - `state` 加内存态 `imageBindings: new Map()`（`assetId → { name, size, type, url }`）和 `bindingTargetId: null`。**绑定只存在本次页面会话，不写进 project JSON / localStorage**；刷新后需重选（UI 提示要讲清）。
   - `splitSource(text, fallbackTitle = null, { skipConfirm = false, imageAssets = [] } = {})`：拆解成功后为 `project.assets` 按图片节点建立 `[{ id, src, alt, width, height }]`（按 `assetId` 从 `imageAssets` 取，取不到用 `src:""`、`alt:""`、`width/height:null`）。`handleFile` 的 HTML 分支把 `linearize(blocks, floors)` 的 `assets` 留给 `splitSource(... { skipConfirm:true, imageAssets })`。普通 TXT/MD 与手动「拆解为分镜」不传 → assets 为空。
   - `loadProject` 中清空旧绑定（对每个 url `URL.revokeObjectURL` 后 `state.imageBindings.clear()`），避免换项目后编号撞旧图。
4. 左栏图片绑定面板（新 DOM + CSS，`renderAll()` 里刷新）：
   - `index.html` 在 `#sourceStats` 后加 `#imageBindPanel`（有 image 节点才显示，无则 `hidden`）：`#imageBindCount`、`#imageFolderButton`（文字「选择图片文件夹」）、隐藏的 `#imageFolderInput`（`type="file" webkitdirectory multiple accept="image/*" hidden`）、隐藏的 `#imageManualInput`（`type="file" accept="image/*" hidden`）、列表 `#imageBindList`。
   - `renderImageBindings()`：按 `state.project.nodes` 里 image 节点出现顺序生成行；`#imageBindCount` 文本含「已绑定 X / Y」。每行含：已绑定的 `<img src="blob:…">` 缩略图（未绑定给编号占位）、`图片 {{001}}`、状态「未绑定」或「已绑定 · 文件名」；可点的选行按钮（`data-action="select-image" data-asset-id="001"`）→ `selectNodeById(节点 id, { jump:true })` 跳到该分镜（时间线 `.shot-card.is-active` 变该图片卡）；当前选中图片对应行加 `is-active`。每行有手动按钮（`data-action="bind-image" data-asset-id="001"`，文字「选择这张图」/「换一张」）和已绑定时「清除」（`data-action="unbind-image"`）。`renderAll` 调它；`#imageBindList` 用事件委托处理 click。
   - `#imageFolderButton` → `#imageFolderInput.click()`；change 先把 `Array.from(event.target.files)` 取出来再清空 value；过滤图片（`file.type.startsWith("image/")` 或常见图片扩展名）；调用 `matchImageNames(state.project.assets, files.map(f => f.name))`：matched 的 id 取对应 File 绑定；ambiguous/unmatched 不绑定；toast 报已绑定数及可手动选择的数目。绑定：`state.imageBindings.set(id, { name:file.name, size:file.size, type:file.type, url:URL.createObjectURL(file) })`。没有任何 matched 时给可读提示。
   - `#imageManualInput`：`bind-image` 点击时记 `state.bindingTargetId = id` 再 `.click()`；change 取首个文件绑定到该 id 后清空 value。`unbind-image`：revoke url 并 delete。绑/解绑后 `renderImageBindings()` + `renderInspector()`；不要改 `state.project`、不进 undo、不写 localStorage。非 image 文件给提示不绑定。
   - `imageInspector(node)`：保留只读编号/行号；删掉过时的「素材绑定将在后续工单提供」「这里只显示只读说明…不提供任何可编辑字段」句子；改为显示绑定状态（未绑定 / 已绑定 + 文件名、大小）与已绑定的缩略图 `<img ...>`；**仍然不出现 `#fieldKind`/`#fieldText`**。加「在原文中定位」按钮（`data-action="reveal-source" data-node-id=…`）→ `sourceInput.focus()`、`sourceInput.setSelectionRange(node.sourceStart, node.sourceEnd)`、滚到那一行附近。`inspectorBody` 的 click 委托处理 `reveal-source`。
5. `scripts/check-ui.mjs`：
   - **仅允许改一条旧断言的文案期望**：在「图片节点右栏只读，不出现可编辑的类型 / 字幕字段」那一条里，把 `#inspectorBody` 包含「素材绑定将在后续工单提供」改为包含新状态的稳定可见字串（如「图片绑定」或「未绑定」）；该条 `#fieldKind`/`#fieldText` 数量为 0 的条件必须保留。其它旧断言一律不动。
   - 在 `if (!withExport)` 块内、两条「打开项目 JSON…」断言之后、该块结束 `}` 之前，追加独立 W7a 界面块，用**自制骨碌碌式 HTML** 经 `#fileInput` 上传（不读真实样本）：1 个 `ContentCard_card__fixture`（`id="floor1"`），`FloorContent_richText__fixture` 里两个 img，src 分别为 `https://image.example/old/url-pic-abc123def456.jpg~tplv-4e5doqvu2n-compressed:900:900:q30.webp` 与 `https://image.example/gululu-default/2022-12-09/55aa66bb-cc77-48dd-99ee-0011223344ff.jpg~tplv-...webp`，等 500ms。断言至少覆盖（名字自拟，条件不可放宽）：
     - HTML 导入保留 src：localStorage 里项目的 `assets.length === 2`，`assets[0].src` 含 `url-pic-abc123def456`，`assets[1].src` 含 `55aa66bb-cc77-48dd-99ee-0011223344ff`。
     - 准备一张合法的小 PNG（1×1 的 base64 常量）。用 `#imageFolderInput.setInputFiles([{ name: "另存-url-pic-abc123def456.png", mimeType: "image/png", buffer: … }])`，等 300ms：`#imageBindCount` 含 `1 / 2`，列表里有 `img[src^="blob:"]` 缩略图，第一行显示已绑定与该文件名，第二行仍未绑定。
     - 绑定前后 `hashCanvas()` 相等（仍是 W3b 占位卡，绑定不改画布）。
     - 点第一条的 select-image，等 200ms：`.shot-card.is-active` 的 class 含 `kind-image`，`#inspectorBody` 含「已绑定」与文件名。
     - 点 `#inspectorBody [data-action="reveal-source"]`：`#sourceInput` 的选区文本 === `{{img:001}}`（读取 selectionStart/End 与 input value 比对）。
     - 点第二条的 bind-image 并用 `Promise.all([page.waitForEvent("filechooser"), page.click(...)])` 取 `chooser.setFiles({ name:"手动选图.png", mimeType:"image/png", buffer: png })`，等 300ms：`#imageBindCount` 含 `2 / 2`、列表含「手动选图.png」。
   - `--import` 原有 11 条夹具断言（总数 29）与 `withExport` 分支不得改；新 W7a 断言用 `if (!withExport)` 包住，**check:export 的条数仍应是 18**，`check:ui` 与 `--import` 各变 18+N / 29+N（N 按实际新增写清）。

**验收**
- `node --check src/core/image-bindings.js && node --check src/web/app.js` → 0。
- `npm test` → 全部通过，条数 = 19 + 新纯函数测试数（写明实际）。
- `npm run check:ui` → 全部通过，比基线 18 多 N_ui 条。
- `node scripts/check-ui.mjs --import` → 全部通过，总条数 29 + N_ui（原 11 条 HTML 夹具仍通过）。
- `npm run check:export` → 全部通过、条数仍为 18（新断言在 `if (!withExport)` 内）。
- 本单不改 `renderer.js`；不网络下载；真实样本不入库、不进夹具。

**完成定义**：以上全过；只改允许的文件；原有断言除那一条文案期望外一条没删没改；image 节点在绑定后画布仍是占位卡。

**审阅记录（2026-12-17）**：M4 结论**通过，无必须项**。M4 独立实跑 `imageMatchKey`/`matchImageNames` 的 16 种边界输入，并用 Python 独立解析真实样本：17 个 src → 17 个 key（36–40 字符）全非空且唯一；模拟另存改名（`:`→`_`）后喂 matchImageNames → 17 matched / 0 ambiguous / 0 unmatched。逐条核对了 app.js 数据接线、面板、缩略图、手动绑定、清除、reveal-source、check-ui 断言位置与旧断言仅改允许的一条。M4 认可规划方把 webkitdirectory 测试从 buffer 列表改为「临时目录 + 写 PNG + setInputFiles(目录) + rmSync」。

**实施结果**：`src/core/image-bindings.js`（新，`imageMatchKey` / `matchImageNames`）+ `tests/image-bindings.test.mjs`（新，6 条，npm test 19→25）；`src/web/app.js` 加 `state.imageBindings`（会话级 Map，assetId→{name,size,type,url}）与 `project.assets`（数组 `{id,src,alt,width,height}`），`splitSource` 增 `imageAssets` 参数、`handleFile` HTML 分支传入 `linearize(...).assets`；左栏 `#imageBindPanel` / `#imageFolderButton` / `#imageFolderInput(webkitdirectory)` / `#imageManualInput` / `#imageBindList`；右栏 imageInspector 显示绑定状态/缩略图/文件大小并可 reveal-source。`renderer.js` 未改，绑定后仍占位卡。`check-ui` 在 `if(!withExport)` 内新增 7 条 W7a 断言（`check:ui` 18→25，`--import` 29→36），**check:export 应仍 18**。

**验证环境记录**：`node --check` 三个 js 过；`node --test --test-isolation=none tests/parser.test.mjs tests/server.test.mjs tests/image-bindings.test.mjs` 25/25；Playwright MCP 同服务同操作重放默认 25/25、`--import` 36/36、errors=0。**后补官方整跑（2026-12-17）**：在 `mcp__python__run_code` 的 subprocess 里把 `TEMP/TMP/TMPDIR` 指到 `D:\DSworkspace\.tmp-tests` 后，`node scripts/check-ui.mjs` 25/25、`--import` 36/36、`--export` 18/18 全部实际通过（`--export` 约 105 秒）。此前直接沙箱里 `spawn EPERM` 的「官方整脚本未跑成」缺口已补齐（Web/Renderer 未变，无需重做 W7a）。真实样本界面导入后 project.assets=17、image nodes=17、src 17 全唯一、key 17 全唯一，模拟本地名匹配 17/17；正文 2298 字、17 占位、无噪声。

---

## W7b 真图上屏：预览、导出与导出前绑定检查

**目标**：已绑定的本地图片在**预览**画面按原比例画出（未绑定仍是 W3b 占位卡）；导出弹窗在还有 image 节点未绑定时禁止开始并给可读提示；开始导出时把**当前页面会话**绑定的本地图片数据交给本机渲染器，`render-video` 预解码后由同一个 `drawFrame` 画真实图片。仍不下载远程 src；仍不把绑定写进 project JSON / localStorage；真实样本不入库。

**基线（2026-12-17 W7a 后）**：HEAD `c5fcf76`，工作树干净。官方 `node scripts/check-ui.mjs` 25/25、`--import` 36/36、`--export` 18/18 全过，`npm test` 25/25。**测试运行提示**：在 `mcp__python__run_code` 的 subprocess 里把 `TEMP/TMP/TMPDIR` 指到 `D:\DSworkspace\.tmp-tests` 就能启动 Chrome 跑官方整脚本（W4R/W7a 时沙箱里直接跑 `spawn EPERM` 的弯路已走出）；`--export` 约 105 秒，用 Popen 写日志文件再轮询，避免 MCP 请求超时。

**必读**
- `src/web/app.js`：state（约 23–48）、loadProject（约 145–165）、bindImageFile/handleImageFolderChange/handleImageManualChange（约 203–291）、`updateActiveCard`/`drawNow`（约 444–455）、imageInspector、`openExportModal`（约 994–1012）、`startExport`（约 1074–1096）、inspectorBody 的 unbind-image 分支、`renderTimeline` 的 image footer（约 400–410）。
- `src/web/renderer.js`：drawFrame（33–68）、drawImagePlaceholder（692–728）、drawNode（1445–1454）。`src/web/export-worker.js` 整份；`scripts/render-video.mjs` 整份；`src/server.mjs` readBody（37–52）与 startExport（88–150）。
- `src/web/index.html` 导出弹窗 intro（约 196–212）；`scripts/check-ui.mjs`：withExport 块（约 81–103）、W7a 块（约 244–312，重点 269–285 的 beforeBindingCanvas 断言）、旧 image 断言（约 313–341）。

**允许改动**：`src/web/renderer.js`、`src/web/export-worker.js`、`src/web/app.js`、`src/web/index.html`、`src/web/styles.css`、`scripts/render-video.mjs`、`src/server.mjs`、`scripts/check-ui.mjs`。不改 parser/timeline/html-blocks/`src/core/image-bindings.js`，不加依赖，不读 samples/ 的真实样本。

**实施步骤**
1. **预览画真图（app.js）**
   - `state` 加 `imageElements: new Map()`（assetId→已解码 HTMLImageElement）。`bindImageFile(id,file)` 的 binding 记录在 `{name,size,type,url}` 基础上加 `file`（供导出读，只存会话内存）；绑定新图时先 `state.imageElements.delete(id)`、旧 URL 照旧 revoke。
   - 新增 `loadBindingImage(id, binding)`：`new Image()`、`img.src = binding.url`，等 `img.decode()` 成功；仅当 `state.imageBindings.get(id) === binding` 时 `state.imageElements.set(id,img); drawNow();`。解码失败 toast 可读提示（「这张图片无法显示，请换一张」之类），不设置 imageElement，不抛未捕获异常。绑定/换图/文件夹匹配/手动选图都走这条加载。
   - `drawNow()`：`drawFrame(canvas, state.project, state.time, state.imageElements)`。
   - `loadProject` 在清 imageBindings 时也 `state.imageElements.clear()`。解绑（data-action="unbind-image"）同时 delete imageElement 并 `drawNow()`；把现有 render 调用保留。绑定/解绑后还要更新时间线 card 文案（见第 5 步）。
2. **renderer.js：接受图片映射，画真实图**
   - `export function drawFrame(canvas, project, time, images = null)`；images 传经 `drawNode` 到 image 分支。取图：`const img = images?.get ? images.get(node.assetId) : images?.[node.assetId]`。仅当 `img && img.naturalWidth > 0 && img.naturalHeight > 0` 走新 `drawImageFrame(...)`；否则**保持现有 `drawImagePlaceholder` 完全不变**（旧 W3b 断言依赖）。
   - `drawImageFrame`：沿用 `drawScene(ctx, node.scene, lt, style)` 背景与随皮肤的暗化层、进入动画（可照占位卡的 enter 逻辑）；把图片**保持纵横比 contain** 在最大 1120×620 的居中区域，按原比例缩放、不能拉伸/裁切；圆角裁切与描边/阴影沿用皮肤（novel 26 / collage 12 之类）。调用 `ctx.drawImage(img, x, y, w, h)`。不要写「素材尚未绑定」；可留小号 `图片 {{assetId}}` 标识，但不能挡住主要画面。极宽/极高图都必须完整可见。
   - 不要在 renderer 里发网络请求或做异步加载；图片是否就绪由调用方决定（没有就占位卡）。
3. **导出前绑定检查（app.js + index.html + styles.css）**
   - `index.html` #exportIntro 内（export-actions 前）加 `<p id="exportImageNotice" class="export-image-notice" hidden></p>`（CSS 在 styles.css，不遮挡/不撑坏弹窗）。
   - `openExportModal()` 里取 `imageNodes = state.project.nodes.filter(n=>n.kind==="image")`。`missing = imageNodes.filter(n => !state.imageBindings.get(n.assetId))`。有 missing：显示 notice，文本必须含「还有 N 张图片未绑定」并带上缺的编号（如 `{{img:001}}`）及「请回到左侧本地图片绑定」的可读提示；`#exportStart.disabled = true`。无 missing 但有 imageNodes：notice 可见、含「已绑定 N 张图片」；`#exportStart.disabled = false`。没有 image 节点：notice hidden、enabled。**不要把 disabled 又无条件设 false。**
   - `startExport()` 开头再查一次 missing（防止弹窗打开后状态变化）：有 missing 就不 POST、不置 busy，可用 toast 提示并返回；没有才继续。确保正常情况下 text-only 项目照旧可导出。
4. **把绑定图片带进导出（app.js + server.mjs）**
   - 新增 `async function buildExportImageData()`（名可自拟）：遍历当前 project 的 image 节点，按 assetId 取 state.imageBindings 的 `file`（File/Blob），用 FileReader 读成 data URL；返回普通对象 `{ "001": "data:image/png;base64,...", ... }`。文件读失败抛可读错误。不得把 imageData 写回 state.project、snapshot、localStorage 或下载的项目 JSON。
   - `startExport()` 在 fetch 前 `const imageData = await buildExportImageData()`（可在状态行显示「正在读取本地图片……」；read 完后恢复原状态）。POST body 改为 `JSON.stringify({ ...state.project, imageData })`——**imageData 是仅此次导出请求的临时顶层字段**。其它逻辑与原导出一致。若报「提交的数据过大」，错误信息要能让人看懂是含图片的导出数据过大。
   - `src/server.mjs`：只把 `/api/export` 的 readBody 上限从 12 MB 提到 **160 MB**（`160 * 1024 * 1024`，具名常量/注释），其它 endpoint 不动。startExport 现有校验照旧；未知顶层字段 imageData 会随 project JSON 写入 jobs/<id>.json，供 render-video 读取。
5. **时间线文案随绑定状态更新（app.js）**
   - `renderTimeline` 里 image 的 footer：已绑定 → 「本地图片 · 已绑定」（或等价清楚短句），未绑定仍是「占位符 · 素材未绑定」（**旧 W3c 断言文本不能改**）。
   - 绑/换/解绑成功后调用 `renderTimeline()`（或等效更新 footer）。注意 `renderTimeline` 会 `updateActiveCard`→`renderImageBindings`，别搞坏选中态。`--import` 未绑定的旧 image 断言应仍通过。
6. **无头导出画真图（export-worker.js + render-video.mjs）**
   - `export-worker.js`：内部 `images = new Map()`；新增 `async loadImages(data)`：遍历 data 的 `[assetId, dataUrl]` → `new Image(); img.src = dataUrl; await img.decode(); images.set(assetId,img)`；任一失败抛 `new Error(\`图片 {{${id}}} 解码失败\`)`；返回 `images.size`。`renderAt(time)` 调 `drawFrame(canvas, project, time, images)`。现有 `info()/jpeg()/setProject()` 不变。
   - `render-video.mjs`：读 project 后立刻取 `const imageData = project.imageData && typeof project.imageData === "object" && !Array.isArray(project.imageData) ? project.imageData : {}; delete project.imageData;`（不要把大字段再塞进 `__PROJECT__` 的 init script）。在 page 的 RenderWorker 就绪（及字体 ready）后 `await page.evaluate(async (data) => { await window.RenderWorker.loadImages(data); }, imageData)`，再进逐帧循环。空 imageData 也安全。
   - 直接 CLI 用 `--project` 且没有 imageData 时 imageData={}，未绑图片仍是占位卡（向后兼容）；若有 imageData 就预载后画真图。解码失败会让该导出任务 failed 并把可读 stderr 传回。
7. **check-ui.mjs（改动旧 W7a 断言 + 新增 W7b 断言）**
   - **授权改这一条 W7a 旧断言**：`W7a 绑定前后画布哈希相同（仍是 W3b 占位卡）`（约 284）在 W7b 后不再成立，改成「W7b 绑定后预览画出真实图片」：在 folder 绑定前装一次性 `CanvasRenderingContext2D.prototype.drawImage` spy（把 `{w:img.naturalWidth,h:img.naturalHeight}` 记到 `window.__imageDraws`，再 call 原方法）；绑定后 `waitForFunction(() => (window.__imageDraws||[]).length > 0)`；断言 `hashCanvas() !== beforeBindingCanvas` 且有一个 `w>0 && h>0` 的绘制记录。不要放宽成只看 hash。
   - 在 W7a 的 `if (!withExport)` 块内追加（都在 folder 绑定之后、时间线数据当前为 2 张 image）：
     - 只绑定 1/2 时：点 `#exportButton`，等 `#exportModal:not([hidden])`；断言 `#exportStart` 是 disabled 且 `#exportImageNotice` 的可见文本含「1 张图片未绑定」；点 `#exportCancel` 并等 modal hidden。
     - 手动绑第二张到 2/2 后：断言所有 `.shot-card.kind-image .sc-foot` 都含「已绑定」且不含「素材未绑定」；再点 `#exportButton`，断言 `#exportStart` enabled 且 `#exportImageNotice` 文本含「已绑定 2 张图片」；点 `#exportCancel`，等 modal hidden。
     - 这样默认路径应在原 25 基础上新增 3 条、并把那 1 条 W7a 断言改成 W7b 语义（总数 28）；`--import` = 28 + 11 = 39。`--export` 路径不跑 `if (!withExport)` 块，不受这些影响。
   - 在 `if (withExport)` 块的首次导出并 `#exportAgain` 之后追加一次**含真实图片的短导出**（用小自制 PNG，可复用 W7A_PNG 那个 1×1 合法 PNG 的 base64，提到两处都可用的常量或重复写）：
     - `#sourceInput` 填 `"# 图片导出\n\n{{img:001}}"` → `#parseButton` → 等 500ms（预期 title 图片导出、总长 6.6s：cover 3.4 + image 3.2）。
     - 点 `#exportButton`：再断言 `#exportStart` disabled、`#exportImageNotice` 含「1 张图片未绑定」；`#exportCancel`。
     - 通过 `Promise.all([page.waitForEvent("filechooser"), page.locator('#imageBindList [data-action="bind-image"]').first().click()])` 与 `chooser.setFiles({ name:"导出图片.png", mimeType:"image/png", buffer: PNG })` 绑定；等 ~700ms。
     - 点 `#exportButton`：断言 `#exportStart` enabled。选 `#exportWidth` 1280，点击 `#exportStart`，等 `#exportDone:not([hidden])`（timeout 150000）。读 `#exportVideo` 的 width/height/ready/duration，断言 1280×720、ready≥1、duration 约 6.6（±0.4）。
     - 读 `exports/jobs` 中本次新增的 `.json`（`!oldJobs.has(name)`，按 mtime 取最新），断言其 `imageData["001"]` 是 `data:image/png;base64,…` 且 nodes 里含 image。最后点 `#exportAgain` 关闭弹窗，后续旧占位断言继续。
     - 这样 `--export` = 18 + 4 = 22 条（blocked / enabled / 视频元数据 / job.imageData）。若你实际拆成更多断言，把实际数写进报告。
   - 不改 `--import` 的 11 条旧夹具断言、不改 `withExport` 的旧短检定导出台词；所有既有断言除上述授权的一条外不删不改。

**验收**
- `node --check` 所有改/新 js。
- `npm test` → 25/25 不变。
- 官方 `node scripts/check-ui.mjs` → **28/28**（`npm run check:ui` 同）；`node scripts/check-ui.mjs --import` → **39/39**；`node scripts/check-ui.mjs --export` → **22/22**（含新的 6.6s 图片短导出，约需更久）。用上面的 `mcp__python__run_code` + TEMP 提示实跑；如某条因真实环境差异失败要如实报。
- 预览：绑定后真实图片出现，未绑定仍是占位卡；两种皮肤都跑通（至少 default 测一次，collage 在基础断言已试）。
- 导出：含绑定图片的 1280×720 短导出成功并有 imageData；没有图片的项目（原 11.6s 短检定）导出仍成功。
- 不改 parser/timeline/html-blocks/image-bindings；不改 11 条 HTML 夹具；不下载远程图。

**完成定义**：官方三档全过（28 / 39 / 22，或如实写明实际条数）；W7b 的预览真图、未绑定拦截、图片导出、时间线状态四项可观察结果均有断言；不把绑定写进项目 JSON/localStorage。

**审阅记录（2026-12-17）**：M4 首审**退回 1 条必须项**——`drawImageFrame` 的图片编号 label 固定 `y=702`，对真实样本的方形/竖图（h≥288）全压在图片内部，违反「标识不能挡住主要画面」。只改 `src/web/renderer.js` 该行 y 为 `Math.min(VIEW_H - 22, y + h + 30)`（占位卡 label 未动）后，M4 复算 7 种图高均在画布内且不压图；**复审通过，无新增必须项**。M4 核对：export 链路、未绑定三态、footer、imageData 不写回、白名单范围与 28/39/22 的条数一致；独立跑 node --check 与单测 25/25（官方三档采信我方实跑）。

**实施结果**：8 个允许文件改动约 260 行。`drawFrame(canvas, project, time, images=null)`，有效 Image 走 `drawImageFrame`（1120×620 contain、圆角、label 在图下，`Math.min(VIEW_H - 22, y + h + 30)`），否则仍 `drawImagePlaceholder`。`state.imageElements` + `loadBindingImage` await decode；binding 加 file；时间线 footer 已绑定「本地图片 · 已绑定」。`#exportImageNotice` + `syncExportImageNotice` + startExport 复查；`buildExportImageData` FileReader→dataURL，POST 临时 `{...project, imageData}`；server `EXPORT_BODY_LIMIT=160*1024*1024`；render-video 取 imageData 并 delete 后 `RenderWorker.loadImages`；export-worker decode 进 images Map 并传给 drawFrame。真实短导出验证：6.6s 图片导出 1280×720、job.imageData 存在、localStorage 无；另自造红/绿图直接 render-video + ffmpeg 抽帧目检：120×60 红图居中、240×240 绿图 label 在图下。

**验证环境记录**：`npm test` 25/25；官方 `check:ui` **28/28**、`--import` **39/39**、`--export` **22/22**（约 152s）全部实际通过；执行方式同基线提示（mcp__python__run_code subprocess + TEMP 指向 `D:\DSworkspace\.tmp-tests`）。W7b 修改后测试条数：默认 25→28（+3 新，另 1 条 W7a 断言按授权改写成 W7b 语义），`--import` 36→39，`--export` 18→22（+4）。M4 非阻塞已记 HANDOFF：broken 状态、jobs imageData 累积清理、160 MB 口径、readBody 超限 413、stringify 不缩进、极小图会放大等。

---

## W7c 重拆保留图片 src 元信息（R1 端到端回归修复）

**目标**：用户改完 `#sourceInput` 后点「拆解为分镜」（`#parseButton`，手动重拆）时，`project.assets` 中同 `assetId` 的 `src/alt/width/height` 要继承当前项目的素材元信息，**不能再被清空**；否则切片后 17/17 自动匹配失效。HTML/TXT 文件导入仍用本次显式传入的 `imageAssets`（TXT 的 [] 不能误继承旧项目）。绑定仍是会话级，不写项目 JSON/localStorage，不读 samples/、不改真实样本。

**基线（2026-12-17 W7b 后）**：HEAD `09b0e0d`，工作树干净；`npm test` 25/25、官方 `check:ui` 28/28、`--import` 39/39、`--export` 22/22。测试环境：mcp__python__run_code 的 subprocess + `TEMP/TMP/TMPDIR=D:\DSworkspace\.tmp-tests`；export 约 152s，后台日志轮询。

**复现（规划方真实样本实测，不入库）**：导入 12 楼 → 2298 字 / 90 节点 / 17 assets（src 全有值）；把 `#sourceInput` 只保留前 80 行→点「拆解为分镜」→ `sourceChars=1574`，65 节点 / 9 image，但 **assets src 全部为空**（9 个空串）→ W7a 的 `imageMatchKey` 全 null → 文件夹匹配 0 命中（只能逐张手绑）。根因：`splitSource(text, fallback, {skipConfirm=false, imageAssets=[]}={})` 默认空数组；`#parseButton` 事件 `splitSource(sourceInput.value)` 没传 imageAssets → 用空覆盖了当前 assets。

**允许改动**：只有 `src/web/app.js`（splitSource + 必要调用点）与 `scripts/check-ui.mjs`（新增 1 条断言）。不改别的文件。

**步骤**
1. `splitSource` 的选项默认改为 `imageAssets = null`（null 表示“未显式提供”）。进入函数后在 `loadProject(project)` 之前先算继承源：
   - 当 `imageAssets === null` 时，用当前 `state.project.assets`（若数组否则 []）作为源；
   - 当调用方显式传数组（含 `[]`）时，只用该数组，不继承。
   - 仍按 `sourceAssets = new Map(sourceAssetsArg.map(a=>[a.id,a]))` 逐 image 节点写回 `{id,src,alt,width,height}`（原逻辑）。
   - 这样 `#parseButton` 手动重拆自动继承；`handleFile` 的 HTML 传 `result.assets`、TXT 传 `[]`（显式）不继承旧项目。可以直接改 `handleFile` TXT 分支明确传 `{..., imageAssets: []}`，只要语义正确。
   - ignore 旧资产中当前节点不存在的 id；缺的字段仍按原 `?? ""` / `?? null`。
2. `scripts/check-ui.mjs`：只在 W7a `if (!withExport)` 块的**导入 HTML 并断言 assets 之后、`const beforeBindingCanvas = await hashCanvas();` 之前**新增 1 条：
   - 触发手动重拆（`await page.click("#parseButton")`，等约 500ms；dialog 已统一 accept）。断言重拆后的项目 `assets.length===2`，两条 `src` 仍含 `url-pic-abc123def456` 与 `55aa66bb-cc77-48dd-99ee-0011223344ff`（也就是 `imageMatchKey` 仍可用），且 `#imageBindCount` 含 `0 / 2`（绑定尚未发生）。
   - 断言名例：「W7c 手动重新拆解后仍保留图片 src 元信息」。之后原 W7a 的 beforeBindingCanvas/folder 自动匹配 1/2 等断言**原样**继续，正好证明继承后自动匹配仍成功。不要改任何旧断言。
   - 默认路径 28→**29**；`--import` 39→**40**；`--export` 22 不变（该块不跑 withExport）。
3. 不要动 handleFile 的 HTML 导入 assets 来源、不要动 renderer、不新增字段。可顺手加 1 行注释说明 null=继承。

**验收**
- `node --check src/web/app.js scripts/check-ui.mjs` → 0。
- `npm test` → 25/25 不变。
- 官方 check： `node scripts/check-ui.mjs` → **29/29**；`--import` → **40/40**；`--export` → **22/22**（export 较久，用后台日志）。
- 独立人工/脚本确认：真实样本导入后切前 80 行→parse 仍有 9 个 image 的 src（非空条数=9）且 `imageMatchKey` 非 null；TXT 导入 `{{img:001}}` 后 assets 的 src 仍是空（没有误继承上一项目的旧 src）。
- 只改 2 个允许文件。

**完成定义**：手动重拆保留当前同 id 的资产元信息、HTML/TXT 文件导入仍按显式 assets；自动匹配切片后可用；三档条数 29/40/22 全过。

**审阅记录与实施结果（2026-12-17）**：执行方只改 `src/web/app.js`（+8/-2）与 `scripts/check-ui.mjs`（+8）；`splitSource` 默认 `imageAssets=null`，null 继承当前 `state.project.assets`（在 loadProject 前取）；显式数组（含 []）只用该数组；`#parseButton` 继承，handleFile HTML 用 result.assets、TXT 显式 [] 不继承。新增 1 条断言（29/40/22；旧断言未改）。规划方真实样本复核：切前 80 行重拆 → 65 节点 / 9 image / 9 assets，**9 src 全部非空、9 imageMatchKey 全部非 null**、绑定 0 / 9；执行方另用自制夹具确认 TXT [] 不误继承、重拆前后四字段一致。**M4 通过，无必须项**：实测 assetId 取自占位符文本（乱序/中段/删行不改 id），按 id 继承不会错位；确认两调用点语义与白名单。
**M4 非阻塞（未做）**：重拆后 loadProject 会清空 imageBindings（W7a 既有设计，改一个字也要重选 17 张图；以后可考虑 assetId+src 相同才保留绑定，另开单）；新断言只覆盖原样重拆，建议以后补「中段/删行 assetId 保持原文编号」语义锁；重复编号共享同一 src/绑定（合理，写入 DATA-CONTRACT）。

---

## R2a 坏项目校验与加载事务（数据安全）

**目标**：项目 JSON 与浏览器自动保存存档在替换编辑器状态之前先做全量、只读的结构校验；硬错误一律拒绝，且当前项目 / 时间线 / 选中项 / 撤销重做 / 图片绑定 / localStorage 全部不动；软警告放行但必须提示用户。`loadProject` 先准备（校验 → normalize 副本 → deriveTimeline）后提交，提交阶段（含 renderAll）抛错时恢复旧 state 并重绘。只做数据安全，不改解析 / 渲染 / 导出规则，不新增依赖。

**基线（2026-12-17 晚，HEAD `4016215`，工作树干净）**：`npm test` 25/25、`node scripts/check-ui.mjs` 29/29、`--import` 40/40、`--export` 22/22。测试环境：`mcp__python__run_code` 的 subprocess + `TEMP/TMP/TMPDIR=D:\DSworkspace\.tmp-tests`（`--export` 约 3 分钟，后台日志轮询）。

**M4 已审方向（2026-12-17 晚会话回信）**：先 R2a 后 R2b；**origin.offset 与 binding.broken 不并入本单**（分别另起小单 / R2b）。校验分硬错误 / 软警告两级，原则是「只硬拦会崩溃或静默错乱；证据 / 可空字段问题放行并提示」。现有 `loadProject` 先 revoke 绑定再换 state，**绑定清理这类不可逆副作用必须后移到提交成功阶段**。`loadProject` 还被 `splitSource`、`sampleButton`、`handleProjectFile` 三处调用，语义变化影响它们全部。

**允许改动**：`src/web/app.js`、新建 `src/core/project-validation.mjs`、新建 `tests/project-validation.test.mjs`、`scripts/check-ui.mjs`。不改 parser / timeline / renderer / html-blocks / image-bindings / server / 其它旧测试，不新增依赖，不顺手重构。

**步骤**

1. **新建 `src/core/project-validation.mjs`**，导出纯函数 `validateProject(project)` → `{ ok, errors, warnings }`；`errors` / `warnings` 每项 `{ path, message }`，message 用中文；`ok === (errors.length === 0)`；path 用 `nodes[3].roll.notation` 这种风格。**不得修改入参**（不要靠 normalize、不排序数组、不改删字段）。
   - **硬错误（任一 → ok false；每类都给 path）**：
     - 顶层非普通对象；`schema !== "dice-reel.project/0.1"`；`nodes` 非数组。
     - `source` 缺失 / 非对象 / `source.text` 非字符串。
     - `nodes[i]` 非普通对象；`id` 缺失 / 非字符串 / 空串；**重复 id**（后出现者也要报）；`kind` 缺失 / 非字符串 / 不在 `{narrative, dialogue, choiceRoll, checkRoll, valueRoll, aside, image}`。
     - `text` 非字符串；`raw` 非字符串；`sourceStart` / `sourceEnd` 不是有限数字，或 `start < 0`、`start > end`、`end > source.text.length`。
     - `roll` 既不是 null 也不是对象（**字段缺失也算硬错误**）；roll 是对象时 `roll.notation` 非字符串（空串也报）、`roll.sides` 非有限数字、`roll.check` 既非 null/undefined 又非对象。
     - `assets` 存在时不是数组，或元素不是对象。
     - 防 `normalizeProject` / 后续保存当场崩的顶层类型：`theme`、`cover`、`export` 存在时必须是普通对象；`warnings` 存在时必须是数组；`title`、`subtitle` 存在时必须是字符串；`meta` 存在时是对象。
   - **软警告（不影响 ok、不阻断）**：
     - `raw !== source.text.slice(sourceStart, sourceEnd)`：**只警告不拒绝**（人工改过 source.text / JSON 的合法项目要能打开；message 说明「原文锚点对不上，可能定位不准」）。
     - `kind` 与 `roll` 不匹配（有对象 roll 的应限于 `choiceRoll` / `checkRoll` / `valueRoll`；这三种没有对象 roll 也 warn）；roll 证据字段缺失（按 kind 的 `options` / `rawValue` / `total` / `modifier` / `status` / `chosen` 等应有而没有）——只 warn、不补值。
     - 未知顶层字段（前向兼容，只 warn；已知顶层：schema,title,subtitle,cover,source,theme,export,nodes,warnings,assets,meta）。
     - 缺 `assets`：只在 nodes 里确有 `kind === "image"` 时 warn（纯文本项目不刷提示）。
     - 其它「能跑但证据 / 契约不一致」的只 warn，不加硬拦。**不把 warning 写回 project**，不改 normalize 现有行为。

2. **`loadProject`（app.js:145-169）改为先准备后提交的事务**：
   - 准备：`validateProject(project)`；有 errors → toast 可读错误（列前几条 + 总条数）并 `return false`，**任何 state 都不改**；然后对 `structuredClone(project)` 调 `normalizeProject`，再 `deriveTimeline`；这两步抛错同样 toast、return false、旧 state 不动。成功才进入提交。
   - **不可逆副作用后移**：现在函数开头的 `URL.revokeObjectURL` + `imageBindings.clear()` + `imageElements.clear()` + `bindingTargetId = null` 移到「新状态已经成功渲染」之后；成功后替换 state 的 project / timeline、清 undo / redo 等。失败或提交中抛错时，旧绑定与旧 blob URL 必须仍在、页面仍能画旧项目。
   - **提交阶段（含 `renderAll()` / `drawNow()`）若抛错**：catch，恢复提交前保存的旧引用 / 值（至少 `state.project`、`state.timeline`、`selectedId`、`currentShotId`、`time`、`undoStack`、`redoStack`、`dirtyEdits`、`lastEditKey`、`lastEditTime`、`imageBindings`、`imageElements`、`bindingTargetId`），重新 `renderAll()` 重绘旧画面，并 toast 可读错误；失败不 `scheduleSave()`。成功路径才 `scheduleSave()` 并 revoke 旧绑定。
   - 成功时若 validate 有 warnings → 一条可读 toast（列前几条 + 总数）；不要把同一校验 toast 重复多次。返回 true / false；`splitSource` / `sampleButton` / `handleProjectFile` 三个调用点按返回值决定是否继续报「成功」。保留 `preserveHistory` 语义。
3. **`handleProjectFile`（app.js:974-998）**：解析 JSON 后先 `validateProject`，**在 `askDiscardEdits` 之前**：errors → toast（列前 3 条 + 总条数 +「当前项目未改动」或等价语义），直接 return；当前项目 / localStorage / 绑定 / 选中均不改。通过才 askDiscardEdits → loadProject。成功后的旧 toast 保留；warnings 要有单独的可见提示。JSON 解析失败 / 空 / 超过 12 MB / 非项目文件的旧文案与行为保持兼容。
4. **`loadSaved`（app.js:104-114）与 `init`（1479-1500）**：读出 raw 后 `JSON.parse` + `validateProject`；无效不能恢复（回退示例）、**不能清空或覆盖 localStorage 原始值**，页面要显示可读提示（例如「本地存档有问题，已载入示例；原始存档仍保留。」）；合法但有 warnings 也 toast 提示。可加「下载原始存档」入口但非必须，别扩范围。成功恢复及「已恢复上次保存在这台电脑的浏览器项目」状态保持。
5. **`scripts/check-ui.mjs` 新增 4 条断言**（放在 `if (!withExport)` 内，默认与 `--import` 都跑；预计 `check:ui` 29→33、`--import` 40→44、`--export` 22 不变。别改旧断言、别加进 `--export` 分支）：
   - **A（W1 块「打开后的项目与上传的 JSON 逐字段相同」之后）**：`const warningProject = structuredClone(savedProject); warningProject.futureField = { note: "前向兼容" };` 上传 → 等约 500 ms → 断言能打开（标题 / `#sourceInput` 符合）且 `#toastStack` 出现软警告（含「提示」与触发字段名最好）；不要期待被拒绝。断言名例「R2a 软警告项目可以正常打开并给出提示」。之后可按需重新打开正常 `savedProject` 复原。
   - **B（W7a「本地绑定只在当前页面会话…」之后、`if (!withExport)` 块内即将离开这个块的 `beforeImage = await hashCanvas()` 之前）**：此时项目带 2 张绑定与 assets。`const badProject = structuredClone(boundStored); badProject.nodes[0].kind = "坏类型";` 记下上传前 sourceInput / localStorage / shot 数 / `#imageBindCount` / 缩略图数，用 `#projectInput` 上传 badProject.json，等 500 ms → 断言 `#toastStack` 含错误与错误路径（如 `nodes[0].kind`）；**上传前后 sourceInput、localStorage 字符串、.shot-card 数、#imageBindCount、.image-bind-thumb 数全相同**；不新增页面错误。断言名例「R2a 上传含坏节点的项目被拒且当前项目、时间线、绑定、本地存储均不变」。
   - **C（W1 软警告之后）**：一次性 Canvas `fillRect` 抛错测事务回滚：包一次 `CanvasRenderingContext2D.prototype.fillRect`（保住原方法），置 `window.__throwInRender = true`；上传一份字段合法但 title 与当前不同的项目（可改 savedProject.title），等待 → 提交时 render 抛错被 catch，应 toast 可读失败，随后旧项目仍在（sourceInput / localStorage / 标题 / shot 数与抛错前相同）；恢复 fillRect。断言名例「R2a 提交渲染抛错时回滚旧项目并重新绘制」。若渲染路径没调用 fillRect，改用确实会调用的 Canvas 方法（fillText / beginPath 等），但不能放宽「回滚」验收。
   - **D（所有主流程断言之后、最终「整个回归期间页面无脚本错误」之前）**：**新的 browser context** + `addInitScript` 在页面脚本前写入坏存档（可基于 `savedProject` 将某个 node.kind 改坏，JSON 字符串存变量）；`goto(origin + "/")` → 断言回退示例（`#sourceInput` 含「雾港的雨」/可见 demo 画面）、`#toastStack` 出现本地存档问题提示、`localStorage.getItem(...)` 仍逐字等于坏 raw 没被清空或覆盖；该新 page 也挂 pageerror 收集并确认 0 错误。随后 close context，不影响 main page。断言名例「R2a 启动时遇坏存档不恢复、不覆盖并提示用户」。
   - 断言顺序 / 选择器可按实现微调，但必须保留四类事实：拒坏不改 state、软警告能加载且有提示、坏存档保留、提交渲染抛错能回滚；条数若变化如实汇报。
6. **`tests/project-validation.test.mjs`**：新增 12 条测试（`npm test` 25→37），至少覆盖：合法 `parseSource` 项目通过；旧项目缺 `assets` 通过；顶层 / schema / nodes 非法；node 非对象 / 缺 id / 重复 id / 未知 kind；text / source 类型错；锚点非法 / 越界；roll 非对象 / notation 非字符串 / sides 非有限 / check 非对象；assets 非数组 / 元素非对象；软警告 `raw` 不等 slice 仍 ok 且有 path；未知顶层字段 / 缺 assets / kind-roll 不匹配警告；`validateProject` 不 mutate 入参（深拷贝前后相同 + 冻结入参也不抛，或 deep freeze）。另要覆盖 `valueRoll`、`image` 等合法 kind 的通过（用 parse 项目或手写均可）。

**验收**
- `node --check src/web/app.js src/core/project-validation.mjs tests/project-validation.test.mjs scripts/check-ui.mjs` → 0。
- `npm test` → **37/37**（新增 12 条）。
- 官方三档：`node scripts/check-ui.mjs` → **33/33**；`--import` → **44/44**；`--export` → **22/22**（export 约 3 分钟，用后台日志）。用上面的 `mcp__python__run_code` + TEMP 环境实跑；如某条因真实环境差异失败要如实报。
- 独立核对：`git diff --name-only` 只含允许文件；旧 W1 两条「打开项目」断言与 W7c「手动重拆保留 src」断言仍通过；旧页面不出现新脚本错误。
- 不修 origin.offset、不改 binding.broken、不改 DOM 文案以外的既有 UI 行为、不新增依赖、不重渲染成片。

**完成定义**：校验模块纯函数且硬错误 / 软警告分流按上面执行；`loadProject` 先准备后提交、不可逆副作用后移、提交抛错能回滚；坏项目（文件与本地存档）不改当前项目 / 不清空原值并给出可读提示；三档回归通过（33 / 44 / 22），新增断言与 12 条单测覆盖上述事实。

**实施结果与审阅记录（2026-12-17 晚）**：执行方只改 4 个文件：`src/web/app.js`（+148/−28）、`scripts/check-ui.mjs`（+146）、新建 `src/core/project-validation.mjs`（177 行）、新建 `tests/project-validation.test.mjs`（270 行）。规划方复核时补了一处调用方恢复：`splitSource` 与 `sampleButton` 会在 `loadProject` 前把 `pendingTitle/selectedId/currentShotId` 置 null，现先存 `previousSelection`，失败时恢复三值并保护性 `renderAll()`（只改 app.js，条数未变）。M4 独立复核：校验分流符合清单、不误伤合法项目、只读、`loadProject` 事务与 12 个 state 字段回滚正确、旧绑定 Map 在提交期未动、三个调用点都处理返回值、handleProjectFile 先校验再确认、坏存档不恢复不覆盖、4 条新断言足以证明「旧 state 与绑定不动」、范围 4 文件。**M4 结论：通过，无必须项。** 规划方最终工作树实跑：4 文件 `node --check` 0；`npm test` 37/37；`check:ui` 33/33；`--import` 44/44；`--export` 22/22；真实样本导入仍 2298 字 / 91 镜，validateProject ok 0 warnings；旧 `exports` 演示 JSON（缺 assets）也 ok 0 warnings。

**已知边界（M4 接受，不阻塞）**：`roll.options` 存在但非数组目前只 warn（硬错误枚举是照 M4 清单的字面）；实测会在 renderer.drawChoice 抛错，但被 loadProject 事务捕获、回滚 state 并 toast「项目打开失败，当前项目未改动」，数据安全不受影响；M4 建议下一张顺手补成硬错误。

**M4 非阻塞（未做）**：①「原始存档仍保留」有时效——启动时保留，但用户一旦编辑或点「保存项目」会 `saveLocalNow` 覆盖坏存档；建议另存独立坏存档键 / 加下载原始存档入口 / 至少改文案为「下次修改前」；② `splitSource`/`sampleButton` 的选中恢复只有执行方临时探针、无持久断言，可补 1 条注入 fillRect 后点 `#parseButton` 的断言；③ 重新拆解失败后左栏 `sourceInput` 已是新文本而项目仍是旧的（既有行为），建议失败还原或提示；④ 非骰点节点缺 `raw`/`roll` 也硬拒绝（略严但安全），可按 kind 放宽为软警告；⑤ `node.scene` 未纳入硬错误（未知 scene 的行为未实测，事务兜底）；⑥ prepare 每次 structuredClone 整个项目，长稿多次加载性能待观测；⑦ 下一张可顺手把 `roll.options` 非数组升为硬错误。

---

## R2b 自动保存失败可感知 + 图片解码失败状态（数据安全续）

**目标**：用户要能及时发现「这张图片其实显示不了」和「浏览器自动保存已经失败」。图片 decode 失败时必须标 `binding.broken` 并同步左栏 / 右栏 / 时间线，broken 不计入已绑定、不能导出；autosave 撞 localStorage 配额或不可用时要有明显 toast、常驻状态和警示色，下一次成功保存后恢复；下载项目与导出成片绝不能因为浏览器存不下本地而中断。只做这两件，不混 `origin.offset`、素材随行、多站点，不新增依赖。

**基线（2026-12-17 晚，HEAD `922b61c`，工作树干净）**：`npm test` 37/37、`node scripts/check-ui.mjs` 33/33、`--import` 44/44、`--export` 22/22（R2a 后实跑；测试环境同前：mcp__python__run_code subprocess + `TEMP/TMP/TMPDIR=D:\DSworkspace\.tmp-tests`，`--export` 约 3.5 分钟）。

**M4 已审方向（2026-12-17 晚会话回信）**：范围同意，另有 4 条必须项：① broken 的 catch 必须补 `renderImageBindings()` + `renderInspector()` + `renderTimeline()` 三处重绘（`bindImageFile` 是同步返回，调用方已按「已绑定」先渲染过一次）；② broken 的缩略图回退编号占位、右栏不输出坏 `<img>`（不要碰有效绑定时的 `img[src^="blob:"]` 旧断言）；③ `imageInspector` 的 `lock-result-line` class 在 broken 时不能是 `pass`（`fail` 或空）；④ 改 `saveLocalNow` 后 `downloadProjectJson`（app.js:1116）与 `startExport`（1274）仍绝不能抛错或 return 阻断下载/导出，最多更新错误态 + 至多一条 toast；失败期间不刷 toast 需要状态位（如 `state.saveFailedNotified`），成功时清除。**测试条数同意 +4**（check:ui 33→37、--import 44→48；npm test 37 与 --export 22 不变）。

**允许改动**：`src/web/app.js`、`src/web/styles.css`、`scripts/check-ui.mjs`。不改 index.html（`.status-left` 已有）、不改 parser/renderer/server/旧测试；文档由规划方同步。不改旧断言。

**步骤**

1. **`binding.broken`（app.js 约 290-349、518-520、807-824、1129-1152、1245-1268、1396-1410）**：
   - `loadBindingImage` 的 `img.decode()` catch，在 `state.imageBindings.get(id) === binding` 保护内：`binding.broken = true`（保留 binding 的 name/size/url/file，还可用「换一张」「清除」修复；不要删除绑定对象或 revoke 其 URL）。随后补 `toast("这张图片无法显示，请换一张", "warn")` + **`renderImageBindings()`、`renderInspector()`、`renderTimeline()`、`syncExportImageNotice()`、`drawNow()`**。成功路径仍把 img 放 `imageElements` 并 `drawNow()`；旧 async 失败不能误伤后续新 binding（已有 identity 守护，保持）。
   - `renderImageBindings`：`bound` 只数 `binding && !binding.broken`；broken 状态文案不得含「已绑定」，用「无法显示 · 文件名（请换一张）」之类；broken 的缩略图不得输出坏 `<img>`，回退现有 `.image-bind-thumb.image-bind-placeholder` 编号占位；仍显示「换一张」/「清除」按钮。有效绑定路径保持「已绑定 · 文件名」、blob 缩略图原样。
   - `imageInspector`：broken 状态显示「无法显示 · 文件名（请换一张）」，不输出 `.image-binding-preview` 的 `<img>`；`lock-result-line` 的 class 对 broken 不能是 `pass`（用 `fail` 或空）。有效绑定仍显示已绑定与预览。
   - `renderTimeline`：image 卡的 `.sc-foot` 对 broken 不再显示「本地图片 · 已绑定」，改为「本地图片 · 无法显示」或等价；有效绑定仍「本地图片 · 已绑定」，未绑定仍「占位符 · 素材未绑定」。
   - `exportImageStatus`：`missing` 同时包含未绑定与 `binding.broken`。`syncExportImageNotice` 的缺失分支改为「还有 N 张图片未绑定或无法显示：…（broken 的 `{{img:NNN}}` 在列）…请回到左侧本地图片绑定后再导出。」（保持旧 W7b 断言子串「1 张图片未绑定」「{{img:002}}」「请回到左侧本地图片绑定」仍成立；全部有效绑定时原句「已绑定 N 张图片，会随本次导出一起绘制。」保持不变）。`startExport` 的 missing toast 也按同一口径，若 missing 中有 broken 要提示换图。`buildExportImageData` 增加 broken 守护：`!binding || binding.broken || !binding.file` 都不能送进导出，抛可读中文错误；导出成功路径不得变。
   - 可选小样式：`styles.css` 给 broken 行/状态加警示色（不强制）；不要改 HTML 结构。可用 `binding.broken` 作为唯一状态来源，不新增持久字段。
2. **autosave 失败可感知（app.js 约 24-48、92-112、1116、1274、1556 等）**：
   - 在 state 里加失败状态位（如 `saveFailedNotified: false` 等）；失败由 `saveLocalNow()` 的 catch 处理（`localStorage.setItem` 抛 `QuotaExceededError` 或任何异常都不许逃出）。首次失败（一个连续失败 streak 内）：toast，文案含「自动保存失败」、说明本地存储空间不足或不可用、并明确「请立即点“保存项目”导出备份」；同时 `#saveStatus` 持久显示同义文案（至少含「自动保存失败」与「保存项目」），给 `.status-left` 加 `is-error`（或你在样式里实现同类错误态），styles.css 让 `.saved-dot` 变警示色 / 文字警示（建议红点 `#ff8372` / 浅红字 #ffb6a7）。
   - 失败期间再自动保存（`scheduleSave` 连续触发）不得重复加失败 toast，`#saveStatus` 与 `is-error` 保持；用状态位实现。成功保存时清除失败状态位和 `is-error`，`#saveStatus` 恢复为「项目已自动保存 · HH:MM」；之后再次失败应能重新提示。
   - `saveLocalNow` 被 `scheduleSave`、`downloadProjectJson`、`startExport`、`beforeunload` 调用。下载/导出对它的调用**不得抛错、不得因它 return 阻止下载文件或继续导出**；它们只允许通过统一的失败提示更新状态（M4 必须项）。确认 `downloadProjectJson` 仍下载项目文件、`startExport` 仍能发送导出（现有 22 条导出回归要过）；`beforeunload` 也安全。`loadSaved` 的 `localStorage.getItem` catch 目前静默 return null——请在 catch 里也给出可读提示（本地存储不可用 / 自动保存可能也无法用），不影响回退示例。
   - 失败文案不要只写“失败”两个字，要写清下一步「请立即点“保存项目”导出备份」。不要求实现压缩、自动清理或 IndexedDB。
3. **`scripts/check-ui.mjs` 新增 4 条（只在 `if (!withExport)` 非导出路径；默认与 `--import` 都跑；预计 33→37、44→48，`--export` 22 与 `npm test` 37 不变）**：
   - **A. broken 状态三处同步**：放在 `if (!withExport)` 的 W7a/R2a 块内，紧接 R2a 坏 kind 上传断言之后、该 `if` 块结束之前（此时项目是两张有效绑定的 bindingHtml，001 被选中）。用 W7a 同样方式触发 `#imageBindList [data-action="bind-image"][data-asset-id="001"]` 的 filechooser，选一个故意做不到解码的文件（mime `image/png`、名字如 `坏图.png`、buffer 例如 `Buffer.from("R2b 坏图")`），等到 `#imageBindCount` 变 `已绑定 1 / 2`（可 waitForFunction，最多 ~2s）。断言：`#toastStack` 含「无法显示」/「换一张」；`#imageBindCount` 为「已绑定 1 / 2」；第一行文本含「无法显示」与文件名且不含「已绑定」；第一行无 `img` 缩略图（`#imageBindList img[src^="blob:"]` 计数为 1，只剩有效的 002）；`#inspectorBody` 含「无法显示」且不含「已绑定」、`.image-binding-preview` 为 0 且 `.lock-result-line` 不含 `pass`；`.shot-card.kind-image .sc-foot` 中有一张含「无法显示」、另一张仍含「已绑定」且没有把 001 写「已绑定」。断言名例「R2b 图片解码失败后标为无法显示并同步左栏右栏时间线」。
   - **B. broken 阻断导出**：A 之后点 `#exportButton`，等 `#exportModal:not([hidden])`，断言 `#exportStart` disabled、`#exportImageNotice` innerText 含 `{{img:001}}`、含「无法显示」、仍含「1 张图片未绑定」子串与「请回到左侧本地图片绑定」；点 `#exportCancel` 关闭等 hidden。断言名例「R2b 无法显示的图片计入缺失并禁用导出」。
   - **C. 有效图重绑恢复**：B 之后对 001 再走 filechooser，给有效的 `SELF_MADE_PNG`（名字可 `重新绑定.png`、mime image/png），等到 `#imageBindCount` 含 `2 / 2`。断言第一行又含「已绑定」且不含「无法显示」；`#inspectorBody` 含「已绑定」且不含「无法显示」；`.shot-card.kind-image .sc-foot` 两张都含「已绑定」且不含「无法显示」；再点 `#exportButton`，断言 `#exportStart` 可用且 notice 含「已绑定 2 张图片」，再取消关闭。断言名例「R2b 重新选择有效图片后恢复已绑定与导出」。这之后 R2a 的坏项目快照断言继续（状态仍 2/2；旧 R2a/W7a 断言不能改）。
   - **D. autosave 失败可感知与恢复**：放在文件末尾现有 R2a 坏存档 `if (!withExport)` 块之后、最终 `整个运行期间页面无脚本错误` 之前（只在 `if (!withExport)` 内）。此时主页面状态为 GBK 测试项目，可用 `.style-switch` 做无依赖的 `recordEdit → scheduleSave` 触发（先读当前 active data-style，选另一个按钮点）。**先把原 `Storage.prototype.setItem` 存 window，并覆盖为：key 等于 `dice-reel-demo-project-v1` 时 `throw new DOMException("配额已满", "QuotaExceededError")`，其他 key 透传；整个断言用 try/finally 确保恢复原型方法**。改一次后等 >260ms（约 350-500ms）：断言 `#toastStack` 含「自动保存失败」和「保存项目」；`#saveStatus` 含同两词；`.status-left` 的 classList 含 `is-error`（或你实现的同义错误 class，别忘与 CSS 一致）；localStorage 旧值仍未被改写。仍失败时再点另一个 style 一次，等 >260ms，用 DOM 量故障 toast 数应仍为 1（不要只是 includes）。finally 恢复 `Storage.prototype.setItem` 后，再点一个未 active 的 style 触发保存，等 >260ms：断言 `#saveStatus` 含「项目已自动保存」、`.status-left` 不再有 `is-error`、localStorage 已写入且 `theme.style` 等于当前 active 样式。若 try 中 `ok` 失败也要确保恢复 setItem（try/finally）。断言名例「R2b 自动保存失败会提示并保持错误态，恢复成功后复位」。
   - 这 4 条加入后，默认与 import 的断言数应各 +4；不要改旧断言预期。测试使用 `SELF_MADE_PNG` 和已有 dialog 自动接受机制；不要引入真实用户数据或 samples。

**验收**
- `node --check src/web/app.js scripts/check-ui.mjs` → 0。
- `npm test` → **37/37**（不变）；`node scripts/check-ui.mjs` → **37/37**；`--import` → **48/48**；`--export` → **22/22**（约 3.5 分钟，后台日志）；必须实际跑完四档，若失败如实报不要放宽。
- 独立复核：旧 W7b「未绑定 1 张导出被拦」「全部绑定后导出可用」、W3c 占位卡、R2a 4 条均仍通过；页面错误 0；git diff 只含允许的 3 个文件。
- 不修 origin.offset、不动 loadProject/R2a 校验逻辑、不改旧断言、不新增依赖、不重渲染成片。

**完成定义**：broken 的 decode 失败立即同步左栏计数/行状态、右栏状态/无坏预览、时间线 footer 三处且计入 missing、导出拦截、重绑可恢复；autosave 失败有首次 toast + 常驻状态和 is-error 警示、重复失败不刷 toast、成功复位；下载/导出不被存储失败阻断；33→37 / 44→48 / 22 与 37 单测全过。

**实施结果与审阅记录（2026-12-17 晚）**：执行方只改 3 文件：`src/web/app.js`（+76/−26）、`src/web/styles.css`（+4）、`scripts/check-ui.mjs`（+149/−2）；旧断言未改。`loadBindingImage` catch 在当前 binding identity 内 `broken=true` + `imageElements.delete` + 五处同步（renderImageBindings/renderInspector/renderTimeline/syncExportImageNotice/drawNow）；broken 不计已绑定、缩略图回退编号占位、右栏无 preview 且 `lock-result-line` 为 `fail`、footer「本地图片 · 无法显示」；missing 含 broken、导出提示/按钮拦下、buildExportImageData 也拒 broken；重绑有效图恢复。`saveLocalNow` 失败：`#saveStatus` 持久文案 + `.status-left.is-error` 红点浅红字 + 首次失败 toast（`state.saveFailedNotified` 去重），成功清 flag/错误态并写回「项目已自动保存 · HH:MM」；`downloadProjectJson`/`startExport` 仍不抛不 return；`loadSaved` getItem 抛错 toast+错误态。check-ui 新增 A–D 4 条（broken 三处同步 / broken 拦导出 / 重绑恢复 / setItem 抛 QuotaExceededError + 去重 + 恢复，patch 用 try/finally 还原）。

**R2b 复核补修（R2a 坏存档口径修正）**：M4 首轮复审：R2b 通过、4 条必须项都落实；但同时指出 R2a 的「原始存档仍保留」在 beforeunload 会失效（关闭/刷新会 saveLocalNow 用示例覆盖主键）。规划方要求执行方在文档前最小修：`loadSaved` 三条有 raw 的失败分支经 `badArchiveToast(raw, detail)` 先 `try { localStorage.setItem("dice-reel-demo-project-v1-bad", raw); } catch {}`，成功 toast「原始存档已另存备份」、备份失败「原始存档仍保留到关闭前」；不禁用 saveLocalNow。R2a 的 D 断言扩展（不增条数）：初始 backup===坏 raw；`dispatchEvent(new Event("beforeunload"))` 后主键已不含坏 raw（含「雾港夜班邮局」），backup 仍逐字===坏 raw；断言名改为「R2a 启动时遇坏存档不恢复、另存备份且关闭覆盖后备份仍在」。**准确口径：主键在启动瞬间不覆盖，但关闭页面或下次自动保存会覆盖；从坏存档启动时坏 raw 已先另存 `dice-reel-demo-project-v1-bad`，跨关闭可找回。** M4 复阅并独立验证后关闭必须项、确认可提交推送。

**验证（规划方最终工作树实跑）**：两文件 `node --check` 0；`npm test` **37/37**；`check:ui` **37/37**；`--import` **48/48**；补丁后 `--export` **22/22**（日志 `D:\DSworkspace\.tmp-tests\r2b-review-export2.log`，导出物已自动清理）。独立临时探针（不入库）：setItem 配额失败时点「保存项目」仍下载 `雾港夜班邮局-骰幕项目.json`；同状态点导出 #exportStart 仍调用 fetch('/api/export')（stub 回错，不被本地存储阻断）；新 context 的 getItem 也抛错时回退示例、toast+status is-error、pageerror 0。

**M4 非阻塞（未做）**：① `saveLocalNow` 成功路径现在无条件把 #saveStatus 写为自动保存时间，点“保存项目”后「已恢复上次…」会变成自动保存，可把写时间戳留在 scheduleSave；② `.is-broken` 定义在 `.is-active` 后，同时存在时选中高亮被盖；③ 手动绑定坏图先弹「已绑定」再弹「无法显示」，可改到 decode 成功后 toast；④ 备份键只留最新一份、不清理，大坏档会双倍占 localStorage（备份失败文案已如实降级），可后续加下载/清理；⑤ catch 在导出弹窗关闭时仍更新隐藏 intro DOM（无害）。前轮 R2a 非阻塞（原始存档时效）已由本轮备份键处理；其余未做。

---

## W4b origin.offset 去字符串搜索（HTML 线性化契约修正）

**目标**：`linearize(blocks, floors)` 的 `assets[i].origin.offset` 必须是该图片**真正生成的** `{{img:NNN}}` 在 `text` 里的起始偏移。当前用 `text.indexOf`，正文里若有字面 `{{img:001}}` 就会指到假占位；行内图和独立图都要修。只修契约正确性：没有运行时消费者依赖 `origin`，不改 text / floors 的拼接口径、不改 app / renderer / 解析，不新增依赖，不带 `roll.options` 等其他非阻塞项。

**基线（2026-12-17 晚，HEAD `ea00956`，工作树干净）**：`npm test` 37/37、`check:ui` 37/37、`--import` 48/48、`--export` 22/22（R2b 后实跑；环境同前：mcp__python__run_code subprocess + `TEMP/TMP/TMPDIR=D:\DSworkspace\.tmp-tests`，`--export` 约 4 分钟）。

**问题实证（M4 与规划方分别复现）**：
- 独立图：blocks 有含字面 `{{img:001}}` / `{{img:002}}` 的文字块，后接两张独立图；`text="正文里提到字面 {{img:001}} 与 {{img:002}}，不是图片\n{{img:001}}\n{{img:002}}\n\n第二楼也提到 {{img:001}}\n{{img:003}}"`，当前 asset 001/002 的 offset 是 8/22（指到文字里的字面量），真占位起点是 39/51；003 对是靠巧合。
- 行内图同样中招：同块内有字面 `{{img:001}}` 再有真行内图，`text="开头字面 {{img:001}} 然后真图 {{img:001}} 结尾"` 时 offset 指到第一个（字面），不是真插入的那个。**不能只把搜索范围缩到所属文本块**。
- 必须保持的现有行为：无块楼层零宽回填；楼层之间 `\n\n` 归前楼层；重复 `data-floor` 时块进**第一个** slot，第二个 meta 保持零宽（M4 实测`1:0-43 / 2:43-43 / 1:43-43 / 3:43-57`）；floor 不在 floors 元信息里的孤儿图片块 offset 保持 **-1**（不要改成 null）。

**M4 已审方向（2026-12-17 晚会话回信）**：编号 W4b 合适；范围同意。必须项：独立图走结构化计算不做字符串搜索；行内图在 `emitBlock` 为 inline 图片块记录可选 `textOffset`（占位符在最终折叠后所属文本块文本中的位置），`linearize` 优先用它，缺失时回退所属文本块内 `indexOf`；孤儿 offset -1；不改 text 拼接口径；把 `docs/DATA-CONTRACT.md` 加进允许文件写清 offset 语义；单测建议 6–8 条（至少覆盖下面 8 类），`--import` 加 1 条集成断言。

**允许改动**：`src/core/html-blocks.js`、新建 `tests/html-blocks.test.mjs`、`scripts/check-ui.mjs`、`docs/DATA-CONTRACT.md`。不改 app.js / renderer / server / 旧测试，不新增依赖。

**步骤**

1. **`emitBlock` 的行内图位置**（`src/core/html-blocks.js` 约 68–87）：
   - 行内图片块新增可选字段 `textOffset`（number，占位符在最终 `folded.join("\n")` 的该文本块字符串中的起始下标）。不要用哨兵字符串方案；用折叠长度算术：在某段当前前缀后插入 `placeholder` 时，`posInSeg = fold(当前段前缀 + placeholder).length - placeholder.length`（占位符不含空白，后续追加文字不会改它前面的折叠长度）。
   - 记录该占位符在 `segments` 中的原始段下标；做完 `folded = segments.map(fold)` 与首尾空段 shift/pop 后，按存活段累加 `folded[j].length + 1`（前导已删空段为 0 宽不贡献），再加 `posInSeg`，写入该 inline 图片块的 `textOffset`。`textOffset` 必须是相对**整块最终文本**（包括 `<br>` 产生的 `\n` 和中间空行），不能只算当前 `<br>` 段内偏移；field 为 0 也必须生效（不要用真值判断）。
   - `blocks.push(textBlock)` 与 `blocks.push(...inlineBlocks)` 顺序/内容保持；不要改变最终 `text` 的逐字拼装（`fold`、去首尾空段、`join("\n")`、`br` 中间空行等）。
2. **`linearize` 结构化算 offset**（约 150–223）：
   - 构建 `linesBySlot` 时记录独立图片块所在行在 slot 的行下标、文本块行下标，以及每个 inline 图片块所属的文本块行（后随 inline 块沿用上一文本块；可按 slot 跟踪最后 text 行）。等 `starts[slot]` 算出后，预先算每 slot 每行的行内起点（前面各行长度 + 每个 `\n` 的 1）。独立图：`offset = starts[slot] + 该行行内起点`；不加任何字符串搜索。inline：`offset = starts[slot] + 所属文本块行内起点 + block.textOffset`。**floor 不在 floor 元信息（slot 不存在）一律 -1**；inline/textOffset 缺失或无效时，回退到所属文本块行内 `indexOf(placeholder)`（找不到也 -1），不要回退回全文搜索。
   - 对 `block.inline !== true` 的图片按独立图走行偏移；重复 floor 用现有 `slotByIndex` 取第一个 slot 的语义；空楼层/尾随空楼层在 `starts` 回填后仍照旧。`text`、`floors`、`assets` 的字段顺序/内容/ID 生成/接口不变；不改 indexOf 之外的其它逻辑。
   - 可以只加局部 map/小数组，不新建模块。请尽量保持 `linearize` 对直接手写 blocks（没有 `textOffset`）的兼容。
3. **`docs/DATA-CONTRACT.md` §7**：写清 `assets[i].origin.offset` 的语义——独立图按该图所在行在楼内拼接文本的起点（等价于其 `{{img:NNN}}` 的起点）、行内图按所属文本块记录的占位符位置（`textOffset`）；floor 不在 floors 元信息中的孤儿图片块为 -1（不是 null）；`text` / floor 区间零点与衔接不变。可同时把旧的「W7b 已知边界（decode 失败保留绑定、导出到 renderer 才失败）」一行更新为 R2b 已处理（binding.broken）以免文档矛盾——这是附带文档澄清，不改代码。
4. **`tests/html-blocks.test.mjs`（新文件，Node 无 DOM，直接 `import { linearize } from "../src/core/html-blocks.js"`）新增 8 条**（目标 `npm test` 37→45）：
   - ① 独立图 + 同楼字面占位（你的例子）→ asset 001 指向真占位（不是字面，距 actual placeholder 相等）、text 串字面本身不变；
   - ② 行内图 + 同块字面占位：手写 text block 含两次同一占位、inline image 块带 `textOffset`（取真占位位置，如 `text.lastIndexOf(...)`），linearize 必须用 textOffset 指到真占位；最好也测 `textOffset:0` 的行内图；
   - ③ 跨楼重复字面（第二楼也写 `{{img:001}}`）→ 001 仍指向第一楼真占位；
   - ④ 独立图 + 行内图混排 → 每个 asset 的 id 与 offset 一一对应；
   - ⑤ 空楼层零宽 + 楼层间 `\n\n` 归前楼 → floor 区间与 offset 不串楼（断言具体 start/end）；
   - ⑥ 重复 floor index → 块进第一个 slot、offset 正确、第二个 meta 零宽（用 M4 的 4 层 1/2/1/3 例或等价）；
   - ⑦ 孤儿块（floor 不在 floors 元信息） → offset === -1（即使文本里有同 id 字面占位也不能指到它/或至少 -1）； floors 仍有此记录；
   - ⑧ 无字面占位的普通独立图/行内图/多图回归 → offset 与 `text.indexOf` 结果一致（并在 `text.slice(offset, offset + placeholder.length)` 等于对应占位）。
   尽量避免从实现函数内部取值当 expected（要写死可推导的 expected 数字或由输入明确推得）；不新增依赖。
5. **`scripts/check-ui.mjs` 的 `--import` 块新增 1 条集成断言**（只加在 `withImport`/非 export 路径；预计 `--import` 48→49，`check:ui` 37 与 `--export` 22 不变）：用浏览器 `DOMParser` 真走 `extractBlocks(doc)` → `linearize(blocks, floors)`，HTML 里同时有（A）正文文字先出现字面 `{{img:001}}`、随后同一 `<p>` 里放一张真图 → 行内 id 001；（B）另一张独立图 → id 002；文字里再在别处写 `{{img:002}}` 字面。断言 001/002 的 `origin.offset` 都指向真正生成的占位（用 `text.lastIndexOf` 或明确算出的 expected），且不是前面的字面位置；可顺带断言 blocks 里 inline 块的 `textOffset` 是数字且位置正确（若 extractBlocks 返回的 blocks 可取）。断言名例「W4b 字面占位不会抢走真图的 origin.offset（含行内图）」。旧 HTML 夹具/断言原样不改。

**验收**
- `node --check src/core/html-blocks.js tests/html-blocks.test.mjs scripts/check-ui.mjs` → 0。
- `npm test` → **45/45**（+8）；`node scripts/check-ui.mjs` → **37/37**；`--import` → **49/49**（+1）；`--export` → **22/22**（走全套，后台日志约 4 分钟）。必须真实四档；失败如实报，不放宽。
- 独立复核：不带字面占位的旧 HTML 三条夹具与原结果完全一致；真实样本 17 张（全是独立图）仍 2298 字 / 17 assets，offset 各自 text 中真占位；`git status` 只含允许文件，页面错误 0。

**完成定义**：独立图按行结构、行内图按 `textOffset` 算出真占位位置；字面占位不再抢 offset；孤儿 -1、空楼层零宽、重复 floor、`\n\n` 归属和 text 串全保持；文档写清；8 条单测 + 1 条 import 集成断言全过（45 / 37 / 49 / 22）。

**实施结果与审阅记录（2026-12-17 晚）**：执行方只改允许的 4 文件：`src/core/html-blocks.js`（+67/−4）、新建 `tests/html-blocks.test.mjs`（210 行 8 条）、`scripts/check-ui.mjs`（+30，仅 `--import` 1 条）、`docs/DATA-CONTRACT.md`（§7 offset 语义；旧 W7b 已知边界行改为 R2b 已处理）。实现：`emitBlock` 对 inline 图块记录 `posInSegment = fold(前缀+占位符).length − 占位符.length`、fold 后首尾空段 shift/pop 后按存活段累加 `length+1`，写可选 `textOffset`；`linearize` 以 linesBySlot 行起点结构化计算独立图 offset（starts[slot]+行内起点），inline 用所属文本块行起点+textOffset、仅 `Number.isInteger && >=0 && startsWith` 才采信，缺失/无效只在本块行内 `indexOf` 回退；孤儿 slot 仍 -1；重复 floor 仍首 slot；text/floors 拼装没动。逐条覆盖 8 类单测：独立图同楼字面（39/51）、inline 同块字面 + textOffset 0/无效回退/跨楼不误搜、跨楼重复字面、混排、空楼层零宽与 `\n\n`、重复 floor 1/2/1/3、孤儿 -1、无字面普通回归。`--import` 用真实 DOMParser→extractBlocks→linearize 验证字面 001 后行内真图 001、字面 002 后独立真图 002，两 offset 与 inline `textOffset` 正确。

**M4 复审**：通过，无必须项。M4 独立用 Node 验 9 组 linearize 偏移（含跨楼/混排/重复 floor/孤儿/空楼层）与 8 组 emitBlock textOffset 的 br/空段边界，全对。规划方独立实跑最终工作树：三文件 node --check 0；`npm test` **45/45**（+8）；`check:ui` **37/37**；`--import` **49/49**（+1）；`--export` **22/22**（日志 `D:\DSworkspace\.tmp-tests\w4b-review-export.log`，结束并清理）。另旧/新对比探针（旧副本===git HEAD 版本）：3 个官方 HTML 夹具 old linearize 输出 JSON 全等；真实样本 2298 字/12 层/17 assets 全独立图，17 个 offset 全切回真占位且与旧 firstIndexOf 一致；`git status` 仅 4 文件。

**非阻塞（未做）**：手写 blocks 若 inline 缺 textOffset 且同块更早有同 id 字面，块内 `indexOf` 回退仍可能指字面量（生产路径 extractBlocks 始终带 textOffset；已在 DATA-CONTRACT 写明此边界）；linearize 多维护三组局部 Map（线性复杂度，长稿无感）；孤儿块 offset=-1 的既有约定保留，若将来 W8/W9 用 origin 做位置互跳需先处理无 floor 的 -1 情况。M4 提到的“旧 W7b 边界行”经核对当前文件已是「R2b 已处理」表述；本次再把上述 fallback 边界补进 DATA-CONTRACT。

---

## W7d 本地图片绑定持久化到 IndexedDB（素材随行前置）

**目标**：用户当前选过的本地图片绑定不再刷新/重拆就丢：按 `imageMatchKey(src)` 存入浏览器 IndexedDB（存 File/Blob 快照，不存 blob URL、不写项目 JSON / localStorage、不发网络请求）；刷新页面或换成相同 src 的 HTML/重新拆解后，自动为新项目 assets 恢复绑定并走现有 decode/broken 逻辑。加单图 20 MB / 单项目总量 300 MB 上限、失败可读提示、「清除本地图片缓存」入口（二次确认）、恢复来源可见。**这是素材随行的第一小单：不下载远程图片，不做导出带图包，不碰多站点/W6。**

**基线（2026-12-17 晚，HEAD `4b9b363`，工作树干净）**：`npm test` **45/45**、`check:ui` **37/37**、`--import` **49/49**、`--export` **22/22**。环境同前：`mcp__python__run_code` subprocess + `TEMP/TMP/TMPDIR=D:\DSworkspace\.tmp-tests`；`--export` 约 4 分钟，Popen 日志轮询；每条都要实跑。

**M4 已审方向（2026-12-17 晚会话回信，必须遵守）**：① 索引键用 `imageMatchKey(src)`，绝不用 assetId；同一 src key 跨 HTML/不同编号可识别；② 存 File/Blob 快照，不存 objectURL，恢复重建 objectURL + `loadBindingImage`（broken 照旧）；③ 上限单图建议 20 MB、单项目 300 MB，超限不存并提示；IndexedDB 配额失败要可读提示，不得静默；④ 提供「清除本地图片缓存」按钮 + 二次确认；⑤ `loadProject` 清理语义改为按新项目 assets 的 key 恢复，恢复不到的才清；必须保住 R2a `previous` 快照回滚（失败时旧绑定与 blob URL 完好）；⑥ 更新旧 W7a「只在当前页面会话」断言与 DATA-CONTRACT 的会话绑定文案（不改 W7c src 继承语义）；⑦ UI 区分「本次选择」与「来自上次缓存」。

**允许改动**：`src/web/app.js`、`src/web/index.html`、`scripts/check-ui.mjs`、`docs/DATA-CONTRACT.md`；如需少量样式可改 `src/web/styles.css`。不新增依赖、不新建模块、不改 renderer/server/export/旧断言条件（只按第 6 条改名或补充新语义）。README/HANDOFF/ROADMAP/账本由规划方随后同步。

**步骤**

1. **IndexedDB 小库（app.js 内）**：DB 名 `dice-reel-image-bindings`、version `1`、object store `bindings`、keyPath `key`（确保 `onupgradeneeded` 创建）。record 至少 `{ key: imageMatchKey(src), file: File/Blob, savedAt?: number }`，File 的 name/type/size 由快照保留（也可另存同值）。用 Promise 包装 open/getAll/put/delete/clear；不要把 objectURL/assetId 落库。**键用图片 src 的 `imageMatchKey(src)`**：由 `asset.id` 找到 `state.project.assets` 的 src；key 为 null 就不持久化（当前会话内绑定仍可用，要有可读提示）。**init 时序采用 M4 推荐的 (a)：`init()` 保持同步，先按原顺序 renderAll，启动时序不变；随后异步 `getAll` 到内存 cache Map（key→record），完成后给当前 assets 按 key 追补恢复并重绘（renderImageBindings/renderInspector/renderTimeline/drawNow，或 renderAll）。追补只对当前尚无绑定的 asset，不能覆盖/revoke 用户在异步完成前刚手动选的绑定；若项目已换，用当前 state 重新校验。IndexedDB 不可用（`indexedDB` 未定义/open 失败）时静默降级为纯会话绑定并给一条 toast，不得 pageerror、不得阻断演示。**
2. **绑定内存态与来源**：保留 `state.imageBindings` 仍以 assetId 为 key 给现有 UI/导出用；新增按 key 的会话/缓存查询（例如 Map<key,record>；可从当前绑定 + assets 推导）。由缓存/会话库恢复出的 binding 重建新 `URL.createObjectURL(file)` 并走 `loadBindingImage(id,binding)`（成功 `imageElements`、失败 broken 逻辑不变）。`binding.source`（或同义字段）区分 `"cache"`（来自 IndexedDB 恢复）与 `"session"`（本次页面选的）；`renderImageBindings` 的行状态和 `imageInspector` 的 status 对有效绑定追加来源标签：**「已绑定 · 文件名 · 本次选择」/「已绑定 · 文件名 · 来自上次缓存」**；broken 仍显示「无法显示 · 文件名（请换一张）」不加来源也可。**session-only 绑定（key 为 null / 超 20 MB / 超 300 MB / IDB 写入失败）刷新后必然丢失，来源标签须体现「未写入缓存」**（如「已绑定 · 文件名 · 本次选择 · 未写入缓存」），别让用户以为它也会恢复；成功落库后不显示未写入。现有 W7a/W7b 的 includes("已绑定")/文件名断言要仍过。`index.html` 的 `.image-bind-hint` 和 app.js 的右栏 `.lock-note` 文案改为解释 IndexedDB 本机缓存（不是项目文件/localStorage；是上次选择的图片副本，可能过期；可清除）；不许再说“只保留当前页面”。
3. **写入时机/限制/错误**：`bindImageFile` 仍同步设当前绑定、解码、即时预览（现有调用不变）。**只在新图 decode 成功后才 put**（以当时 identity/最后有效选择为准），key 相同自然覆盖 = 最后一次成功选择胜出；新图 decode 失败/dirty 时不 put、**不 delete、不改旧记录**，刷新后仍恢复上次成功缓存（标「来自上次缓存」）。超 20 MB / 超 300 MB / key 为 null / IDB 写入失败也**不删除旧记录**。只有用户 `unbind-image` 或清除缓存才 delete。先检查用户文件：`file.size > 20*1024*1024` ⇒ 不落库，toast 说明已超单图 20 MB、未写入缓存（若有旧缓存可提示仍保留）；当前页面绑定可保留供预览。单项目总量：当前项目 assets 的**去重 key** 所对应缓存记录（有旧记录则更新候选，替换旧大小）+ 本次新候选后 `size` 总和 >300 MB ⇒ 不落库并 toast 说明超 300 MB 上限；**300 MB 是单项目口径，全局累积不设硬上限**（靠清除按钮和 IDB 配额失败提示兜底）。IndexedDB 的 put/open/clear 任何失败都 catch：toast 含「本地图片缓存写入失败」与可读原因/下一步（可用“清理缓存后重试”等），当前会话绑定/预览仍可用，禁止 pageerror；成功保存可静默或轻提示。为避免异步乱序，写入/删除用 promise 队列或最后写入校验；销毁/切换前不 revoke 共享 cache 的 File。
4. **loadProject 恢复与回滚（关键，app.js 约 206-285）**：当前 loadProject 先 `state.imageBindings = new Map()` 再 renderAll，成功后无条件 revoke/clear 旧绑定。W7d 后：在换 state 前从旧 assets+bindings 建会话 record（按 key；**只把 source="session" 的迁作本次会话记录，source="cache" 的继续属于 cache 来源**），新项目准备时按新项目 `assets` 的 src key（prefer 当前会话本次选择，其后 IndexedDB cache）构建 next Map（每 asset 新的 binding+新 blob URL + source），**不能把旧绑定对象的 URL 直接复用**。`previous` 快照/回滚仍保有旧 map；若 renderAll 或后续提交抛错，恢复 previous 并 revoke 本轮新建且未提交的 blob URL，旧绑定不能损坏；成功后才 revoke 旧 map。恢复不到的旧 asset 绑定在 state 清掉（但 cache 记录可仍留 IDB 供别的项目按 key 用）；匹配到 key 的新 asset（即使 id 换了）要恢复。恢复后 `loadBindingImage` 的异步 broken/decode 继续以 identity 守护。W7c `splitSource` 继承 src 元信息逻辑不变；`undo/redo` 不因 W7d 改绑定语义。
5. **清除缓存入口**：`index.html` 的图片面板加可见按钮 `id="imageCacheClearButton"` 文案「清除本地图片缓存」（现有 `.button-small` 样式可复用）；`bindEvents` 加 click。先 `window.confirm` 二次确认，取消则什么也不做；确认则清空 IDB store、内存缓存/会话记录、**当前 state.imageBindings/imageElements**（revoke 当前 URL）、重绘三处（renderImageBindings/renderInspector/renderTimeline/drawNow），toast「本地图片缓存已清除…」。清完 `#imageBindCount` 归零、刷新也不复活；项目 JSON/localStorage/原文不动。清失败要可读提示。
6. **unbind/取消绑定与重绑**：现有 `unbind-image` 除了删 state、revoke，还要删该 src key 的持久记录/会话 record，否则 reload 会复活。**坏图/超限/配额失败不删旧记录（刷新回到上次成功图是期望）；只有显式 unbind/清除才删。** `bindImageFile` 中 prev url revoke 等原行为保住。
7. **check-ui（现 W7a/R2b 都在 `if (!withExport)` 块内，结束约在 619 行；在此块 R2b「重新选择有效图片后恢复已绑定与导出」之后、`if` 结束之前插入 5 条 W7d 断言；之后现有 `#占位自检` 流程仍要求未绑定，所以最后必须清空缓存并刷新确认 0）**：
   - **A reload 自动恢复**：此时 001/002 都有效绑定（文件名 001=重新绑定.png、002=手动选图.png）。先等/确认 IndexedDB `bindings` 有 2 条（用 `indexedDB.open("dice-reel-image-bindings")` 等 getAll；必要时 waitForFunction）；`page.reload({ waitUntil:"networkidle" })` 后 waitForFunction `#imageBindCount` ===「已绑定 2 / 2」。断言两行都含「来自上次缓存」和各自文件名、`#imageBindList img[src^="blob:"]` 2 个、localStorage 的 JSON 仍与绑定前（无 imageData/data:image）；IDB 2 条 key 是 `imageMatchKey` 生成的（url-pic-abc123def456 / 55aa66bb-cc77-48dd-99ee-0011223344ff 对应 key）。可同时把旧断言「W7a 本地绑定只在当前页面会话，不写入项目存储」改名/补条件成「W7a/W7d 绑定写 IndexedDB 而不写入项目 localStorage」——条数不变。
   - **B 换 HTML 后按 src key 恢复（非 assetId）**：用 `importedBinding.assets[1].src` 放第一张、`assets[0].src` 放第二张造一个重排的简单 HTML（`article`/图片即可），经 `#fileInput` 导入，等 `#imageBindCount`「已绑定 2 / 2」。断言第一行（id001）含「手动选图.png」、第二行（id002）含「重新绑定.png」（按 key 交换了名字），且都「来自上次缓存」；证明不是按 id。
   - **C 清除缓存**：点 `#imageCacheClearButton`（dialog auto accept 已存在），等 `#imageBindCount`「已绑定 0 / 2」；断言 IDB store count 0、`#imageBindList img[src^=blob]` 0、toast 含「本地图片缓存已清除」、localStorage 项目 JSON（仍无图片数据）没有被清空；`page.reload` 后仍 0/2。
   - **D 单图 20 MB 上限且保留旧缓存**：C 清完并 reload 后 0/2。先给 001 手动选正常有效 `SELF_MADE_PNG`（文件名如 `缓存旧图.png`），等绑定成功且 IDB store count=1/name 正确。再用 filechooser 给同一个 001 尝试一个 `size > 20 MB` 的 PNG（可在合法 SELF_MADE_PNG 后补零到 20 MB+1，不要求 decode 成功），等 toast；**只断言**：toast 含 `20 MB` 和「未写入缓存」、页面无新增 pageerror、IDB store 仍是那 1 条旧记录（name 仍 `缓存旧图.png`）；不要求超限的当前会话可用或非 broken。随后 `page.reload`，等待 001 按旧缓存恢复（`已绑定 1 / 2`、行含 `缓存旧图.png` 和「来自上次缓存」），再点 `#imageCacheClearButton` 清到 0/2。
   - **E IndexedDB 配额失败可读提示且保留旧缓存**：D 清到 0/2 后，先给 001 手动选有效 SELF_MADE_PNG（文件名如 `缓存旧图2.png`），等 IDB count=1。然后在 `page.evaluate` 临时覆盖 `IDBObjectStore.prototype.put` 抛 `DOMException("配额已满","QuotaExceededError")`（或等效能让 put 失败的代理；必须 try/finally 用 page.evaluate 恢复，不能污染后面；覆盖期间不 reload 到丢失原方法），再正常手动选另一个有效 SELF_MADE_PNG（文件名如 `新图失败.png`）给 001，等 toast；断言 toast 含「本地图片缓存写入失败」及原因/空间不足/清理缓存提示，当前页面显示 `新图失败.png` +「本次选择」+「未写入缓存」并仍可用（不 broken、不 pageerror），IDB 仍只有旧 1 条 name=`缓存旧图2.png`。finally 用 page.evaluate 恢复 put 后 `page.reload`，应恢复旧图 1/2、行含 `缓存旧图2.png` 且「来自上次缓存」；再点 `#imageCacheClearButton` 清到 0/2。**确保后续 `#占位自检` 仍看到「未绑定」**。
   - **F 复审必须项时序回归（+1，最终共 6 条）**：E 清到 0/2 后，在同一个 `page.evaluate` JS 任务里，用 `DataTransfer` 给 `#imageFolderInput` 塞一个文件名含 asset001 key `55aa66bb-cc77-48dd-99ee-0011223344ff` 的合法 `SELF_MADE_PNG` File，dispatch `change`（handler 同步 `bindImageFile`，decode/persist 还在等微任务）后**同步** `document.querySelector("#parseButton").click()` 立刻重拆同一项目。之后等 1200ms 并要求 IDB 恰有该 1 条 `…时序补写.png`；重拆后当前行含「本次选择」且**没有**「未写入缓存」。`page.reload({waitUntil:"networkidle"})` 后 `已绑定 1 / 2`、行含该文件名与「来自上次缓存」；再 `#imageCacheClearButton` 清到 IDB 0 并等 `已绑定 0 / 2`。此条用于锁定 M4 复审发现的 `!binding.restored` 导致「选图后立刻重拆，成功选择永不落库」的时序回归。**注意校验 F 不能只同步改断言：它应能捕获旧的 `!binding.restored` 条件。**
   - 这些断言（A–F 共 6 条）只加在非 export 的 `if (!withExport)` 块，最终使默认 37→**43**、`--import` 49→**55**；`--export` **22** 不变、`npm test` **45** 不变。旧断言只允许上面第 6 条要求的改名/条件同步（并更新 W7b 中“只在当前页面会话”的注释）。若实现/时序需微调断言名可改，条数须一致。
8. **docs/DATA-CONTRACT.md §7**：改写目前多条“绑定只在当前页面会话/刷新清空”的旧句子（§7 图片绑定条目、顶部 assets 注释、节点说明、W7a/W7c 段）为 W7d 新语义：IndexedDB 本机缓存按 src `imageMatchKey` 索引、存 File/Blob 快照，恢复重建 objectURL；同时仍不进 project JSON/localStorage、不发网络、不写 imageData；缓存与导出临时 `imageData` 是两回事；20MB/300MB 上限、清除入口、来源标签；`loadProject` 按 key 恢复并保留事务回滚。**不改变 W7c 的 src 继承口径**；也把 W7b「临时导出字段」说明与缓存持久分开，避免误以为会进导出。

**验收**
- `node --check src/web/app.js scripts/check-ui.mjs` → 0。
- `npm test` **45/45**（不变）；`node scripts/check-ui.mjs` **43/43**；`--import` **55/55**；`--export` **22/22**（完整四档实跑，export 约 4 分钟日志）。旧 W7a/W7b/W7c/R2b/R2a/HTML 断言仍过；页面 console/pageerror 0；`git status` 仅允许文件；exports/jobs 自检残留清空，无样本数据提交。
- 独立复核：`page.reload` 后恢复确为 IndexedDB，不靠内存 state；localStorage 里仍无 `imageData`/`data:image`；刷新或重拆不再要求重选同一 src key；R2a 提交渲染抛错回滚后旧绑定/画面仍在（现有 rollback 断言 + 若需补验证可用探针）；坏图/超限/配额失败不覆盖旧缓存（重载回到上次成功图），显式 unbind/清除后不复活。

**完成定义**：刷新页面与换同 src HTML/重拆自动按 key 恢复；File/Blob 存 IndexedDB、不写项目存储；来源标签可见且 session-only 标「未写入缓存」；20MB/300MB 限制+IDB 配额失败可读提示；失败不覆盖旧成功缓存；清除按钮二次确认归零；R2a 回滚不被破坏；45/43/55/22 全过且旧断言保持。**（M4 计划审阅的 3 条必须项已并入：失败不清旧 key、D 不证明超限会话可用、init 同步先渲染再异步追补/IDB 不可用降级；原 5 条断言与总数 42/54 已获同意，复审后按必须项加 F 时序回归，最终 43/55。）**

---

## W7e 导出带图项目包（客户端 ZIP store，零依赖）

**目标**：在项目工具栏加「导出带图项目包」：点一下把当前项目 JSON、manifest 和当前已绑定可用图片的原始字节装进一个 `.zip` 下载，供离线备份/带图转移。**只做导出**；解包导入另开 W7f，不下载远程 src（仍要先向用户确认版权/隐私口径），不 deflate 压缩、不引依赖、不服务端打包、不目录选择器。这是素材随行的第二小单。

**基线（2026-12-17 晚，HEAD `d6ed107`，main=origin/main，工作树干净）**：`npm test` **45/45**、`check:ui` **43/43**、`--import` **55/55**、`--export` **22/22**。环境同前：`mcp__python__run_code` subprocess + `TEMP/TMP/TMPDIR=D:\DSworkspace\.tmp-tests`；`--export` 全跑约 4 分钟日志轮询。用户说「继续」后 M4 已于 2026-12-17 晚定向 W7e（回信原文见会话）。

**M4 已定口径（必须遵守）**：
- 编号 **W7e**，只做 `.zip` 导出；**W7f 导入包**另开；**远程拉取需先向用户确认**，不在本单。
- **客户端生成 .zip，零新依赖，ZIP store（method 0）**；不采用 `showDirectoryPicker`。包内**每一个条目名只用 ASCII**（不要靠 UTF-8 flag bit 11）；外层下载文件名可中文 `骰幕素材包-<净化标题>.zip`。
- 布局固定：
  ```
  dice-reel-bundle/
    project.json
    manifest.json
    assets/<assetId>-<safeKey>.<ext>
  ```
  `project.json` 必须与「保存项目」下载的 JSON **逐字一致**（复用同一个 `JSON.stringify(state.project, null, 2)`，无尾换行也可，只要逐字）；它不得含 `imageData`、绑定字段、缓存元数据。manifest 也不能塞原始 HTML/localStorage/IndexedDB 结构/服务端数据。**必须在导出函数入口第一行同步捕获** `const projectJson = JSON.stringify(state.project, null, 2)`（以及 plan 所需的 project schema/title、assets/missing 映射快照）；后续异步分块读图/CRC 全程只使用这个字符串与已捕获的快照，不再读 `state.project`，避免用户异步期间编辑导致包内 JSON 与 manifest 的 src/size 不一致。
- 图片写 `binding.file`（File/Blob）的**原始字节**，不转 base64；不写回项目 JSON。只取当前 `state.imageBindings` 里**非 broken、有 file** 的绑定（W7d 恢复出来的 binding 也带 file，不必重读 IndexedDB）。
- **缺图/坏图允许导出 + 警告，不拦**：`manifest.missing` 按项目图片首次出现顺序列 `{id,key,reason}`，reason 只能取「未绑定」「解码失败」「无本地文件」；同 assetId 的重复节点只列一次。toast 要含 `有 N 张图片未能随包`（N>0）。全绑定时正常成功 toast。没有图片的项目也应能导出（assets/missing 空）。
- manifest 至少：
  ```json
  {
    "format": "dice-reel.bundle/1",
    "createdAt": "ISO 时间字符串",
    "project": { "schema": "...", "title": "..." },
    "assets": [
      { "id": "001", "key": "...", "path": "dice-reel-bundle/assets/001-...png",
        "originalName": "...", "type": "image/png", "size": 123, "src": "..." }
    ],
    "missing": [ { "id": "002", "key": "...", "reason": "未绑定" } ]
  }
  ```
  `key = imageMatchKey(asset?.src)`（可为 null；不要拿 assetId 当 key）；`path` 为 ZIP 完整条目名（与 namelist 完全一致），其余字段按实际。assets 只列真的入包的图，顺序按项目图片首次出现。manifest 本身 UTF-8 JSON。**给 W7f 的契约**：未来导入必须校验 manifest.path 与实际 zip 条目名**逐字相等**且通过安全校验（不含 `..`、不以 `/` 开头、无盘符、无反斜杠），不得直接拿 manifest 的 path 拼文件路径；W7e 本单不实现导入。
- **安全文件名（必须项 1）**：`imageMatchKey` 可返回危险 key（如 `https://x/a/%2e%2e%2f%2e%2e%2fetc%2fpasswd.png` → `../../etc/passwd`）。必须做 `safeBundleKey`：仅保留 ASCII `[a-z0-9._-]`，其它（含 `/`、`\`、`:`、空格、非 ASCII、空）→ `_`；连续 `_` 合法化成单 `_`，连续 `..` 也要消除（`..`→`_` 或删，绝不能在最终 entry path 出现 `..` 路径段）；去掉首尾 `._-`；空 key → `image`；上限 **64** 字符，超长截断成前 55 + `-` + **8 位哈希**（可用 FNV-1a 32 位 hex 对原 key，防同前缀碰撞）。path 前缀 `<assetId>-` 保证不同 asset 同名不冲突；assetId 用 schema 的 000–999；若理论上仍撞最终 path 要报错/加序号兜底，绝不生成重复 ZIP 条目。**扩展名 fallback 链明确按顺序 `file.type` → 原文件名扩展名 → `.bin`**（白名单如 png/jpg/jpeg/webp/gif/bmp/svg/avif/ico/tif/tiff，白名单外一律 `.bin`，不能因未知扩展就跳过该图；从 IndexedDB 恢复的 binding `file.type` 可能为空，要回退原名/record.type，别把正常图错标 `.bin`），最终小写 ASCII。文件名字符串不得含路径分隔/控制字/中文。**必须测**：`../`、`%2e%2e%2f`、超长、空 key、非 ASCII、两个 asset 净化后同 key 仍路径唯一、无 file.type 时原名推断、扩展名非法回退 `.bin`。
- **保留 W7a 可匹配性（必须项 7）**：对本来就能被 W7a 匹配的安全 key（只含 `[a-z0-9._-]`、无 `..`、长度不超 64，真实样本 key 是 36–40 位），`safeBundleKey(key)` 必须原样保留它，所以 `001-<key>.png` 解压后放同一文件夹，W7a「选择图片文件夹」的 `includes(key)` 仍自动命中；`manifest.key` 始终是原精确 key（危险/超长 key 只安全化文件名、不保证 W7a 自动匹配，不能改 W7a 口径/不能为可匹配破坏安全）。这个边界写进 DATA-CONTRACT 和测试。
- **体积/内存**：客户端 store ZIP 无压缩。**总入包图片文件 size 上限 400 MB**（建议 `400*1024*1024`；没图片也能导出）；超限在构建前拒绝，toast 可读（含 `400 MB` 和未生成），不改变状态。计算 CRC 要对 `file.slice(offset,end)` **分块**顺序读（如 1 MiB 一块）后释放，不可一次 `await file.arrayBuffer()` 全量读图；构 Blob 时用 `new Blob(parts)` 拼原 File/Blob 引用，不把全部图片拷进 JS 内存；ZIP 无 Zip64 需求（<=400MB）。读文件/构造 Blob/下载抛错都 catch → 可读 toast；不用假装可检测浏览器拦截（抛错路径提醒即可）。
- **入口/交互**：`src/web/index.html` 的顶部 `.top-actions` 中，与 `#saveButton` 并排加 `<button ... id="saveBundleButton">导出带图项目包</button>`，不要放导出视频弹窗；与「保存项目」并存且不改后者行为。按钮点击时 `download = "骰幕素材包-<净化标题>.zip"`（标题净化与保存 JSON 一致）、blob type `application/zip`、anchor 下载后移除并 revoke（可像现有保存一样 1500ms）。建议按钮有 busy 锁防连点，完成后恢复。**导出包全程只读：不写 localStorage、不写 IndexedDB、不改 `state.project` / `state.imageBindings` / imageElements、不发网络请求、不上传**（注意不要调 `saveLocalNow`；「保存项目」才写）。W7e 导出只读当前内存绑定，不把状态改成已保存/不载入 W7f，所以 W7d A~F 依赖的 IDB 记录数/绑定数不受影响。
- **ZIP 正确性**：零依赖手写 standard ZIP store（local file header / central directory / EOCD，method=0，CRC32 IEEE 多项式已知值 `"123456789"→0xCBF43926`、空输入 0），条目全 ASCII 用通用 flag 0 即可（不要设 bit11）；ZIP 应有正确 CRC、压缩/未压缩 size 相等、文件名、offset。`crc32` 应能连续 feed 分块；测试用自写解析/往返验证条目名、字节、CRC/大小。

**允许改动**：`src/web/app.js`、`src/web/index.html`、必要时 `src/web/styles.css`、新增纯模块（建议 `src/core/zip-store.js` 与 `src/core/project-bundle.js`，或等价命名）、新增单测（`tests/zip-store.test.mjs`、`tests/project-bundle.test.mjs` 或合并）、`scripts/check-ui.mjs`、`docs/DATA-CONTRACT.md`。不新增依赖/包、不碰 renderer/server/导出视频/缓存写入、不修 W7f/远程。README/HANDOFF/ROADMAP/WORK-ORDERS 后补由规划方做。

**验收**
1. **单测（新增 5 条，目标 `npm test` 50/50）**：建议 5 条正好为：① CRC32 已知向量 + 连续分块与一次算相等；② `buildStoredZip` 用 2–3 个 ASCII 条目（含二进制、空文件）→ 解包往返，条目名/原始字节/CRC/大小/method=0 都对，且拒绝非 ASCII/绝对路径/`..`/重名条目；③ `safeBundleKey` 普通、`../`、`%2e%2e%2f`、危险字符/非ASCII/空 key 的净化 + 无路径穿越 + 无 `..`；④ 超长 64 截断+8位hash（两个长 key 不同）、两个 asset 前缀唯一、扩展名白名单/未知 `.bin`、普通 key 原样保留并可用于 `matchImageNames` 自动匹配；⑤ manifest/plan：混合“有效绑定 / 未绑定 / 解码失败 / 无本地文件 / 重复 assetId”只列一次、顺序、字段、project 快照未被 mutate、总大小超 400MB 被拒（纯函数测）。若测试数分组不同，最终总增 4–5 条、总 49–50 也可，但四项覆盖必须全。**不新增依赖**。
2. **check-ui（新增恰好 2 条 → `check:ui` 45、`--import` 57，`--export` 22 不变）**（都在 `if (!withExport)` 内）：
   - **缺图**：在 W7c 重拆断言后、`bindingFolder` 文件夹绑定前（此时 bindingHtml 已导入/重拆、2 张图 0/2 未绑定），点 `#saveBundleButton` 捕获 `download`；拿真实下载字节解 ZIP，断言条目有 `dice-reel-bundle/project.json`、`dice-reel-bundle/manifest.json`、无 `assets/*`；manifest.format=`dice-reel.bundle/1`, assets=[], missing 2 条 {id 001/002, reason「未绑定」, 正确 key}；toast 含 `有 2 张图片未能随包`；下载文件名 `骰幕素材包-图片绑定自检.zip`；localStorage 与点击前相等且无 data:image；页面 `errors.length` 不增。
   - **成功带图**：在 W7d A 断言之后、B 反序 HTML 前（此时 reload 后 2/2 来自上次缓存，001=重新绑定.png、002=手动选图.png，均 SELF_MADE_PNG）。先点 `#saveButton` 捕获 JSON 下载字节 `jsonBytes`（作为逐字基准），再点 `#saveBundleButton` 捕获 zip；解包断言 entries 恰含 `dice-reel-bundle/project.json`、`dice-reel-bundle/manifest.json`、`dice-reel-bundle/assets/001-url-pic-abc123def456.png`、`dice-reel-bundle/assets/002-55aa66bb-cc77-48dd-99ee-0011223344ff.png`（均全 ASCII）；`project.json` 的 UTF-8 bytes `Buffer.equals(jsonBytes)` 且无 `imageData`/绑定/缓存字段；两张 assets 字节 `Buffer.equals(SELF_MADE_PNG)`；manifest assets 2 条（id/key/path/originalName/type/size/src）missing0；两个 path 与 namelist 一致；localStorage/UI（`#imageBindCount` 2/2、原图、缩略图）导出前后未变，state 无变化可由 localStorage/hashCanvas 比；toast 含成功。**不要改动 W7d A/B/C/D/E/F 的既有断言与计数**。 （`--export` 不跑此块，保持22。）
3. **四档实跑**：node --check 全部新/改 js；`npm test` **50/50**（如分组 49 则报实数，至少新增≥4 覆全）；`check:ui` **45/45**；`--import` **57/57**；`--export` **22/22**（完整跑完并清理）；页面 console/pageerror 0；git status 只允许文件；exports/jobs/preview 无新残留。
4. **独立第三方 ZIP 验证（规划方/执行方都必须做一次）**：把一次真实 UI 下载的包另存 `.tmp-tests/w7e-sample.zip`，用系统 Python `zipfile.ZipFile(path).testzip() is None`、`namelist()` 全 ASCII、逐条 `read()` 与源字节/JSON 基准比对（不用只信自写解析）。在回报/验收记录写结果与所用 zip 路径；`.tmp-tests` 不入库。W7a 自动匹配做一次真实解压文件夹探针：解压到临时文件夹→本地应用选择文件夹/或用 `matchImageNames`→2/2 能按 key 匹配；若执行端不便操作，至少单测/纯函数覆盖 + 说明。
5. **DATA-CONTRACT**：§7 新段写 W7e bundle format/layout/manifest/safeKey/400MB/chunk CRC/store/缺图不拦/全 ASCII/W7a 普通 key 可匹配边界；明确 W7e 仅导出、不读远程、不改项目 JSON/缓存/W7b imageData；W7f 导入与远程拉取未做。

**完成定义**：项目工具栏可下载真实可用 `.zip`：`project.json` 与保存 JSON 逐字同，manifest 映射+missing 正确，图片是原始字节且路径安全可解压；普通安全 key 解压后 W7a 能匹配；缺图仍出包并 toast；400MB 上限、分块 CRC、零依赖 store ZIP 正确；不写 localStorage/不改 state/不发网络；单测至少新增 4–5（覆盖 CRC/ZIP 往返/文件名安全/缺失 manifest），UI 新增 2（45/57），全四档通过；Python zipfile 交叉校验记录在案。**不做 W7f 导入、不远程拉取、不 deflate、不服务端、不目录选择器。**

**实施结果与审阅记录（2026-12-17 晚）**
- 执行方 `w7e-executor`（deepseek-flash）实现：新增 `src/core/zip-store.js`（291 行：增量 CRC32、`buildStoredZipParts/Blob`、自写 `parseStoredZip`、ASCII/路径校验）、`src/core/project-bundle.js`（158 行：safeBundleKey/FNV-1a、extension 回退、bundleDownloadName、createBundlePlan/createBundleManifest）、`tests/zip-store.test.mjs`（2 条）、`tests/project-bundle.test.mjs`（3 条）；`src/web/app.js` +84（`downloadProjectBundle` + 按钮监听）、`src/web/index.html` +1（`#saveBundleButton` 紧邻 `#saveButton`）、`scripts/check-ui.mjs` +156（W7e A/B 两条 + 可选 `W7E_SAMPLE_DIR` 留样）、`docs/DATA-CONTRACT.md` §7 W7e 契约。未改 styles，无新依赖。
- 关键实现：`downloadProjectBundle()` 入口同步取 `projectJson`、plan、createdAt 后只读快照；1 MiB `file.slice().arrayBuffer()` 分块 feed CRC；Blob parts 直接引用原 File；`#saveButton` 原样保留；全程不调 `saveLocalNow`、不写 localStorage/IndexedDB、不改 project/bindings/elements、不发网络（只 `state.bundleBusy` + 按钮 disabled/aria-busy）。manifest 完整 path、missing 原因、创建时间、project schema/title；缺图 toast、全成功 toast、超限/读失败 catch。
- 规划方独立验收（未提交工作树）：node --check 6 文件 0；`npm test` **50/50**（+5：CRC 已知/分块、ZIP store 往返/坏名/重名/CRC 损坏、safeKey 危险/编码/空、超长 hash/两 asset 唯一/扩展回退/W7a match、manifest 混合 missing/去重/400MiB+1 拒）；`check:ui` **45/45**（+2）；`--import` **57/57**；`--export` **22/22**（完整走完，日志 `.tmp-tests/w7e-review-export.log`）；页面 errors 0；exports/jobs 0、preview 13 tracked 不变。带 `W7E_SAMPLE_DIR` 新生成真实下载 zip 后 Python `zipfile` 独立校验：3737 B、sha256 `e1c402c4…`、`testzip() is None`、namelist 4 全 ASCII、project.json bytes==保存 JSON（1997 B sha256 `e42cad89…`）、两张 assets 各 69 B 等于 SELF_MADE_PNG、无 imageData/data:image/blob；解压到 `.tmp-tests/w7e-planner-extracted` 后 `matchImageNames` matched2/ambiguous0/unmatched0；子代理另做真 UI 解压文件夹绑定 2/2 探针。
- **M4 复审：通过，无必须项。** 独立核了 CRC/safeKey 边界/非法条目名 8 拒/Python zipfile 5 条边界包/扩展 fallback/zip-store 字段偏移/plan 只读/入口快照/分块与只读状态。非阻塞（已记 HANDOFF）：W7f 导入外部 zip 必须对 parseStoredZip 出的每个 name 补 `validateZipEntryName`；`projectJson` 在 busy 判断前会多序列化一次无害；`createBundlePlan` 拒绝非 000–999 assetId，空 assetId 的畸形 image 节点被静默跳过（不入包/missing，边界补入 DATA-CONTRACT）；400MiB 只按 file.size 未计每条约 100B ZIP 开销；svg 白名单维持。

---

## W7f 导入带图项目包（读取侧校验，复用现有 loadProject / bindImageFile）

**目标**：工具栏新增「打开带图项目包」：选本地 `.zip` → 校验 → 打开发包内项目，并把包内图片用现有 W7d/W7b 绑定/解码/落库路径接回来。**做完后素材随行用户闭环：导出带图包 → 换电脑/清缓存 → 导入包 → 图片恢复并重新落库。** 本单只读用户本地选的 zip，不涉及远程拉取（无需向用户确认）；不做远程拉取/后续扩展。

**基线（2026-12-17 晚，HEAD `a903f74`，main=origin/main，工作树干净）**：`npm test` **50/50**、`check:ui` **45/45**、`--import` **57/57**、`--export` **22/22**。环境同前：`mcp__python__run_code` subprocess + `TEMP/TMP/TMPDIR=D:\DSworkspace\.tmp-tests`；`--export` 全跑约 4 分钟。

**M4 定向（2026-12-17 晚回信，必须遵守）**：

### 两阶段事务（核心）
1. 读 zip（先文件大小检查）→ 2. `parseStoredZip` → 3. 逐 name `validateZipEntryName` → 4. 校验 manifest/project/映射 → **5. 全部通过才 `askDiscardEdits("打开项目")`** → 6. `loadProject(project)`（复用 R2a validate/normalize/deriveTimeline/提交回滚）→ 7. 逐个 `bindImageFile(id,file)` → 8. 汇总 toast。
- **第 1–4 步全程不碰 state**（不改项目/绑定/blob URL/缓存/画面/localStorage）；任何硬错直接 toast 返回，不得弹 confirm。
- 第 6 步失败由现有 R2a `loadProject` 回滚兜住。
- 第 7 步**不做第二套事务/不回滚项目**：单独图 decode 失败只退化为 R2b `broken`（项目已打开、图片未绑定/无法显示），与 W7e 缺图不拦一致。

### 入口与交互
- 新增独立按钮 `#openBundleButton`「打开带图项目包」+ hidden `<input id="bundleInput" type="file" accept=".zip,application/zip">`；**不动** `#openButton`/`#projectInput`/`#fileInput`。按钮放 `.top-actions`，与「打开项目」相邻或合适位置；不要塞进导出视频弹窗。
- 文件 `change` → `handleBundleFile(file)`：取后清空 input.value 以便重选同文件；busy 锁防连点（建议独立 `state.bundleImportBusy` 或安全复用 W7e 模式；导出/导入不能并发互踩），按钮禁用+aria-busy，finally 恢复；所有异常 catch 成可读 toast（不 pageerror）。
- `askDiscardEdits` 用与 `handleProjectFile` 相同文案（`askDiscardEdits("打开项目")`），**必须排在第 1–4 步全部通过之后**、loadProject 之前；用户取消则当前 state 完全不动。
- 选文件取消/空文件/非 zip/解析错都只 toast、不影响当前项目。**不改变**「打开项目」JSON 入口与「导出带图项目包」/「保存项目」行为。

### 硬错（拒绝整包，当前项目/绑定/blob URL/缓存/画面/localStorage 全不变）
- zip 文件 `file.size > 512 MB`（在 `arrayBuffer()` 前按 file.size 拦）或 ZIP 条目数 `> 2000`（防 zip bomb/海量小条目；可在 parse 前从 EOCD 预读或紧接 parse 后，但任何状态下不得开始绑定/加载）。
- `parseStoredZip` 抛错：非 store/method!=0、加密 flag、CRC 不符、local 与 central 不一致、截断、重复条目等（现有解析器错误沿用）；**任何条目名都必须过 `validateZipEntryName`**（非 ASCII、`/` 开头、盘符、反斜杠、空段、`.`/`..`、Windows 非法字符一律拒）——这是 W7e 留下的读取侧缺口，必须补上。
- 条目名重复（parse/校验都要拦）；缺 `dice-reel-bundle/project.json` 或 `dice-reel-bundle/manifest.json`；**`project.json` 条目解压字节 > 64 MiB 或 `manifest.json` 条目 > 4 MiB 直接拒**（JSON.parse 前按字节长度；合法 `data:` 内联 src 可能让项目 JSON 有几十 MB，留足余量，不能因 `data:image/` 文本误拒）。
- manifest 非合法 JSON 或结构非法（须对象；`assets`、`missing` 须数组；必填字段类型合理；不合法直接拒）；`format !== "dice-reel.bundle/1"`。
- `manifest.assets[].path` 与实际条目名**不逐字相等**、或不在 `dice-reel-bundle/assets/` 下、或指向不存在的条目；**不得用 path 拼文件系统路径**（全程内存，不解压到磁盘）。
- `manifest.assets[].id` 非 `000–999` 或重复；`manifest.assets[].size` 与解压字节长度不符。
- `manifest.assets[].key !== imageMatchKey(project.assets[id].src)`（src 必须取自**包内 project.json** 对应 asset，不信 manifest 自称）。
- 包内 `project.json` JSON.parse 失败、非对象、`validateProject(project).ok === false`（硬错部分），或 `manifest.project.schema !== project.schema`。
- **递归扫描 project 对象，存在键名严格等于 `imageData` 的属性（任意层级）即硬拒**（W7b 的临时导出字段只在顶层；项目 schema 没有该键，任何层出现都属伪造/串味；JSON.parse 产物无环，字符串值直接跳过）。**不得因出现 `data:image/` 字符串而拒**：`assets[].src` 为 data URL 或 `source.text`/`nodes[].raw` 出现该文本是 W7a/原文的合法内容，必须放行（M4 2026-12-17 裁决；只拒名为 `imageData` 的键）。
- 以上任一失败：toast 可读（建议说明是「带图项目包无法导入：…」），**不调用 askDiscardEdits/loadProject/bindImageFile/IDB 写入**，不改 localStorage；页面无 pageerror。旧 R2a 回滚、W7d 缓存等全部保持。

### 警告（可导入；toast/汇总与 manifest 保留）
- 多余条目（不属 `project.json`、`manifest.json`、`manifest.assets[].path`）：只记录、不绑定、不落盘/不写 IDB；不能因它报错。
- `manifest.missing` 与包内容/项目不吻合：声明缺图但其实 assets 有同 id / 声明有但找不到或项目 image 节点不在 assets∪missing / 重复矛盾等，警告不拦。
- `manifest.assets[].id` 在 `project.json` 没有对应 image 节点（不绑定/忽略该文件），警告。
- `manifest.project.title` 与 project.json.title 不一致（警告，用 project.json 的实际 title）。
- `project.json` 的 R2a 软警告原样透出（汇总 toast 可合并）。
- 包内图片字节**损坏（decode 失败）不拒整包**：loadProject 成功后 bindImageFile 会走 R2b `broken`（UI 显示无法显示、拦视频导出、可重选）；旧缓存同 key 不删，decode 失败不 put。缺图不拒整包。
- 若 `file.size > 200 MiB` 可额外 toast「包较大，导入可能需要几秒」提示（非必须断言）。

### 合法包 → 绑定/缓存（复用，不新增 source）
- `const bytes = new Uint8Array(await file.arrayBuffer())` 后 parse（512MB 上限先拦）；每个 included asset `new File([bytes], manifest.assets[i].originalName, { type: manifest.assets[i].type || "" })`，先确认字节长度==manifest.size（已硬校验），`id` 对应 project image 节点。
- 对每个有效 id 调现有 `bindImageFile(id,file)` → 自动 `loadBindingImage` decode 成功→`persistBindingImage` 写入 IndexedDB；不需要新写缓存代码。若 bindImageFile 当前不返回 promise，可让它 return `loadBindingImage` 的 promise 以便导入等待 decode（其它调用忽略返回值即可）。
- 超单图 20 MB / 单项目 300 MB / IndexedDB 配额失败：沿用 W7d 标 `cacheNote="not-persisted"` + 既有 toast，**不拒整包**，当前会话仍可用；刷新可能丢的行为不变。
- 旧缓存同 key：decode 成功后 put 覆盖（导入胜出）；decode 失败不 put、旧记录保留（刷新可能回到旧图）；last-success 语义与 W7d 相同。**导入的 binding 仍 `source:"session"`**，本次会话显示「本次选择」，落库后刷新「来自上次缓存」。不改 W7d 文案/新增来源。
- loadProject 成功后旧 URL revoke 沿用现有实现（成功路径 setTimeout0）；在 `loadProject` 成功后先做的自动缓存恢复可能给包内 id 带来旧 binding，调用 bindImageFile 覆盖时按现有 URL 回收/identity 守护，不得出现已被撤 URL 的 `<img>` console error。若先挂载自动恢复会影响导入，可让 loadProject 接受可选参数（不破坏其它调用与 R2a 回滚），但不要另写 loadProject 或改变旧行为。
- **缺失 vs 本机缓存 + 汇总 toast（M4 提醒：按 plan 即时算，不等 decode、不改 bindImageFile 返回值）**：loadProject 会按 key 从本机 IndexedDB 恢复旧绑定；manifest.missing 的图若有本机缓存恢复要如实计入恢复数而非仍缺。成功路径 toast 要能区分三类（允许文案微调，但须有这些数字语义）：
   - **随包导入 N 张**：`N = manifest.assets.length`（包内声明的随包图片条数；逐项 `bindImageFile` 立即建 binding，decode 失败由 R2b「这张图片无法显示，请换一张」toast 单独提示，不在汇总里等它）。
   - **从本机缓存恢复 M 张**：**逐项 `bindImageFile` 循环结束后**，`state.imageBindings` 中 `source === "cache"` 的条数；只算最终仍来自本机缓存、未被包内覆盖的（manifest.missing 的 id 若有旧缓存会体现在这里；同 key 缓存与包内都有时被覆盖为 session 不计 M）。**（M4 复审必须项修订：计划原写“loadProject 之后、bind 之前”会与 N 重复计数，已改到 bind 之后；同 key 旧缓存再导入应 M=0，并已加 UI 回归。）**
   - **仍缺 K 张**：逐项 `bindImageFile` 之后，`state.project.nodes` 的 image 节点中仍没有 `state.imageBindings.get(assetId)` 的数量（含 manifest.missing 且无本机恢复；不含已建 binding 但随后 decode 失败的 broken，那种由 R2b 单独 toast）。
   - 例：W7e 缺图包在清空本地缓存后导入 → N=0、M=0、K=2；成功 2 图包在清空缓存后导入 → N=2、M=0、K=0；同 key 旧缓存已有 2 张时再导入成功 2 图包 → N=2、M=0、K=0（覆盖后全是 session）；无图片项目三类皆 0 不报错。对 W7e 自家规范包，N（随包）+M（最终仍本机缓存）+K（仍缺）= 项目图片节点数，语义自洽。

**允许改动**：`src/web/app.js`、`src/web/index.html`、必要时 `src/web/styles.css`、`src/core/zip-store.js`（读取辅助/让 parse 端校验 name）、`src/core/project-bundle.js`（建议加 `validateBundle`/`planBundleImport` 纯函数）、新增测试（如 `tests/import-bundle.test.mjs`）、`scripts/check-ui.mjs`、`docs/DATA-CONTRACT.md`。不新增依赖、不碰 server/renderer/视频导出/远程拉取/W7e 导出行为。

**验收**
1. **单测（新增约 10 条，目标 `npm test` 60/60；M4 范围 +8~10、58–60 均可，覆盖必须全）**：
   - 恶意/非法 zip：路径穿越条目名、非 ASCII、绝对路径、盘符、反斜杠、空段/`.`/`..`、重复条目（会需要测试本地写 raw zip 构造辅助，绕过 `buildStoredZip` 的写侧拒绝）；deflate/加密/CRC 损坏/截断；条目数 >2000、文件 size >512MB 纯函数限额。
   - `validateBundle`（建议命名）纯函数：缺 project/manifest、format 错、path≠实际条目名/越出 assets 目录/指向不存在条目、id 非法或重复、size 不符、key 与 project.assets[id].src 不匹配、project schema 与 manifest 不一致、`validateProject` 硬错、**递归键名 `imageData` 拒绝（顶层 + 嵌套 `project.meta.imageData` 各测）**、project.json >64MiB / manifest.json >4MiB 拒；**字符串 `data:image/` 不拒**；extra 条目只警告不计映射；missing 不吻合/title不一样/id无 image 节点等只警告；多余条目不读入绑定。
   - **合法往返**：用 W7e `buildStoredZipParts`/真实夹具 createBundle 的包 → 校验通过 + 映射（id/path/bytes/File originalName/type/size）正确；缺图包通过且 missing映射；`File` 字节与包内一致。
   - **data URL src 正向回归**：构造 `assets[].src = "data:image/png;base64,..."` 的合法项目 → 用 W7e 导出辅助成包 → W7f 校验必须**通过**；该 asset `manifest.key === null`、`safeBundleKey(null) === "image"`、其 path 为 `dice-reel-bundle/assets/<id>-image.<ext>`；两个 key null 的 asset 靠 assetId 前缀区分；`data:image/` 出现在 src/source 合法，不得再被嗅探拒绝。此条防止以后有人把 data:image 检查加回。
   - W7a/W7e 回归：现有 `buildStoredZip` 自己拒坏名；新 `parseStoredZip`/校验不能放宽，合法 W7e 包仍通过；原50条不变。
2. **check-ui 新增恰好 3 条 → `check:ui` 48、`--import` 60、`--export` 22 不变**（都在 `if (!withExport)` 内；插入点固定在 **W7d F 断言之后、W7d 块 `}` 之前**，此时 0/2、IDB 0；可复用该块里已捕获的 `w7eBundleBytes`（W7e B 成功包）和 `missingBundleBytes`（W7e A 缺图包），它们在同一块作用域）：
   - **W7f A 成功导入并落库**：`#bundleInput.setInputFiles({name:"骰幕素材包-图片绑定自检.zip",mimeType:"application/zip",buffer:w7eBundleBytes})`（从 W7d F 后空缓存 0/2 起）→ 等 `#imageBindCount`「已绑定 2 / 2」、两行含原文件名+「本次选择」、toast 汇总含随包导入 2/本地恢复0/仍缺0、无pageerror；localStorage/项目标题/JSON 对应 w7e 包 project；IDB 2 条（名称重新绑定.png/手动选图.png）。随后 `page.reload({waitUntil:"networkidle"})` → 2/2、两行「来自上次缓存」、IDB2、缩略图2。**一个 `ok` 包含前后**。
   - **W7f B 坏包不动现状**：A reload 后 2/2、IDB2、url/画布/localStorage 先快照。构造/送入至少5类坏包：① 路径穿越条目名（须真到 validation/parse 拒绝，不是只造普通坏zip）；② 缺 manifest；③ manifest.assets.path 与条目名不符；④ project.json 顶层伪造 `imageData`；⑤ 嵌套 `project.meta.imageData`（验证递归扫描；**不要再用 `data:image/` 当坏包**）；逐次 `#bundleInput.setInputFiles`，等对应可读 toast，每次断言当前项目标题/`#imageBindCount`2/2/行文本/缩略图 blob src/画布 hash/IDB记录/localStorage 与快照完全相等、errors.length 不增、无 download。**最好在其中一个前做一次 UI dirty 编辑并统计 dialog 未弹出**（证明硬错早于 askDiscardEdits；全局 page.on dialog 自动接受，需另统计），之后可 reload/undo 还原继续。构造恶意名可写本地 raw-zip 辅助，不得改生产 `buildStoredZip` 放松安全。
   - **W7f C 缺图包可开+可再导出**：B 后（若 dirty 先恢复）点 `#imageCacheClearButton` confirm 清到 IDB0/0/2；送 `missingBundleBytes`（W7e A 缺图包）→ `#imageBindCount`0/2、项目打开（title 图片绑定自检）、两行未绑定、toast 汇总随包0/本地恢复0/仍缺2；再点 `#saveBundleButton` 捕获 download 并 parse，`manifest.assets.length===0`、`missing.length===2`。最后仍0/2、IDB0，让后面既有占位测试不受影响；**不得改 W7d A–F/W7e A-B 既有断言或计数**。
3. **四档实跑**：`node --check` 新/改 js 0；`npm test` **60/60**（若实际分组8–9也须报真数并覆盖全）；`check:ui` **48/48**；`--import` **60/60**；`--export` **22/22**（完整跑完并清临时输出）；console/pageerror 0；git status 仅允许文件。**`--export` 不跑 `!withExport` 的 W7f A-C，保持22。**
4. **独立外部 ZIP 交叉验证（不进 npm test，但必须做）**：用系统 Python `zipfile` 生成/修改 `.tmp-tests/w7f-*.zip` 真外包装再喂 `#bundleInput`（或同一 validation 入口）：至少 deflate 包、加密 flag 包、含 `../` 条目名包、CRC 损坏包；确认全部可读拒绝、当前状态不变。再用 W7e 真实导出 `w7e-sample.zip` 作合法外部包导入成功；`.tmp-tests` 不入库。记录路径与结果。
5. **DATA-CONTRACT**：§7 新 W7f 段写入口/上限(512MB,2000)/硬错与警告/读取侧逐名 validate/两阶段事务/只读校验/复用 loadProject+bindImageFile/无新 source/decode broken/缺图+本机缓存恢复计数/不联网/安全边界；明确现在没做远程拉取。README/HANDOFF/ROADMAP/WORK-ORDERS 由规划方收尾同步。

**完成定义**：用户可在工具栏选 W7e 导出的 `.zip`，校验后打开项目、2/2 图片恢复为本次选择，刷新来自 IndexedDB；坏包（路径穿越/缺 manifest/path不符/imageData）硬拒且旧项目、绑定、缓存、画面、localStorage 全不变；缺图包可打开且 toast/可再导出；纯单测覆盖读取侧安全+manifest映射+合法往返；UI +3 →48/60/22；四档通过；Python 外部包拒绝验证记录在案；不新增依赖，不做远程拉取、解压到磁盘、deflate/加密包支持或格式迁移。**（W7f 完成后素材随行导出→换机→导入→落库闭环；不包含“只存 HTML 自动下载远程图”。）**
**实施结果与审阅记录（2026-12-17 晚）**
- 执行方 `w7f-executor` 实现：`src/core/project-bundle.js` +262（validateBundle/validateBundleArchive/assertBundleArchiveSize：512MiB、2000条、project.json>64MiB、manifest>4MiB、逐条path/id/size/key/schema/validateProject、递归imageData拒、data:image放行、warnings/extras/imports/counts）；`src/core/zip-store.js` +5（parseStoredZip 每条 validateZipEntryName + seenNames 重名拒）；`src/web/app.js` +94/−5（handleBundleFile、bundleImportBusy 互斥、deferImageDecode、deferredRevokes）；`src/web/index.html` +2（#openBundleButton、#bundleInput）；`scripts/check-ui.mjs` +275/−1；`docs/DATA-CONTRACT.md` +3/−2；新 `tests/import-bundle.test.mjs` 463行10条。无新依赖。
- 实现口径：独立入口；`assertBundleArchiveSize(file.size)` 在 arrayBuffer 前→读字节→`validateBundleArchive`（parse 逐名+validateBundle 全量抛错）→全部通过才 `askDiscardEdits("打开项目")`→`loadProject(project,{deferImageDecode:true})`→逐项 `bindImageFile(id,new File(...),deferredRevokes)`→未覆盖的缓存恢复 binding 再 decode→render/回收→按 plan 即时报 N/M/K 汇总 toast。硬错不碰 state/DOM/cache；`loadProject` R2a 回滚沿用；decode失败只 R2b broken不回滚。不改 JSON 入口/保存/导出视频；无远程、无磁盘解压。
- `src/core/zip-store.js` 读取侧漏洞已补：parseStoredZip 现在先 `validateZipEntryName` 每条、seenNames 拒重名（W7e 旧单测仍过）；validateBundle 再防御一次；W7e 的旧读侧边界句已在 DATA-CONTRACT 更新。
- **M4 计划审阅修订**：你裁决 `data:image/` 字符串不得硬拒（合法 data URL src 是 W7a 产物）；硬错改为递归任意层键名 `imageData`；新增 project.json>64MiB、manifest.json>4MiB 上限；toast N/M/K 改为按 plan 即时不等 decode、不改 bindImageFile 返回值；data URL src 正向回测加入。计划提交 `ddae93f`。
- **M4 最终复审：1 条必须项（已修）**：M 原按计划误放 `loadProject` 后、bind 前，同 key 旧缓存+包内图时会 N=2/M=2 重复计。现 M 改到 **逐项 bindImageFile 循环之后** 数最终仍 source==="cache" 的数量；同 key 已覆盖为 session→M=0。`scripts/check-ui.mjs` W7f A 内加了同 key 旧缓存再导入回归（toast 必须含「随包导入2/本机缓存恢复0/仍缺0」、行变本次选择），条数仍+3；DATA-CONTRACT §7 已把 M 口径改对；DATA-CONTRACT 旧 parseStoredZip 边界句同步更新。此必须项是计划口径缺陷（执行方原严格照工单），M4 已说明。
- **规划方独立验收（M 修正后最终工作树）**：node --check 5 js 0；`npm test` **60/60**（+10）；`check:ui` **48/48**（+3，含新同key回归）；`--import` **60/60**（+3）；`--export` **22/22**（完整跑完，日志 `.tmp-tests/w7f-review-export2.log`，约3分50秒）；页面 console/pageerror 0；exports/jobs0、preview13 tracked不变；git status 仅允许 7 文件。子代理外部 Python zipfile 探针日志 `.tmp-tests/w7f-external-probe.log`：deflate/加密flag/路径穿越/CRC坏4包真 #bundleInput 拒绝、状态全不变/errors0；真实 `w7e-sample.zip` 合法外部导入2/2本次选择→reload来自缓存；同key旧缓存先导旧版日志N2/M2已由规划方新增 A 回归改验 N2/M0/K0。
- M4 其它核对通过（硬错14类/数组深层imageData/合法 data URL、原文出现 data:image 等均按口径；test60自跑；未越界）。**非阻塞（未做，记 HANDOFF）**：loadProject 成功后概率极低的异常 catch 仍说「无法导入」而未区分「项目已打开，但图片导入中断」；imageNodeIds 未校验 assetId 类型时警告可能显示 undefined（不广泛修）；decode失败包内图仍计 N 并另由 R2b 提示；N=manifest.assets.length 对 orphan asset 会计入。**未做**：远程拉取、磁盘解压、deflate/加密包支持、格式迁移、服务端。


---

## 后续工单纲要（前置完成后由规划方展开，暂不派发）

| 编号 | 目标 | 前置 | 关键取舍 |
|---|---|---|---|
| W5 | 已取消（2026-12-17，M4 同意）：作者楼层过滤在骨碌碌样本上不成立；去噪已由 W4R 吸收 | — | 不再派发；未来「楼层范围选择」按真实需求另起工单 |
| W6 | 格式区间 `source.marks[]`：加粗、斜体、颜色、居中；人工改过文案的节点标"格式已丢失" | W4 | 区间按字符偏移，落在 `source.text` 上 |
| W7a | 已完成（2026-12-17，M4 审阅通过）：图片文件夹绑定、缩略图、原文位置互跳、手动绑定兜底；仍显示 W3b 占位卡 | W3b、W4、W4R | 已按图片 ID 段子串匹配落地；绑定只存会话，不下载远程 src；结果见上 |
| W7b | 已完成（2026-12-17，M4 复审通过）：真实图片预览与导出、未绑定拦截提示、时间线文案 | W7a | 已落地，结果见上；M4 首审 label 叠图已修 |
| W7c | 已完成（2026-12-17，M4 通过）：重拆保留图片 src 元信息（R1 回归修复） | W7a、W7b | 改 app.js + check-ui.mjs；见上 |
| W8 | 链接取页（参考）：本地服务用已有 `playwright-core` 取一次页面 | W4 | 只对已核对、无需登录的站点；失败要给出可读原因和回退指引 |
| W9 | 书签脚本（参考）：在已登录页面里导出中间 JSON 再导入 | W4 | 复用 W4 的 `extractBlocks`/`linearize` |

W8/W9 原为参考方案，2026-12-17 重审定为 **R2 之后按需**，不是永久砍掉。W5 已取消；W6 派发前先用真实样本估格式占比，占比低就推后。

**2026-12-17 晚用户补充（尚未展开工单，不改当前 W8/W9 定义）**：

- **素材随行**：保存 HTML／导入要能把正文图片一并拉取并随项目保存（当前只留 `src` 引用、不下载；W7a 的「只绑定本地文件夹」是现有实现口径）。存储形态、体积上限与失败提示待设计。
- **多站点**：完整流程需支持骨碌碌、NGA、贴吧（备选）的安科文本与素材拉取；当前仅骨碌碌通过 R1 真素材验收。NGA（登录态）与贴吧都需先取真实页面样本核对 DOM／作者楼层／读者回复／图片 URL／登录要求，再拆工单；不得直接把骨碌碌规则当通用规则。

**W7a 匹配口径（已实现，见上）**：骨碌碌正文图 `src` 是 CDN URL，例 `https://image.gululu.world/old/url-pic-931e1ce0ec0a49808001ab0790ee8cf3.jpg~tplv-4e5doqvu2n-compressed:900:900:q30.webp`。basename 含 `~` 与 `:`（Windows 非法文件名字符），浏览器另存会改名，**按 src 的 basename 匹配不可行**；CDN 返回的是按模板压缩的 webp，用户另存的原图字节不同，**内容哈希去重也对不上**。W7a 已按图片 ID 段（原文件名去 `~` 与扩展名、小写）在本地文件名中做子串匹配 + 手动绑定兜底；17 张正文图 src 全唯一、全是独立图块（非 inline）。W7b 已落实会话级绑定限制：刷新/重开项目要重新绑定；导出前检查未绑定并给可读提示（禁用 `#exportStart`）。W7a 已知边界（非阻塞）：极短 key 或互为子串的 key 可能误配，真实 key 36–40 字符，概率极低。

M1 解析器规则扩展（多骰并列、嵌套补骰链、批量好感骰、识别边界）暂缓：手头只有范本第 1 页的核对记录，没有可回归的样本，先不写工单。

---

## 2026-12-17 晚 用户新决定：NGA 三入口 + 仅楼主 + 授权远程拉图（方案已提报 M4，待审定，未派发）

**状态**：2026-12-17 22:13 用户拍板：①做**链接导入**，并与**文本导入**、**文件导入**并列三种入口；②NGA **只取楼主楼层**；③**授权远程拉取正文图片**（只正文图）。用户要求先提报 M4 审。**本方案已发给新 M4 会话 `session-212a1479-8023-4f1d-b17c-12797d715285`（旧 `session-676b1282-0e8e-4bd7-bda3-ac7de96c1297` 停用；本会话 `session-6637d255-4378-4cb4-a94f-49401f67d0e3`），等回复；尚未开工。** 以下编号/拆分/顺序是提案，由 M4 定；一次只做一张。本节的用户决定与已核对事实覆盖下方旧「W8/W9 后置」「远程拉取需用户再确认」的字样。

### 真实样本与已核对事实（2026-12-17 晚只读探针；样本只在本机，不入库）

- 样本：`C:\Users\tonyc\Downloads\[安科] [同人] [MYGO][新DLC更新中！]如果说CRYCHIC和平解散的话…………[超金属嘉年华！] NGA玩家社区.html` + 同名 `_files`；290,427 字节，GBK（GB18030 可解码）。tid=39582158 第 1 页（页面显示共 1576 页），#0–#19 共 20 楼；楼主 UID 62428443 的楼层 **#0、#6、#10、#15**（4 楼），其余 16 楼读者回复。全页 **15 条** `[D100=76]` 式骰点，全在楼主楼层，现有 `parseSource` 能识别。
- 现状：`extractBlocks` 无 NGA 分支 → body 兜底：1 floor（author null）、142 blocks（1 text + 141 image）、8513 字，混入导航/UID/日期/16 条读者回复/附件页脚；141 assets=75 本地 `_files` 图标/表情 + 61 about:blank copyChk + 5 data:。喂 `parseSource` 也能出 220 节点/0 warning，但内容是噪声，**不可直接用**。
- NGA 结构：`.postbox`；作者 `a.author` 的 href 含 `uid=…`；楼层号是 `a` 文本 `#N`；正文容器 `#postcontentandsubjectN`；正文元素 `#postcontentN.postcontent.ubbcode`。**`#postcontent0` 是 `<p>`，浏览器遇到内部 `<div class="collapse_btn">` 会自动闭合**（DOM 中仅 569 字；容器去噪后约 1071 字）。要取容器并跳过 `#postsubjectN`、`.goodbad`、`.postinfob`、`.collapse_btn`、`.collapse_content`、`#postattachN`、`script/style/noscript`、`display:none` 的 copyChk img、`img.smile_ac/smile_a2` 表情。
- 图片：正文图 `src=about:blank`，真实 URL 在 **`img[data-srclazy]`**（如 `https://img.nga.cn/attachments/mon_202411/30/lsQ19w-4kwtK1xT1kS8w-8w.png`），`data-nw/data-nh` 给宽高。全页 36 张 `data-srclazy`（仅楼主楼层 35 张，另 1 张在 #5 读者回复），唯一 URL/key 31 个（有重复）；`_files` 只有 JS/CSS + 12 PNG + 6 GIF 表情/图标，36 张正文图 basename 在 `_files` **命中 0**。
- 探针模拟（不是实现）：仅楼主 + 容器去噪 + `<br>`→换行 + data-srclazy → 约 **3,948 字 / 247 行 / 145 节点**（56 narrative、39 dialogue、15 valueRoll、35 image）/ **0 warning**；35 个图片占位**全部独立成行**；正文无 `附件/UID:/开始登录/下一页/显示全部/原帖/collapse/回复/只看该作者/NGA玩家社区` 等噪声。全 20 楼模拟：4325 字/168 节点/36 image（含读者回复，不采用）。**这些是适配目标数值，实现后以实测为准。**
- 网络探针：访客直接 GET `https://bbs.nga.cn/read.php?tid=39582158&page=1` → **HTTP 403**（GBK 提示页）→ 链接导入必须走用户登录态；保存页 `js_read.js` 有「只看作者」链接 **`/read.php?tid={tid}&authorid={pAid}`**（还需真实登录探针验证）。Python 直接 GET `img.nga.cn` 的一张正文图（带/不带 Referer）→ **HTTP 567** → 远程拉图能否成功必须先用真实登录态/浏览器上下文探针，不能假设可下，更不能绕过站点限制。
- 现有 `{{img:NNN}}` 只有 **001–999**（999 张图/项目上限）。多页链接导入必须显式处理此上限（范围超限时提示缩小范围/分批，不静默截断）；本页 35 张没问题。

### 草案 A（拟 W7g）：NGA 保存页 HTML 适配（文件导入；无网络）

- **改哪里**：`src/core/html-blocks.js` 加 NGA 分支；`tests/` 加 NGA 夹具单测；`scripts/check-ui.mjs` 的 `--import` 加 1–2 条；`docs/DATA-CONTRACT.md` 写契约。标题若要用帖子标题，再动 `src/web/app.js` 的 HTML 分支传 fallbackTitle（可选）。
- **规则**：按上表取 `.postbox` / UID / `#N` / `#postcontentandsubjectN`；骨碌碌 `ContentCard_card` 分支优先，article/body 兜底不动。NGA 按用户口径**默认只取楼主楼层**（首个 `.postbox` 的 `a.author` UID = 62428443）——只收 4 楼，16 条读者回复不进正文。`<br>` 换行与空白折叠沿用现有逻辑；`{{img:NNN}}` 编号沿用出现顺序。assets：`src=data-srclazy`，`width=data-nw`，`height=data-nh`，不要 about:blank / smile / 隐藏图。
- **验收**：上述真实样本（只读）产出 4 floors（#0/#6/#10/#15）、约 3948 字、145 节点（56/39/15/35）、0 warning；35 个 image 节点与 35 个 assets、15 条骰点原值保留；无页面噪声；所有占位独立成行；旧骨碌碌/通用分支、四档基线（60/60、48/48、60/60、22/22）不变只增。合成夹具必须覆盖：`#postcontent0` 被 `<div class=collapse_btn>` 自动闭合的主楼、噪声跳过、只楼主过滤、data-srclazy 图与隐藏 copyChk 图、`<br>`。

### 草案 B（拟 W7h）：NGA 正文图远程拉取（用户已授权）

- **范围**：只对 NGA 导入得到的正文图 URL（`data-srclazy`，host 允许 `img.nga.cn`，重定向前后都校验）取图；不取头像/表情/其他站。沿用单张 20MB、单项目 300MB 上限。成功走现有 `bindImageFile`→解码→IndexedDB 缓存（不新造存储、不写项目 JSON/localStorage）；失败逐图可读提示、不阻断文本导入，可重试；同一 URL 去重下载。
- **入口**：图片绑定面板加「拉取正文图片」按钮（文件导入与链接导入共用；是否链接导入后自动触发由 M4 定）。需要本地服务端代理（CORS/登录上下文），走用户 NGA 登录态；不允许做成任意 URL 代理：只白名单 host、大小/超时/内容类型/并发限制，流式读并截断，拒绝非图片与错误响应。若登录后仍 567/403，给出可读失败与本地绑定兜底，**不绕过站点限制**。
- **验收**：先用真实登录态做一次性探针确认能取到图；本地 mock 测 200/403/567/超限/非图片/畸形 URL 全部可读处理；成功张数结果、刷新仍从缓存恢复、无 pageerror；旧回归不变。CI 不访问真实 NGA。

### 草案 C（拟 W8）：三入口 + 链接导入（NGA、仅楼主）

- **三种入口**：原文区以三种方式并列——**链接导入**（新按钮/对话框）、**文本导入**（现有原文 textarea + 拆解）、**文件导入**（现有 `#importButton`/`#fileInput`，改文案）；保留旧 id 与行为。文本/文件入口既有功能不回归。
- **链接导入**：接受 NGA 帖子链接（`https://bbs.nga.cn/read.php?tid=…&page=N` 等，仅 NGA 域名）、解析 tid/page；**仅楼主**（用第 1 页主楼作者 UID 组成 `authorid` URL，或先取普通页后过滤）。支持页码范围或全部作者页，**不默认爬全站**；逐页限速（串行、间隔、可取消、进度）；页数与图片数上限（999 张/项目）先检查，超限要求缩小范围。抓完/解析完全成功才按现有 `askDiscardEdits` 流程替换；任一页失败不留半成品、不改当前项目。多页合并必须全局重编号 assets/占位、楼层号 #N 不冲突，文案与文本顺序按页。
- **登录**：访客 403。建议本地 server 启动**可见的 Playwright 持久 profile**（本机 Chrome/Edge、独立 userDataDir，不入库）：用户首次在窗口里手动登录 NGA，之后用同一 context 的 request/cookie 抓页面；**绝不记录/上传 cookie，不存密码，不进项目 JSON/日志**；登录过期可重登；401/403 给明确提示，不绕过登录墙。是否接受此登录方式、是否需要“退出 NGA 登录”，请 M4 定。
- **验收**：本地 mock NGA 服务/固定 HTML 夹具（合成或脱敏）覆盖单页、多页、只楼主过滤、登录失效、页码错误、中断取消、超限、多页重编号、旧回归；真实 NGA 链接导入需用用户登录态人工探针留证（不把 cookie 写入任何文件）。链接抓取复用草案 A 的提取器；远程拉图复用草案 B。

### 需 M4 定（唯一最终结论请回本会话）

1. 拆分/顺序/编号是否按 **W7g → W7h → W8**；是否需要合并或改名。
2. “仅楼主”是否内置于 W7g（读首个 postbox UID 过滤）、是否还要保留全楼开关（用户口径是仅楼主）；标题取 `doc.title` 去 ` NGA玩家社区` 是否顺手做。
3. 链接导入先用 **authorid 只看作者 URL** 是否可行；多页合并首批做还是先单页；页码范围/全部页/999 图上限怎么定。
4. 登录方式（可见持久 Playwright profile + 用户手动登录）及安全边界是否同意；是否先做一次性真机探针确认登录页与图片可取得，再定 W7h/W8 边界。
5. 三入口的具体 UI 取舍（新增链接导入按钮/对话框、原“导入”改“文件导入”、原文区为文本导入）。

### M4 计划审阅回复（2026-12-17 晚，新会话 `session-212a1479-8023-4f1d-b17c-12797d715285`）

- **结论：需修订（必须项 7 条）**。方向与多数事实核对无误；按修订口径 **W7g 可直接派发（不需再送审计划）**；**W7h / W8 暂不派**，先 **W7p 真机探针**。裁定顺序：**W7g → W7p → W7h → W8**；编号保留、不合并。
- **必须项（M4 原文要点，W7g 按 ①②③ 与裁决执行）**：
  1. **跳过 `.urltip`**：否则 #0 会带进「此网页不属于本网站，不保证其安全性 继续访问 取消」与 `https:://`，且 `a.urlincontent` URL 出现两次。`isSkipped` 的 NGA 分支整棵跳过 `class` 含 `urltip` 的子树；保留 `a.urlincontent` 自身文本一份（`.apd` 方括号可留）。验收断言正文不含「此网页不属于本网站」「不保证其安全性」「继续访问」「https:://」，每个 `a.urlincontent` URL 只出现一次。M4 实测跳过 urltip 后非空行仍 145、字符 3556→3329、35 图/15 骰点不变。
  2. **楼主 UID 必须取 `#0` 楼**：不能取首个 `.postbox`（第 2 页起会把首页读者当楼主）。页面无 `#0` → 不猜、不回退全楼，提示**「未找到主楼（#0），无法确认楼主，请保存含第 1 楼的页面」**并拒绝导入。`floors[].author` 用 `a.author` 文本（本样本是 `UID:62428443`，不是昵称）；`index=0` 单测必须显式覆盖（`linearize` 的 Map 不判 falsy，安全）。
  3. **图片 >999 硬检查**：`String(seq).padStart(3,"0")` 从第 1000 张起会变 `{{img:1000}}`，parser 只认 `{{img:(?!000)\d{3}}}` → 静默变普通叙事。W7g 与 W8 都必须 >999 拒绝并提示缩小范围，不截断、不静默丢；W8 必须在抓取阶段逐页累加、合并前就拒。**W7g 至少一条 1000 张边界单测**。
  4. **W7p 真机探针先行（无产品代码）**：W7h/W8 不得先写产品代码。必须先实测：①登录态 GET `read.php?tid=39582158&page=1` 是否 200 且 20 个 `.postbox`；②`authorid=62428443` 是否只返回楼主楼层、`page=N` 是否生效、作者页总页数怎么读；③同一浏览器 context 取一张 `img.nga.cn` 正文图是否 200/image/*/字节数、是否需 Referer、是否触发验证码；④403/567 响应特征供 UI 文案。探针需用户在场手动登录，先告知用户并取得配合；若图取不到，W7h 改为提示手动另存 + W7a 本地绑定兜底，W8 仍可做。临时脚本 `.tmp-tests` 跑完删除。
  5. **W7h 服务端代理安全**（`src/server.mjs` 虽仅监听 127.0.0.1，但新端点带着用户登录态，任何网页都能向其发请求）：校验 `Origin`/`Sec-Fetch-Site` 同源拒绝跨站；只开固定路径；host 白名单（图片仅 `img.nga.cn`，页面仅 `bbs.nga.cn` 及实测可用镜像域）；重定向前后都重新校验；`Cache-Control: no-store`、不落盘；cookie 不写日志/不返前端/不转发到非白名单域；流式读取 20MB 处截断断开；拒绝非 `image/*`；超时与并发（串行 1–2）；不实现任意 URL 代理。
  6. **登录态落盘与新依赖要先取得用户同意**：可见持久 Playwright profile = 登录态落盘 + 运行时使用 `playwright-core`（注意：package.json 已有该依赖、当前由 workspace 父级 node_modules 提供，非本次新增安装；但仍须向用户说明会启动一个浏览器窗口与 profile 落盘并取得同意）。profile 放仓库外（如 `%LOCALAPPDATA%\骰幕\nga-profile`）并加 `.gitignore` 双保险；不打印/不导出 cookie，不进 JSON/日志/导出包；提供「退出并清除登录」入口（删除 profile），不做自动登出。W7p 即该窗口第一次使用。
  7. **W8 失败不留半成品 + 多页合并**：抓取与解析全程只读（不碰 state/DOM/localStorage/IDB）；全部页抓完 + 合并 + `validateProject` 硬错为零后才走 `askDiscardEdits`→`loadProject`（R2a 事务）；任一页失败/取消/超限当前项目完全不变。多页合并：assets 与 `{{img:NNN}}` 全局连续重编号（页内顺序不变）；楼层号用 NGA 真实 `#N`（跨页不冲突，只楼主时稀疏）；`origin.offset` 相对合并后 text——把各页 blocks 合并后**重新 `linearize` 一次**，不要两套偏移相加。
- **M4 对 5 个问题的裁决**：① W7g → **W7p（新增，探针）** → W7h → W8；W7g/W7h/W8 编号保留不合并。② “仅楼主”内置 W7g，但改为**取 `#0` 楼 UID，无 `#0` 拒绝**；不加全楼开关。标题去后缀同意顺手做：只在 `endsWith(" NGA玩家社区")` 时去尾**一次**，为空回退文件名（现有 `app.js:1490-1491` 文件名去扩展名等价；若用 doc.title 则按此）。③ authorid URL 可作 W8 首选（服务端过滤省流量噪声），但必须 W7p 实测通过；`#0` UID 过滤作兜底，两种都实现。首批范围：**单页 + 显式连续页码范围（建议硬上限 20 页）**，不做“全部作者页”（本帖 1576 页、作者占比约 20%，全爬不友好且撞 999；留后续需二次确认）。999 硬拒+提示。④ 登录方式同意“可见持久 Playwright profile + 用户手动登录”，但先按必须项 6 取得用户同意；要「退出并清除登录」入口。⑤ UI：链接导入独立按钮 + 对话框（URL、页码范围、进度、取消）；现有“导入”文案改“文件导入”，原文 textarea 标注“文本导入”；保留旧 id 与旧行为；**链接导入默认不自动拉图**，导入后提示「检测到 N 张正文图」，用户点「拉取正文图片」（W7h 按钮与文件导入共用）。
- **非阻塞/口径更正**：全页 36 图/31 唯一 URL(key)；**仅楼主 35 图 / 30 唯一 URL(key)**（5 张重复，30 个 key 全非 null、无不同 URL 同 key 冲突）。字数不作硬验收（M4 字符统计 3329–3556 vs 我们的 3948/3690 因口径不同），以实现后实测为准。图片 src 规则写全：`src` 为 `about:blank`/空 → 用 `data-srclazy`；`src` 已 http(s) → 用 `src`；`data:`/smile/隐藏图跳过；`data-srclazy` 为空的隐藏图（每楼 1 张，共 4 张）必须跳过，不能生成空 src asset。`.collapse_content` 本样本 4 处全空 → 跳过不丢；其它帖非空时不得静默丢（计数 + toast「有 N 处折叠内容未导入」为后续非阻塞，不要求改变默认跳过；DATA-CONTRACT 写明边界）。NGA 分支判定要窄且放最前：`.postbox` 存在 + NGA 特征，写在 cards/articles 分支之前。夹具必须脱敏合成（真实 UID/标题/正文不入库）。W7h：同 URL 只下载一次、同 File 绑定多个 assetId；失败逐图可读可重试不阻断；20MB/300MB/“失败不删旧缓存”沿用。

### W7g（正式工单）：NGA 保存页 HTML 适配（仅楼主、文件导入、无网络）

**依据**：上节 M4 计划审阅「需修订 7 条」与裁决。**基线**：HEAD 已是 W7f（`2fd0cc1`）+ 仅 docs 的计划改动未提交；四档 `npm test` 60/60、`check:ui` 48/48、`--import` 60/60、`--export` 22/22。

**目标**：让用户保存的 NGA 帖子 HTML 通过现有「文件导入」正确拆成分镜：只取楼主楼层、去掉站点噪声、把 `data-srclazy` 正文图变成 assets 元信息。**不做网络、不读 `_files`、不动骨碌碌/通用分支、不动 W7h/W8 范围**。

**允许改动**：`src/core/html-blocks.js`、`src/web/app.js`、`tests/html-blocks.test.mjs`（可新建 `tests/nga-blocks.test.mjs`）、`scripts/check-ui.mjs`、`docs/DATA-CONTRACT.md`。其它文件一律不碰（尤其不改 `package.json`、`server.mjs`、导出/渲染、README/HANDOFF/ROADMAP）。

**必读**：`src/core/html-blocks.js` 全文（286 行：extractBlocks/linearize/isSkipped/collectParts/emitBlock/walkFloor/imageInfo）；`src/web/app.js` 1447–1495（handleFile）；`tests/html-blocks.test.mjs` 现有 8 条线性化单测；`scripts/check-ui.mjs` 249–399（`--import` 分支，新断言追加到 W4b 段之后、保持 `--export` 仍为 22）；`docs/DATA-CONTRACT.md` §7 HTML 语义段。

**实现要求**
1. **NGA 分支识别**：`doc.querySelectorAll(".postbox")` 非空且页面含 NGA 特征（如 `.postcontent.ubbcode` / `#postcontentandsubject…`）；必须写在 cards / articles 分支**之前**，其余分支和兜底行为不动。NGA 结构：每个 `.postbox` 内楼层号取 `a` 文本 `/^#\d+$/` 的整数 N；作者 UID 取 `a.author` href 的 `uid=(\d+)`；正文容器 `#postcontentandsubjectN`。
2. **仅楼主 / 缺主楼拒绝**：以**楼层 `#0`** 的 `a.author` UID 为楼主（不是首个 `.postbox`）。逐 `.postbox` 只保留 uid 相同者；`floors.push({ index: N, author: a.author.textContent.trim() })`（如 `UID:62428443`）。没有 `#0`（或无法从 #0 取作者）→ `extractBlocks` 返回 `error: "未找到主楼（#0），无法确认楼主，请保存含第 1 楼的页面"` 且 `blocks/floors` 为空；**不得回落 body/article 兜底**。`app.js` 的 `handleFile` 在 `extractBlocks` 后先查 `extraction.error`：`toast(err, "warn")` 后 return，不进入 `askDiscardEdits`/`splitSource`/任何 state/DOM 改动。
3. **正文取容器整块**：每个楼主楼层的 `#postcontentandsubjectN` 克隆/遍历清洗后作为**一个文本块**交给 `emitBlock(container, N, blocks, nextId)`（不是只 `walkFloor(container)`）——`#postcontent0` 的 `<p>` 被内部 `div.collapse_btn` 自动闭合后，剩余正文是容器下的顶层 `<span>`/`<br>`，`walkFloor` 只找块级元素会漏文本。`<br>` 分段/折叠/空行、行内图 textOffset、origin.offset 语义全部沿用现有 `emitBlock`/`linearize`。示例：主楼主干 569 字 + 折叠后多个 span 都必须在结果里。
4. **NGA 专用跳过规则（只在该分支生效）**：跳过 `class` 含 `urltip`（整棵子树）、`collapse_btn`、`collapse_content`、`goodbad`、`postinfob`，id 为 `postsubjectN` / `postattachN` 的节点，以及 `script/style/noscript` 等既有跳过；跳过 `img.smile_ac/smile_a2` 等表情、`style` 含 `display:none` 的隐藏图（copyChk）、`data-srclazy` 为空且无有效 http src 的图、`data:` 图。保留 `a.urlincontent` 自身文本一份；`.apd` 方括号可留。不得改变骨碌碌/generic 现有的 isSkipped 结果。跳过 `.urltip` 后正文不得含「此网页不属于本网站」「不保证其安全性」「继续访问」「https:://」；每个 `a.urlincontent` URL 只出现一次（原始文本里可能两次）。
5. **图片元信息**：`src` 已是 `http(s)://` → 用 `src`；否则若 `data-srclazy` 是 `http(s)://` → 用它；其它（about:blank/空/data:/本地相对）→ 该图跳过。宽高取 `data-nw` / `data-nh`（数值），alt 照旧。每张保留图按正文出现顺序进入 `assets`，`{{img:NNN}}`/id/offset 由现有线性化机制生成（本样本 35 张；全页 36 含 1 张读者楼不取）。全页唯一 key 31，仅楼主 35 图→**30 个唯一 URL/key**（5 张重复；同 URL 保留各自 image 节点与 assets 行，不合并 id）。跳过图不占编号。
6. **999 图硬检查**：`linearize` 前数 `sourceBlocks` 的 image 数，>999 → 返回 `{ text: "", assets: [], floors: [], error: "图片超过 999 张，无法导入；请缩小导入范围。" }`（文案含 999/缩小范围即可），不得生成 `{{img:1000}}`；999 整应成功。`app.js` handleFile 对 `linearize` 的 `error` 同样 toast("warn") + return（在 `askDiscardEdits` 前）。`tests/html-blocks.test.mjs` 加显式边界单测（999 成功、1000 返回 error 且 assets 空/text 空）。另加 index=0 显式单测（`loadFloor` 保留、`{{img:001}}` offset 指向正确）。
7. **标题去后缀（小改）**：`handleFile` 中 HTML 分支取 `doc.title.trim()`：若 `endsWith(" NGA玩家社区")` 则去掉该后缀一次并 trim，非空则作为 `splitSource` 的 fallbackTitle；否则仍用现有文件名去扩展名规则（为空回退 `"导入的安科"`）。只去一次、不全局 replace。`2026-12-17` 前的现行为与 ID 全部保留。
8. **文档契约**：`docs/DATA-CONTRACT.md` §7 写 NGA 分支：识别、`#0` 取楼主/无 #0 拒绝、楼层 index=0 合法、容器整块、噪声清单含 `urltip`、`data-srclazy`/`data-nw/nh` 的 src 优先规则、999 上限错误、仅楼主不做全楼开关；注明已知边界：`.collapse_content` 非空时当前跳过且不计数提示（非阻塞待办）。不改其它站点语义。

**验收（全部实跑；临时脚本只用 `.tmp-tests` 且不得入库）**
1. `node --check src/core/html-blocks.js src/web/app.js scripts/check-ui.mjs tests/html-blocks.test.mjs`（或新建测试文件）= 0。
2. `npm test` **62/62**（新增 2 条单测：index=0 显式；999/1000 边界整测；如实际新增条数不同须报真数）。
3. `node scripts/check-ui.mjs --import` **64/64**（新增 4 条断言，建议下列 4 类；名字可微调但须涵盖）：
   - 合成 NGA 夹具（脱敏、非真实 UID/标题/正文）：主楼 `p#postcontent0` 内嵌入 `div.collapse_btn` 使其自动闭合，容器后段 span 的正文必须被取到；`urltip`/collapse/goodbad/postinfob/隐藏 copyChk/表情/附件 均不进文字；`此网页不属于本网站`/`不保证其安全性`/`继续访问`/`https:://` 不出现；`a.urlincontent` URL 只出现一次。
   - 仅楼主：合成页含 `#0`（楼主 UID）与不同 UID 的读者楼 + 楼主后续楼（如 #6）；floors 只含 [0,6]（或含 #N 真实号）、author 为 `UID:...` 文本；正文不含读者回复；assets 来自 `data-srclazy`，宽高=data-nw/nh，`origin.floor` 正确；隐藏/空 lazy/smile 不生成 asset。
   - 无 `#0` 的合成 NGA 页经真实 `#fileInput` 导入：toast 含「未找到主楼（#0）」；当前标题/`#sourceInput`/状态不变、无 dialog（如可行，至少 `extractBlocks` 返回 error 且 blocks/floors 空）。
   - 标题：合成 NGA 页 `<title>合成标题 NGA玩家社区</title>` 经 `#fileInput` 导入后 `#headerTitle` 为 `合成标题`（去后缀一次）；不构成真实标题泄漏。
4. `npm run check:ui` **48/48**（不改计数）、`npm run check:export` **22/22**（必须实跑，因为改了共用 check-ui 脚本）；console/pageerror 0；`git status` 只允许文件。
5. **真实 NGA 样本（只读，不入库）**：用本机用户存档经浏览器 DOMParser + 新代码实测，报告实际值：应为 4 floors（index 0/6/10/15，author `UID:62428443`）、35 assets、parseSource 145 节点（56 narrative/39 dialogue/15 valueRoll/35 image）、0 warning、无噪声词、35 个占位均独立成行；`assets[0].origin.floor===0`、src 全 `https://img.nga.cn/...`、宽高为 200/320 等 data-nw/nh 值；不复制样本进入仓库。字数因空白口径不同只报实测，不作为硬阈值（等价整块模拟：`text.length` 3690）。
6. 头档上界与错误：`linearize` 1000 图返回 error；999 成功；缺 #0 error。旧 `html-blocks` 全部单测仍过。

**完成定义**：用户把 NGA 保存页 HTML 经「文件导入」选入后，只出现 4 个楼层/35 图/15 骰点的楼主正文（无导航/UID/日期/读者回复/urltip/折叠按钮），图片元数据含 data-srclazy 与宽高；缺 #0 页面被拒且当前项目完全不变；>999 图硬拒不静默；标题去一次站点后缀；四档为 62/62、48/48、64/64、22/22；无远程请求、无新依赖、未改 W7h/W8 代码。非阻塞（不在本单）：`.collapse_content` 非空计数 toast、全楼开关、其他站点、W7p/W7h/W8。

**实现 / 自检回执（2026-12-17 晚）**：`w7g-executor` 已完成并回固定 5 行；主会话独立复跑四档 **62/62、48/48、64/64、22/22**，真实样本只读复核 4 floors（0/6/10/15）/ text.length 3690 / 非空行 145 / parseSource 145（56 narrative、39 dialogue、15 valueRoll、35 image）/ 35 assets / 30 唯一 key（null 0）/ 0 warning；实现文件 `src/core/html-blocks.js`、`src/web/app.js`、`tests/html-blocks.test.mjs`、`scripts/check-ui.mjs`、`docs/DATA-CONTRACT.md`。**已送 M4 实现复审**（`message_id ac1f1b1e-f7a0-4541-b1d2-c3110048f37d`），等唯一最终结论；**未 commit / 未 push**。

### 2026-12-17 22:31 用户经 M4 授权：登录改“CDP 附加骰幕专用浏览器”（覆盖上文的 Playwright 持久 profile 提案；W7p 按此执行）

- **用户 22:31 指令（经 M4 会话转述）**：“暂时这样推进吧”＝同意 **W7g → W7p → W7h → W8** 顺序、同意 W7p 需要他在场手动登录；登录态改为“跳转浏览器读取用户已有的 NGA / 贴吧 / 骨碌碌 登录状态”，然后“还是正常的导入链接”；“你要是有更好的按你的来”；“继续推进”。M4 已代表用户选定更安全的 CDP 方案，主会话按此执行。
- **主方案：CDP 附加“骰幕专用浏览器”**。用系统已装 Chrome/Edge，启动参数 `--remote-debugging-port=9333 --user-data-dir=%LOCALAPPDATA%\骰幕\nga-browser-profile`（仓库外专用目录；窗口可见；端口只绑 127.0.0.1）；首次用户在该窗口手动登录一次（三站通用，本轮只 NGA）。程序用 `playwright-core` 的 `chromium.connectOverCDP("http://127.0.0.1:9333")` 附加已有 context，只开后台标签或 `context.request.get` 取数据。登录态留在用户自己的浏览器进程里；不复制/不导出/不读默认浏览器 cookie 库。只有主方案实测不通才考虑回退可见 `launchPersistentContext`（回退也需 M4 同意），W7p 只做主方案。
- **明确否决**：读 `%LOCALAPPDATA%\Google\Chrome\User Data\Default\Network\Cookies` 等默认 profile cookie 数据库；让用户导出 cookies.txt 再导入；自动填充账号密码；`context.cookies()`/`storageState()` 写文件或日志；打印请求头 Cookie/Authorization。
- **范围**：方案站点无关（NGA/贴吧/骨碌碌同样机制），但本轮 W7p/W8 只做 NGA；贴吧、骨碌碌链接导入不在首批范围。
- **依赖核实（回答 M4 上轮必须项 6）**：`playwright-core` 在项目 `package.json` 的 **`dependencies`**（`^1.65.1`，不是 devDependencies）；项目首次提交 `e8067a2`（2026-12-17 00:42）即已声明；项目内无 `package-lock.json`，workspace 父级 `D:\DSworkspace\package-lock.json` 与 `node_modules` 已有 1.65.1（约 13.3MB，文件时间 2026-11-28 23:49），此前 check-ui 长期使用；**不是本次新装，不需要改 package.json/安装新包**。W7p 临时探针可用现有依赖；不向默认浏览器 profile 写任何东西。

### W7p（正式探针工单，无产品代码）：NGA 登录态真机探针

**状态**：待执行；用户已同意顺序与配合手动登录。**先告知用户：“现在需要你手动登录一次”**，再启动专用浏览器。无产品代码；临时脚本与留证只放 `D:\DSworkspace\.tmp-tests\`，跑完删除脚本与 HTML/图片字节，只保留脱敏 `w7p-result.json`（可留用）。

**目标**：用用户浏览器登录态实测 4 个未证实前提，产出“能做/不能做”的判据，供 W7h/W8 定方案。

**硬红线**：
- 不改任何产品文件（含 `src/`、`scripts/`、`tests/`、`docs/`），**尤其不改 `src/server.mjs`**；不新增 npm 依赖；不把真实页面 HTML/图片字节/cookie 写入仓库。
- 只读 NGA：不发帖/回复/点赞/收藏/签到/改资料。
- 不调用 `context.cookies()`/`context.storageState()` 写文件或日志；不打印请求头的 Cookie/Authorization；留证不得含 cookie、正文全文、账号信息。
- 不绕过验证码/风控：遇风控立即停止并记录，不重试轰炸；页面请求串行、间隔 ≥1 秒；图片并发 ≤2。
- 不碰用户默认浏览器 profile 目录，只用专用 `--user-data-dir`。

**步骤/判据（M4 原文口径）**：
1. 启动专用浏览器（可见窗口），请用户手动登录 NGA；**用户确认登录完成后再继续**。
2. **探针 A（普通页）**：`context.request.get("https://bbs.nga.cn/read.php?tid=39582158&page=1", { headers: { Referer: "https://bbs.nga.cn/" } })`。记录 status、content-type、字节数、`.postbox` 数、楼层号列表、UID 62428443 的楼层列表、`img[data-srclazy]` 数。**判据：200 且 postbox=20、楼主 4 楼 #0/#6/#10/#15、srclazy=36 → 通过。**
3. **探针 B（只看作者 URL）**：`read.php?tid=39582158&authorid=62428443`，再试 `&page=2`。记录 status、postbox 数、楼层号列表、是否只含该 UID、总页数怎么读、page=2 行为。**判据：只返回楼主楼层且 page 参数生效（或明确只有 1 页且不报错）→ 通过；403/空/混入他人楼层 → authorid 不可用，W8 回退客户端过滤。**
4. **探针 C（图片，最关键）**：从探针 A 的 `data-srclazy` 取 3 张不同 URL（至少含 1 张 png、1 张 jpg），分别三种方式取：① `context.request.get(url, { headers: { Referer: 帖子页 URL } })`；② `context.request.get(url)` 不带 Referer；③ `page.goto(url)` 后读 `response.body()`。记录 status、content-type、字节数、sha256 前 16 位、能否被 `img.decode()` 解码。**判据：任一方式 200 + `image/*` + 可解码 → 通过（必须写明方式与是否需要 Referer）；三种全 403/567 → 判“远程拉图不可行”。**
5. **探针 D（风控与边界）**：串行取第 1–3 页 + 5 张图，间隔 ≥1 秒，记录是否出现验证码/封禁/异常状态码。
6. **留证**：`D:\DSworkspace\.tmp-tests\w7p-result.json`，字段只允许 status、content-type、字节数、sha256 前 16 位、postbox 数、楼层号列表、URL 的 host + path 末段、判据结论；不含 cookie/正文全文/图片字节/账号信息。可入库脱敏摘要（数字+结论）写 HANDOFF 与 WORK-ORDERS。

**结果分支（照做，不要自行扩大）**：
- A + C 通过 → 写 W7h 草案（服务端代理 + CDP 登录态）送 M4 审；W8 按 B 的结论选 authorid 或客户端过滤。
- A 通过、C 不通过 → W7h 改为“提示手动另存图片 + W7a 本地绑定”兜底，不做代理；W8 仍可做（只抓文本）。
- A 不通过 → 立即停手回报 M4，重新议方案（可能只能保留文件导入）。

**W7p 完成后回报 M4**：`w7p-result.json` 的脱敏摘要 + 四条判据结论 + 第四项依赖核实结果（写数字，不贴 JSON 全文）。W7p 结束前 M4 不审 W7h/W8 的任何实现或工单；W7g 的实现复审与 W7p 结论分别送。

### W7g 实现复审（2026-12-17 22:45）：退回，必须项 4 条

M4 结论：**退回（必须项 4 条）**；上一轮 7 条必须项经其独立验证全部通过。新发现 3 条“静默丢内容”+1 条登录态安全。**修完送 M4 复审，M4 给唯一结论后才可 commit / push。** W7p 继续按工单跑；探针 D 取第 2、3 页时必须额外核对“容器 id 里的数字 vs 楼层号”的关系。

1. **静默丢楼（必须）**：`#6` 容器 id 改成 `postcontentandsubjectX6` → floors 仍列 index 6 但零宽，text 3690→2712、assets 35→27、nodes 145→100（无提示）；把 `#6` 楼层号文本改成 `6`（无 #）→ floors 只剩 0/10/15，整楼消失。根因：`post.index === null` 直接 return；`querySelector('[id="postcontentandsubject'+index+'"]')` 找不到就跳过（第 2 页起容器 id 若是页内序号而楼层号是全帖号，会整页 0 楼）。
   - **照做**：(a) 容器先在 postbox 内取 `[id="postcontentandsubject${index}"]`，未命中**回退** `postbox.querySelector('[id^="postcontentandsubject"]')` 的第一个，不再靠楼层号拼 id；(b) 回退后仍找不到容器、或楼层号无法解析但 `uid === 楼主 uid` 的 postbox，必须计入返回值，如 `skipped: [{ index: null, reason: "楼层号无法识别" } | { index: 6, reason: "正文容器未找到" }]`，不得静默 return；(c) `handleFile` 导入成功后按 `skipped` 用 warn toast：「有 N 楼未能识别楼层号或正文容器，未导入」（N=0 不提示）；**被跳过楼不进 floors**（零宽区间会误导）；(d) 增断言：合成夹具覆盖“容器 id 与楼层号不一致仍能取到正文”和“楼主楼无法识别时 toast 提示且不静默丢”；并留一条真实样本断言（#6 容器 id 改写后 4 楼仍全导入）。
2. **折叠内容静默丢（必须）**：给 `#0` 第一个 `.collapse_content` 塞正文+一张 `data-srclazy` 图，结果与原样本逐字相同（无计数无提示）。**.collapse_content 非空（含可读文本或有效 http(s) 图片）必须计数**，导入后 warn toast「有 N 处折叠内容未导入」；空的不计。计数与第 1 条 `skipped` 一起返回。合成夹具已有 `折叠隐藏正文`（非空），应计 1；补断言。
3. **站点识别静默且判定过宽（必须）**：`.postbox`+`.postcontent.ubbcode`/`[id^=postcontentandsubject]` 是 Discuz 通用类名，会把别的论坛当 NGA 静默只取 #0 作者。(a) HTML 导入成功后 toast 说明站点判定与口径：确认时「识别为 NGA 保存页，只导入楼主 N 楼（#0/#6/#10/#15）」；未确认时 warn「未能确认是 NGA，已按“仅楼主”口径导入 N 楼，请核对是否漏楼」；未命中 NGA 结构的普通网页保持现状。(b) 判定收紧：`doc.title` 含 `NGA玩家社区`，或页面存在指向 nga 域（`nga.cn` / `nga.178.com`）的链接或资源；特征不足仍可按论坛页处理但必须上述 warn。(c) `floors[].author` 是 `a.author` 文本（`UID:62428443`），不是昵称，不在 UI 当昵称展示。
4. **W7p 登录态目录在工作区内（安全，主会话处理；优先）**：已用于探针的 `D:\DSworkspace\.tmp-tests\nga-browser-profile` 及两个 headless 测试 profile 必须删除；改到 `%LOCALAPPDATA%\骰幕\nga-browser-profile`。**已在用户登录之前删除 3 个工作区 profile 并关闭旧 Chrome（Chrome 进程 0），已创建 LOCALAPPDATA 目录；重启可见 Chrome 的提权申请两次遇监工技术失败（未执行，稍后重试）。** 探针结束必须清理 profile；派单/启动前告知用户 profile 路径与清理方式。`--no-sandbox` 只允许临时探针用，W8 产品化禁止，写进工单。探针启动前先告知用户“现在需要你手动登录一次”。
- 非阻塞建议：`isNgaSkipped` class 子串匹配可改分词精确（不阻塞）；NGA 图在 blocks 中都是 `inline:true`，W8 多页合并沿用同口径；HANDOFF 第 3 行旧“多站点支持，未开工”顺手更新；W7h 去重下载按 URL 合并、同一 File 绑多个 assetId。

### W7g 修复轮（2026-12-17，已完成并 M4 二次复审通过）

**状态**：已回给 `w7g-executor` 按上述 1–3 修复并补断言；第 4 条由主会话处理（见上）。**验收预期**：`npm test` 仍 62/62（或补单测后报实际）；`--import` 原 64 → 新增至少 4 条断言并报实际；`check:ui` 48/48；`--export` 22/22。复跑真实样本并做 #6 容器 id 改写的临时断言后，把 `git status --porcelain`、`git diff --stat`、四档数字与 1–3 条验证证据发 M4 复审（与 W7p 结果分开送）。

**修复轮自检（2026-12-17 23:01）**：`w7g-executor` 已回；主会话独立复跑 `node --check` 4 文件 0、`npm test` 62/62、`check:ui` 48/48、`--import` **70/70**（新增 6 条：容器 id 不一致回退、折叠文本/图/空白计数、站点证据、确认 toast、未确认 warn 仍仅楼主、skipped+toast）、`--export` 22/22。真实样本只读复验：4 floors（0/6/10/15，非零区间 0–850/850–1828/1828–2651/2651–3690）、text 3690、非空行 145、145 节点（56/39/15/35）、35 assets/30 唯一 key、0 warning，`site:"nga"`、`confirmed:true`、`skipped:[]`、`collapsedContentCount:0`。变异证据：#6 容器 id → `postcontentandsubjectX6` 仍 4 楼/3690/35 图/同区间/skipped 空；#6 楼层号文本 → `6` 后 floors 0/10/15、`skipped:[{index:null,reason:"楼层号无法识别"}]`、text 2712/100 节点/27 图/区间非零，#6 不静默；给第 1 个 `.collapse_content` 加文字 → collapsedContentCount=1、正文仍 3690/35 图（正文不混入）。已送 M4 二次复审（与 W7p 分开）；**尚未 commit/push**。

**M4 二次复审结论（2026-12-17 晚，唯一最终结论）：通过。** 4 条必须项全部修复并经 M4 独立验证，可 commit / push。M4 复验：基线无回归（4 floors 0/6/10/15、区间 0–850/850–1828/1828–2651/2651–3690、3690 字、145 节点、35 assets、30 唯一 src、offset 全对、12 噪声词 0、srclazy 36 只取 35）；#6 容器 id 加后缀仍 4 楼，#6 容器 id 删除 → skipped `{index:6,reason:"正文容器未找到"}`、floors 0/10/15，#6 楼层号→`6` → skipped `{index:null,reason:"楼层号无法识别"}`；第 2 页模拟（楼层号 #30、容器 id 数字 10）→ floors `[0,6,30,15]`、3690 字、35 图、skipped=[]（回退逻辑生效）；折叠内容加正文+图 → count 1、正文仍 3690/35 图；去掉 title 与 nga 域 → confirmed=false、仍按仅楼主导入 4 楼；骨碌碌 site/confirmed/skipped/collapsed 全 undefined 未污染（12 楼/2298 字/90 节点/17 assets）；999 成功/1000 硬拒不变。M4 独立跑 `--import` 70/70，其余三档采信主会话 62/62、48/48、22/22。

**W7p（M4 说明）**：接受当前临时 profile 路径 `C:\Users\tonyc\AppData\Local\Temp\dsh-bgsfz7\nga-browser-profile`（工作区外、非默认浏览器、探针结束删；不再为 `%LOCALAPPDATA%\骰幕\...` 提权）。**W8 产品化必须用稳定目录 `%LOCALAPPDATA%\骰幕\nga-browser-profile`**；`--no-sandbox` 只限临时探针，产品化禁止。探针 D 取第 2、3 页时必须实测记录“容器 id 里的数字 vs 楼层号”的真实关系（#30 模拟只证回退能兜住，不能替代真实核对）。W7h/W8 等 W7p 结果后再议。

**M4 非阻塞待办**：`isNgaSkipped` 的 class 仍是子串正则（未改）；floors 按 postbox 出现顺序、不按楼层号排序（W8 多页合并沿用“出现顺序 + 区间”口径，不按 index 排序）；35 张 NGA 图仍全 `inline:true`（沿 textOffset 定位）；容器回退取每 postbox 内首个正文容器（当前每楼 1 个，多个可能取错）；HANDOFF 旧句已更新。

### W7p 执行记录（2026-12-17 晚，安全项 4 的处理）

- 工作区内 3 个旧 profile（`nga-browser-profile`、`nga-browser-profile-headless-new`、`nga-browser-profile-no-sandbox-headless`）**已删除**，旧 Chrome（PID 12908）**已关闭**（Chrome 进程 0）；随后已创建 `%LOCALAPPDATA%\骰幕\nga-browser-profile`（空）。
- 从该路径启动可见 Chrome 的提权多次被监工“技术失败（未执行）”/驳回；`mcp__python` 写该目录为 PermissionError，说明实际提权未生效。`--no-sandbox` 仅临时探针用，W8 产品化禁用。
- 为继续 W7p，实际专用 profile 改用 **DSH 会话临时区** `C:\Users\tonyc\AppData\Local\Temp\dsh-bgsfz7\nga-browser-profile`（仍在工作区外、窗口可见、普通用户临时区，非默认浏览器 profile；不碰默认 cookie 库）。可见 Chrome 已启动：`--no-sandbox --remote-debugging-address=127.0.0.1 --remote-debugging-port=9333`，9333 响应正常、页面为 NGA 首页；**等用户手动登录**。探针结束即关闭 Chrome 并删除该 profile；不在工作区留 profile。
- 与 M4 裁决路径（`%LOCALAPPDATA%\骰幕\...`）不同之处如实记录在此；安全意图（仓库外、非默认浏览器、可清理）满足。若 M4 坚持该精确路径，需先解决提权审批。

### W7p 探针结果（2026-12-17 23:44；M4 唯一最终结论：通过）

**口径修订（M4 2026-12-17 23:41，已执行）**：取 NGA 正文页必须 `page.goto` + 等 JS 渲染完成后的 DOM（`page.content()` 或页面内 document）。`context.request.get` 返回**未渲染 UBB 源码**（200、GBK、82,925B、20 postbox、目标 UID 4 个作者，但 0 个 `#N` 锚点、0 个 img、0 个 data-srclazy，正文含 `[img]`/`[size]`/`[url]`），**不能用于取 NGA 正文页**；W8 抓取层据此不能做成纯 HTTP。`page.goto` 首次 document 403「访客不能直接访问」→ 站点 JS 约 0.5s 后自行跳到 `…&rand=<n>` → 200；只等待、不构造 rand、不改请求、不绕过 403；若不跳转/持续 403 判该页失败并给可读提示、不重试轰炸。串行、间隔 ≥1s。**本单结束前 M4 要用同一 CDP 复验 C/D，故 Chrome、临时 profile、临时脚本尚未清。**

- **A（修订口径重记：通过）**：`page.goto` 第 1 页：首 403 在 114ms、200 在 511ms（最终 URL 带 rand=787，`tid/page/rand`）；渲染后 postbox 20、`#N` 锚点 20、楼主 4 楼 `[0,6,10,15]`、`img[data-srclazy]` 36（楼主容器内 35）、`.collapse_content` 4、`.urltip` 29、全页 img 129（src http 43、about:blank 61）；楼主四容器内 img 69，`data-nw`/`data-nh` 各 35/35 齐全。原 `context.request.get` 的失败证据保留在 `checks.A_rawRequest`。
- **A'（渲染后 DOM → W7g 对比保存页）**：floors 0/6/10/15，区间 0–850/850–1828/1828–2651/2651–3690，text 3690、非空行 145、145 节点（56/39/15/35）、0 warning、35 assets、30 唯一 src/key（null 0）、hosts 全 img.nga.cn、widths [320,200]、heights [320,342,200]、35 占位独立行、offset 全对、12 噪声词命中 0、`site:"nga"`+`confirmed:true`+`skipped:[]`+`collapsedContentCount:0`；35 个 asset src 与保存页**同序同集**（缺 0 多 0），宽高一致；35 个都在 data-srclazy 集合，无头像/表情/src 混入（虽然楼主容器 img=69、http src=16）。**唯一差异：渲染后 `floors[].author` 全为空串，保存页为 `UID:62428443`**——渲染后每目标楼有多个 `a.author`（#0 有 7 个、其余各 2 个），首个 `author b` 文本为空但 href uid 正确（UID 筛选仍对），其后 `userlink author b nobr` 的 UID 文本来自引用、不能盲取。待 M4 裁决是否要 W7g 为渲染后 DOM 补 author 规则；W7g 未改。
- **B（通过）**：`authorid=62428443` page1（403 120ms→200 521ms、rand=741）20 postbox、floorList 0–19、distinctAuthorCount=1、onlyTargetAuthor=true；page2（403 58ms→200 456ms、rand=102）20 postbox、floorList 20–39、onlyTargetAuthor=true → **page 生效**。两页都经历 403→JS rand。总页数：分页「末页」`title="最后页 第118页"` href page=118 → **作者页共 118 页**；`pageLinkMax=118`（page1 pageLinkNums [1,2,3,4,118]，page2 [1,2,3,4,5,118]）。
- **C（通过；关键）**：从 A 渲染后 data-srclazy 取 3 个不同 URL（host 全 img.nga.cn）：png `lsQ19w-4kwtK1xT1kS8w-8w.png` 70,177B sha16 `a0bb89dcb47d408c`；jpg `lsQpzi8-kcy5KgToS8w-9i.jpg` 16,107B sha16 `68ea6342059f0056`；gif `lsQ2t-ahiuZ1wT1kS6o-6o.gif` 700,060B sha16 `977e21f095050519`。**①context.request 带 Referer、②context.request 不带 Referer、③page.goto 后 response.body()：三方式均 200、content-type 为 image/png|jpeg|gif、字节与 sha 三法一致、img.decode() 全 true。** 另新建匿名 context（无登录 cookie，带浏览器 UA+Referer）三张也全 200 image 同字节 → **不需要登录 cookie；不需要 Referer**。④兜底未触发（前三种已成功）。无 403/567。
- **D（通过；容器 id 必测）**：第1–3页 `page.goto` 渲染后串行（403→200：56→444ms、54→445ms、59→446ms），各 postbox 20、captchaHint=false、无封禁/异常码；floorList page1 0–19、page2 20–39、page3 40–59。**正文容器 id 数字与楼层号三页各 20/20 匹配、0 失配、0 空容器、每楼恰 1 个容器，id 全形如 `postcontentandsubject<数字>`；page2 的容器数字是 20–39（全帖号，不是页内序号）**。W7g `extractBlocks` 直接吃 page2/3 会按设计返回「未找到主楼（#0），无法确认楼主，请保存含第 1 楼的页面」（0 结果）→ W8 必须由含 #0 的页确定楼主、多页合并后再 linearize（不能对单页盲调 extractBlocks 当成功）。5 张图全部 200 image/*（前3同 C；另2张 png `lsQ2t-6dinK1sT1kS5k-5k.png` 65,689B sha16 `a744e077d8c2d62a`、`lsQ2t-epm2K1rT1kS5k-5k.png` 64,737B sha16 `cc046cecd99d60ed`）。
- **留证**：`.tmp-tests/w7p-result.json`（脱敏，A/A_rawRequest/A_prime/B/C/D）；临时脚本 `.tmp-tests/w7p-probe*.mjs`、`w7p-probeB/C/D.mjs`、诊断脚本等保留供 M4 复验，复验后才删。

**M4 同 CDP 独立复验 + 唯一最终结论（2026-12-17 23:47 左右）：通过 —— A/A'/B/C/D 全部接受，放行 W7h/W8（先 W7h 后 W8，一次一张；工单先送审，唯一结论后才实现）。**

- M4 独立复验（同一 9333，只读；3 次页面+4 次图片请求，串行≥1s，无风控，脚本已删）：A `…&page=1&rand=339`，postbox20、楼层锚点20、失配0、楼主 [0,6,10,15]、srclazy36、collapse4、urltip29、img129；A' 与基线逐项一致，唯一差异仍是 `floors[].author` 空；C 同 URL 不带 Referer 三张全 200 image/jpeg|png，字节+sha16 与我报一致，匿名 context 也 200 同字节；D page2 `…&page=2&rand=697`，floors 20–39、容器 id 20–39、失配0（该页楼主楼层 22/25/29/32/34/35/37/38/39）；B authorid page1 `…&authorid=62428443&rand=753`、20 楼、distinctUids 仅 `["62428443"]`、失配0。
- **author 差异裁决（M4）**：非阻塞，不为它单独返工 W7g；**并入 W8 一起改**：`floors[].author` 用 `UID:<uid>` 回退（uid 取首个 a.author 的 href，已验证 UID 过滤正确）；**禁止**改成“取第一个文本非空的 a.author”（#0 会取到被引用者）。#0 楼后续三个文本 UID 是被引用用户。
- **新关键事实（必须写进 W8）：`authorid` 只看作者页的楼层号是作者页重新编号的作者页序号，不是原帖楼层号**。M4 实测：普通页 1+2 的楼主 13 楼（#0/#6/#10/#15 + #22/#25/#29/#32/#34/#35/#37/#38/#39）的正文按相同顺序出现在 authorid 第1页（首句命中12/13，未命中为引用楼，因点赞数文本不同）；authorid 第1页楼层号与容器 id 均连续 0–19。普通页楼主 104 个 lazy URL 全出现在 authorid 页（missing=0），authorid 多出 50 个来自第3页起。→ 若 W8 用 authorid 页，`floors[].index` 是作者页序号、不能当原帖楼层号；要原帖楼层号只能抓普通页+客户端按 UID 过滤（本帖普通页 1576 页 vs 作者页 118 页，约13倍请求，首批不做）。
- **清理完成**：已用 CDP `Browser.close` 关闭专用 Chrome（进程 0、9333 无 LISTENING，仅 TIME_WAIT）；已删临时 profile `C:\Users\tonyc\AppData\Local\Temp\dsh-bgsfz7\nga-browser-profile`；已删 `.tmp-tests` 下全部 W7p 探针/诊断脚本、日志与 `w7p-result.json`（22 个），清理后无 w7p 临时文件。W7h 工单见本节之后（送 M4 审）；W8 工单待 W7h 之后写。

---

## W7h（工单；M4 审阅需修订 3 条已并入，已派 w7h-executor）：NGA 正文图片代理 + 前端「拉取正文图片」

**必须项清单（M4 审阅只看这段；详写/验收见下）**
1. 纯 Node 固定路由 `GET /api/nga-image?url=`；同源校验；host 仅 `img.nga.cn` 且逐跳校验重定向；不转 Cookie/Authorization；仅浏览器 UA 伪装；20MB/15s/并发2/no-store/不落盘/非 image 拒。
2. 默认只拉未绑定或 broken；已有 nonbroken 的 binding/object URL/IDB 逐字不动（同 key 混合组新 File 仅本次 session，不覆盖旧 IDB；不提供覆盖开关）；S=N 按钮禁用或提示「全部已有本地图片，无需拉取」。
3. 截断/中断必须失败：只有 200 + image/* + `response.blob()` 完整且 Content-Length 严格一致才 `bindImageFile`；>20MB/断开/长度不符不建 binding、不写 IDB、可读可重试，绝不 200+截断体。
4. 前端按钮「拉取正文图片」仅用户点击才联网、导入后不自动；按完整 URL 去重、同 File 绑同 URL 可拉 assetId；进度「已绑定 X/N 张」、提示「检测到 N 张正文图（M 个不同地址）」、失败「F 个地址拉取失败，影响 K 张图」、跳过「S 张已有绑定」；逐 URL 失败可读可重试不阻断。
5. 成功复用 bindImageFile→decode→IndexedDB（W7d 上限/失败不删旧缓存/不写 project JSON）；并发≤2；取消或 busy+结束汇总；不新增依赖、不改旧断言、CI 不访问真实 NGA；真实一次性验收须先告知用户同意。
6. DATA-CONTRACT 写全代理安全/UA 理由/数字口径/默认跳过与混合组例外；不做 W8/authorid/跨页，不改 parser/renderer/export/html-blocks。

**状态**：M4 W7p 通过并放行 W7h/W8；W7h 工单已送 M4 审（`40f4e334-e604-4366-a1a3-ec6dd160118f`），**M4 审阅结论：需修订 3 条（默认不覆盖已有有效绑定 / 截断中断必须失败 / 数字口径自洽）；已按 3 条修订，可直接派 `w7h-executor`（不必再送审）**。一次一张：**本单不写、不做 W8**（链接导入、跨页合并、作者页重编号口径等留 W8 工单）。

**依据**：W7p 结论（WORK-ORDERS 上节）：NGA 正文图公开可读——①带 Referer、②不带 Referer、③page.goto 三种方式均 200 image/*、字节+sha 一致；匿名无登录 cookie context 也 200（**不需要登录态、不需要 Referer**）；但站点对非浏览器 UA 返回 567，所以代理必须用浏览器 UA（唯一伪装点，见下）。真实样本 35 个 image 节点 / 35 assets 对应 **30 个唯一 URL**（5 张重复）。`img.nga.cn` 是唯一实测通过且允许的图片 host。

**基线**：W7p docs 已提交 + 本 W7h 修订（四档基线数字来自 W7p 后的 HEAD `16dcaee`）；四档为 `npm test` **62/62**、`check:ui` **48/48**、`--import` **70/70**、`--export` **22/22**。W7h 不得改旧断言期望、不新增依赖/安装（`playwright-core` 已有但**本单服务端不得引入浏览器自动化**）。

**目标**：在现有本地服务加一个安全受限的纯 Node 图片代理，并在左栏图片绑定面板加「拉取正文图片」按钮：用户点按钮才逐个拉取 NGA 正文图，成功经现有 `bindImageFile` → decode → IndexedDB；失败逐图可读、可重试、不阻断文本导入；同 URL 只下一次、同一 File 绑到该 URL 的所有 assetId。**不自动拉图、不做页面抓取、不做 W8。**

**允许改动**：`src/server.mjs`、`src/web/app.js`、`src/web/index.html`、`src/web/styles.css`（仅新按钮/进度的必要样式）、`tests/server.test.mjs`（可新 `tests/nga-image-proxy.test.mjs`）、`scripts/check-ui.mjs`、`docs/DATA-CONTRACT.md`。**不改** `package.json`、`playwright-core` 依赖/版本、`src/core/*`（html-blocks/image-bindings/parser/timeline 等）、`src/web/renderer.js`、`src/web/export-worker.js`、`scripts/render-video.mjs`、真实样本文件；不加新依赖。README/HANDOFF/ROADMAP/账本由规划方后补。

**必读**（用 `rg -n` 定位，不整份读 app.js）：
- `src/server.mjs` 全文 218 行：`createDemoServer`、请求分发 155–206、现有 `sendJson`、第 215 行 `server.listen(port, "127.0.0.1")`（**保持不变**）。
- `src/web/app.js`：`state`（约 60–70 行）、`IMAGE_CACHE_MAX_FILE_BYTES/PROJECT_BYTES`（25–26 行）、`bindImageFile`/`loadBindingImage`/`persistBindingImage`（575–696）、`clearLocalImageCache`/`renderImageBindings`（698–769）、`handleImageFolderChange`/`handleImageManualChange`（771–820）、`handleFile`（约 1450–1550）、图片绑定事件（约 2001–2050）。
- `src/web/index.html` 85–116（import 按钮 / `fileInput` / `imageBindPanel`，注意旧 id 与旧行为保留）。
- `src/core/image-bindings.js`（`imageMatchKey` 的 key 口径；本单不改它）。
- `tests/server.test.mjs`（现有 node:test 2 条与 `listening`/`closing` helper）、`tests/image-bindings.test.mjs`、`scripts/check-ui.mjs`（顶部 `createDemoServer`、`withImport/withExport` 分支和 W7a/W7d 的图片绑定/缓存断言）。
- `docs/DATA-CONTRACT.md` §7 的 W7d 行（图片绑定 IndexedDB/上限）与 W7g 行（NGA 导入 assets src）。

### 实现要求（逐条必须）

1. **纯 Node 代理**：在 `src/server.mjs` 的 `createDemoServer` 现有请求分发里加**固定路由** `GET /api/nga-image?url=<编码后的完整 http(s) URL>`（其他方法 405；未知路径仍 404）。不在服务端/运行时引入 Playwright、启动浏览器或任何自动化；`server.listen(port, "127.0.0.1")` 保持原样。只代理这一种图片请求，**不代理页面、不做任意 URL 代理**。

2. **同源校验（安全硬约束）**：代理必须校验浏览器同源证据，拒绝跨站/跨源。要求：`Origin` 存在时必须等于本服务自身 origin（由请求 `Host` 推 `http://<host>`，`Origin` 不等于即 403）；`Sec-Fetch-Site` 存在时必须是 `same-origin`（`cross-site`/`same-site`/`none` 等拒绝 403）；两者都缺失时不视为同源证据、拒绝 403（check-ui 用真实同源 `fetch` 应带 `Sec-Fetch-Site: same-origin`；如实测浏览器缺头请回报，不要放宽成任意站点可调）。可用 `Referer` 同源作补充但不得作为唯一放行依据。

3. **URL/host 白名单**：只允许 `http:`/`https:` 的绝对 URL；`new URL()` 解析后 **hostname 必须严格等于 `img.nga.cn`**（不允许 `img.nga.cn.evil.com`、`evil.cn`、IP 字面量、带 userinfo/异常端口、相对/畸形 URL；拒绝 `data:`/`file:`/`javascript:` 等）。实现重定向时**必须手动跟随**（如 `redirect: "manual"`），每一跳都重新做协议/host 校验；跳到非 `img.nga.cn` 立即 403 且不得发出下一跳；跳数建议 ≤3。**不得把白名单做成 query 可改参数**。

4. **出站请求头与唯一伪装点**：只带安全的浏览器 UA（现代桌面 Chrome UA 常量，理由写进 DATA-CONTRACT：站点对非浏览器 UA 返回 567，W7p 已实测 Chrome UA 的图片 GET 200；这是 HTTP 头兼容，不是绕登录/验证码）。**不得转发**入站请求的任何 `Cookie`、`Authorization`、其它任意头给图站；不带登录态也可以（W7p 已证）。**不构造 `rand`、不绕过 403/验证码、不请求页面/其它 host**；图片 URL 本身原样 GET（可带 `Accept: image/*`，**不需要 Referer**）。不要打印/记录完整 URL 的 query（若日志，只记 host + path 末段或完全不记）；不落盘。

5. **响应与上限：截断/中断必须失败，不得当成功**：只接受上游 `content-type` 为 `image/*` 的 2xx；非 image/无类型（如 html 挑战页）→ 可读错误（如 415），不要把 HTML 当图片。流式读取响应，字节数>**20 MB**（20×1024×1024，与 `IMAGE_CACHE_MAX_FILE_BYTES` 同口径）**必须按失败处理：返回明确错误（已发 200 头前可 413；已发 200 头后越界必须立刻 `destroy` 断开客户端连接），绝不返回“200 + 截断体”当成功**（若 Content-Length 已超限可先拒）。若上游给了有效 `Content-Length`，转发它并在流结束时/结束后校验字节数；上游提前断开、读取异常或长度不符也按失败处理。成功时**透传上游 `Content-Type`**（不要加 `Content-Disposition`）；**超时**默认 15s（可给测试注入短超时；超时给可读 504 或等价错误）；**全服务并发上限 2**（超出 429 或排队，但真正上游并发绝不超过 2）；所有响应（含成功二进制与错误）`Cache-Control: no-store`。403/567/404/429/超时/连接失败等都给前端可读的 JSON 错误（含状态语境，不泄漏上游正文）。不要更改现有 `/api/export`、静态文件等行为。

6. **前端入口（用户点才拉；数字口径统一）**：`#imageBindPanel` 加一个 `button`，建议 id `#ngaImageFetchButton`，文案「**拉取正文图片**」；仅当当前项目 assets 中 host 严格 `img.nga.cn` **且该 assetId 对应一个 image 节点**（避免孤儿 asset 让按钮误显示）时才显示/可用（其它站点/无图项目不显示或禁用）。建议加 `#ngaImageFetchStatus`（aria-live）。**导入后不自动发请求**：NGA HTML（以及以后 W8）导入成功后只提示「**检测到 N 张正文图（M 个不同地址）**」（N=可拉取的 NGA 正文图节点数，M=不同 URL 数；真实样本为 **检测到 35 张正文图（30 个不同地址）**；若已有同类 toast，可追加 info toast，不得替换 W7g 的确认/告警），用户必须亲自点按钮。进度统一用节点数口径写死：**「已绑定 X/N 张」**（N=当前项目可拉取 NGA 正文图节点总数，真实样本 35；X=其中当前非 broken 已绑定的节点数），不要用 URL 数当分母；可另外标「已请求 U/M 个地址」但不得混淆。**跳过与失败汇总**：默认跳过已有有效绑定时写「**跳过 S 张已有绑定**」（S=跳过的 image 节点数；按节点数，不按 URL 数）；失败写「**F 个地址拉取失败，影响 K 张图**」（F=失败的唯一 URL 数，K=被这些 URL 影响的节点数），并逐图给可读原因。按钮点击后要防重入（busy/disabled），并显示进度与结束汇总；**拉取期间提供取消**（独立取消按钮或再次点击取消），取消也要能恢复按钮、显示已成功/未完成汇总。多标签同时拉撞服务端并发 2 的 429 按可读失败处理、可稍后重试。

7. **逐图拉取与绑定（默认不覆盖已有有效绑定；完整读完才算成功）**：候选来自当前 `state.project.assets` 的 `src`（host 严格 `img.nga.cn`，且对应 image 节点）；**默认只拉取未绑定或 `binding.broken` 的 assetId**。已有 nonbroken 绑定的 asset 默认**跳过**：不调用 `bindImageFile`、不触碰其 binding、object URL 与 IndexedDB 记录，进度/汇总写「跳过 S 张已有绑定」（S=跳过的节点数）。**本单不提供覆盖已有有效绑定的选项**（以后若要提供必须是默认关的显式勾选 + warn「将用网络图覆盖本地图片且不可恢复」；本单不做）。同一 URL 若只有部分 assetId 可拉，则仍只请求一次该 URL，成功后只对可拉取的 assetId 绑定，已绑定的不动。**按完整 URL 分组去重**：同一 URL 只向 `/api/nga-image` 请求一次，并只计一次失败。**成功判据必须全部满足**：HTTP `status === 200`、`content-type` 为 `image/*`、**`await response.blob()` 完整成功**（无网络中断/读取异常；若响应给了 `Content-Length`，`blob.size` 必须严格等于它）；任何不满足/中断/超限/长度不符都判失败：**绝不调用 `bindImageFile`、不新建 binding、不写 IndexedDB**，保留旧绑定/旧缓存，toast/面板可读、可重试。成功后用该响应生成**同一个 File 对象**（`new File([blob], name, {type})`，type 取响应 image/*；`name` 用 URL pathname 尾段、长度 ≤60 字符避免左栏溢出）并遍历该 URL 的**所有可拉取 assetId** 调现有 `bindImageFile(id, file)`（同 File 绑到所有可拉 id；全量样本 35 节点/30 唯一 URL）。并发最多 2（可更保守串行 1）；**成功路径必须复用现有** `bindImageFile` → `loadBindingImage` decode → `persistBindingImage`/IndexedDB（W7d 单图 20MB、项目 300MB、同 key 覆盖、失败不删旧缓存、`source="session"` 等全部沿用；不新建存储、不写项目 JSON/localStorage）。**失败逐图可读并可重试**：单 URL 失败不抛 pageerror、不阻断其它 URL/文本导入；失败原因（403/567/415/超时/超 20MB/非图片/网络/长度不符）在面板或 toast 可读，允许再次点击（或逐条重试）只重试未成功 URL。已成功的不重复下载。收到非图片/错误/截断时绝不 `bindImageFile`。

8. **不变量**：不改 parser/renderer/导出；不把 `imageData` 或任何缓存信息写入项目 JSON；不动旧导入/自动匹配/清除缓存/带图包流程；不自动联网（除用户点击代理按钮）；不把 NGA 图片原始字节/HTML 写进仓库或日志；不改变 N 计数/节点数；不用 `context.cookies()`/`storageState()`（本单不用浏览器自动化的登录态）。W8 的 CDP、authorid、跨页等一律不在本单。

9. **文档**：`docs/DATA-CONTRACT.md` §7 追加 W7h 行：固定代理路由与参数、同源/Origin/Sec-Fetch-Site 校验、host 白名单+重定向复验、浏览器 UA 理由、不转发 cookie/Authorization、20MB/15s/并发2/no-store/不落盘、非 image 拒绝、**超限/中断/Content-Length 不符必须失败、绝不 200+截断**；前端按钮 id/文案、不自动拉图与「检测到 N 张正文图（M 个不同地址）」提示、**进度（已绑定 X/N 张）与失败汇总（F 个地址失败，影响 K 张图）的数字口径**、**默认跳过已有有效绑定且本单不提供覆盖**、按 URL 去重+同 File 绑多 assetId、逐图失败可重试、复用 W7d 缓存上限。不写 W8 口径进本单可写「W8 另议」。

10. **补充口径（M4 非阻塞建议，建议照做）**：代理用 Node 内置 `fetch`（需 Node ≥18，与本机一致）或 `node:https`，**不新增依赖**；`url` query 参数长度上限建议 ≤2048，超限可读 400；手动跟随重定向时相对 `Location` 用当前 URL 作 base 解析。成功响应透传上游 `Content-Type`、**不要加 `Content-Disposition`**；`binding.name` 用 URL pathname 尾段并截断 ≤60 字符。旧浏览器不支持 Fetch Metadata（无 `Sec-Fetch-Site`）→ 会 403，UI 给可读提示「请使用新版 Chrome/Edge」（不得放宽同源校验）。


**实现期裁定（主会话，2026-12-17 晚）：同 URL 混合状态的 IDB 保护**。W7d 的 IndexedDB 以 `imageMatchKey(src)` 为 key，同 URL 多个 assetId 共用一条记录；若同 URL 组混合了「已有 nonbroken 被跳过」和「unbound/broken 可拉」，仍只请求该 URL 一次并 `bindImageFile` 可拉 id，但**本轮新 File 仅在会话生效，不覆盖该 key 既有 IDB 记录**（新 binding 标不持久化，如 cacheNote="not-persisted"/等价 skip-persist，decode 前生效；旧 binding/object URL/旧 IDB record 逐字不动）。其它正常成功路径照旧走 W7d 持久化；刷新后仍由旧记录恢复属预期。验收加该混合同 key 场景断言。M4 两条提醒亦已转给执行方：S=N 时按钮禁用或提示「全部已有本地图片，无需拉取」；真实一次性人工验收须先告知用户并同意，不自动联网。

### 验收（全部实跑；临时脚本只放 `.tmp-tests` 且不入库；真实样本不入库）

1. `node --check` 所有改动/新 mjs = 0；四档 **旧断言全部保留**：`npm test` ≥62、`node scripts/check-ui.mjs` ≥48、`--import` ≥70（修改共用 check-ui，必须实跑）、`node scripts/check-ui.mjs --export` **22**（必须完整实跑）；console/pageerror 0。**新断言条数请报实际，不得改旧期望**。
2. **代理 mock 单测（不访问真实 NGA；注入 fake fetch/短超时）**至少覆盖：合法 `https://img.nga.cn/...` 200 image/png 正常转发（字节一致）；上游 403、567、404 非 2xx 可读错误；200 但 `text/html` 非图片拒；连接/超时错误；**>20MB（含 Content-Length 超限/流中越界）必须为失败、绝不返回 200+截断体（已发 200 头后越界须 destroy）**；上游在 20MB 后断开 / Content-Length 不符也必须失败；畸形/缺失 url、非 http(s)、userinfo、其他 host、`img.nga.cn.evil.com`、IP 均拒绝；同源通过；`Origin` 不同源/`Sec-Fetch-Site: cross-site` 拒绝；重定向到非白名单 host 拒绝（白名单内重定向可测；相对 Location 以当前 URL 解析）；**不转发**入站 `Cookie`/`Authorization`（fake fetch 捕获 headers 无这些）；并发≥3 时上游实际并发≤2（第3个 429 或排队）；响应 `Cache-Control: no-store`；日志不泄漏完整 query（若测）。
3. **前端 `check-ui`（不访问真实 NGA）**：
   - 导入合成 NGA 夹具后**未点按钮不调代理**；提示含「**检测到 N 张正文图（M 个不同地址）**」；点 `#ngaImageFetchButton` 后逐 URL 调代理（注入 fake 上游/mock，记录请求、并发≤2）；进度用「**已绑定 X/N 张**」（N=节点数，不用 URL 数当分母）；同一 URL 多个 assetId 得到同一 File/全部绑定（覆盖重复 URL 组）；一张失败显示可读原因且可重试（汇总「**F 个地址拉取失败，影响 K 张图**」两个数字），其它成功不阻断；重试后成功；成功后刷新仍从 IndexedDB 恢复（沿用 W7d 断言；页面 console/pageerror 0）。
   - **默认不得覆盖已有有效绑定（M4 必须项）**：先给某 asset 建立本地绑定（nonbroken），记录其 binding 关键字段/object URL 字符串/IndexedDB record（含 file 字节或 sha）后执行拉取；断言这些**逐字不变**、没有调用该 assetId 的 `bindImageFile`（可用 spy/等价证据）、面板/汇总含「**跳过 S 张已有绑定**」；未绑定或 broken 的才拉。**本单不提供覆盖开关**。失败不删旧缓存。
   - **截断/中断必须判失败（M4 必须项）**：mock 上游在超过 20MB 后断开（或 200 image/png 但 body 读取 reject / Content-Length 不符）→ 前端必须判失败：**不建 binding、不写 IndexedDB、可读原因、可重试**；不得把部分 blob 交给 `bindImageFile`；之后成功重试可正常绑定。
   - 旧 48/70/22 条全部仍过。
4. **真实一次性人工验收（本机联网，不入 CI）**：用 W7g 真实保存样本经文件导入：提示应为「**检测到 35 张正文图（30 个不同地址）**」且不自动联网；点「拉取正文图片」→ **30 个唯一 URL 全 200 image/\***、**35 个 image 节点/assetId 全绑定**（无 broken）、进度「**已绑定 35/35 张**」、刷新后从 IndexedDB 恢复、pageerror 0；首次未点前确认无代理请求；记录不含 cookie/正文/图片字节的脱敏数字。若真实有 403/567，按可读失败+重试呈现，不绕过、不重试轰炸。
5. `git status` 只允许工单列出的文件；`git diff` 不含 W8/authorid/链接导入实现。完成后回固定 5 行：改动/验收（含新条数）/未完成/不符/建议。

**完成定义**：用户导入 NGA 保存页后看到「检测到 35 张正文图（30 个不同地址）」提示但不自动联网；点「拉取正文图片」后经本地受限纯 Node 代理按 URL 去重、并发≤2 拉回全部 35 张正文图，绑定 35 assetId 且 30 唯一 URL 仅下载一次（进度「已绑定 X/35 张」）；**默认跳过已有有效绑定且不触碰其 binding/IDB（本单无覆盖开关）**；**成功只在 200+image/*+body 完整读完后才 `bindImageFile`，截断/中断/长度不符一律失败、不建 binding、不写 IDB**；成功经既有 IndexedDB 缓存刷新恢复；失败逐图可读可重试且不影响旧绑定/文本；代理对 cross-site、非白名单、重定向越界、非图片、超限、超时、并发等都有可读、安全、有限的处理；旧四档只增不减、无 pageerror、CI 零真实 NGA 请求。W8 与任何页面抓取/登录态不实现。

**W7h 结果（2026-12-18）**：M4 实现复审唯一最终结论：**通过**，允许 commit/push（抽查代理边界+截断必败无误）；已提交 push **6e70161**「W7h：NGA 正文图片代理与拉取正文图片」（8 文件，d5254cc..6e70161）。lead 独立复跑（最终代码）：`npm test` **77/77**（旧62+新15）、`check:ui` **59/59**（旧48+新11）、`--import` **81/81**（旧70+新11）、`--export` **22/22**（旧22）；四档 exit 0、console/pageerror 最终 0（截断场景预期的 1 条网络 ERR 单独计）；未改旧断言、未新增依赖、CI 无真实 NGA 请求。lead 自检另加固混合同 key：只要同 key 有被跳过的 nonbroken 绑定就保护 key（不依赖旧 cache 是否存在/已加载），新 File 仅本次会话、不写缓存；已写 DATA-CONTRACT 并复跑四档。
**真实一次性人工验收（用户在场同意后执行；脱敏数字）**：无登录态新 Chrome context、真实本地服务；导入本机真实 NGA 保存页，未点按钮前代理请求 **0**；提示命中「检测到 **35** 张正文图（**30** 个不同地址）」；点「拉取正文图片」→ 30 个唯一 URL/30 次代理请求、maxActive **2**、耗时 2387ms →「已完成：已绑定 **35/35** 张」；35 个绑定行、broken 0、IndexedDB **30** 条；刷新后「全部已有本地图片，无需拉取（跳过 35 张已有绑定）」、35 行全部「来自上次缓存」、额外代理请求 **0**、IDB 30；pageerror **0**、console error **0**。临时真实验收脚本/日志已删，工作树干净。

---

## W8（完成，M4 通过；真实一次性验收通过）：NGA 链接导入（CDP + 用户登录态，仅楼主，单页/≤20 页）

**状态**：2026-12-18 M4 工单通过 → `w8-executor` 实现 → lead 独立复跑 95/81/103/22 后 M4 实现复审通过 → commit 14d54a2 → 用户在场真实一次性验收发现 2 项修复并修正（d6ba2e4）→ 最终四档 96/82/104/22，真实复跑通过。W7h 已通过并收尾（commit 6e70161/b785244）。

**必须项清单（M4 审阅只看这段；详写/验收见下）**
1. 抓取固定走 CDP 专用可见 Chrome → `page.goto` → 等站点自己的 403→JS 跳转/渲染完成（轮询 `.postbox`，超时失败）→ `page.content()`；**禁止 `context.request.get` 取正文、构造 `rand` 或改请求绕 403/验证码**；登录失效/页码错/验证码即可读失败、不自动重试/不轰炸；页面请求串行且间隔≥1s；页面仅 `bbs.nga.cn`。
2. 仅楼主：始终先用**普通第 1 页 #0 的 UID** 确认楼主（范围不含 1 时只取 1 为确认，不入正文；URL 的 `authorid` 必须等于此 UID，否则拒）；后续页用 `extractBlocks(doc,{expectedUid})`（无 #0 页不盲调）；逐页 blocks/floors 按页序合并后 `linearize` **恰好一次**；行内 `{{img:NNN}}` 必须用累计 `imageStart`（或等价方案）全局连续，不能各页从 001 重来；`floors[].author` 空串用首个 `a.author` href 的 uid 回退成 `UID:<uid>`（绝不取第一个非空文本）；authorid 页 `floors[].index` 是作者页重新编号（非原帖楼号），写入 DATA-CONTRACT+UI 提醒。
3. 范围：单页 + 显式连续页码范围（起始/结束均用户可见，1≤start≤end，**≤20 页**，不做全部作者页）；**抓取阶段逐页累加图片节点数，>999 立即停止后续请求**、报「图片超过 999 张，无法导入；请缩小页码范围。」（不截断、不静默丢、不抓完才报）；取消停止后续页并丢弃候选。
4. 纯事务：抓取+解析只生成只读候选；**任一页失败/登录失效/页码错/取消/超限/重复楼层/validateProject 硬错 → 当前项目、原文、state、localStorage、IndexedDB、画面完全不变**；只有全部页成功→合并→`validateProject` 硬错 0，才 `askDiscardEdits`→`loadProject`；成功后才复用 W7h 提示「检测到 N 张正文图（M 个不同地址）」，**不自动拉图**（用户点既有「拉取正文图片」）。
5. 登录/浏览器：CDP 连**本工具专用、可见的 Chrome**；稳定 profile=`%LOCALAPPDATA%\骰幕\nga-browser-profile`；禁 `--no-sandbox`；不读默认浏览器 cookie/不 `cookies()`/`storageState()`/不打印或返回 Cookie·Authorization；提供「打开专用登录浏览器」与「退出并清除登录」（确认→关专用 Chrome→仅删该 profile 目录）；新增 API 必须同源校验、不落盘、不记录页面内容/登录态。
6. 三入口：新独立「链接导入」按钮+对话框（URL、起止页、进度、取消、可读错误、登录提示/按钮）；旧 `#importButton` 文案改「文件导入」、原文 `#sourceInput` 可见标注「文本导入」，**旧 id/旧行为保留**；不改 parser/renderer/export/html-blocks 旧语义（除本条外的 W8 扩展）；旧四档 77/59/81/22 只增不减。

**依据/事实（W7p 实测 + W7h 已通过）**：NGA 登录态普通页 `page.goto` 首响应可 403，随后站点 JS 自跳到带 `rand` 的 200，约 0.5s 渲染完成；**正文取 `page.goto` 渲染后的 DOM，不可用 `context.request.get` 的未渲染源码**。A 重记：page1 20 `.postbox`、楼主 4 楼（0/6/10/15）、35 图/30 唯一 URL。B：authorid page1 楼层号 0–19、page2 20–39，是**作者页序号**；普通页楼主 13 楼为 0/6/10/15/22/25/29/32/34/35/37/38/39。D：普通页 1–3 各 20 postbox，容器 id 数字=该页显示的楼层号（page2 20–39、page3 40–59）。真实普通页 1576 页 vs 作者页 118 页，约 13 倍；首批不做全部作者页。W7h 已实现/验收：图片 `拉取正文图片` 按钮、`检测到 N 张正文图（M 个不同地址）` 提示、默认跳过已有有效绑定、截断必败、同 URL 去重、IndexedDB 等（**不要重做/改坏**）。**W8 只做 NGA 页面链接导入，不做其它站点、不做同步/自动全页。**

**基线**：W7h 后 HEAD `b785244`，工作树干净；四档 `npm test` **77/77**、`node scripts/check-ui.mjs` **59/59**、`--import` **81/81**、`--export` **22/22**（旧断言不删改期望，只追加；报告实际新增条数）。**允许改动**：`src/core/html-blocks.js`、可新 `src/core/nga-link.js`（纯 URL/范围/合并 helper）、`src/server.mjs`（可新 `src/server-nga-link.mjs` 等 CDP/orchestration helper）、`src/web/app.js`、`src/web/index.html`、`src/web/styles.css`、`tests/html-blocks.test.mjs`、可新 `tests/nga-link*.test.mjs`（或将服务/纯函数测试加到新文件）、`scripts/check-ui.mjs`、`docs/DATA-CONTRACT.md`。**不改** `package.json`/依赖版本、`playwright-core` 已有但不得另装；不改 `parser.mjs`/`timeline.mjs`/`project-validation.mjs`/`image-bindings.js`/`renderer.js`/`export-worker.js`/`scripts/render-video.mjs`、W7h 代理行为、W7g 已通过提取口径（除下述 `extractBlocks` 的向后兼容扩展）、真实样本文件、`docs/HANDOFF.md`/`docs/WORK-ORDERS.md`（规划方写）。

**必读锚点**：
- `src/core/html-blocks.js` 全文 429 行：`nextId` 213–216、NGA 分支 220–269（`mainPost`/`#0` 238–248、`floors.push` 265、`emitBlock` 267）、`linearize` 303–429（⚠️ 它只按 block 出现顺序重建 `imageIds`，**不替换 text 中页内 `{{img:NNN}}`**；`slotByIndex` 对重复 `floor.index` 只取首个 slot）。
- `src/web/app.js`：imports 1–18、state 约 44–80、`loadProject` 266、`askDiscardEdits` 1788–1791、`splitSource` 1793–1852、`handleFile` 1854–1942（NGA `extractBlocks`/`linearize` 1889–1901、提示 1933–1936）、W7h 现有 842–1221/2416–2450、`init` 约 2649 至末尾。
- `src/web/index.html` 82–114（`#sourceInput`/`#importButton`/`#fileInput`/W7h 按钮）、`src/server.mjs` 14–24/101–114/180–376（W7h 同源 helper、代理）、465–523 路由、529（listen 127.0.0.1），`src/core/project-validation.mjs` 的 `validateProject`。
- `scripts/check-ui.mjs` 的 w7h 场景 760–1110（fixture/run/read state 的写法）、实际文件/端口启动、`tests/html-blocks.test.mjs`（纯 linearize 测试）；W7p/W7h 在 WORK-ORDERS 的结论。

### 实现要求
1. **URL 与范围**：接受用户粘贴的 NGA 帖子链接，必须能解析出正整数 `tid`；允许可选数字 `authorid`、`page`，其它查询参数（包括站点自动加的 `rand`）**一律忽略，不照抄/不主动构造**。只接受 http/https、无 userinfo、默认端口、hostname 严格 `bbs.nga.cn`、路径为 read.php 的链接；伪后缀/其它域名/IP/其它站点拒绝并提示。范围用起止页两个整数，`1≤start≤end`、`end-start+1≤20`，必须显式给出（URL 的 page 只作默认/预填，起止字段覆盖它）；不做「全部」/自动翻全帖；`page` 非法/页码错可读失败。
2. **专用 Chrome / 登录**：CDP 连接固定回环端口（W7p 用 9333）上的专用可见 Chrome，`chromium.connectOverCDP` 后只用该 context 的 page（不建新 profile/不读默认 Chrome profile/cookie 库）。profile 目录固定 `%LOCALAPPDATA%\骰幕\nga-browser-profile`；测试可注入临时目录。提供「打开专用登录浏览器」：只启动一个带独立 profile、`--remote-debugging-port=9333`（绑定 127.0.0.1）的 Chrome 窗口；**产品化禁止 `--no-sandbox`**。首次/失效由用户在该窗口手动登录 NGA（页面给操作说明，不存密码、不自动登录取 cookie）。**禁止** `context.cookies()`/`storageState()`/读 Cookie 库/把 Cookie 或 Authorization 写日志/JSON/错误；不打印页面正文。提供「退出并清除登录」：确认后关闭专用 Chrome（CDP `Browser.close` 或我们自己启动的进程）→ 仅删除该固定 profile 目录（严格校验路径，不能删其它路径）；无专用 Chrome 时也能清理残留。若 CDP 未开/端口被占用/连接失败，给可读中文指引，不杀/不连接其它无关浏览器；任务只开自己的临时 page 且结束关闭，不关闭用户其它标签。
3. **抓取循环（串行 + 等待渲染 + 只读）**：所有页用 `page.goto`（或同等的真实导航），**绝不用 `context.request.get`/fetch 拿正文页**；不主动构造 `rand`、不改请求头绕过 403/验证码、不做 `route` 改响应。每页：导航后等站点自己的 JS 跳转和渲染完成——轮询 `.postbox`（以及 NGA 正文根 `.postcontent.ubbcode`/`[id^=postcontentandsubject]`）存在且稳定，快速情况≤1s，上限 10–15s；**首个文档 403 是已观测的正常中间态，不能立刻判失败**。超时/仍无 `.postbox`/页面是访客或验证码/导航错误 → 整单失败并给「未登录或登录失效，请打开专用登录浏览器登录后重试」/「该页无法读取（页码可能错误）」这类可读提示；**不自动重试、不连续重发**。相邻两页请求之间从上页完成到下一页 `goto` 至少等 1s（建议 1000–1200ms）；不得并行 `goto`。每次失败/取消停止后续页（取消后不再导航；可放弃当前等待），丢弃已取页。`page.url()` 最终 hostname 必须仍是 `bbs.nga.cn`，页面最终内容是渲染后 DOM，`page.content()` 交给 DOMParser/extract（或等价在页面中提取纯 blocks/floors 后回传，但不得取未渲染源码）。
4. **只楼主确认与 `expectedUid`**：无论输入哪种链接，先取**普通第 1 页**（`read.php?tid=…&page=1`，不带 authorid）的 `#0` 楼 UID 为楼主 UID；不能取第一个 postbox、不能取回复里的 author。若为普通页模式且请求范围包含普通第 1 页则可复用这次内容；其它情况（普通页范围不含 1，或任何 authorid 模式）普通第 1 页只确认 UID，不进导入正文（这次请求也算串行限速与进度）。拿不到 `#0`/UID 即失败。URL 带 `authorid` 时它必须与这个楼主 UID 严格相等，否则可读拒绝（不是本帖楼主，不导入）；其后按 authorid 页取请求范围的页（可以 page≥2 单独起，因为已有 expectedUid）。普通页模式后续页也统一用 expectedUid 过滤。`extractBlocks(doc, options)` 增加向后兼容的可选参数（名字可等价）：`expectedUid`（有它时无 `#0` 也能按该 UID 过滤；若该页出现 `#0` 但其 UID 与 expectedUid 不一致 → error，不猜；无 expectedUid 且无 #0 时**保留原错误**「未找到主楼（#0），无法确认楼主，请保存含第 1 楼的页面」）；`imageStart`（见下）。验证只保留该 UID 的楼；某页没有楼主楼但 `.postbox` 有效不是失败（0 楼可导入），但页面无效/无 postbox 才是失败。
5. **author/楼层号口径**：NGA 楼层的 `author` 必须取**首个 `a.author`** 的 href `?uid=数字` 为 uid；文本为空/空白时回退 `UID:<uid>`，有文本保留原文本（W7g 保存页的 `UID:62428443` 不变）。**禁止**为填 author 去取后续第一个非空 `a.author`（那是被引用者）。可以在 `extractBlocks` 的 NGA 分支改 author fallback（并加测试），确保 W7g 现有断言值不变。`floors[].index`：普通页＝该页显示的原帖楼层号（稀疏，只楼主）；**authorid 页＝作者页重新编号序号，不是原帖楼层号**（实测 page1 0–19、page2 20–39）。必须在 `docs/DATA-CONTRACT.md` 写清此语义，并在链接导入对话框可见提示（含 authorid 的链接按作者页导入、楼层编号只代表作者页序；不要展示/承诺原帖楼号；如将来要原帖楼层号，需走普通页+客户端 UID 过滤，首批不做全作者页）。
6. **合并 + 全局重编号（关键）**：逐页调用 `extractBlocks(doc,{expectedUid,imageStart: 已累计图片数})`，页内每个 `nextId()` 得到的编号要接在上页图片数之后；**不能每页从 001 重新开始**（`linearize` 只重算 assets 的 id，不会替 text 里的 `{{img:NNN}}` 改号）。每页仅对过滤后的 blocks 计数；把各页 blocks/floors 按请求页序（同一页内 DOM 顺序）append；**全部页成功后才 `linearize(mergedBlocks,mergedFloors)` 恰好一次**，不得各页先 linearize 后拼 offset。合并/过滤后检查同 `floor.index` 跨页无重复（有重复可读 error，不依赖 `slotByIndex` 首个 slot 丢块）。不按 floor.index 重排 blocks（正文顺序=页面发帖顺序）。验证所有图片占位全局 001..n 无重号、与 assets[].id 对应、每个 `origin.offset` 指向合并 text 的真实占位、`origin.floor` 正确；W7g 单页默认路径/既有数字不变。
7. **999 图硬限/20 页硬限**：范围 >20 页在任何抓取前拒；抓取每取完/解析一页即把该页楼主图片数累加，**一旦累计 >999 立即停止，不再导航下一页**，丢弃候选，提示包含「图片超过 999 张，无法导入；请缩小页码范围。」；不得截断到 999、不得静默丢页/丢图、不得先抓完再报；999 整不算超限但后续仍按 validate。若 URL/tid 异常或页数超出帖子总页/空页，按可读失败；不自动翻过范围、不把 `authorid` 当全帖。
8. **成功事务/失败零副作用**：抓取/解析/merge/validate 全部在候选数据上做，**不调用 `loadProject`/不写 state.sourceInput/不写 localStorage/不写 IndexedDB/不碰现有 imageBindings/DOM/画面**；唯一 UI 变化是对话框进度。全部页成功→合并→`validateProject`（含 warnings 仅展示，硬 errors 必须 0）→`askDiscardEdits("导入 NGA 链接")` →用户确认→`loadProject(candidate)`；若 `loadProject` 失败按 R2a 事务保持原项目。任一页失败/登录失效/验证码/页码错/取消/超限/重复楼层/解析异常/校验硬错/用户取消确认→**当前项目、原文、标题、nodes/assets、绑定、localStorage、IDB、画面全部不变**（无半成品、无部分绑定、无缓存写入），可读中文 toast/状态，可重试；不要自动重试/自动拉图。成功后现有图片绑定逻辑保持（默认无绑定），仅追加 W7h 检测提示「检测到 N 张正文图（M 个不同地址）」（N 节点/M 去重地址，仅当>0），由用户点「拉取正文图片」；若这些图已有旧绑定按 W7h 默认跳过规则，不覆盖。
9. **API/安全**：链接导入由本地 Node 服务经 CDP 执行（浏览器端不能直接做）。新增的启动/查询/取消/打开登录/清除登录 API 都要**同源校验**（origin/Sec-Fetch-Site，缺证据/跨站拒），只接受 JSON，不提供任意 URL/host/路径参数；服务端只允许导航 `https?://bbs.nga.cn/read.php?...tid=数字...`（可经 URL parser 构造，不得用户直接给任意 URL），页面仅 `bbs.nga.cn`；图片仍只走 W7h `img.nga.cn` 代理。任务状态存内存、结束清理；不把页面 HTML/正文/cookie/登录资料落盘或写入日志。并发：同一时刻只允许 1 个链接导入任务（第二个给可读 409/429）；取消/结束释放。若使用作业轮询，不要泄露给跨站；GET 状态也不得省略同源校验。页面中不执行注入任意站点脚本/不eval外来 HTML。
10. **三入口 UI**（用固定 id 方便 check-ui）：`#linkImportButton`（文案「链接导入」，单独放在现有导入按钮旁）→打开 `#linkImportDialog`/等价可访问对话框；含 `#linkImportUrl`（URL）、`#linkImportStartPage`、`#linkImportEndPage`（起止页数字）、`#linkImportSubmitButton`（开始导入）、`#linkImportCancelButton`（取消）、`#linkImportProgress`（`role=status`/aria-live，显示当前第 k/共 n 页、已抓/已筛/图片累计/结果）、`#ngaBrowserOpenButton`（打开专用登录浏览器）、`#ngaBrowserClearButton`（退出并清除登录）和登录/authorid 语义提示。现有 `#importButton` 文案从「导入」改「文件导入」（其 id/click/`#fileInput`/行为不变）；`#sourceInput` 保持 id/旧行为并在其可见的原文区标签/说明明确写「文本导入」（aria/说明不得破坏旧 DOM 选择器；现有拆解/保存行为不变）。所有新控件要有中文可读 title/aria；点击开始前 URL/范围校验错误可见；进行中防重入、显示进度与取消；成功后关闭对话框并 toast 导入楼数/图片数提示；取消或失败后当前项目不变、可再次打开；`Escape`/关闭对话框若进行中要取消任务（不能后台继续）；成功后 dialog 关闭。不得新增「全帖/全部作者页」选项。
11. **文档**：`docs/DATA-CONTRACT.md` §7 追加 W8：链接 URL 接受形状/范围上限、CDP/渲染后 DOM（不可 request.get）、登录 profile 固定路径与清除入口/不读 cookie 的安全口径、只楼主确认/expectedUid/imageStart/一次 linearize、`floors[].author` 回退、**authorid 楼层号=作者页重新编号不是原帖楼层号**、999 当页累加即停、事务失败零副作用、三入口 UI 与旧 id 保留、提示/不自动拉图。不写实现私有日志。也可在 checkout 外部临时纪要但仓库以 DATA-CONTRACT 为准。
12. **不做**：不改 W7h 图片代理默认语义，不改 W7g 保存页提取（除向后兼容 extension），不做其它站点/登录自动化/验证码破解/全作者页/自动全部页，不改导出/渲染/时间线/旧架构；不新增依赖；不自动联系 NGA 或真实登录。

### 验收（全部实跑；临时脚本/日志只放 `.tmp-tests` 且跑完删；真实样本/内容不入库）
1. `node --check` 所有改动/新 mjs、`git diff --check` 通过；四档 **旧断言全部保留**：`npm test` ≥77、`node scripts/check-ui.mjs` ≥59、`--import` ≥81、`node scripts/check-ui.mjs --export` **22/22** 实跑；新条数报实际。CI/自动测试**零真实 NGA 请求**（注入 fake CDP/page-fetch 或合成 HTML），不得启动用户登录 profile；console/pageerror 0。
2. **纯函数/Node 测试（合成）**：URL/范围：合法普通、合法 authorid + page；拒非 bbs.nga.cn 伪后缀/IP/userinfo/端口/非 http(s)/缺 tid/非数字/过大或 start>end/超过20页；输入 URL 的 rand 不进入待抓 URL。`extractBlocks`（可在 check-ui 的浏览器页执行）：无 expectedUid 且无 #0 仍原 error；传入 expectedUid 的无 #0 第2页能被过滤出楼主；`#0` UID 与 expectedUid 不同则 error；author 回退 `UID:<uid>` 且后续引用者 `a.author` 文本不干扰；`imageStart` 跨页 placeholder 编号全局连续。`linearize` 合并测试：两页分别有行内/独立图，合并后恰好一次 linearize，assets id 全局连续、text 的 `{{img:NNN}}` 与 id 一一对应、origin.offset/floor 正确（不能只换 assets id）；重复 floor.index 拒绝。
3. **抓取/事务 mock（CI，不碰真实网）** 至少覆盖：单页普通；多页普通（含其它读者，只留楼主、页序 = 正文序）；普通范围不含第1页 → 先取 page1 只是确认 UID、未导入其正文；authorid 模式（page2 起可用，floor 仍是作者页重编号；authorid≠#0 UID 拒）；登录失效（403 挂起/无 postbox→可读，不重试）；验证码/页面错、页码错/空页、导航失败、超时；取消（不再请求后续页）；范围 20 页允许、21 页前置拒；**累计图片 999 允许、>999 在下一页前立停**并提示缩小范围；重复楼层；validateProject 硬错；成功必须先 `askDiscardEdits` 再 `loadProject` 且后续旧功能正常；**任一上述失败/取消/用户取消确认后，快照（state.project/source/title/assets/bindings/localStorage/IDB/画面）逐项等于调用前**；成功后只提示 W7h 图像检测、不自动发图片请求；同源/跨站在新 API 一律 403、不任意 URL/不落盘。
4. **check-ui UI**：三入口文案/旧 id 保留：`#importButton` 文案「文件导入」且旧文件导入仍生效、`#sourceInput` 可见「文本导入」；新 `#linkImportButton`+dialog 控件/aria/进度/取消可见；用注入 mock 页面走完整 dialog：URL+范围→进度→成功导入→toast 检测提示→旧绑定/缓存不受影响；失败/登录失效/页码错/取消的对话框可读且当前项目完全不变；重复点击/任务中再次发送不会并发；"退出并清除登录"仅在测试临时 profile 上确认→目录删除、其它路径不动；authorid 提示可见（楼层号非原帖）。旧 59/81/22 条全过。
5. **真实一次性人工验收（用户在场且明确同意后才做；不自动、不入 CI；脱敏留证）**：用本机可见专用 Chrome 的稳定 profile 由用户手动登录 NGA（不打印/不保存 cookie）；取一条真实帖子链接做小范围（建议普通页 1–2 或 authorid page 1–2，遵守 ≤20 页/限速≥1s），记录：页面数、成功页数、导入 floors 数/正文节点数/图片数、是否仅楼主、是否无噪声、是否需再次登录、耗时、pageerror；不得记/贴 cookie、完整 URL 查询外的账号信息、正文全文或图片字节。若真实站点有 403/验证码/登录失效，按可读失败呈现，不绕、不重试轰炸，回报结果再定是否重试。真实失败不能伤当前项目；真实成功后不自动拉图（只有「拉取正文图片」按钮/提示）。临时 profile/脚本/日志不进仓库，完成后清理（真实 profile 是否保留按用户选择/「退出并清除登录」）。
6. `git status` 只允许工单列出的文件；不 commit/push（等 lead 自检/ M4 唯一结论）。完成后回固定 5 行（改动/验收含新条数/未完成/不符/建议）；如与工单口径冲突直接报，不自行放宽。

**完成定义**：用户可点「链接导入」输入 NGA 帖子 URL 和显式起止页（≤20），由本地 server 的专用 CDP Chrome（登录态）串行 page.goto 并等待站点渲染后取 DOM；先以普通第1页 #0 确认楼主/校验 authorid，逐页按 UID 只留楼主，逐页带全局 imageStart 编号，合并 blocks/floors 后只 linearize 一次；全局占位/资产/offset/楼层号正确（authorid 语义只称作者页序号），author fallback 为 UID；累计 >999 即时停；所有失败/取消/超限/校验硬错都零副作用，只有全部成功才确认→loadProject；成功后 W7h 检测提示/手动拉图，不自动拉图。现有文件导入/文本导入/旧四档与 W7h 行为不变；不自动访问真实 NGA，真实验收按用户在场另行留脱敏数字。

**W8 结果（2026-12-18）**：M4 工单通过后由 `w8-executor` 实现；lead 独立复跑 95/95、81/81、103/103、22/22，M4 实现复审唯一结论通过（抽查安全边界：URL 模板/正整数校验、清除目录严格校验、CDP commandline profile 比对；非阻塞：injected 只校验 basename、buildNgaPageUrl 将来放宽需改 URLSearchParams）。已提交 push **14d54a2**「W8：NGA 链接导入…」。**真实一次性验收（用户在场并手动在骰幕专用 Chrome 登录 NGA 后）**又发现并修复 2 项，提交 push **d6ba2e4**：
1. 普通 Chrome 未带 `--enable-automation` 时 `Browser.getBrowserCommandLine` 报错，旧 `browserUsesProfile` 吞错→false，会误拒正常专用 Chrome。修复：回退 `SystemInfo.getInfo().commandLine` 解析同一 `--user-data-dir=` 并严格比对固定 profile；新增 Node 单测（96/96）。仍不读/不记 Cookie，仍禁 `--no-sandbox`。
2. 真实普通页 1–2 导入得 `linear.assets=116`，但项目实际 image 节点/assets=115（`source.text` 116 个占位中 115 独占行、1 个为行内 `{{img:NNN}}`，按既有合约留正文不拆节点）。旧成功 summary 误用 `linear.assets.length` 报 116，与 W7h 检测 115 矛盾。修复：summary 改按候选项目 image 节点数（=项目 assets 数）；新增 check-ui 行内+独立图夹具（summary 与检测均为 1，不能误报 2），DATA-CONTRACT 已记口径。
**真实验收最终脱敏数字（tid=39582158，普通页 1–2；用户手动登录；无 cookie/正文/图片字节留证）**：对话框 1–2 页生效；两次 `next`（确认普通 page1 复用 + page2），页面真实 page.goto 串行（≥1.1s）；成功「已导入 NGA 链接：13 楼、115 张正文图（仅楼主）」；随后 W7h 提示「检测到 115 张正文图（105 个不同地址）」，**未点「拉取正文图片」→ `/api/nga-image` 请求 0**；项目 nodes 444、images/assets 115、unique src 105、warnings 0；116 个占位中 115 独占行+1 行内；dialog 成功关闭；pageerror 0、console error 0；无 confirm（当前无 dirty 修改）。真实验收发现环境限制：DSH 子进程令牌下由服务 spawn 的可见 Chrome 因 crashpad/系统访问限制启动失败（`browser/open` 503；我们试过 Start-Process/Explorer/WMI 均被同一令牌限制，未用 `--no-sandbox` 于产品/稳定 profile，仅曾用临时 ASCII profile 做过诊断）；最终改由**用户在桌面手动执行相同 Chrome 参数（无 `--no-sandbox`，独立固定 profile）**登录，产品 `connectOverCDP` 连接/导入全通。普通用户在桌面终端运行 `browser/open` 预期正常，但本 DSH 运行环境未见证自动启动；真实登录会话/临时 profile 已按用户同意处理，临时脚本日志已清。
**最终四档（lead 独立实跑，最终 d6ba2e4 工作树；exit 0）**：`node --test tests/*.test.mjs` **96/96**（77+18+1 回退单测）；`check:ui` **82/82**（59+22+1 行内计数）；`--import` **104/104**（81+22+1）；`--export` **22/22**（首次因 Windows 对刚写文件的瞬时锁 EPERM 在退场清理失败，等待/删除后单独重跑通过，非断言失败；日志/临时产物已清）。旧四档 77/59/81/22 → 96/82/104/22，只增不减；无新增依赖；CI 零真实 NGA。工作树干净，已 push d6ba2e4。

**M4 最终接受与清除登录（2026-12-18）**：M4 最终结论：接受 d6ba2e4/024f027 为 W8 最终通过记录，无未关闭必须项（抽查 profile 回退：两条路径失败或无 `--user-data-dir=` 一律拒绝、不关其它浏览器，`comparablePath` 严格相等，正则不误匹配；export 首次 EPERM 属 Windows 瞬时锁；非阻塞：命令行多 user-data-dir 只取第一个，端口 9333 只能被一个浏览器占用）。**唯一环境未竟项明确记录**：`browser/open` 自动启动专用 Chrome 未在本 DSH 子进程令牌环境验证成功（503）；验收时由用户桌面手动以同参数启动（无 `--no-sandbox`），普通桌面终端预期可用但未见证；不得记为已验证，也不得为此加 `--no-sandbox`。用户选择“关闭并清除登录”后：产品经 CDP `Browser.close` 已关闭专用 Chrome（9333 无监听、Chrome 0），固定专用 profile 已不存在；因本 DSH 沙箱限制工具删除（含一次技术失败），最终由用户在桌面运行只 `rmdir` 该固定目录的临时批处理完成，随后临时批处理已删。当前基线：**HEAD 024f027，四档 96/82/104/22，工作树干净**；W8 关闭，后续如开新单照旧“必须项清单/≤15行自检表最前/不贴 diff”。
