# 骰幕 · 安科视频工坊

> 把已经写下的故事，放映给更多人看。

骰幕是一个**本地优先的安科 / 安价视频制作器**：把你已经写下的帖子，做成可以校对、预览、导出的视频。

安科的魅力，常常是一段文字、一颗骰子、一个“没想到”的走向。骰幕不替你续写，也不替你重掷——它把原文拆成带出处证据的分镜，把骰面、加值、总值和命中的选项原样搬上银幕。哪里该停、哪句话怎么说、用什么画面，由你在时间线上决定。

**当前是早期可运行预览，不是完整制作器。** 已经打通「原创样例 → 保真拆解 → 三栏编辑台 → 双皮肤骰点重演 → 真实 MP4 导出」的闭环：能改字幕、换背景、切皮肤、保存并读回项目，也能用同一套画面函数逐帧导出一支带证据的短片。图片 / 链接导入、配音与 BGM 等还在路上。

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
- 单文件 HTML 会先线性化成原文：优先按 `article[data-floor][data-author]` 保留楼层与作者，没有 `article` 就退回 `body`；跳过 `nav` / `footer` / `script` / `style` / `signature` 等，`<br>` 保留为换行。图片只保留成 `{{img:NNN}}` 占位，不下载远程图片；楼层筛选、格式区间与真实图片绑定还没做。这些规则目前只在自制合成夹具上通过，真实论坛保存页尚未验证。
- 原文独占一行的 `{{img:NNN}}`（编号从 001 起，`000` 按普通文本保留）会解析为图片占位镜头：预览与导出共用同一画面函数，画出「素材尚未绑定」的居中占位卡；右栏只读显示图片编号与原文行号（素材绑定在后续工单）。
- 自动保存到浏览器 localStorage；“保存项目”下载版本化 JSON，“打开项目”可读回该文件。“导出成片”真正逐帧绘制并编码，有进度、完成回放、下载和失败提示。
- 作者手记默认留场外；时间线最后有虚线卡，右栏可让它以信纸样式上屏。对白/叙事也可暂时略过，骰点镜头固定保留。骰值有疑问只能改原文重拆，右栏没有“重掷到满意”。

快捷键：`空格` 播放/暂停，`←`/`→` 上一镜/下一镜，`Home` 回片头，`Ctrl+Z` 撤销，`Ctrl+Shift+Z` 重做。

## 保真边界与当前未做

- **原文是唯一真相**。`raw/sourceStart/sourceEnd`、`roll.rawValue/total/options/chosen/check` 是只读证据；`text/scene/expression/duration/theme.style` 是展示。预览与导出共用 `drawFrame(canvas, project, time)`，没有故事随机数。
- 支持演示用单颗选项骰、数值骰、带加减值与阈值说明的基础检定、分组候选项、作者手记。阈值按原文措辞（高于/达到/低于/不超过）判，无阈值不擅自判成功。
- **未做**：图片/角色素材上传、用户素材库、配音、BGM/音效（当前成片静音）；模型语义标注、人物卡/规则卡、点数对抗/战斗重演、多骰逐颗/嵌套补骰链/批量骰、全格式解析、长片分集断章、取消导出/缓存/协作等。未知说话人只保留名牌，不伪造立绘。
- **HTML 只到合成夹具**：W4 的 7 条断言是自制样例；真实单文件 HTML 样本尚未到位，W5 楼层过滤与去噪未开工，真样本到位后还要复核容器与跳过规则。W4 返回的楼层/资产元信息目前也没有写进项目 JSON，图片仍是占位卡。
- 这是为尝味加长的 62 秒样片（原 M0 验收提过 10–15 秒）；用界面把文本换成一条短检定可导出约 12 秒。M1–M5 仍是后续，不因 M0 可跑就宣称完成。

完整字段与支持文法见 [docs/DATA-CONTRACT.md](docs/DATA-CONTRACT.md)。开发与接手请先读 [docs/HANDOFF.md](docs/HANDOFF.md)；工单与协作方式在 [docs/WORK-ORDERS.md](docs/WORK-ORDERS.md)，导入路线在 [docs/IMPORT-PLAN.md](docs/IMPORT-PLAN.md)。

## 目录与命令

```text
src/core/       parser.mjs 原文→节点+证据；timeline.mjs 派生时长；sample.mjs 原创样例
src/web/        app.js 编辑台；renderer.js 唯一画面函数；art/ 四景两角色；index.html/styles.css；export.*
src/server.mjs  仅回环静态服务 + /api/export 任务（最多 2 并发）
scripts/        render-video.mjs 实际导出；check-ui.mjs 可复用界面/导出回归
tests/          node:test 自动测试（当前 19 条）
exports/        最终成片、项目 JSON、原文、preview 预览；jobs/ 是运行目录
```

```powershell
npm start                    # http://127.0.0.1:4316
npm test                     # 约 0.3 秒，19 条自动测试
npm run check:ui             # 独立临时浏览器走 18 项关键交互，约数秒
node scripts/check-ui.mjs --import  # 额外 7 条单文件 HTML 线性化断言（默认 18 + 7 = 25）
npm run check:export         # 18 项，含真实 1280×720 短片导出、回放、下载并自动清理
npm run export:demo          # 仅要更新最终 1080p 成片时用：本机约 105 秒、1863 帧
```

需要 Windows、Node.js ≥20（实测 24）、Chrome 或 Edge、`ffmpeg`/`ffprobe` 在 PATH。`playwright-core` 只用于无头浏览器；`npm install` 会装它，仓库不带 `node_modules`。浏览器端无 CDN，全部本地资产。

导出接口：`GET /api/health`；`POST /api/export` 接收当前项目 JSON（12MB 上限）返回任务 `202`；`GET /api/export/:id` 给 `{status:'rendering'|'done'|'failed', progress}`；完成后 `/exports/<标题>-<短id>.mp4` 支持 Range 206 回放。`scripts/render-video.mjs` 接受 `--project --out --width 1280|1920 --fps 24|30`。服务只绑定 `127.0.0.1`，无遥测、无外网依赖。

## 路线

当前优先把“导入 → 校正 → 预览 → 导出”的每一步做扎实：文本编码与单文件 HTML 线性化已落地，楼层去噪、图片位置与格式仍在推进，更远的语音、成片分集、对抗 / 战斗重演等仍待规划。R1 还差 W5 楼层过滤、W7 图片绑定/上屏、W6 格式（视占比）与真实样本端到端验收；W5 未开工，等真实单文件 HTML 样本。重审后的近期顺序、真样本规则与退出标准见 [docs/ROADMAP.md](docs/ROADMAP.md)；每次只做一张可验收的小工单，验证命令与进度见 [docs/WORK-ORDERS.md](docs/WORK-ORDERS.md)。

这是个还在长出来的早期项目：能做的写在上面，没做的也明确列着。如果你也写过安科、手里有千奇百怪的骰点和帖式，欢迎带样本提 issue —— 真实样本会让解析器更准确；如果你只是想先尝尝味道，直接看那支 62 秒的《雾港夜班邮局》就好。
