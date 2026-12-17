# 骰幕数据契约 · `dice-reel.project/0.1`

这是 M0 演示的版本化项目格式。它只描述**已经存在的安科原文怎样被拆解、怎样被呈现**，不负责生成剧情或随机数。预览与导出都只读同一份项目对象。

> 只有要改解析、字段或保真规则时才需要读这份契约；接手流程与省 token 约定先看 [HANDOFF](HANDOFF.md)。

## 1. 两个平面

| 平面 | 字段 | 谁可以改 | 用途 |
|---|---|---|---|
| 原文证据 | `raw`、`sourceStart`、`sourceEnd`、`roll.rawValue`、`roll.total`、`roll.options`、`roll.chosen` | 只有重新拆解原文才整体更新；编辑器没有重掷或改数入口 | 回查“这是原文哪几个字”“原记录的骰值是多少” |
| 展示分镜 | `kind`（非骰点段）、`text`、`speaker`、`expression`、`scene`、`duration`、`onScreen`、`theme.style` | 人工可改；可撤销、重做、自动保存 | 决定画什么、怎么说、停多久、用哪套皮肤 |

`source.text.slice(node.sourceStart, node.sourceEnd) === node.raw` 是核心不变量。原文输入只把 `CRLF` 归一成 `LF`，之后所有位置以此为准。

## 2. 项目顶层

```json
{
  "schema": "dice-reel.project/0.1",
  "title": "雾港夜班邮局",
  "subtitle": "一封写给明天的信",
  "cover": { "kicker": "潮声小路 · 安科试作", "duration": 3.4, "seal": "原文保真重演" },
  "source": { "text": "……归一化后的完整原文……", "format": "plain-text", "title": "雾港夜班邮局", "characters": 541, "paragraphs": 13 },
  "theme": { "style": "novel" },
  "export": { "width": 1920, "height": 1080, "fps": 30 },
  "nodes": [],
  "warnings": [],
  "assets": [],
  "meta": { "rollCount": 2, "scene": "十三号码头 · 雨夜", "backgrounds": ["rainPier", "postOffice", "ticketWindow", "dawnHarbor"] }
}
```

- `assets`（W7a，2026-12-17）：图片提示数组，可缺省（`normalizeProject` 读入时补 `[]`），详见 §7；本地文件绑定不在这个字段里（本次选择在内存，成功的副本缓存在浏览器 IndexedDB，不写项目数据）。
- `theme.style`：`novel` 视觉小说或 `collage` 漫画拼贴。它只影响画面函数的选择，不改变节点、骰值或时间线总长。
- `export`：界面把 1920×1080 或 1280×720 写回项目；服务端导出脚本也强制只接受这两种 16:9 画幅。
- `warnings`：`{ code: "REVIEW", nodeId, line, message }`。有疑问的记录保留原值并进入待人工核对，不自动修正。
- `meta`：解析时生成的摘要提示（骰点数量、首个场景、内置背景 ID）；渲染器不依赖它当证据，以 `nodes/roll` 为准。

## 3. 节点

节点按原文顺序排列，`id` 在项目内稳定（`line-001`…）。`kind` 决定它在画面里的表演类型。

| `kind` | 含义 | 演示版能否人工调整 |
|---|---|---|
| `narrative` | 叙事、旁白、画外字幕 | 文案、时长、背景、进入成片开关 |
| `dialogue` | 对白；有说话人名牌与演示立绘 | 文案、呈现为对白/叙事、说话人、表情、背景、时长、进入成片开关 |
| `choiceRoll` | 选项骰；题面、候选集合、记录值决定命中项 | 背景、时长；骰值与命中项只读且镜头固定保留 |
| `checkRoll` | 数值骰带阈值说明，例：`1d100：57+15=72（高于60…）` | 背景、表情、时长；骰值、加值、总值、阈值关系只读且固定保留 |
| `valueRoll` | 数值骰，没有阈值说明 | 同上，仅展示记录值 |
| `aside` | 作者手记、场外碎碎念；默认不参与骰点识别 | 文案、时长、是否上屏；默认 `onScreen: false` |
| `image` | 图片占位符；独占一行的 `{{img:NNN}}`（仅 001–999）解析而来，`assetId` 对应编号 | 只读编号/无字幕字段；W7a 可绑定本地图片（缩略图/状态/手动兜底）；W7b 起已绑定图在预览/导出画真图，未绑定仍占位卡；W7d 起成功选择按 src key 缓存在本机 IndexedDB，刷新/重拆可自动恢复并显示来源 |

常用字段：

```json
{
  "id": "line-008",
  "kind": "checkRoll",
  "line": 25,
  "raw": "年糕的夜视【1d100：57+15=72】（高于60就能看清售票处里的动静）",
  "sourceStart": 330,
  "sourceEnd": 368,
  "scene": "rainPier",
  "sceneName": "十三号码头 · 雨夜",
  "speaker": null,
  "speakerId": null,
  "text": "年糕的夜视",
  "expression": "focused",
  "onScreen": true,
  "duration": null,
  "edited": false,
  "roll": {}
}
```

- `text` 是可上屏文案，剥离了骰式、括号阈值或“年糕：”前缀；`raw` 永远保留原行。
- `edited` 只表示该段字幕被人工校对过，界面会明确提示；它不会改 `raw`。本演示不自动改写原文。
- `duration: null` 表示按文本长度/表演类型自动估算；设置正数即手动覆盖。片头时长单独在 `cover.duration`。
- `sceneName` 是可读场景签。切换“画面场景”时，会把签改成所选内置背景的名称，原文 `raw` 不变。
- `speakerId` 为 `niangao` 或 `xiaodeng` 时才绑定演示立绘；其它说话人保留名牌，不伪造立绘素材。M0 的默认角色是原创橘猫邮差年糕和纸灯小灯。
- 骰点镜头不提供 `onScreen` 开关；界面把其进入成片视为固定。手记、普通叙事、对白可以通过开关从时间线暂时略过，仍保留在项目里。
- `image` 节点保留 `raw/sourceStart/sourceEnd`，`text` 为 `""`，`assetId` 是 `001`–`999` 的字符串；自动时长 3.2 秒。`{{img:000}}` 与行内占位不生成节点、按普通文本保留；W7a 后可绑定本地图片（绑定不进项目 JSON），W7d 起成功的图片副本按 src key 缓存在本机 IndexedDB（同样不进项目 JSON / localStorage）；W7b 起绑定成功且解码完成则预览/导出画真图，未绑定仍占位卡。

## 4. `roll`：只读证据的结构

下面把选项骰与数值检定的 `roll` 字段合在一个示例里方便说明；实际每条 `roll` 根据类型只带 `options/chosen` 或 `check`。

```json
{
  "notation": "1d100",
  "count": 1,
  "sides": 100,
  "rawRhs": "57+15=72",
  "rawValue": 57,
  "modifier": 15,
  "modifierExpression": "+15",
  "total": 72,
  "status": "locked",
  "options": [],
  "chosen": null,
  "check": {
    "op": "gt",
    "phrase": "高于",
    "threshold": 60,
    "sourcePhrase": "高于60",
    "hint": "高于60就能看清售票处里的动静",
    "passed": true
  }
}
```

- `notation` 是骰式本身；`rawRhs` 是括号里的原写法；`rawValue` 是字面骰面，`modifier` 是后续加减项的代数和，`total` 是原文写出的总值。例：`57+15=72` 解析为 57、15、72；纯 `76` 解析为 76、0、76。
- `status: "locked"` 表示通过了范围、算术、候选区间检查。任何问题进入 `"warning"`，字段保留解析到的数字或 `null`，不补值。例：缺骰值 → `rawValue: null, total: null`；`1d6：9` → 保留 9 并标越界；`40+20=61` → 保留记录值并把矛盾写出。
- `check.op` 只认文本里的关系：`gt` 高于/大于、`gte` 不低于/达到、`lt` 低于/小于、`lte` 不超过/不高于。`passed` 由 `total` 与阈值计算，等值边界按原文关系严格区分；没有阈值时 `check` 为 `null`，不擅自判断成功/失败。
- 选项骰的 `options`：`{ from, to, label, raw }` 的源顺序数组。单项候选 `from === to`；分组写成 `5–8` 时保留同一组。`chosen` 指向包含 `rawValue` 的那一项，重复文案也按数值区间/序号选，不按文案或作者期望挑。找不到则为 `null` 并标待核对。
- 渲染器不会调用 `Math.random()` 或任何故事随机源。滚动过程中的中间数字只是确定性的视觉装饰；到固定时刻必须落回 `rawValue`，总值必须落回 `total`。

## 5. 时间线与渲染

`src/core/timeline.mjs` 的 `deriveTimeline(project)` **派生**时间线，不写回项目：

```
片头(titleCard, cover.duration)
→ 对每个 onScreen !== false 的 node：{ id, nodeId, kind, start, duration, end }
→ total
```

`src/web/renderer.js` 的 `drawFrame(canvas, project, time, images = null)` 是唯一画面入口；预览和导出均调用它，所以改一条字段、换皮肤、拖动时间线、导出的帧一致。**W7b**：第 4 参 images 可选，是 assetId→已解码 HTML Image 的 Map 或对象；缺省、没有该 assetId 或图未就绪时走原占位卡；有效图按原比例 contain 在最大 1120×620 的居中区域（圆角+描边+阴影，底部在图外小号「图片 {{assetId}}」）。预览传 `state.imageElements`，导出 worker 传预载解码的 images Map；images 不进项目 JSON。动画的随机感来自时钟与固定种子函数 `seeded(i)`，它只布置雨线/光斑/滚动装饰，不写任何故事数字。

## 6. 演示版文法与不支持项

支持：

- 段落标题：`# 片名`；场景签：`【场景：旧邮局 · 柜台】` 或 `## 场景`。
- 说话人：`名字：内容` / `名字:内容`，名字 1–10 个中文/字母；`旁白：`、`画外音：` 会被归到叙事。
- 骰式：`【1d10：2】`、`[D10=6]`、`【1d100:57+15=72】`、`【d100=70-5=65】` 等单颗骰。括号、冒号、等号全半角均可，加减值可有可无。
- 候选行：紧接在骰点行后的连续编号行，如 `1 …`、`4-6 一组文字`、`5–8. 另一组`。至少两行且数字区间覆盖到记录值才命中；否则待核对。
- 阈值提示：记在骰式后紧随的括号里，如 `（高于60就能…）`、`(不低于70…)`、`低于60` 等。
- 作者手记：`作者碎碎念：`、`作者手记：`、`作者的话：`、`场外手记：`、`PS：` 开头。默认场外，可人工决定是否作为信纸上屏。

M0 明确不做/不保证：

- 不识别“纯粹提到骰子”的规则文字为已发生骰点；但若规则文字里直接出现无值的 `【1d100】`，保守进入待核对，而不是假装没看见。
- 多骰合计只按原记录展示并标待核对；不拆每一颗骰。多骰同列、批量好感骰、嵌套补骰链、点数对抗、真正战斗回合、人物卡/规则卡版式都不在 M0。
- 不做语义模型分类、不调用图像/语音模型、不抓取论坛。未提供图片/音乐：四幅场景和两位角色是本项目用 Canvas 路径画的原创演示资产；默认成片是静音画面。
- 这不是完整制作器的验收；它是按批准范围先做出的一条可实际运行、可修改、可回放的 M0 味觉样片。

## 7. 导入扩展的当前实现（W1–W4R、W7a、W7b、W7c、W7d、W7e、W7f、W7g、W7h、W8、R2b、W4b，2026-12-18）

- 已能读回 `dice-reel.project/0.1` 项目 JSON；`.txt/.md` 文本按 UTF-8（失败再 GBK/GB18030）导入，2 MB 上限，非文本拒绝且不改当前项目；`.html/.htm` 单文件网页上限 20 MB，经 `DOMParser` → `extractBlocks` → `linearize` 后把文本交给原来的拆解流程，不下载远程图片、不抓网页。
- `src/core/html-blocks.js` 的 `extractBlocks(doc)` 返回 `{ blocks, floors }`，`linearize(blocks, floors)` 返回 `{ text, assets, floors }`。W4R（2026-12-17，M4 通过）后：先认骨碌碌楼层卡 `[class*="ContentCard_card"][id="floorN"]`（index=楼层号，author=`[class*="AuthorDetails_infoWrapper"] strong`），只从 `[class*="FloorContent_richText"]` 正文根取块，并跳过 `RichTextParagraph_inlineCommentNumber` 与 `RichTextParagraph_menuBtn`；没有卡片时仍走 `article`（`data-floor`/`data-author`）→ `body` 兜底，跳过 nav/footer/script/style/signature 等，`<br>` 保留为换行。真实前 12 楼样本核对：12 层、作者均王子2326、17 张正文图（无头像）、2298 字、17 个占位。**注意：这里的 `author` 是页面上显示的书籍作者，不是楼层作者语义。**
- **`linearize` 的 `origin.offset`（W4b，2026-12-17）**：`assets[i].origin.offset` 是这张图真正生成的 `{{img:NNN}}` 在 `text` 里的起始字符下标（`text.slice(offset, offset + 11)` 即对应占位符）。独立图（`block.inline !== true`）按结构化行位置计算：`楼层起点 + 该行在楼内拼接文本中的行内起点`（前面各行长度加每个换行 1），不做字符串搜索。行内图优先用图片块上的可选 `textOffset`（`extractBlocks` 的 `emitBlock` 按折叠长度算术写入：占位符在所属文本块折叠后文本里的下标，含 `<br>` 产生的换行与中间空行，前导空段不贡献宽度）；手写 blocks 缺少或无效 `textOffset` 时只在所属文本块行内 `indexOf` 回退，找不到即 `-1`，绝不回退到全文搜索。**手写 blocks 的行内图应提供正确的 `textOffset`；若缺失且同块内有更早的同 id 字面占位，块内 `indexOf` 仍可能指向字面量（生产路径 `extractBlocks→linearize` 始终带 `textOffset`，不受影响）。** `floor` 不在 `floors` 元信息里的孤儿图片块 `offset` 恒为 `-1`（不是 `null`，`origin.floor` 仍是它的原 floor 号）；空楼层/尾随空楼层仍为零宽，楼间 `\n\n` 仍归前楼，重复 `data-floor` 的块仍全部进第一个同名 slot、后续同名 meta 零宽。`text` 的拼接口径、floors 区间零点与衔接、`assets` 其余字段都不变。
- **W7a 的 `project.assets`**：数组元素 `{ id, src, alt, width, height }`，按 image 节点出现顺序/`assetId` 对应。`id` 是 `001`–`999` 字符串；`src`/`alt` 从 HTML 导入的 `linearize(...).assets` 取（没有就 `""`），`width`/`height` 没有就 `null`。旧项目缺这个字段时 `normalizeProject` 补 `[]`。`assets` 可为空，不是渲染必需。floor/author 与其它线性化信息仍不进项目 JSON；`source.floors`、`source.marks` 不是当前字段。**W7c（2026-12-17）**：手动编辑 `#sourceInput` 后点「拆解为分镜」（`splitSource` 未显式传 `imageAssets`，默认 null）会继承**当前项目同 id** 的 src/alt/width/height；HTML/TXT 文件导入仍用本次显式传入的 assets（TXT 显式 []，不继承旧项目）。assetId 取原文 `{{img:NNN}}` 的编号本身，不因重拆/截取中段/删行/乱序而重排，所以按 id 继承不错位；重复编号共享同一 src 与绑定。
- **图片绑定的 IndexedDB 本机缓存（W7d，2026-12-17）**：`state.imageBindings` 仍是内存 Map（assetId → binding），每条 `{name,size,type,url,file,key,source,cacheNote}`；`state.imageElements`（assetId→已解码 HTMLImageElement）也仍是会话内存。`source` 区分 `"session"`（本次页面选的）与 `"cache"`（从 IndexedDB 恢复的）。有效绑定的状态文案带来源：「已绑定 · 文件名 · 本次选择」/「已绑定 · 文件名 · 来自上次缓存」；本次会话无法落库（src key 为 null、单图超 20 MB、当前项目总量超 300 MB、IndexedDB 写入失败）时追加「· 未写入缓存」；broken 仍显示「无法显示 · 文件名（请换一张）」。图片副本存在浏览器 IndexedDB 数据库 `dice-reel-image-bindings`（version 1、object store `bindings`、keyPath `key`），record 为 `{ key, file, name, type, size, savedAt }`，`file` 是 File/Blob 快照；`key = imageMatchKey(src)`（不是 assetId），objectURL/assetId 不入库。绑定与缓存**不进 project JSON / localStorage、不写 imageData、不发网络请求**。只有新图 `img.decode()` 成功且仍是当前选择才 `put`（同 key 覆盖，最后成功选择胜出）；decode 失败/超限不 put、不删旧记录，只有显式 unbind 或清除按钮才 delete。单图上限 20 MB；单项目总量按当前项目 assets 去重后的 key 对应缓存记录（同 key 用新候选替换旧大小）合计 300 MB，超限提示且不落库（全局累积不设硬上限）。init 仍同步先 `renderAll`，随后异步 `getAll` 到内存缓存 Map；完成后只给当前项目尚无绑定的 asset 按 key 建新 binding（新 objectURL）并恢复、再重绘，不覆盖异步期间手动选的绑定；IndexedDB 不可用（未定义/open 失败）时降级为纯会话并 toast，不抛 pageerror。`loadProject` 换 state 前把旧 `source="session"` 的绑定按 key 留作本次会话记录（`source="cache"` 仍属缓存来源），新项目按自己的 assets src key 以「本次选择优先、其次 IndexedDB 缓存」建**新的** binding 与 blob URL 并走 `loadBindingImage`（broken/decode 由 identity 守护）；`previous` 快照回滚保留旧 Map 与旧 URL，失败时 revoke 本轮新建的 URL，成功后才 revoke 旧 Map；恢复不到的新项目 asset 不留旧绑定（IDB 记录仍可按 key 给别的项目用）。W7c 的 src 继承语义不变；重新拆解走 `loadProject`，src 继承成功且该 key 有缓存时自动恢复，不再要求重选。左栏有 `#imageCacheClearButton`「清除本地图片缓存」：`window.confirm` 后清空 IDB store、内存缓存与当前 `state.imageBindings/imageElements`（revoke URL）、重绘并 toast「本地图片缓存已清除…」；取消不动，清完 `#imageBindCount` 为 0 且刷新不复活。W7a 的 `imageMatchKey` 取 pathname 末段去 `~` 后、去扩展名、小写（长度须 ≥6，否则 null）为键；`matchImageNames` 与本地文件名做不区分大小写的**子串**匹配：恰 1 个才自动绑定，多候选算 ambiguous 不猜，0 个 unmatched；手动选图兜底。不下载远程 src，不算内容哈希。已知边界：互为子串的两个 key 或 6 字符的短 key 可能误配；真实样本 key 长 36–40、17 个全唯一，概率极低。时间线卡 footer 已绑定显示「本地图片 · 已绑定」，未绑定是「占位符 · 素材未绑定」。
- **W7e 的带图项目包 `.zip`（导出；W7f 导入见下）**：顶部 `.top-actions` 的 `#saveBundleButton`「导出带图项目包」与 `#saveButton`「保存项目」并排；下载名为 `骰幕素材包-<净化标题>.zip`（标题净化口径同保存 JSON），blob type `application/zip`，不改保存 JSON 的行为。客户端零依赖手写 standard ZIP store（method 0，不压缩、无服务端、无远程拉取、无目录选择器；文件名只 ASCII，通用 flag 为 0、不设 UTF-8 flag bit 11；local file header / central directory / EOCD 用 32 位 offset/size，在 400 MB 图片上限内不需 Zip64）。固定布局为 `dice-reel-bundle/project.json`、`dice-reel-bundle/manifest.json`、`dice-reel-bundle/assets/<assetId>-<safeKey>.<ext>`。**`project.json` 的字节与点「保存项目」下载的 JSON 逐字一致**：导出函数入口第一行同步 `const projectJson = JSON.stringify(state.project, null, 2)`，同一时刻同步捕获 plan 快照（project schema/title、assets/missing、file 引用与大小），其后异步分块读图/CRC 只用快照，不再读 `state.project`；JSON 中不得有 `imageData`、绑定、缓存元数据。**`manifest.json`** 为 UTF-8 JSON，至少含 `format: "dice-reel.bundle/1"`、`createdAt`（ISO）、`project: {schema,title}`、`assets: [{id,key,path,originalName,type,size,src}]`（path 为与 ZIP 条目名逐字相同的完整路径）、`missing: [{id,key,reason}]`；按项目 image 节点首次出现顺序、同一 assetId 去重。`key = imageMatchKey(asset.src)` 可为 null，不能拿 assetId 当 key；assets 只列真正入包（当前 `state.imageBindings` 中非 broken 且有 `file`）的图，按绑定时的原文件名/实际 type/size；missing 的 reason 只能是「未绑定」「解码失败」「无本地文件」，缺图/坏图允许导出并在 toast 写出「有 N 张图片未能随包」，无图项目也可导出（assets/missing 为空）。**安全文件名**：`safeBundleKey` 只保留 ASCII `[a-z0-9._-]`，其它（`/`、`\`、`:`、空格、非 ASCII、空等）→ `_`，连续 `_` 合成一个、消除连续 `..`（净成 `_`）、去掉首尾 `._-`，空 key→`image`；超过 64 字符截成前 55 + `-` + 原 key 的 8 位小写 FNV-1a-32 十六进制。path 前缀 `<assetId>-` 让同 key 不同 asset 仍唯一，最终路径若仍重复就拒绝生成。扩展名按 `file.type` → 原文件名扩展名（恢复 binding 时可用 binding 保存的 record type）→ `.bin` 回退；白名单 png/jpg/jpeg/webp/gif/bmp/svg/avif/ico/tif/tiff，白名单外一律 `.bin`，最终小写 ASCII；未知扩展也入包、不跳过图。**W7a 匹配边界**：本来可被 W7a 匹配的普通安全 key（仅 `[a-z0-9._-]`、无 `..`、≤64，真实样本 36–40 位）`safeBundleKey` 原样保留，所以 `001-<key>.png` 解压到同一文件夹后仍可被 `matchImageNames` 的 `includes(key)` 子串命中；`manifest.key` 始终是原精确 key，危险/超长 key 只安全化、不保证 W7a 自动匹配（不改 W7a 口径）。**体积/内存**：入包图片 `file.size` 合计 `> 400*1024*1024` 时在构建前拒绝并 toast（含「400 MB」「未生成」），不改状态；CRC 用 `file.slice(offset,end).arrayBuffer()` 约 1 MiB 分块顺序 feed（`crc32Update`），不能一次 `arrayBuffer()` 读整张图；ZIP 的 Blob parts 直接引用原 `File`/`Blob`，不把全部图片拷进 JS 内存；读文件/构造/下载错误 catch 后 toast 可读。**全程只读**：导出不写 localStorage、不写 IndexedDB、不改 `state.project` / `state.imageBindings` / `state.imageElements`、不调 `saveLocalNow`、不发网络请求；只用当前内存绑定快照（W7d 缓存恢复出来的 binding 也带 file，不必重读 IndexedDB），也不载入 W7f。ZIP 条目须有正确 CRC32（IEEE，`"123456789"→0xCBF43926`、空输入 0）、压缩/未压缩 size 相等、method 0 与正确 offset。**给 W7f 的导入契约（W7f 已落实，见下）**：未来导入必须校验 `manifest.path` 与实际 ZIP 条目名逐字相等，且通过安全校验（不含 `..`、不以 `/` 开头、无盘符、无反斜杠），不得直接拿 manifest 的 path 拼文件系统路径；W7f 导入见下；远程图片拉取仍未做。**已知边界**：`createBundlePlan` 对非 000–999 的 assetId 直接报错（toast 不生成）；assetId 为空串的畸形 image 节点被静默跳过（不入包也不进 missing），因为项目校验只保证结构；400 MB 只按 `file.size` 计，未计每条约 100 B 的 ZIP 头/中央目录开销；`parseStoredZip` 在 W7e 时仅作自检解析器；**W7f 起读取侧已对每个 name 调 `validateZipEntryName` 并拒重名**，`validateBundle` 还会再防御校验一次（见下 W7f 段）。
- **W7b 的临时导出字段 `imageData`（不是项目 schema，也不同于 W7d 的 IndexedDB 绑定缓存）**：开始导出前必须检查每个 image 节点都有绑定；缺 N 张则 `#exportStart.disabled` 且 `#exportImageNotice` 显示「还有 N 张图片未绑定…」并带编号，`startExport` 再查一次（不发请求）。全绑定时按钮可用并显示「已绑定 N 张图片」。导出时前端用 FileReader 把当前绑定的 file 逐个读成 dataURL，POST body 为 `{ ...state.project, imageData: { "001": "data:image/png;base64,...", ... } }`；**imageData 只随这次导出请求存在，不写 state.project、快照、localStorage 或下载的 JSON**。server 将它写进 `exports/jobs/<id>.json` 供 `scripts/render-video.mjs` 读取；render-video 取出并 `delete project.imageData` 后调 `RenderWorker.loadImages(imageData)` 预解码（失败抛出「图片 {{id}} 解码失败」），再逐帧 `drawFrame(canvas, project, time, images)`。`/api/export` 的 HTTP body 上限从 12 MB 提到 **160 MB**（仅此 endpoint，base64 约 +33%；图片总量过大时给可读错误）；无 imageData 的旧 CLI 导出仍按占位卡/合法项目绘制。`imageData` 不应被当作持久字段、W8/W9 也不要依赖它的项目内存在。它与 W7d 的 IndexedDB 缓存是两回事：缓存只在这台电脑的浏览器里、按 src key 恢复、不随项目文件或导出 JSON 携带。
- W7b 已知边界：极小图会被 contain 放大到最大区域（正常）；预览 `img.decode()` 失败曾只 toast 而 binding 仍保留、导出要到渲染器解 dataURL 时才失败——**R2b 已处理**：解码失败置 `binding.broken = true`、清掉该图解码结果，UI 显示「无法显示…（请换一张）」，`exportImageStatus` 把 broken 计入缺失并拦截导出，重新选有效图可恢复；导出结束后 `jobs/<id>.json` 仍带 imageData，可能累积（改进见 HANDOFF）。
- W5 经 M4 同意取消；W6 经 2026-12-17 真实样本实测后**推后**（13 处格式扣除 8 处骰点记号与 3 处默认正文色后，真正有视觉意义约 1%）；`source.marks[]` 未落地，不要把它当成现在可用的 schema。
- 当前 HTML 导入后 `source.format` 仍是普通项目的 `plain-text`；这份契约的其余字段与不变量不变。
- **W7f 导入带图项目包（2026-12-17）**：顶部 `.top-actions` 新增独立 `#openBundleButton`「打开带图项目包」（与 `#openButton`/`#projectInput`/`#fileInput`、保存与导出互不改行为）和隐藏 `#bundleInput`（`accept=".zip,application/zip"`）；`change` 取文件后清空 `input.value` 以便重选，`state.bundleImportBusy` 锁 + 按钮 disabled/aria-busy，`finally` 恢复；与 W7e 导出的 `state.bundleBusy` 互斥（并发点击直接忽略），异常都 catch 成「带图项目包无法导入：<原因>」toast，无 pageerror。**两阶段事务**：① 先按 `file.size` 拦 > **512 MiB**（`assertBundleArchiveSize`，发生在 `arrayBuffer()` 前）→ ② 读成 `Uint8Array` 后 `parseStoredZip` → ③ 逐条 `validateZipEntryName`（`parseStoredZip` 内也强制；`validateBundle` 再防御一次）→ ④ `validateBundle` 全量校验 manifest/project/映射 → **全部通过才 `askDiscardEdits("打开项目")`** → 复用 `loadProject(project)`（R2a 校验/normalize/deriveTimeline/回滚）→ 逐项 `bindImageFile(id, file)` → 汇总 toast。第 1–4 步只读内存，不碰 state/项目/绑定/blob URL/IndexedDB/localStorage/画面，不加 confirm、不写磁盘、不联网；任何硬错都中止且当前项目完全不变。`parseStoredZip` 只收 store（method 0）、不接受加密 flag、校验 CRC/大小/local-central 一致，读侧还会拒重名与坏条目名。**硬错**：zip 条目 > **2000**；`project.json` 解压字节 > **64 MiB** 或 `manifest.json` > **4 MiB**（JSON.parse 前拦截）；缺 `dice-reel-bundle/project.json`/`manifest.json`；manifest 非 UTF-8 JSON/非对象/`format !== "dice-reel.bundle/1"`/`createdAt` 不是非空字符串/`project`/`assets`/`missing` 结构或字段类型非法；`manifest.assets[].path` 与实际条目名不逐字相等、不在 `dice-reel-bundle/assets/` 下、不是安全条目名或指向不存在条目；`assets[].id` 非 000–999 或重复；`size` ≠ 条目字节数；`key !== imageMatchKey(project.assets[id].src)`（src 只信包内 project.json，不信 manifest.src）；`manifest.project.schema !== project.schema`；`validateProject(project).ok===false`；**递归扫描 project 任意层级存在键名严格等于 `imageData` 的属性即拒**（顶层 `project.imageData`、嵌套 `project.meta.imageData`、数组内对象同拒，值可为 null）。**`data:image/` 字符串不拒**：`assets[].src` 为 data URL（此时 `key=null`、`safeBundleKey(null)==="image"`、path 为 `assets/<id>-image.<ext>`、不同 asset 靠 id 前缀区分）或原文/节点字符串里出现 `data:image/` 都是合法内容（M4 2026-12-17 裁决）。**警告（可导入、只 toast/汇总）**：多余条目（不参与导入、不绑定、不落盘、不写缓存）；manifest.missing 重复/id 不在项目/同 id 又是 asset/key 与 project.json 不一致；项目 image 节点不在 `assets ∪ missing`；`manifest.assets[].id` 在 project.json 没有对应 image 节点（该条不绑定但计入 N）；manifest.assets[].src 与 project.json 不一致（已忽略 manifest.src）；`manifest.project.title` 与 project.title 不一致（用 project.title）；`validateProject` 的软警告原样透出。**导入成功后的绑定**：每个 included asset 建 `new File([bytes], manifest.originalName, { type: manifest.type || "" })`（字节与 size 已校验），仅对 project 有对应 image 节点的 id 调现有 `bindImageFile(id,file)` → decode 成功走 `persistBindingImage` 落 IndexedDB，导入 binding 的 `source` 仍为 `"session"`（「本次选择」），刷新后走 `"cache"`（「来自上次缓存」），不新增 source；超单图 20MB / 单项目 300MB / IDB 配额失败沿用 W7d 的 `cacheNote="not-persisted"` + 既有 toast、当前会话可用、不拒整包；同 key 旧缓存 decode 成功被包内覆盖，decode 失败不 put 保留旧记录；包内图片损坏/decode 失败不拒整包，只退化为 R2b `broken`（不回滚项目，R2b 单独 toast）；缺图也照常打开。**汇总 toast 按 plan 即时算、不等 decode**：N=`manifest.assets.length`（随包导入张数）；M=**逐项 `bindImageFile` 循环结束后** `state.imageBindings` 中 `source==="cache"` 的条数（只算最终仍来自本机缓存、未被包内覆盖的；同 key 缓存与包内都有时已被覆盖为 session，不计 M）；K=逐项 `bindImageFile` 之后仍没有 `state.imageBindings.get(assetId)` 的 image 节点数（broken 已有 binding 不算 K；manifest.missing 无缓存恢复的计入 K）。toast 会写出「随包导入 N 张，本机缓存恢复 M 张，仍缺 K 张」；对 W7e 自家规范包（每个 asset 一个 image 节点、无孤儿 asset）N+M+K 等于项目图片节点数；无图项目 0/0/0。**M4 复审必须项修正**：M 起初误放在 bindImageFile 之前，同 key 旧缓存会与 N 重复计（2+2）；现已挪到逐项 bind 之后，同 key 覆盖时 M=0，并加了 UI 回归。loadProject 新增可选 `{deferImageDecode:true}` 仅供导入：缓存恢复的旧 binding 先建立但不立即 decode，等包内 `bindImageFile` 覆盖后才对未被覆盖者启动 decode，避免撤 URL 造成 console error；默认调用行为不变，R2a 回滚与旧 URL 回收沿用。**不做**：远程拉取、磁盘解压、deflate/加密包支持、格式迁移；导入全程不联网、不写 project JSON 的绑定字段。（`README/HANDOFF/ROADMAP/WORK-ORDERS` 由规划方后补。）
- **W7g NGA 保存页 HTML 适配（仅楼主、文件导入、无网络，2026-12-17）**：`extractBlocks` 在卡片/文章分支之前用窄条件识别 NGA：`.postbox` 非空且页面含 `.postcontent.ubbcode` 或 `id` 以 `postcontentandsubject` 开头的正文容器；否则仍走原骨碌碌/`article`/`body` 分支。楼层号取 `.postbox` 内文本匹配 `/^#\d+$/` 的 `a`，作者 UID 取 `a.author` 的 href 中 `uid=(\d+)`；**楼主 UID 只取楼层 `#0` 的 `a.author`**，无 `#0` 或无法取到其 UID 时返回 `error: "未找到主楼（#0），无法确认楼主，请保存含第 1 楼的页面"` 且 `blocks/floors` 均为空，不回落 `body/article`；`handleFile` 对该 error toast(warn) 后直接 return，不改 state/DOM/存档。NGA 结构分支返回 `site:"nga"` 与 `confirmed` 布尔：`confirmed` 取 `doc.title` 含 `NGA玩家社区`，或页面链接/资源指向 `nga.cn` / `nga.178.com`（含子域）。只保留 UID 与楼主相同的楼层：`floors[].index` 为 NGA 真实楼层号（`0` 合法、稀疏保留，如 0/6/10/15），`author` 为 `a.author` 文本（如 `UID:…`，是 UID 文本而非昵称，不在 UI 当昵称展示）；每楼把 `#postcontentandsubjectN` 清洗后**整块**交给 `emitBlock`（`<p id="postcontentN">` 被内部 `collapse_btn` 的 `<div>` 自动闭合后的顶层 `span`/`<br>` 正文也在内），`<br>`、行内图 `textOffset`、`origin.offset` 语义沿用既有 `emitBlock`/`linearize`。正文容器先在 postbox 内按 `[id="postcontentandsubject${index}"]` 精确查找，未命中回退同 postbox 内首个 `[id^="postcontentandsubject"]`（容器 id 后缀可以不等于楼层号）；仍找不到容器、或楼主 postbox 的楼层号无法解析时，被跳过楼**不进 `floors`**，计入返回 `skipped`（`{ index: null, reason: "楼层号无法识别" }` / `{ index: N, reason: "正文容器未找到" }`），`handleFile` 导入成功后按数量 warn toast「有 N 楼未能识别楼层号或正文容器，未导入」（N=0 不提示）。`extractBlocks` 的 NGA 成功返回还带 `collapsedContentCount`：`.collapse_content` 虽整棵跳过不入正文，但其中含可读非空文字或有效 http(s) 图片时按处计数（空白/空的不计），`handleFile` 导入成功后 warn toast「有 N 处折叠内容未导入」（N=0 不提示）。站点提示：`confirmed===true` 时 toast「识别为 NGA 保存页，只导入楼主 N 楼（#0/#6/#10/#15）」（实际导入楼层号列表），`confirmed===false` 时 warn「未能确认是 NGA，已按“仅楼主”口径导入 N 楼，请核对是否漏楼」；仍按仅楼主结构处理。普通非 NGA 结构网页不显示这些提示，原有分支不变。NGA 专用跳过（其他分支不变）：class 含 `urltip`（整棵子树）、`collapse_btn`、`collapse_content`、`goodbad`、`postinfob`，id 为 `postsubjectN`/`postattachN`；`img` 另跳过 `smile*` 表情、style 含 `display:none` 的 copyChk 隐藏图、没有有效 http(s) 地址的图（含 `data:`、相对/本地、空 lazy）。保留 `a.urlincontent` 自身文本一份（`.apd` 可留）。NGA 图片 `src` 优先已是 `http(s)://` 的 `src`，否则取为 `http(s)://` 的 `data-srclazy`，二者都无效则跳过不占编号；宽高取 `data-nw`/`data-nh`（缺失为 null），`alt` 照旧；保留图按正文顺序进入 `assets`，同 URL 不合并 id。`linearize` 在生成编号前统计 image 块，**>999 张**统一返回 `{text:"",assets:[],floors:[],error:"图片超过 999 张，无法导入；请缩小导入范围。"}`（999 张成功，不生成 `{{img:1000}}`）；`handleFile` 对 `linearize.error` 同样 toast(warn)+return，均在 `askDiscardEdits` 之前。HTML 分支 `doc.title.trim()` 仅在 `endsWith(" NGA玩家社区")` 时去掉该后缀一次并 trim，非空作 `splitSource` 的 fallbackTitle，否则仍用文件名去扩展名/`"导入的安科"`回退。**仅楼主，不提供全楼开关；无网络、不读 `_files`、不下载图片**。已知边界：`.collapse_content` 仍整棵跳过不入正文（非空只计数并 toast，不展开导入）；本适配只覆盖保存页 HTML，不含抓取/登录/多页。
- **W7h NGA 正文图片拉取（2026-12-18）**：只有用户点 `#imageBindPanel #ngaImageFetchButton`「拉取正文图片」后才联网；取消按钮 `#ngaImageCancelButton`、状态区 `#ngaImageFetchStatus[role=status][aria-live=polite]`。路由固定为同源 `GET /api/nga-image?url=<encodeURIComponent(完整上游 URL)>`（其他方法 405；未知路径仍 404）。服务端只接受恰好一个 `url` 参数、解码后 ≤2048 字符、无控制/空白、绝对 `http(s)` URL、无 userinfo、端口为空（默认端口规整后为空）、`hostname` 严格等于 `img.nga.cn` 的地址；格式错误 400，协议/host/凭据/端口等白名单拒绝 403（错误 JSON `{ok:false,error}` 不回显完整 URL/上游正文）。入口要求同源证据：`Origin` 必须严格等于 `http://<请求 Host>` 或 `Sec-Fetch-Site` 等于 `same-origin`（至少一侧存在且所有已提供证据都合格）；两者都缺、仅同源 `Referer`、cross-site/same-site/none、任一侧错误均 403，文案含「请使用新版 Chrome/Edge」。服务端只发 `GET`，`redirect:"manual"`，出站头仅常量浏览器 UA（`NGA_IMAGE_USER_AGENT`）与 `Accept: image/*`；**不转发入站任何头**（无 Cookie/Authorization/Referer），不登录、不绕 403/验证码、不构造 `rand`/验证参数。W7p 合成实测事实：Node 默认 UA 遇 W7p 上游 567、Chrome UA 200，只说明该头兼容，不保证上游长期行为；真实联网一次性验收由 lead 与用户另安排。重定向逐跳重新执行同一白名单校验并解析相对 `Location`（相对当前 URL），最多跟 3 跳；跳到非 `img.nga.cn`/非 http(s)/带 userinfo/非默认端口立即 403 且不发下一跳；缺 `Location` 或非法目标可读 502；超 3 跳 502。上游必须 **status 恰为 200**：其他状态（含 204/206 的 2xx 与 403/404/429/567）不转发正文，4xx–5xx 沿用该状态、否则 502，JSON `{ok:false,error,upstreamStatus}` 可读；200 但 `Content-Type` 媒体类型非 `image/*` 为 415；不支持的 Content-Encoding/非法 Content-Length/上游连接异常为可读 502；超时 15s（测试可注入短超时）为可读 504；有效 Content-Length >20 MiB 在发 200 前 413；全服务同时最多 2 个代理请求（`NGA_IMAGE_MAX_CONCURRENT`，第 3 个 429，请求结束/失败/超时/客户端断开都释放），没有新的白名单/上限/并发覆盖入口。响应一律 `Cache-Control:no-store`、`X-Content-Type-Options:nosniff`，透传上游 `Content-Type` 与有效 `Content-Length`，**不加 Content-Disposition**，不落盘、不写项目文件/localStorage/IndexedDB、不记录完整 query 日志。流式转发是唯一成功判据：上游必须正常读完且（若有 Content-Length）收到字节数严格等于声明值；服务端在确认上游 EOF/长度前只扣住最后一个字节（并先写出此前数据，避免零字节关闭被浏览器当陈旧连接自动重试）；一旦发现超 20 MiB、超出声明长度、上游读取报错、提前结束/短于声明、超时或客户端断开，立即 `res.destroy()` 中断连接，绝不 `res.end()` 冒充完整 200。前端只接受 `response.status===200`、媒体类型 `image/*`、`await response.blob()` 无异常且 `blob.size>0`/≤20 MiB、若有 `Content-Length` 则严格数字且等于 `blob.size` 的响应；否则显示可读中文原因，**在任何校验通过之前不调用 `bindImageFile`**，失败不建 binding/objectURL/IDB、不删旧缓存，可稍后重试；截断/长度不符/连接中断只提示失败。候选只来自 `project.nodes` 中 `kind==="image"` 的节点及其 `project.assets` 的合法 NGA `src`（孤儿 assets/他站 URL/无图项目不算）；`N` 为候选节点数、`M` 为按规范化完整 URL 去重的地址数；同一 URL 只请求一次，只对未绑定或 broken 的 assetId 绑定，已有非 broken binding（含 objectURL 与缓存）默认跳过，broken 视为可拉。导入 NGA 保存页成功后仅追加 info toast「检测到 N 张正文图（M 个不同地址）」；不自动请求，不改 W7g 的确认/告警。空闲/进度/最终状态（`textContent`）口径：进度为「正在拉取正文图片：已绑定 X/N 张（已请求 U/M 个地址）」并可加「跳过 S 张已有绑定」「F 个地址拉取失败，影响 K 张图」——`X`/`N`/`S`/`K` 都以节点计，`U`/`M` 只用于地址计；最终为「已完成：已绑定 X/N 张」/「已取消：…」，失败逐 URL 可读原因，重试只请求上次未成功的 URL；全部已有（S=N）时点击只提示「已绑定 N/N 张 · 跳过 N 张已有绑定 · 全部已有本地图片，无需拉取。」，不发请求、不动 binding/objectURL/IDB。前端拉取并发为 2，服务端另有全服务并发 2。成功下载每组只 `new File([blob], name, {type: mediaType})` 一次（name 取 URL path 末段解码、去控制字符、最多 60 字符，空则「正文图片」），同 URL 的多个 assetId 共用该 File 调既有 `bindImageFile`，沿用 W7d 的 `loadBindingImage` decode→`persistBindingImage`（key=`imageMatchKey(src)`，单图 20 MB/项目 300 MB、失败保留旧记录、正常同 key 覆盖语义不变）；本单不提供覆盖已有图开关、不写 JSON/新存储、不改 core/renderer、不做 W8/authorid/跨页。**实现期裁定（lead 2026-12-18）**：仅「混合同 key 组」（至少一个已有非 broken 绑定被默认跳过，同时至少一个 unbound/broken 可拉）拉取成功时，可拉 assetId 仍绑同一个当次新 File（本会话 decode/显示），但在 decode 完成/persist 前把其 `binding.cacheNote="not-persisted"`（UI 显示「未写入缓存」），**绝不覆盖该 key 的旧 IndexedDB record**（旧 sha/name/size/type/savedAt 全逐字保留，旧 nonbroken binding/objectURL 不动）；该保护不依赖旧记录是否存在/已加载：只要同 key 有被跳过的 nonbroken 绑定，就先保护此 key（旧记录不存在时也不新建缓存，保持仅本会话）；刷新后同一 key 的所有 assetId 仍由旧缓存 record 恢复（包括当次 session 绑定那条显示旧文件名/旧图）是预期。其它成功路径（整组原本未绑定/全 broken、key 原无记录）照旧走 W7d 持久化。默认与混合同 key 保护均不改 W7d 的正常同 key 覆盖/删除语义。
- **W8 NGA 链接导入（2026-12-18）**：链接导入是独立入口 `#linkImportButton`「链接导入」→ `#linkImportDialog`（含 `#linkImportUrl`/`#linkImportStartPage`/`#linkImportEndPage`/`#linkImportSubmitButton`/`#linkImportCancelButton`/`#linkImportProgress`（role=status、aria-live）/`#ngaBrowserOpenButton`/`#ngaBrowserClearButton`；没有「全帖/全部作者页」选项，Escape 或进行中关闭会取消任务）。旧 `#importButton` 文案改为「文件导入」，其 id/click/`#fileInput`/行为不变；`#sourceInput` 的可见原文区标注「文本导入」，旧 id/行为不变；旧四档断言全部保留。URL 只接受 http/https、无 userinfo、默认端口、hostname 严格 `bbs.nga.cn`、pathname 恰为 `/read.php` 的链接；`tid` 必填正整数，可选正整数 `authorid`/`page`，其它查询参数（含 `rand`）一律忽略且不进入待抓 URL。起止页必须显式给出且为整数：`1≤start≤end`、`end-start+1≤20`（21 页在任何抓取前拒）；URL 的 page 只作预填，起止字段覆盖它。纯函数 `src/core/nga-link.js` 生成**唯一允许形状**的 `https://bbs.nga.cn/read.php?tid=…&page=…`（authorid 模式再加 `&authorid=…`）并给出请求计划。服务端（`src/server-nga-link.mjs` + `/api/nga-link/*`：`start`/`next`/`cancel`、GET `status`、`browser/open`、`browser/clear`）只接受同源证据（缺证据/跨站 403）和 JSON，不提供任意 URL/host/路径参数；任务状态只在内存、同一时刻仅 1 个任务，结束释放、状态查询不含 HTML；页面 HTML/正文/Cookie/登录资料不落盘、不写日志。导入由本地服务经 `chromium.connectOverCDP(127.0.0.1:9333)` 操作**骰幕专用可见 Chrome**：profile 固定 `%LOCALAPPDATA%\骰幕\nga-browser-profile`（测试才能注入临时目录），打开专用浏览器用 `--remote-debugging-port=9333`/`--remote-debugging-address=127.0.0.1` 且**绝不带 `--no-sandbox`**；只连接 command line 的 `--user-data-dir` 经校验确为该 profile 的浏览器（先读 `Browser.getBrowserCommandLine`；普通 Chrome 未带 `--enable-automation` 时该命令报错，则回退解析 `SystemInfo.getInfo().commandLine` 的同名参数并做同一严格路径比对），不杀/不连接其它浏览器。每页真实 `page.goto(…,{waitUntil:"commit"})`（**禁止 `context.request.get` 取正文、构造 rand、改请求/Route 绕 403/验证码**），随后只读轮询该页 `.postbox` 与 `.postcontent.ubbcode`/`[id^="postcontentandsubject"]` 的数量/正文长度稳定（快速就绪即回，默认上限 15s；首文档 403 是站点 JS 自跳的中间态不立即判失败，站点自跳打断导航也继续等）；失败/超时/访客/验证码/最终 `page.url()` hostname 非 bbs.nga.cn 都给可读中文，**不自动重试**；相邻两页从上页完成到下一次 `goto` 至少等 1100ms、严格串行；取消立即停止后续导航并丢弃候选。最终只以 `page.content()` 的渲染后 DOM 交给前端 `DOMParser`/`extractBlocks`。登录：`browser/open` 启动系统 Chrome 到 NGA 首页由用户手动登录（不自动填密码、不读默认浏览器 Cookie、无 `cookies()`/`storageState()`、不打印/返回 Cookie 或 Authorization）；`browser/clear` 需要用户界面确认，只通过 CDP `Browser.close` 关专用 Chrome（或仅杀本服务自己启动的进程）后，严格校验并只删除该专用 profile 目录（注入测试只看该临时目录，兄弟文件不动），无专用 Chrome 时也清理残留。无论普通还是 authorid 链接都先取**不带 authorid 的普通第 1 页**：`extractBlocks(doc)` 的 `#0` 楼 `a.author` href `uid` 为楼主 UID（`mainUid` 随结果返回；拿不到 #0/UID 即失败）；普通模式且范围含 1 时可复用该页为正文第 1 页（不重发），其它情况（普通范围不含 1 或任何 authorid 模式）该页只确认不入正文。URL 带 authorid 时必须与该 UID 严格相等，否则拒绝且不请求作者页；之后 authorid 请求带 `authorid` 并按范围取页。`extractBlocks(doc,{expectedUid,imageStart})` 向后兼容：无 options 时无 #0 仍保留原错误「未找到主楼（#0），无法确认楼主，请保存含第 1 楼的页面」；传 `expectedUid` 时无 #0 的后续页也按该 UID 过滤，若出现 #0 但其 UID 不一致则 `error` 硬拒、不猜；某页无楼主楼但 `.postbox` 有效不是失败（0 楼可导入）。`floors[].author` 只从**首个 `a.author`** 的 href 取 uid，首 author 文本为空/空白时回退 `UID:<uid>`（有文本保留原文本），绝不取后续非空 a.author；`extractBlocks` 的 `nextId` 使用可选 `imageStart` 作为该页 sequence **初值**（不是事后替换）。逐页只对该页过滤后的楼主 blocks 计数并累加图片；带 `imageStart:累计数` 逐页 `extractBlocks`，按页序 append blocks/floors（同一页内 DOM 顺序，不按 floor.index 排），**全部页成功后才 `linearize(mergedBlocks, mergedFloors, {rejectDuplicateFloors:true})` 恰好一次**；`linearize` 只重算 assets 的顺序 id 不改 text 占位，所以跨页占位由 imageStart 保证全局连续 `{{img:001}}…` 与 assets[].id 一一对应；`linearize` 第三参数严格模式对重复 floor.index 返回可读 error 并清空结果（旧保存页默认无 options 的重复 floor 语义/旧断言保留，不用于链接导入），链接导入合并 helper 也在跨页重复 floor.index 时硬错、不依赖 slotByIndex 首 slot；图片校验还要求每个 asset 的 `origin.offset` 切到的 text 占位、`origin.blockIndex`/`origin.floor` 都与合并 blocks 对应。**authorid 页的 `floors[].index` 是作者页重新编号（如 page1 0–19、page2 20–39），不是原帖楼层号**；UI 对话框对含 authorid 的链接显示该语义提示，普通页则显示原帖楼层号。图片硬限 999：每取/解析完一页即累加该页楼主图片数，累计 `>999` 立即停止（不再请求下一页），报「图片超过 999 张，无法导入；请缩小页码范围。」，不截断到 999、不静默丢；999 整算允许并按 20 页范围继续。事务：抓取/解析/合并/`validateProject` 全在候选上，失败/登录失效/页码错/验证码/超时/取消/超限/重复楼层/校验硬错/用户取消 confirm 均不调用 `loadProject`、不碰 state/原文/标题/assets/bindings/localStorage/IndexedDB/画面；只有全部页成功且 `validateProject` 硬错 0 才 `askDiscardEdits("导入 NGA 链接")`→确认后 `loadProject(candidate)`（失败按 R2a 回滚）。成功关闭对话框并 toast 导入楼数/正文图数（**图片数＝候选项目的 image 节点数＝项目 assets 数；行内 `{{img:NNN}}` 按既有合约留在正文、不拆节点，不计入；不得用含行内占位的 `linear.assets.length` 报数**）；之后才复用 W7h 的 `collectNgaImageTargets` 提示「检测到 N 张正文图（M 个不同地址）」（仅当 N>0），**不自动拉取正文图片**；已有同 key 绑定/缓存按 W7h 默认恢复/跳过语义，不覆盖。自动化测试（`tests/nga-link*.test.mjs`、check-ui 的 W8 场景）只用合成 HTML/fake CDP page/临时 profile 或注入的 fake 资料目录，CI/自动跑不启动真实专用浏览器、不访问真实 NGA；真实一次性人工验收需用户在场另行同意。
