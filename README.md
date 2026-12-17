# 骰幕 · 安科视频工坊

> 把已经写下的故事，放映给更多人看。

骰幕是一个**本地优先的安科 / 安价视频制作器**：把你已经写下的帖子，做成可以校对、预览、导出的视频。

安科的魅力，常常是一段文字、一颗骰子、一个“没想到”的走向。骰幕不替你续写，也不替你重掷——它把原文拆成带出处证据的分镜，把骰面、加值、总值和命中的选项原样搬上银幕。哪里该停、哪句话怎么说、用什么画面，由你在时间线上决定。

**当前是早期可运行预览，不是完整制作器。** 已经打通「原创样例 → 保真拆解 → 三栏编辑台 → 双皮肤骰点重演 → 真实 MP4 导出」的闭环：能改字幕、换背景、切皮肤、保存并读回项目，也能用同一套画面函数逐帧导出一支带证据的短片。本地图片绑定/真图上屏与图片导出已经可用；链接导入、配音与 BGM 等还在路上。

![骰幕编辑台：停在十项选项骰命中帧](exports/preview/10-编辑台-选项骰命中.png)

## 先看，或者自己跑

[最终成片《雾港夜班邮局》M0 试映](exports/雾港夜班邮局-M0试映.mp4)：1920×1080、30fps、62.1 秒、13.31 MiB、H.264、**静音**。原创样例《雾港夜班邮局》、橘猫邮差年糕、纸灯小灯、四幅场景与画面都是本项目原创 Canvas 程序美术，未用参考作品的原文、角色图、音乐或截图。

本地试玩需要 Windows、Node.js ≥20（实测 24）、Chrome 或 Edge、`ffmpeg` / `ffprobe` 在 PATH：

```powershell
git clone https://github.com/caronsoraii/anke-video-demo.git
cd anke-video-demo
npm install
npm start                     # 打开 http://127.0.0.1:4316
```

页面默认停在十项选项骰的命中帧；按 **Home** 回片头，再按 **空格** 放映。服务只绑定本机回环，无遥测、无外网依赖；浏览器端没有 CDN，全部本地资产。

其他交付物：[项目 JSON](exports/雾港夜班邮局-演示项目.json) 与 [原文 TXT](exports/雾港夜班邮局-原文.txt) 可回查每条字幕与每个骰值的原文锚点；[界面与成片预览](exports/preview) 还收着三张编辑台截图、九张成片单帧和[九宫格总览](exports/preview/00-成片关键帧总览.png)。

## 已经能做什么

- 原创样例有 **13 段内容、5 段对白、2 条锁定骰点**：选项骰 `【1d10：2】` 命中第 2 项；数值检定 `【1d100：57+15=72】（高于60…）` 显示骰面 57 → 加值 +15 → 总值 72 → 过门槛 60。
- 左边点证据卡跳到对应画面；底部时间线点任意镜头。右栏可改字幕、对白/叙事、说话人、表情、场景底图、逐镜停留时长、片头片名与题记；改完即时重绘，可撤销/重做。
- 骰点镜头只读、不可重掷：滚动只是装饰，到固定时刻落回原文 `rawValue/total`，再次播放/换皮肤不变。原文缺值、越界、错算术、不覆盖候选区间都标待核对并保留原字面，不补造。
- 右上切换 **视觉小说 / 漫画拼贴**；同一份数据两种皮肤。左栏可导入 UTF-8 / GBK 的 TXT/MD、另存为“单文件网页”的 HTML（`.html` / `.htm`，上限 20 MB），或粘贴短文本后“拆解为分镜”；非文本或 UTF-16 文件会被拒绝并给出提示，当前项目不被改动。
- 单文件 HTML 会先线性化成原文：骨碌碌读者页保存页已按真实结构核对——认 `ContentCard_card[id=floorN]` 楼层卡与 `AuthorDetails_infoWrapper` 作者栏，只取 `FloorContent_richText` 正文根，跳过段内评论数字与菜单按钮；其他页面仍按 `article[data-floor][data-author]`，没有就退回 `body`。跳过 `nav` / `footer` / `script` / `style` / `signature` 等，`<br>` 保留为换行。图片只保留成 `{{img:NNN}}` 占位并记录原 src（`project.assets`），不下载远程图片；格式区间还没做（真实样本实测后暂缓，见 ROADMAP）。真实核对的是骨碌碌书 88 前 12 楼（样本只留本机）。
- 原文独占一行的 `{{img:NNN}}`（编号从 001 起，`000` 按普通文本保留）会解析为图片镜头：未绑定时预览与导出画「素材尚未绑定」的居中占位卡；绑定并解码完成后，预览与导出共用同一画面函数，按原比例 contain 画出真实图片（圆角、底部小号图片编号）。左栏「本地图片」可选本地图片文件夹：按 src 的图片 ID 段（去 `~tplv…` 与扩展名）匹配本地文件名，恰一个命中才自动绑定，歧义/未匹配可逐张手动选图；每张显示缩略图与已绑定状态，点条目跳到图片分镜，右栏「在原文中定位」选中原文占位符。W7d 起选过的本地图片副本按 src 标识缓存在**本机 IndexedDB**（只是上次选择的快照，可能过期；不写项目 JSON/localStorage、不发网络），刷新、重新拆解或换同 src HTML 后自动恢复，状态区分「本次选择」/「来自上次缓存」，未能缓存则标「未写入缓存」；单图上限 20 MB、单项目去重 key 总量 300 MB，可「清除本地图片缓存」二次确认。顶部「导出带图项目包」可下载 `.zip`（条目 `dice-reel-bundle/project.json` + `manifest.json` + 安全命名的 `assets/…` 原始图片字节，零依赖 ZIP store；入口同步快照，缺图/坏图不拦、写入 missing 并提示，图片合计上限 400 MB；普通安全 key 解压后仍可走 W7a 选图片文件夹自动匹配；不写项目/缓存、不联网）。顶部「打开带图项目包」可选 W7e 导出的 `.zip`：先全量校验（逐条目名安全/路径逐字/size/key/项目校验/递归 imageData 硬拒等）再打开项目，逐项复用现有 `bindImageFile` 恢复图片并落 IndexedDB（本次「本次选择」→刷新「来自上次缓存」），坏包不改当前项目，缺图/坏图不拒整包；只读本地 zip、不联网。**导出前若还有图片未绑定，会显示提示并禁用「开始渲染」**；全绑定后图片仍会临时随本次导出请求交给本机渲染器（不写回项目）。
- 自动保存到浏览器 localStorage；“保存项目”下载版本化 JSON，“打开项目”可读回该文件。“导出成片”真正逐帧绘制并编码，有进度、完成回放、下载和失败提示。打开项目与恢复本地存档前会做只读结构校验（R2a）：硬错误拒绝且当前项目 / 本地存储 / 绑定不动，软警告放行并提示；坏本地存档回退示例，并把坏 raw 另存独立备份键 `dice-reel-demo-project-v1-bad`。自动保存失败会 toast 并在状态栏常驻警示（R2b），恢复成功后复位。图片 decode 失败的绑定记为 broken，不计已绑定并拦导出，可重选有效图恢复（R2b）。
- 作者手记默认留场外；时间线最后有虚线卡，右栏可让它以信纸样式上屏。对白/叙事也可暂时略过，骰点镜头固定保留。骰值有疑问只能改原文重拆，右栏没有“重掷到满意”。

快捷键：`空格` 播放/暂停，`←`/`→` 上一镜/下一镜，`Home` 回片头，`Ctrl+Z` 撤销，`Ctrl+Shift+Z` 重做。

## 保真边界与当前未做

- **原文是唯一真相**。`raw/sourceStart/sourceEnd`、`roll.rawValue/total/options/chosen/check` 是只读证据；`text/scene/expression/duration/theme.style` 是展示。预览与导出共用 `drawFrame(canvas, project, time, images?)`（第 4 参为可选的已解码图片映射），没有故事随机数。
- 支持演示用单颗选项骰、数值骰、带加减值与阈值说明的基础检定、分组候选项、作者手记。阈值按原文措辞（高于/达到/低于/不超过）判，无阈值不擅自判成功。
- **未做**：远程图片抓取/下载、用户素材库、角色立绘上传、配音、BGM/音效（当前成片静音）；模型语义标注、人物卡/规则卡、点数对抗/战斗重演、多骰逐颗/嵌套补骰链/批量骰、全格式解析、长片分集断章、取消导出/缓存/协作等。未知说话人只保留名牌，不伪造立绘。
- **R1 已用真实素材验收（2026-12-17 晚，骨碌碌书 88 前 12 楼本地样本）**：W4R + W7a + W7b 用真实保存页核对（12 层、作者、17 张正文图、2298 字，无噪声）；从 HTML 的 src 下载的 17 张真实图（1 JPEG + 16 WebP，CDN 压缩版，本机不入库）自动匹配 **17/17**；切 3–5 楼重拆为 689 字 / 31 镜 / 123.3s，重新匹配 4/4；界面导出 1280×720、H.264 High、30fps、3699 帧，四帧抽帧与源图平均像素差 4.92–7.08（0–255），contact sheet 目检通过。W7c 保留重拆的图片 src；W7d 起成功选择的本地图片副本按 src key 缓存在本机 IndexedDB（不写项目 JSON/localStorage），刷新/重拆自动恢复；`floor/author` 未进项目 JSON。自动化仍用自制夹具（60 条 Node 单测；48 条界面基础 + 12 条 import 追加）。W5 已取消、W6 实测推后。R2a 已加入只读项目校验、事务式 loadProject（提交失败回滚旧 state / 绑定并重绘）、坏存档另存独立备份；R2b 已加入 binding.broken（解码失败不计已绑定、拦导出、可重绑恢复）与自动保存失败可感知（toast + 状态栏错误态 + 成功复位）；W4b 已修正 HTML 线性化 `origin.offset`（独立图结构化、行内图 `textOffset`，字面占位不再抢偏移）；W7d 已加入 IndexedDB 绑定持久化（按 src key 恢复、来源标签、上限与清除）；W7e 已加入客户端 store ZIP 导出带图项目包（project/manifest/安全 assets、缺图不拦、400MB、Python zipfile 校验）；W7f 已加入读取侧校验后的带图包导入（512MB/2000条、project 64MiB/manifest 4MiB、两阶段 loadProject+bindImageFile、坏包零副作用、缺图/缓存恢复计数、data URL 合法放行）。**仍未做远程图片自动拉取、NGA/贴吧适配、W6/W8/W9 等；素材随行已实现 导出→换机→导入→落库闭环。**
- 这是为尝味加长的 62 秒样片（原 M0 验收提过 10–15 秒）；用界面把文本换成一条短检定可导出约 12 秒。M1–M5 仍是后续，不因 M0 可跑就宣称完成。

完整字段与支持文法见 [docs/DATA-CONTRACT.md](docs/DATA-CONTRACT.md)。开发与接手请先读 [docs/HANDOFF.md](docs/HANDOFF.md)（顶部 2026-12-17 晚 W7f 最新节与 R1 真素材记录；W7f、W7e、W7d、W4b、R2b、R2a、R1 已过，下一张未派）；工单与协作方式在 [docs/WORK-ORDERS.md](docs/WORK-ORDERS.md)，导入路线在 [docs/IMPORT-PLAN.md](docs/IMPORT-PLAN.md)。

## 目录与命令

```text
src/core/       parser.mjs 原文→节点+证据；timeline.mjs 派生时长；sample.mjs 原创样例
src/web/        app.js 编辑台；renderer.js 唯一画面函数；art/ 四景两角色；index.html/styles.css；export.*
src/server.mjs  仅回环静态服务 + /api/export 任务（最多 2 并发）
scripts/        render-video.mjs 实际导出；check-ui.mjs 可复用界面/导出回归
tests/          node:test 自动测试（当前 45 条）
exports/        最终成片、项目 JSON、原文、preview 预览；jobs/ 是运行目录
```

```powershell
npm start                    # http://127.0.0.1:4316
npm test                     # 约 0.3 秒，45 条自动测试
npm run check:ui             # 独立临时浏览器走 48 项关键交互，约数秒
node scripts/check-ui.mjs --import  # 额外 12 条 HTML 夹具断言（默认 48 + 12 = 60）
npm run check:export         # 22 项，含 1280×720 短片与 6.6s 含图短导出、回放、下载并自动清理
npm run export:demo          # 仅要更新最终 1080p 成片时用：本机约 105 秒、1863 帧
```

需要 Windows、Node.js ≥20（实测 24）、Chrome 或 Edge、`ffmpeg`/`ffprobe` 在 PATH。`playwright-core` 只用于无头浏览器；`npm install` 会装它，仓库不带 `node_modules`。浏览器端无 CDN，全部本地资产。

导出接口：`GET /api/health`；`POST /api/export` 接收当前项目 JSON（W7b 起可带临时顶层 `imageData` 图片 data URL，上限 160 MB）返回任务 `202`；`GET /api/export/:id` 给 `{status:'rendering'|'done'|'failed', progress}`；完成后 `/exports/<标题>-<短id>.mp4` 支持 Range 206 回放。`scripts/render-video.mjs` 接受 `--project --out --width 1280|1920 --fps 24|30`。服务只绑定 `127.0.0.1`，无遥测、无外网依赖。

## 路线

当前优先把“导入 → 校正 → 预览 → 导出”的每一步做扎实：文本编码、单文件 HTML 线性化（W4b 修正真占位 offset）、骨碌碌读者页适配（W4R，真实前 12 楼核对）、本地图片绑定（W7a）、真图上屏/导出（W7b）、重拆保留图片 src（W7c）、R2a 数据安全（只读校验、事务式加载、坏存档另存备份）、R2b（broken 图片拦截、自动保存失败可感知）与 W7d（本地绑定 IndexedDB 持久化、刷新/重拆按 src key 恢复、来源/上限/清除）、W7e（客户端 store ZIP 导出带图项目包，project/manifest/安全 assets、缺图不拦、400MB）、W7f（校验后导入带图包并复用 loadProject/bindImageFile 恢复落库，坏包不动现状、缺图不拦）已落地；W5 经 M4 同意取消，W6 格式实测后推后（有效约 1%）。R1 真素材验收已通过（骨碌碌前 12 楼）；下一张未派（等用户点名），素材随行的远程拉取与 NGA/贴吧多站点仍未开工（导出→换机→导入→落库已闭环）。重审后的近期顺序、真样本规则与退出标准见 [docs/ROADMAP.md](docs/ROADMAP.md)；每次只做一张可验收的小工单，验证命令与进度见 [docs/WORK-ORDERS.md](docs/WORK-ORDERS.md)。

这是个还在长出来的早期项目：能做的写在上面，没做的也明确列着。如果你也写过安科、手里有千奇百怪的骰点和帖式，欢迎带样本提 issue —— 真实样本会让解析器更准确；如果你只是想先尝尝味道，直接看那支 62 秒的《雾港夜班邮局》就好。
