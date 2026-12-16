# 骰幕 · 安科视频工坊 · M0 试映

把已经写下的故事，放映给更多人看。

这是一个**能实际运行的 M0 味觉样片**：原创安科原文 → 保真拆解 → 可人工校对的分镜 → 骰点重演 → 真正导出的 MP4。不是完整制作器。样例《雾港夜班邮局》、橘猫邮差年糕、纸灯小灯、四幅场景与画面都是本项目原创 Canvas 程序美术，未用参考作品的原文、角色图、音乐或截图。

## 现在就能试

**<http://127.0.0.1:4316/>** —— 演示服务已在本机回环运行。页面默认停在十项选项骰的命中帧；按 **Home** 回片头，再按 **空格** 放映。

服务若停了，在 `D:\DSworkspace\anke-video-demo` 执行 `npm start`。

交付物：

- [最终成片 MP4](exports/雾港夜班邮局-M0试映.mp4)：1920×1080、30fps、1863 帧、62.1 秒、13.31 MiB、H.264 High `yuv420p`/BT.709、faststart、**静音**。SHA-256 `536fe8ae778ef735cf2350ef9a4dd5359aa809a38277ae001c1a8f8319a36257`。已全片解码、Chrome 播放与关键帧抽检。
- [项目 JSON](exports/雾港夜班邮局-演示项目.json) 与 [原文 TXT](exports/雾港夜班邮局-原文.txt)：可回查每条字幕与每个骰值的原文锚点。
- [界面与成片预览](exports/preview)：三张编辑台截图、九张从最终 MP4 抽出的单帧、[九宫格关键帧总览](exports/preview/00-成片关键帧总览.png)。

![骰幕编辑台：停在十项选项骰命中帧](exports/preview/10-编辑台-选项骰命中.png)

## 能玩什么

- 默认样片有 **13 段内容、5 段对白、2 条锁定骰点**：选项骰 `【1d10：2】` 命中第 2 项；数值检定 `【1d100：57+15=72】（高于60…）` 显示骰面 57 → 加值 +15 → 总值 72 → 过门槛 60。
- 左边点证据卡跳到对应画面；底部时间线点任意镜头。右栏可改字幕、对白/叙事、说话人、表情、场景底图、逐镜停留时长、片头片名与题记；改完即时重绘，可撤销/重做。
- 骰点镜头只读、不可重掷：滚动只是装饰，到固定时刻落回原文 `rawValue/total`，再次播放/换皮肤不变。原文缺值、越界、错算术、不覆盖候选区间都标待核对并保留原字面，不补造。
- 右上切换 **视觉小说 / 漫画拼贴**；同一份数据两种皮肤。左栏可导入 UTF-8 TXT/MD 或粘贴短文本后“拆解为分镜”。
- 作者手记默认留场外；时间线最后有虚线卡，右栏可让它以信纸样式上屏。对白/叙事也可暂时略过，骰点镜头固定保留。骰值有疑问只能改原文重拆，右栏没有“重掷到满意”。
- 自动保存到浏览器 localStorage；“保存项目”下载版本化 JSON，“打开项目”可读回该文件。“导出成片”真正逐帧绘制并编码，有进度、完成回放、下载和失败提示。

快捷键：`空格` 播放/暂停，`←`/`→` 上一镜/下一镜，`Home` 回片头，`Ctrl+Z` 撤销，`Ctrl+Shift+Z` 重做。操作演示：回片头播放；点数值检定证据；改一条字幕或换背景；切拼贴皮肤；打开片尾手记；导出。

## 保真边界与 M0 未做

- **原文是唯一真相**。`raw/sourceStart/sourceEnd`、`roll.rawValue/total/options/chosen/check` 是只读证据；`text/scene/expression/duration/theme.style` 是展示。预览与导出共用 `drawFrame(canvas, project, time)`，没有故事随机数。
- 支持演示用单颗选项骰、数值骰、带加减值与阈值说明的基础检定、分组候选项、作者手记。阈值按原文措辞（高于/达到/低于/不超过）判，无阈值不擅自判成功。
- **未做**：图片/角色素材上传、用户素材库、配音、BGM/音效（当前成片静音）；模型语义标注、人物卡/规则卡、点数对抗/战斗重演、多骰逐颗/嵌套补骰链/批量骰、全格式解析、长片分集断章、取消导出/缓存/协作等。未知说话人只保留名牌，不伪造立绘。
- 这是为尝味加长的 62 秒样片（原 M0 验收提过 10–15 秒）；用界面把文本换成一条短检定可导出约 12 秒。M1–M5 仍是后续，不因 M0 可跑就宣称完成。

完整字段与支持文法见 [docs/DATA-CONTRACT.md](docs/DATA-CONTRACT.md)。**接手开发/继续精简请先读 [docs/HANDOFF.md](docs/HANDOFF.md)**；历史研究、估算与完整验收账本在 [项目进程文档](<D:/DSworkspace/项目进程文件/进程中-视频安科制作器.md>)。

## 目录与命令

```text
src/core/       parser.mjs 原文→节点+证据；timeline.mjs 派生时长；sample.mjs 原创样例
src/web/        app.js 编辑台；renderer.js 唯一画面函数；art/ 四景两角色；index.html/styles.css；export.*
src/server.mjs  仅回环静态服务 + /api/export 任务（最多 2 并发）
scripts/        render-video.mjs 实际导出；check-ui.mjs 可复用界面/导出回归
tests/          node:test：13 条解析/时间线 + 2 条本地服务/中文范围传输
exports/        最终成片、项目 JSON、原文、preview 预览；jobs/ 是运行目录
```

```powershell
cd D:\DSworkspace\anke-video-demo
npm start                    # http://127.0.0.1:4316
npm test                     # 约 0.3 秒，15 条自动测试
npm run check:ui             # 独立临时浏览器走 10 项关键交互，约数秒
npm run check:export         # 12 项，含真实 1280×720 短片导出、回放、下载并自动清理
npm run export:demo          # 仅要更新最终 1080p 成片时用：本机约 105 秒、1863 帧
```

需要 Windows、Node.js ≥20（实测 24）、Chrome 或 Edge、`ffmpeg`/`ffprobe` 在 PATH。`playwright-core` 只用于无头浏览器。工作区根已有依赖；单独搬走项目后在目录执行一次 `npm install`。浏览器端无 CDN，全部本地资产。

导出接口：`GET /api/health`；`POST /api/export` 接收当前项目 JSON（12MB 上限）返回任务 `202`；`GET /api/export/:id` 给 `{status:'rendering'|'done'|'failed', progress}`；完成后 `/exports/<标题>-<短id>.mp4` 支持 Range 206 回放。`scripts/render-video.mjs` 接受 `--project --out --width 1280|1920 --fps 24|30`。服务只绑定 `127.0.0.1`，无遥测、无外网依赖。

## 下一步与工作方式

M0 的方向已获用户认可，但实际 token 明显高于事前估算。下一阶段的默认主线是**在能跑的基线上持续做小步简化**：少读、少截图、复用回归脚本、一次只改一个可验收切片。循环、护栏、命令阶梯和待办都在 [docs/HANDOFF.md](docs/HANDOFF.md)。先不要自行全面铺开 M1–M5；等用户点名下一项或继续拿一条简化待办。
