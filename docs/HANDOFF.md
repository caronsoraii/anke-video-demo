# 交接与精简工作流（新对话先读这页）

> 更新：2026-12-18 上午。现状是 M0 可运行基线；导入工单 W1、W2、W3a、W3b、W3c、W4、W4R、W7a、W7b、W7c 已通过验收与 M4 审阅。仓库已公开：<https://github.com/caronsoraii/anke-video-demo>。制作计划见 `docs/ROADMAP.md`：**真实样本已到位（骨碌碌书 88 前 12 楼，只存本机）**；W4R 已通过，**W5 经 M4 同意取消**；W7a 本地图片绑定 + **W7b 真图上屏** + **W7c 重拆保留图片 src 元信息**已完成（**W7d 起成功绑定副本缓存在本机 IndexedDB**，不写项目 JSON/localStorage；刷新/重拆按 src key 自动恢复）；**W6 实测推后**（有效格式约 1%）；**R1 真素材验收已通过**（2026-12-17 晚：用真实样本的 17 张正文图（CDN 压缩版，本机保存）→ 自动匹配 17/17；切 3–5 楼 4/4；界面导出 123.3s，抽帧与源图像素比对通过）；**R2a 坏项目校验与事务加载已通过验收与 M4**（2026-12-17 晚；硬错拒 / 软警告两级、loadProject 先准备后提交且异常回滚、坏存档启动时不恢复并另存备份）；**R2b 自动保存失败可感知 + 图片解码失败状态已完成**（2026-12-17 晚，M4 通过；坏图标 broken 并拦导出、存储失败 toast / 常驻错误态、成功复位）；**W4b origin.offset 去字符串搜索已完成**（2026-12-17 晚，M4 通过；独立图结构化、行内图 textOffset，字面占位不再抢偏移）；**W7d 本地图片绑定 IndexedDB 持久化已完成**（2026-12-17 晚，M4 通过；刷新/重拆自动恢复、来源标签、20 MB/300 MB、清除缓存）；**W7e 导出带图项目包已完成**（2026-12-17 晚，M4 通过；客户端零依赖 store ZIP、project/manifest/安全 assets、缺图不拦、400 MB、Python zipfile 交叉校验）；**W7f 导入带图项目包已完成**（2026-12-17 晚，M4 通过；读取侧逐名安全校验+512MB/2000条上限、两阶段校验后复用 loadProject+bindImageFile、坏包不动现状、缺图/本机缓存恢复计数、data URL 合法放行）；**用户新提后续需求：素材随行已做 W7d 本地绑定缓存→W7e 带图 ZIP 导出→W7f 导入回载/落库闭环（远程拉取仍未做）+ W7g NGA 保存页本地导入（仅楼主）已 M4 通过并提交；W7p 登录态真机探针已 M4 通过并清理；W7h 已通过并提交（6e70161；真实 30 URL/35 图）；W8 已完成（M4 最终接受；真实验收 13 楼/115 图；四档 96/82/104/22；HEAD 024f027）；贴吧等后续站点链接导入未开工**；下一张按 W7p 结果再议；一次派一张，不铺开 M1–M5。
> 给接手的助手：**默认只先读本页 + 用户这一轮的新要求**。不用通读 README、数据契约、进程长文、旧对话或全部截图；需要哪一项再用 `rg`/`read` 取那几行。本页是唯一最小上下文入口。

## 2026-12-17 晚 用户新决定：NGA 三入口 + 仅楼主 + 授权远程拉图（最新，待 M4 审）

- 用户已拍板：做**链接导入**，和**文本导入**、**文件导入**并列三种入口；NGA **只导入楼主楼层**（UID 62428443；`authorid` URL）；**授权远程拉取正文图**（只正文图）。要求计划先提报 M4，**尚未开工**。
- **M4 计划审阅已回（2026-12-17 晚，新会话）**：**需修订（必须项 7 条）**；W7g 首轮实现被 M4 **退回（必须项 4 条：静默丢楼 / 折叠内容静默丢 / 站点识别过宽 / W7p profile 安全）**。内容 3 条已由 `w7g-executor` 修复，主会话独立复跑四档 **62/62、48/48、70/70、22/22** 并做真实样本变异验证；**M4 二次复审通过（`message_id aee60329-7d57-45b4-9c1a-4b6a6caf6f84`，唯一最终结论：通过）**，已 commit/push。顺序 **W7g → W7p（登录态真机探针，无产品代码）→ W7h → W8**，W7h/W8 要等 W7p 结论。7 条必须项、退回与修复全文记在 `docs/WORK-ORDERS.md` 末尾。
- **2026-12-17 22:31 用户经 M4 授权改登录方案：CDP 附加「骰幕专用浏览器」**（不读默认浏览器 cookie 库、不用独立 Playwright 自动化 profile、不导出 cookies.txt、不自动填密码）：用系统 Chrome/Edge 以 `--remote-debugging-port=9333 --user-data-dir=%LOCALAPPDATA%\骰幕\nga-browser-profile` 开可见窗口（端口只 127.0.0.1），用户首次在该窗口手动登录；程序用 `chromium.connectOverCDP("http://127.0.0.1:9333")` 附加已有 context，只开后台页或 `context.request.get`。三站通用但本轮只做 NGA/仅楼主；W7p 为主方案（主方案不通才考虑回退可见 `launchPersistentContext`），需用户在场手动登录一次（用户已同意顺序与配合）。详见 `docs/WORK-ORDERS.md` 末尾 W7p 工单。
- **W8 已完成（2026-12-18）**：`w8-executor` 实现 + lead 四档 95/81/103/22 → M4 复审通过 → commit **14d54a2**；用户在场真实登录验收后先发现修复 2 项：`Browser.getBrowserCommandLine` 无 automation 报错→回退 `SystemInfo.getInfo().commandLine` 严格 profile 校验（d6ba2e4；Node 96）；成功 summary 改按实际 image 节点数（=项目 assets，不用含行内占位的 linear.assets；行内占位按合约留正文），修真实 116 vs 115 口径（d6ba2e4；check-ui 82/104/22）。**真实**：tid=39582158 普通页 1–2，13 楼、115 图/105 唯一 URL、nodes 444、warnings0、pageerror0、自动图片请求0；手动登录专用 Chrome（桌面 Win+R 同参数、无 --no-sandbox）。DSH 子进程令牌下 `browser/open` 503（系统限制，未降沙箱），真实验收由用户手工启动。最终四档 **96/82/104/22**，push d6ba2e4（**M4 随后接受 d6ba2e4/024f027 为 W8 最终通过记录，无未关闭必须项**）；真实验收后用户选择“关闭并清除登录”：专用 Chrome 已关闭、9333 无监听、固定专用 profile 已不存在（DSH 沙箱拒绝工具删除，最终由用户在桌面手动 rmdir 该目录完成）。**唯一环境未竟：`browser/open` 自动启动专用 Chrome 未在本 DSH 子进程令牌环境验证成功（503），验收由用户手动同参数启动；普通桌面终端预期可用但未见证，不得记为已验证，也不得为此加 `--no-sandbox`**。工作树干净（HEAD 024f027）。**下一步未定（W9/后续等用户点名）。**
- **W8 工单已通过（2026-12-18，M4 唯一结论：通过，可派 w8-executor、不放宽）**：已在 WORK-ORDERS 写完整 W8 工单（开头 6 条必须项清单；基线 77/59/81/22）。重点：CDP 专用 Chrome→page.goto→等渲染→page.content；普通 page1 #0 确认真楼主并校验 authorid；`extractBlocks(doc,{expectedUid,imageStart})` 逐页、合并后仅一次 `linearize`（`linearize` 不改 text 占位，imageStart 必须注入 nextId 初值）；author 空串回退 `UID:<uid>`；authorid 页 index=作者页重新编号；≤20页/>999 抓取即停；失败零副作用；稳定 profile + 清除登录；三入口 UI；CI 零真实 NGA、真实验收待用户在场同意。已派 `w8-executor`。
- **W7h 已完成（2026-12-18，M4 唯一最终结论通过）**：commit **6e70161** 已 push（d5254cc..6e70161）；四档 lead 独立复跑 **77/77、59/59、81/81、22/22**；15 新代理单测 + 11 新 UI 场景；未改旧断言、无新依赖、CI 无真实 NGA。lead 自检加固混合同 key 保护（不依赖旧 cache 存在）。**真实一次性人工验收（用户同意后）**：未点前代理0；35张/30地址提示；30 唯一 URL/30 请求/maxActive2 →「已绑定 35/35 张」，35 行 broken0、IDB30；刷新 35 行全来自上次缓存、额外请求0；pageerror0/console error0。清理完毕、工作树干净。**下一步 W8 工单。**
- **W7p 探针结果（2026-12-17 23:44；M4 23:47 唯一最终结论：通过）**：口径按 M4 23:41 修订——正文页必须 `page.goto` + 等 JS 渲染后的 DOM，`context.request.get` 只回未渲染 UBB 源码、不能用于正文；`page.goto` 首 403「访客不能直接访问」→ 站点 JS 约 0.5s 自跳 `…&rand=N`→200，只等待不构造 rand。A 渲染后 20 postbox / 20 个 #N / 楼主 4 楼 0,6,10,15 / srclazy 36 / collapse4 / urltip29（通过）。A' 对保存页基线逐项一致：text 3690、非空行145、145 节点（56/39/15/35）、0 warning、35 assets、30 唯一 src/key、hosts 全 img.nga.cn、widths [320,200]、heights [320,342,200]、占位与 offset 全对、12 噪声词 0、data-nw/nh 35/35；35 个 asset src 与保存页同序同集、无头像/表情混入。**唯一差异：渲染后 floors[].author 为空串（保存页 UID:62428443；每楼多个 a.author，首个 author b 文本空但 href uid 对，后续 userlink 文本来自引用）。M4 裁决：非阻塞，并入 W8 一起改（`floors[].author` 用 `UID:<uid>` 回退，禁止取第一个文本非空的 a.author）。** B 通过：authorid 页1=0–19、page2=20–39、都只含目标 UID、page 生效、共 118 页（末页 title 最后页 第118页）。C 通过：3 张（png 70,177B / jpg 16,107B / gif 700,060B）三种方式都 200 image/*、字节+sha+img.decode 全一致；带不带 Referer 都可，匿名无 cookie context 也 200 → 不需 Referer/cookie。D 通过：1–3页渲染后各 20 postbox、无验证码；**正文容器 id 数字与楼层号三页全匹配（0–19/20–39/40–59，各20/20，0失配/0空；不是页内序号）**；5 张图全 200 image/*。注意 W7g 直接吃 page2/3 会按设计报「未找到主楼（#0）」，W8 需从含 #0 的页定楼主、多页合并后再 linearize。M4 同 CDP 复验通过（A rand339、C 三图带/不带 Referer 与匿名均 200 同 sha、D page2 rand697 容器=20–39 失配0、B authorid distinctUids 仅 62428443）。**新关键事实：authorid 只看作者页的楼层号是作者页重新编号的 0–19，不是原帖楼层号**（普通页楼主 13 楼同序对应；图片 URL 不变；原帖号需普通页+UID过滤，1576 页 vs 118 页，首批不做）。**已清理：Chrome 关、profile/临时脚本/w7p-result.json 删；W7h/W8 放行（先 W7h 后 W8，工单先送审）。**
- **W7h 工单草案已送 M4 审（2026-12-17 晚，message_id `40f4e334-e604-4366-a1a3-ec6dd160118f`）**：写在 WORK-ORDERS 末尾。W7h＝纯 Node `GET /api/nga-image?url=`（同源/`img.nga.cn` 白名单/逐跳重定向校验/不转 Cookie·Authorization/浏览器 UA 唯一伪装/20MB·15s·并发2/no-store/不落盘/非图拒）＋图片绑定面板「拉取正文图片」按钮（导入后只提示「检测到 N 张正文图」，不自动拉；按 URL 去重 30→35 节点，同 File 绑多 assetId，经现有 bindImageFile→IndexedDB；失败逐图可读可重试不阻断）。**未派 executor、未写 W8、未改代码**；W8 仍等 W7h 之后另写工单。
- **依赖核实（回答 M4）**：`playwright-core` 在项目 `package.json` 的 **`dependencies`**（`^1.65.1`，非 devDependencies），首次提交 `e8067a2`（2026-12-17 00:42）就已在；项目内无 `package-lock.json`，workspace 父级 `D:\DSworkspace\package-lock.json` + `node_modules` 有 1.65.1（约 13.3MB；文件时间 2026-11-28 23:49），此前 `check-ui` 一直使用。**不是本次新装，无新增安装**；W7p 临时探针可用。
- **M4 会话换成 `session-212a1479-8023-4f1d-b17c-12797d715285`**（旧 `session-676b1282-0e8e-4bd7-bda3-ac7de96c1297` 已停用）；本会话 `session-6637d255-4378-4cb4-a94f-49401f67d0e3`。审阅交接 `D:\DSworkspace\M4交接-视频安科制作器审阅.md`。
- 真实 NGA 样本初核：tid=39582158 第 1 页/共 1576 页、20 楼；楼主 UID 62428443 楼层 #0/#6/#10/#15；15 条 `[D100=..]`；35 张正文图（全页 36，另 1 张在 #5 读者回复）真实地址在 `img[data-srclazy]`，`_files` 中正文图 0/36（仅表情/图标/JS/CSS）。现有 `extractBlocks` 落 body 兜底：1 floor / 8513 字 / 141 assets 噪声，不可直接用；探针模拟“仅楼主 + 容器去噪 + data-srclazy”约 3,948 字 / 145 节点（56 叙事、39 对白、15 骰点、35 image）/ 0 warning（未实现）。适配要点：`.postbox`、`a.author` href 的 uid、`#N` 楼层、`#postcontentandsubjectN` 容器（`#postcontent0` 是 `<p>`，遇 `collapse_btn` 被浏览器自动闭合只剩 569 字）、跳过 `.collapse_btn/.collapse_content/.goodbad/.postinfob/#postattachN`/隐藏 copyChk/表情。
- 网络探针：NGA 访客 GET 本帖第 1 页 → **403**（必须走用户登录态）；保存页 `js_read.js` 有「只看作者」链接 `/read.php?tid={tid}&authorid={pAid}`；用 Python 直接 GET `img.nga.cn` 一张正文图（带/不带 Referer）→ **HTTP 567**，远程拉图能否成功要先用真实登录态/浏览器上下文探针，失败不得假设能下。具体方案见 `docs/WORK-ORDERS.md` 末尾「NGA 三入口 + 仅楼主 + 授权远程拉图（方案已提报 M4，待审定）」。
- 本轮只改文档并把方案提报 M4，未派工单、未改代码。

## 2026-12-17 晚 W7f 导入带图项目包通过（最新）

- **做了什么**：`src/core/project-bundle.js` +262（纯函数 `validateBundle`/`validateBundleArchive`/`assertBundleArchiveSize`：512 MiB zip/2000条/project>64MiB/manifest>4MiB、逐名安全、manifest path-id-size-key-schema-validateProject、递归 imageData 硬拒、data:image 放行、warnings/extras/imports/counts）；`src/core/zip-store.js` +5（parseStoredZip 每条 validateZipEntryName+重名拒）；`src/web/app.js` +94/−5（`handleBundleFile`、`bundleImportBusy` 互斥、`loadProject(...{deferImageDecode:true})`、`bindImageFile(...,deferredRevokes)` 可选延迟撤 URL）；`src/web/index.html` +2（独立 `#openBundleButton`「打开带图项目包」+ hidden `#bundleInput` accept .zip,application/zip）；`scripts/check-ui.mjs` +275/−1（W7f A/B/C 3条）；`docs/DATA-CONTRACT.md` §7 W7f 段并更正旧 W7e 读侧边界句；新 `tests/import-bundle.test.mjs` 463行10条。无依赖、无 styles、无远程/服务端/导出变动。
- **行为**：change→清 input.value→`handleBundleFile`：先 `file.size` 拦 >512MiB→arrayBuffer→validateBundleArchive→**全量通过才 `askDiscardEdits("打开项目")`**→loadProject(R2a)→逐项 `bindImageFile(id,new File([bytes],originalName,type))`→render→对未被包覆盖的缓存恢复 binding 再 decode→汇总 toast。第1–4步只读不碰 state/DOM/cache/localStorage；坏包不弹 confirm；loadProject 失败 R2a 回滚；第7步不回滚，decode失败只走 R2b broken。不写磁盘、不联网。
- **安全边界**：硬错 = zip>512MiB或条目>2000、parse失败（非store/deflate/加密/CRC坏/截断/重名/local-central不符）、任一name不过validateZipEntryName、缺project/manifest、project.json>64MiB、manifest>4MiB、manifest format/结构/createdAt/public schema、assets[].path与实际条目逐字相同且在dice-reel-bundle/assets/下且存在、assets[].id 000–999唯一、size==解压字节、key==imageMatchKey(project.assets[id].src)（只信project.json）、project schema一致、validateProject硬错、**递归任意层键名imageData硬拒**。**不拒data:image/**：data URL src合法（key=null、safeBundleKey→image、path assets/<id>-image.<ext>）；source.text/nodes原文出现也放行（M4裁决）。警告可导：extras只记录不绑定不落盘、missing不吻合/title不符/manifest.src不符/asset id无image节点/R2a软警告原样；manifest.createdAt需非空字符串。
- **绑定/计数**：只给有 project image 节点的 manifest.assets 调 bindImageFile；source仍 session→刷新来自缓存，无第三态；W7d 20MB/300MB/配额/失败不删旧缓存等沿用；decode失败 broken。**M4复审必须项已修**：M原在loadProject后bind前数，同key旧缓存+包内图会N2/M2重复；现M=逐项bind之后仍source cache的数量，同key覆盖后M0。最终N=manifest.assets.length；K=全部bind后仍无binding的image节点（broken已建binding不算）。toast「随包导入N张，本机缓存恢复M张，仍缺K张」；W7e规范包 N+M+K=项目图片节点数。`check-ui` W7f A 加同key旧缓存再导入回归（toast N2/M0/K0、行本次选择）。
- **规划方独立验收（修正后最终工作树）**：node --check 5 js 0；`npm test` **60/60**（+10）；`check:ui` **48/48**（+3）；`--import` **60/60**（+3）；`--export` **22/22**（完整，日志 `.tmp-tests/w7f-review-export2.log`）；console/pageerror0；exports/jobs0、preview13 tracked不变。W7f A：成功W7e包→2/2本次选择+IDB2名称→reload2/2来自缓存→同key旧缓存再导 toast N2/M0/K0；B：dirty编辑后5类坏包（越界名/缺manifest/path不符/顶层imageData/嵌套meta.imageData）逐次旧标题/2/2/行/blob src/canvas/IDB/localStorage/errors全不变、dialog0、download0，undo+reload恢复；C：清缓存后送缺图包→0/2、仍缺2、可再导出missing2，末尾0/2 IDB0。
- **M4复审**：计划审阅先裁决data:image不作为硬错+补64MiB/4MiB上限+toast按plan即时，计划`ddae93f`已推。最终复审1条必须（M计数时点，是计划口径缺陷非执行方疏漏）已按上述修复并加UI回归；其余复核通过：硬错14类/数组深层imageData/合法dataURL+原文data:image/合法往返/警告等。**非阻塞（未做）**：loadProject成功后概率极低的异常catch仍说「无法导入」未区分「项目已打开，但图片导入中断」；imageNodeIds未校验assetId类型时警告可能显示undefined；decode失败包内图仍计N并另由R2b提示；N对orphan asset也计入。
- **未做/下一步**：远程图片拉取仍未做（必须先向用户确认版权/隐私/「不下载远程内容」口径）；多站点未做；W6推后。素材随行用户闭环已实现：导出带图包→换机/清缓存→导入包→图片恢复并重新落库。下一张未派（等用户点名）。

## 2026-12-17 晚 W7e 导出带图项目包通过（当天较早）

- **做了什么**：新增 `src/core/zip-store.js`（291 行：增量 CRC32、标准 ZIP store 写入/自检解析、ASCII/路径校验）、`src/core/project-bundle.js`（158 行：safeBundleKey/FNV-1a、扩展名回退、plan/manifest）；新增 `tests/zip-store.test.mjs`（92 行、2 条）与 `tests/project-bundle.test.mjs`（326 行、3 条）；`src/web/app.js` +84（`downloadProjectBundle` + `#saveBundleButton` 监听）、`src/web/index.html` +1（按钮在 `.top-actions` `#saveButton` 后）、`scripts/check-ui.mjs` +156（W7e A/B 两断言 + 可选 `W7E_SAMPLE_DIR` 留样）、`docs/DATA-CONTRACT.md` §7（W7e 长段含 W7f 安全契约）。零新依赖、未改 styles、未做 W7f/远程。
- **行为**：工具栏「导出带图项目包」下载 `骰幕素材包-<净化标题>.zip`（外层名可中文，strip 同保存 JSON）。固定条目 `dice-reel-bundle/project.json`、`manifest.json`、`assets/<assetId>-<safeKey>.<ext>`，全部纯 ASCII、ZIP store method0/flag0、手写 CRC32/central/EOCD，无压缩无服务端。`project.json` 字节与「保存项目」JSON 逐字一致（入口第一行同步 `JSON.stringify(state.project,null,2)` +同步 plan/createdAt 快照；异步只读该快照）。manifest `format=dice-reel.bundle/1`、ISO createdAt、project `{schema,title}`、assets `{id,key,path,originalName,type,size,src}`（path 完整条目名）、missing `{id,key,reason}`（未绑定/解码失败/无本地文件，按项目图片首现去重）；缺图/坏图不拦、toast「有 N 张图片未能随包」；全绑定成功 toast；无图也能导。只取 `state.imageBindings` 中 nonbroken 且有 file 的当前绑定（含 W7d 恢复的），原始 File/Blob 字节，不转 base64，不写项目 JSON。
- **安全/上限**：`safeBundleKey` 只保留 `[a-z0-9._-]`（其他→`_`，连续 `_`/`..` 归一，trim `._-`，空→`image`，>64 截为前 55 + `-` + 原 key FNV-1a 8hex）；`<assetId>-` 前缀保证同 key 跨 asset 唯一，重复 path 拒绝；扩展顺序 `file.type` → 原文件名 → `.bin`（白名单 png/jpg/jpeg/webp/gif/bmp/svg/avif/ico/tif/tiff）。普通安全 key（真实 36–40 位）原样保留，`001-<key>.png` 解压后可继续 W7a 选文件夹 `includes(key)` 自动匹配；危险/超长 key 只安全化、不保证 W7a 命中，manifest.key 始终 exact key。入包图片 total `file.size > 400 MiB` 构建前拒绝（toast 含 400 MB/未生成）；CRC 按 `file.slice` 1 MiB 分块 feed，ZIP Blob parts 引用原 File 不整图复制；错误 catch 可读 toast；busy 锁。**全程只读**：不调 saveLocalNow、不写 localStorage/IDB、不改 project/imageBindings/imageElements、不联网。
- **规划方独立验收**：node --check 6 文件 0；`npm test` **50/50**（+5）；`check:ui` **45/45**（+2，W7e A 0/2 缺图包与 W7e B 2/2 成功包）；`--import` **57/57**；`--export` **22/22**（完整跑完日志 `.tmp-tests/w7e-review-export.log`，errors0，exports/jobs0、preview 13 tracked不变）。用 `W7E_SAMPLE_DIR` 重新 UI 下载并 Python `zipfile` 校验 `.tmp-tests/w7e-planner-sample/w7e-sample.zip`：3737 B sha256 `e1c402c4…`、testzip None、4 entry 全 ASCII、project.json bytes==保存 JSON（1997 B sha256 `e42cad89…`，无 imageData/绑定/blob/data:image）、2 assets 69 B==SELF_MADE_PNG、manifest assets2/missing0 正；解压后用 `matchImageNames` matched2/ambiguous0/unmatched0。子代理另做过真 UI 解压文件夹绑定2/2/无图导出/400MB边界等探针。
- **M4 复审：通过，无必须项。** 独立核 CRC（IEEE已知/3MiB+7分块）、safeKey 边界（真实key/穿越/冒号/90位/隐藏/中文）、非法条目名8/8拒、Python zipfile 5条边界包、扩展 fallback、zip字段偏移与 plan 只读/入口快照/分块。非阻塞（未做）：W7f 导入外部 zip 时必须对 `parseStoredZip` 的每个 name 补 `validateZipEntryName`（读取侧目前仅自检不挡）；`projectJson` 在 busy 判断前会多序列化一次（无害）；plan 对非000–999 assetId 直接报错、空 assetId 畸形 image 节点被静默跳过（边界已补 DATA-CONTRACT）；400MB 只按 file.size 未计每条约100B ZIP 开销；svg 在白名单保持。

## 2026-12-17 晚 W7d 本地图片绑定持久化通过（当天较早）

- **做了什么（5 个实现/契约文件）**：`src/web/app.js` +392/−18、`scripts/check-ui.mjs` +274/−2、`src/web/index.html` +5/−1、`src/web/styles.css` +4/−1、`docs/DATA-CONTRACT.md` +6/−6。另同步 `README.md`、`docs/HANDOFF.md`、`docs/ROADMAP.md`、`docs/WORK-ORDERS.md`；外部账本不入库。新增 IndexedDB 缓存 `dice-reel-image-bindings` v1 store `bindings` keyPath `key`，record `{key,file,name,type,size,savedAt}`，按 `imageMatchKey(src)` 存 File/Blob 快照；不存 objectURL/assetId，不写 project JSON/localStorage，不发网络。
- **行为**：选本地图片（文件夹自动匹配/手动）成功 decode 后 put（相同 key 自然覆盖，最后成功选择胜出）；decode 失败/超 20 MB/当前项目去重 key 总量超 300 MB/key 为 null/IDB 写入失败都不删旧记录、不写缓存，当前会话仍可用；只有显式 unbind 或清除按钮才 delete。状态文案有效绑定追加 `本次选择`/`来自上次缓存`，session-only 追加 `未写入缓存`；broken 照旧。`init` 同步先 `renderAll`，随后异步 `getAll` 到内存 cache 并只追补尚无绑定的 assets（不覆盖手动选择）；IDB 不可用降级 toast、不 pageerror。`loadProject` 按新项目 assets 的 src key 恢复（session 优先、cache 次之），每 asset 新 binding+新 blob URL；`previous` 快照/回滚完好（抛错先还原旧 state/DOM，再 async revoke 本轮新 URL；成功后 async revoke 旧 URL，避免旧 `<img>` 资源错误）。`#imageCacheClearButton`「清除本地图片缓存」confirm 后清 IDB+内存缓存+当前绑定/elements、revoke、重绘、toast；取消不动。unbind 删 key 记录防 reload 复活。`W7c` 的 src 继承语义不变；仍不下载远程图/不带导出包。
- **验证（规划方最终工作树实跑）**：`node --check` 三文件 0；`npm test` **45/45**（不变）；`check:ui` **43/43**（37+6）；`--import` **55/55**（49+6）；`--export` **22/22**（完整实跑，日志 `.tmp-tests/w7d-review-export2.log`）。三探针全过：w7d-probe 7 条（unbind 不复活、坏图保留旧缓存刷新画旧图、取消清除不动、R2a 抛错回滚旧绑定/画面/旧 URL 完好且只收回本轮新 URL、回滚后刷新仍恢复、IDB 不可用只提示一次并降级）、resplit 4 条（同会话重拆 source=session、刷新后 cache、刷新后再重拆仍恢复）、limit 5 条（15×20 MB=300 MB 可存，第16张拦下且旧15条保留，换小项目按单项目口径可再落库，全局320 MB不封顶）；页面 console/pageerror 0。
- **M4 复审**：首次「需修订」1 条必须（`!binding.restored` 导致选图后立刻重拆时旧 persist identity 失效、新 restored binding 又不补写，成功选择永不落库；多图批量后立刻改字重拆可全部丢）。已修：`loadBindingImage` 成功持久化条件改为 `source==="session" && cacheNote!=="not-persisted" && (!binding.restored || state.imageCache.get(binding.key)?.file !== binding.file)`（缓存确实没有这次的文件才补写，已落库不重复 put；同时覆盖同 key 旧缓存要被新选择覆盖的情况）；新加 F 时序回归断言（同一 JS 任务 DataTransfer 触发 folder change 后同步点 parse → 等 IDB 1 条 → 刷新 1/2 来自上次缓存 → 清0）。F 还捕获到成功路径同步 revoke 旧 URL 的 `ERR_FILE_NOT_FOUND` console error，已把成功路径旧 URL 的 revoke 也延到 `setTimeout(0)`（与回滚路径一致）。M4 其余核对通过，改后不需再复审（按 M4 回信）。
- **非阻塞（未做）**：unbind 在 getAll 完成前的极短窗口依赖队列内二次 delete 兜底（当前正确，M4 建议以后改统一队列内删内存/merge）；批量绑定的 toast 先报成功，后续超限/配额用「未写入缓存」追加提示；已落库 session binding 在每次重拆后不重复写（改用缓存 file identity 比对）；R2b 旧非阻塞与 W4 其余边界仍未做。

## 2026-12-17 晚 W4b origin.offset 契约修正通过（当天较早，优先于更下方快照）

- **做了什么（4 文件）**：`src/core/html-blocks.js`（+67/−4）、新建 `tests/html-blocks.test.mjs`（210 行 8 条）、`scripts/check-ui.mjs`（+30，仅 `--import` 1 条）、`docs/DATA-CONTRACT.md`（§7 offset 语义；旧 W7b 已知边界改为 R2b 已处理）；无运行时消费者依赖 `origin`，这是契约正确性小修，不改任何导出/UI 行为。
  - `linearize` 的 `assets[i].origin.offset` 不再用 `text.indexOf`：独立图按 linesBySlot 结构 `starts[slot] + 行内起点`；行内图在 `emitBlock` 用 `posInSegment = fold(前缀+占位符).length − 占位符.length` 记可选 `textOffset`（fold 后首尾空段 shift/pop，按存活段 `length+1` 累加，含 `<br>` 空行）；linearize 优先 `textOffset`（整数且非负且 `startsWith` 校验），缺失/无效只在所属文本块行内 `indexOf` 回退（找不到 -1，不全文搜）。孤儿 floor 仍 -1，重复 data-floor 仍第一个 slot，第二 meta 零宽；空楼层零宽、楼间 `\n\n` 归前楼与 text 逐字不变。
- **验证（规划方最终工作树实跑）**：三文件 `node --check` 0；`npm test` **45/45**（+8）；`check:ui` **37/37**；`--import` **49/49**（+1）；`--export` **22/22**（日志 `.tmp-tests/w4b-review-export.log`，结束并清理）。旧/新对比探针：3 个官方 HTML 夹具 old linearize 输出 JSON 全等；真实样本 2298 字/12 层/17 assets 全独立图，17 个 offset 全切回真占位且与旧 `firstIndexOf` 一致；git status 仅 4 文件。**M4 复审通过（无必须项）**：独立用 Node 验 9 组 linearize 偏移和 8 组 emitBlock br/空段 textOffset 边界全对。
- **非阻塞（未做）**：手写 blocks 的 inline 缺 `textOffset` 且同块更早有同 id 字面时，块内 `indexOf` 回退仍可能指字面（生产 extractBlocks 始终带 textOffset；DATA-CONTRACT 已写明）；linearize 多维护三组局部 Map（线性复杂度，长稿无感）；孤儿块 offset=-1 既有约定保留，若 W8/W9 未来用 origin 做位置互跳需先处理无 floor 的 -1；M4 提到的「旧 W7b 边界行仍过期」经查当前文件已是「R2b 已处理」表述（本次再把 fallback 边界写入 DATA-CONTRACT）。

## 2026-12-17 晚 R2b 自动保存失败可感知 + 图片解码失败状态通过（当天较早，优先于更下方快照）

- **做了什么（3 文件）**：`src/web/app.js`（+76/−26）、`src/web/styles.css`（+4）、`scripts/check-ui.mjs`（+149/−2）。
  - **binding.broken**：`loadBindingImage` 的 `img.decode()` catch 在当前 binding identity 内设 `binding.broken = true`、清 `imageElements`、原 toast，并补 `renderImageBindings / renderInspector / renderTimeline / syncExportImageNotice / drawNow` 五处。broken 不再计入 `已绑定 N / M`；左栏行显示「无法显示 · 文件名（请换一张）」且缩略图回退编号占位；右栏不渲染 preview、`lock-result-line` 不是 pass；时间线 footer「本地图片 · 无法显示」；`exportImageStatus` 的 missing 含 broken；导出提示「还有 N 张图片未绑定或无法显示…」保留旧 W7b 断言子串；`startExport` 拦截；`buildExportImageData` 对 broken 也抛可读错。有效绑定路径的「已绑定 · 文件名」、blob 缩略图和「已绑定 N 张图片」文案保持；重新选择有效图可恢复。
  - **自动保存失败可感知**：`saveLocalNow` 的 localStorage 异常现在统一走 `markSaveFailed()`：`#saveStatus` 持久显示「自动保存失败：本地存储空间不足或不可用。请立即点“保存项目”导出备份。」、`.status-left.is-error` 红点/浅红字（styles.css），并只在失败 streak 首次 toast（`state.saveFailedNotified` 去重）；成功时清 flag/错误态并写回「项目已自动保存 · HH:MM」。`downloadProjectJson` / `startExport` 仍不会因保存失败抛错或提前 return（独立探针：失败时仍下载成功、导出 fetch 仍被调用）；`loadSaved` 的 `getItem` 抛错也会 toast + 错误态。
  - **R2a 坏存档时间窗补修（M4 复审指出）**：启动遇坏存档 → 现在在三条有 raw 的失败分支先用 try/catch 把坏 raw 另存独立键 `dice-reel-demo-project-v1-bad`（toast「原始存档已另存备份」；备份失败时如实说「仍保留到关闭前」）；主键仍允许正常 beforeunload/下次保存覆盖，不牺牲用户当前编辑。R2a 的 D 断言已扩展为：初始备份键 = 坏 raw，dispatch `beforeunload` 后主键已变示例项目、备份键仍逐字等于坏 raw；断言名改为「R2a 启动时遇坏存档不恢复、另存备份且关闭覆盖后备份仍在」。**准确口径：启动瞬间不覆盖主键，关闭页面或下次自动保存会覆盖主键；坏 raw 已另存备份键，跨关闭仍可找回。**
- **验证（规划方最终工作树实跑）**：`node --check` 0；`npm test` **37/37**（不变）；`check:ui` **37/37**（+4）；`--import` **48/48**（+4）；`--export` **22/22**（补丁后最终一轮日志 `D:\DSworkspace\.tmp-tests\r2b-review-export2.log`，导出物已清理）。M4 首轮复审给出并落实 4 条必须项（三处重绘、broken 不渲染坏 img、lock-result-line 非 pass、下载/导出不被保存失败阻断）；再指出坏存档的时间窗后修补，**必须项已关闭，M4 确认 R2b 可提交推送**。独立探针（不入库）还验证了配额失败下下载仍成功、导出 fetch 仍被调用、getItem 抛错回退示例且 0 pageerror。
- **M4 非阻塞（未做）**：`saveLocalNow` 成功路径无条件把 #saveStatus 改为自动保存时间（点“保存项目”后「已恢复上次…」会变成自动保存，可留 scheduleSave 写时间）；`.is-broken` 定义在 `.is-active` 后会盖住选中高亮；手动绑定坏图先弹「已绑定」后弹「无法显示」；坏存档备份键只保留最新一份且不清理（大坏档会双倍占用 storage，备份失败时文案已如实降级）；catch 在导出弹窗关闭时也会更新隐藏 intro DOM（无害）。

## 2026-12-17 晚 R2a 坏项目校验与事务加载通过（当天较早，优先于更下方快照）

- **做了什么（4 文件）**：新建 `src/core/project-validation.mjs`，纯函数 `validateProject(project)` → `{ok, errors, warnings}`（带 path 的中文 message，不 mutate）。**硬错误拒绝**：顶层/schema/nodes 非数组、缺 source / source.text 非字符串、节点非对象 / id 缺失·空串·重复 / kind 未知 / text·raw 非字符串 / 锚点非有限·为负·倒置·越界、roll 非 null 或对象 / notation 非空串 / sides 有限 / check 对象或空、assets 非数组或元素非对象、theme/cover/export/meta 非对象、warnings 非数组、title/subtitle 非字符串。**软警告放行**：raw≠source.text.slice、kind 与 roll 不匹配、roll 证据字段缺、未知顶层字段、有 image 节点却缺 assets。
- **事务**：`loadProject` 现在先 validate → `structuredClone`→normalize→deriveTimeline（准备），全过才提交；提交期（含 renderAll）抛错则 `Object.assign` 恢复旧 12 个 state 字段（含 imageBindings/imageElements/bindingTargetId）、`context.reset()` 后 `renderAll()` 重绘旧画面、toast、不 scheduleSave；旧 blob URL 的 revoke 与绑定 clear 后移到成功渲染之后。`splitSource` / `sampleButton` 的预清零 `selectedId/currentShotId/pendingTitle` 在失败时也恢复并重绘（规划方复核补的）。`handleProjectFile` 先 validate 再 `askDiscardEdits`，错误 toast（前 3 条 + 总数 + 当前项目未改动）→ 不改 state/localStorage/绑定；`loadSaved` 坏存档不恢复、回退示例、软警告可加载并 toast。R2b 补修后：坏 raw 先另存独立键 `dice-reel-demo-project-v1-bad`（toast「原始存档已另存备份」）；主键在 beforeunload/下次保存仍会被示例覆盖，备份跨关闭保留（此句修正 R2a 当时“仍保留”说法）。
- **验证（R2a 当时最终工作树实跑）**：`node --check` 4 文件 0；`npm test` **37/37**（新增 `tests/project-validation.test.mjs` 12 条）；`check:ui` **33/33**、`--import` **44/44**（新增 4 条 R2a 断言：软警告、坏 kind 不改 state/绑定、fillRect 注入提交抛错回滚并重绘、新 context 坏存档另存备份且关闭覆盖后备份仍在——最后一条在 R2b 补修后增强）；`--export` **22/22**；旧 W1/W7c 断言仍过。真实样本导入仍 2298 字 / 91 镜、validate 0 errors 0 warnings；旧 `exports` 演示 JSON（缺 assets）也 0/0。**M4 复审：通过，无必须项。**
- **边界（M4 接受）**：`roll.options` 存在但非数组目前只软警告；实测 renderer.drawChoice 会抛 TypeError，但被 loadProject 事务捕获回滚并 toast，数据不坏；下一张可顺手升为硬错误。**M4 非阻塞（未做，全文见 WORK-ORDERS R2a 节）**：坏存档只在下次修改前保留（已由 R2b 另存独立备份键补修）；splitSource/sampleButton 恢复只有临时探针无持久断言；重拆失败时左栏 sourceInput 已是新文本而项目是旧的（既有行为）；非骰点节点缺 raw/roll 也硬拒略严；node.scene 未校验；prepare 每次 structuredClone 长稿性能待观测。
- **后续**：R2b 已完成；W4b `origin.offset` 已完成（见上方最新节）；用户新提的素材随行 / 多站点后置。R2a 当时未做 R2b，见上方 R2b 节。

## 2026-12-17 晚 R1 真素材验收通过（当天较早，优先于更下方快照）

- **素材怎么来的**：用户授权我自行取得真实素材。按已保存 HTML 中 17 个正文图 `src` 用 Node `fetch`（带 `Referer: https://www.gululu.world/book/88`）下载到本机 `samples/gululu-book88-real-images/`（`.gitignore` 的 `samples/` 排除，不入库）；清单 `samples/gululu-book88-real-images-manifest.json`。共 17 张：1 张 JPEG + 16 张 WebP，natural 尺寸 277×255–580×917，合计 574,430 字节；是页面 CDN 返回的压缩版（`900:900:q30` webp 模板），不是原作者上传原图。未再抓楼层、未下载头像等其它图片。文件名就是 `imageMatchKey + 原扩展名`。
- **验收结果（17 项检查全过）**：
  - 导入真实 12 楼：2298 字 / 90 节点 / 91 镜 / 388.2s / 0 warning / 17 assets / 17 image；未绑定时导出被拦并提示「17 张图片未绑定」。
  - `#imageFolderInput` 选真实图片文件夹 → 自动匹配 **17/17**，编号 001–017 与文件名一一对应；逐个点 17 个图片分镜，`drawImage` 的 blob src 正是该编号缩略图、naturalWidth>0，右栏显示该文件名；画布不再是占位卡。
  - 切 **3–5 楼**（原 char 461..1150，含边界空行共 689 字）重拆：**689 字 / 30 节点 / 31 镜 / 123.3s（2:03）/ 0 warning / 4 image（002–005）**；4 条 src 保留（W7c），绑定清空为 0/4；再选真实文件夹匹配 **4/4**。
  - 界面导出 1280×720：回放 metadata 1280×720 / 123.3s；ffprobe **H.264 High / 30fps / 3699 帧 / 123.300s / 15,784,797 字节 / yuv420p**；job `imageData` 仅 002–005（真实 webp data URL），localStorage 不含 imageData。导出用 80.5 秒。
  - 在 4 个图片分镜的 reveal 时间 +0.6s 抽帧（002@29.84s、003@79.94s、004@111.14s、005@118.14s）：真实漫画图在画面上（带 `图片 {{002}}` 等角标），像素与对应源图内部区域平均绝对差 4.92/4.96/6.31/7.08（0–255），每帧最像的都是自己的编号源图（错配 ≥54）。contact sheet 目检亦通过。页面全程 0 脚本错误。
  - 证据（不入库）：`D:\DSworkspace\r1-evidence\real-material\`：`acceptance-summary.json`、`real-material-contact-sheet.png`、`real-material-3-5-export.mp4`、4 张 `frame-*.png`、`frame-compare.json`、`ui-bound-17.png`、`ui-bound-4-export.png`、`slice-3-5.txt`。**R1 真素材验收通过（仅骨碌碌前 12 楼样本）；本轮未改代码、未重跑三命令整套回归；W6 仍推后。**
- **用户 2026-12-17 晚提出的后续需求（只记待办，未开工）**：
  1. **素材随行**：用户原以为保存 HTML 就会把图片素材一起保存；现流程只保留 `src` 引用，不下载。后续完整流程要能在保存 HTML/导入时把正文图片一并拉取并随项目保存（图片存储形态、体积、离线复用、失败提示待设计）。
  2. **多站点**：完整流程除骨碌碌外，还要支持 **NGA** 和 **贴吧**（贴吧留作备选）的安科文本与素材拉取。当前只有骨碌碌通过 R1 真素材验收；NGA/贴吧未适配、未验收，开工前先取真实页面样本核对（NGA 此前只见登录态页面 1 页人工核对），不凭想象写站点规则。

## 2026-12-17 全天复盘（真素材验收前的当天快照）

> 以下为真素材验收前的记录；与上方新节冲突处以新节为准（例如「真素材验收未做／等用户图片」已被取代）。

**一句话**：M0 仍可用；W1–W4、W4R、W7a、W7b、W7c 已通过验收与 M4；W5 取消，W6 实测推后；**R1 链路验证通过，但真素材验收未做**（用户尚未提供 17 张本地图片）。没有未关闭的 M4 必须项。当前官方基线（W7c 后实跑）：`npm test` **25/25**、`check:ui` **29/29**、`--import` **40/40**、`--export` **22/22**；最新提交以 `git log` 为准，工作树干净。**下一张未派，本轮只复盘。**

### 今天做成了什么

- **基线**：M0 三栏编辑台、双皮肤、骰点只读重演、原创样例、真实 MP4 导出与 62.1s 成片未改；交付成片 SHA-256 未重算。Git 已公开，`main`=`origin/main`。
- **W1 打开项目 JSON / W2 文本导入**：可读回版本化项目、UTF-8 与 GBK/GB18030、拒绝非文本且不改当前项目。两者均首审退回后修复、复审通过。
- **W3a/W3b/W3c 图片占位**：整行 `{{img:NNN}}`（001–999，`000` 不算）→ image 节点；两套皮肤的占位卡与只读右栏；时间线文案与 `fillText` 画布文案断言补齐。W3c 通过了三条欠账，无必须项。
- **W4/W4R 单文件 HTML**：通用 `article`→`body` 线性化与 `<br>` 换行（M4 首审退回 `<br>`，修后复审过）。真实骨碌碌样本没有 `article`，旧 body 兜底会吞导航/头像/评论数字；**W4R** 改按 `ContentCard_card[id=floorN]` 楼层卡、`AuthorDetails_infoWrapper strong` 作者栏、`FloorContent_richText` 正文根取块，跳过段内评论数字与菜单（M4 通过，无必须项）。
- **W7a 本地图片绑定**：`project.assets` 记录 `{id,src,alt,width,height}`；按 src 图片 ID 段在本地文件名子串匹配（恰 1 个才绑定）+ 手动绑定、缩略图、原文/图片位置互跳；W7a 时绑定只存当前页面会话，**W7d 起成功绑定副本按 src key 缓存在本机 IndexedDB（刷新/重拆自动恢复，仍不写项目、不下载远程 src）**。
- **W7b 真图上屏**：预览与导出都画已绑定真图（1120×620 等比 contain）；未绑定禁用导出并列出缺图；导出请求临时带 `imageData`（不写回项目/localStorage）；时间线显示已绑定状态。M4 首审退回 label 固定 y 压住方图，改到图下后复审通过。
- **W7c 重拆保留 src**：修真实回归——改 `#sourceInput` 后点「拆解为分镜」会把 assets 的 src 全清空。现在手动重拆继承当前同 `assetId` 的 src/alt/width/height，HTML/TXT 文件导入仍用显式新 assets。真实样本切前 80 行重拆：9 image / 9 src 非空 / 9 imageMatchKey 非 null。M4 通过。
- **W6 推后**：真实样本 13 处格式（b 9×78 字、i 1×15 字、color 3×83 字）名义占 7.66%，但 8 处 b 是骰点记号（已有骰点面板）、3 处 color 全是 `rgb(51,51,51)` 默认正文色、居中 0 处；真正有视觉意义仅 1 处粗体结果 + 1 处斜体符卡名 **约 1%**。W6 要动 parser/renderer/app/契约四处，收益极低 → 推后；别用 7.66% 当理由。
- **R1 链路验证（非真素材验收）**：17 张 400×400 纯色+白色 `{{NNN}}` 自制图（文件名含真实 src key）→ 自动匹配 **17/17**，逐张点图片分镜读画布 RGB **17/17**在阈值内；切完整 **3–5 楼**（原文 char 461..1150）重拆：689 字、30 节点、31 镜、**123.3s（2:03）**、0 warning、4 image（002–005）、4 src 保留、绑定 4/4。UI 导出 1280×720 → 回放 metadata 一致，ffprobe：H.264、30fps、**3699 帧**、123.300s、15.46MB；在 28.5/78.6/109.8/116.8s 抽帧，RGB 差 2–7/255、编号与占位符一一对应；job `imageData` 仅 002–005。**这是链路验证，不是真素材验收**；证据在仓库外 `D:\DSworkspace\r1-evidence`，未入库。

### 真实样本与重定口径（本会话）

- 用户给了 <https://www.gululu.world/book/88> 作为例子，明确不要再拉楼层；真实样本是浏览器已渲染的前 12 楼 DOM，保存在本机 `samples/gululu-book88-floor1-12.html`（约 356KB，`.gitignore` 排除，**不入公开仓库**）。
- 样本实态：**12 层、2298 字、90 节点 / 91 镜、388.2s（6.47 分钟）、0 warning、17 assets / 17 image**；旧 `extractBlocks` 只能得到 1 层、2747 字噪声、29 assets 里 12 个头像 → 才有 W4R。正文图 src 全是 CDN URL（basename 带 `~`/`:`、另存改名、压缩 webp 与原图字节不同），17 个图片 ID key 全唯一。
- **W5 取消（M4 同意）**：12 层显示的作者名/头像全同（王子2326），页面无从区分「只看作者」；签名档/编辑记录没见到、目录是模态层。去噪已由 W4R 吸收；不再派 W5。W4R 取的 `author` 是「书籍作者」不是楼层作者，别当楼层作者用。
- **W7a 匹配口径重定**：废弃「src basename + 内容哈希去重」。现行 `imageMatchKey(src)`：取 pathname 最后一段 → 去 `~` 及后部压缩后缀 → 去扩展名 → 小写，长度须 ≥6，否则 null；与本地文件名做**不区分大小写子串**匹配：恰 1 个才自动绑定，多候选 ambiguous 不猜，0 个 unmatched 手动选图兜底。不做内容哈希、不下载远程 src。已知边界：短的/互为子串的 key 可能误配（真实 key 36–40 字符、全唯一，概率极低）；data URI 的 src 不适用此口径。W7c 起按原文 `{{img:NNN}}` 的 assetId 继承 src，不因截取中段/删行重编号；重复编号共享同一 src/绑定；重拆会 `loadProject` 清空会话绑定，需要重新选文件夹（W7a 既有，未做）。
- 样本「作者」字段、floor 区间最终未持久化进项目 JSON；`source.marks` 未落地（W6 推后）。项目里现有的是 `project.assets`。

### M4 审阅结论与非阻塞遗留

- **审阅结论**：计划送审被「需修订」5 条，全部采纳；W1/W2/W4/W7b 首审退回后修复并复审通过（分别为 `--export` 被新断言污染、目标口径矛盾、`<br>` 不换行、图片 label 压图）；W3a/W3b 通过但有建议；W3c、W4R、W7a、W7c 通过；W7b 复审通过；W5 取消、W6 推后均经 M4 同意。**无未关闭 M4 必须项。**
- **非阻塞未做（完整措辞见本页下方检查单）**：
  - 最高优先（均已处理）：**W7b `binding.broken`**（R2b 已修）；**W4 `origin.offset` 用 `indexOf` 的边界**（W4b 已修）；**localStorage 配额/自动保存失败可感知、坏节点全量校验后再替换 state**（R2a/R2b 已完成）。
  - W7c：重拆清空绑定；补「中段/删行 assetId 不重编号」断言；重复编号行为。
  - W7a：无 assets 时提示「0 张可手动选择」；`updateActiveCard` 每次全量重建绑定行；测试删临时目录时机；短 key 子串边界；revealSource 估行略偏。
  - W7b：jobs/<id>.json 仍带 imageData 累积；160MB HTTP/base64/CDP 口径；readBody 超限可能前端收不到 400 文案（drain+413）；大 JSON 不缩进；极小图 contain 放大。
  - W4：`toDimension` 空白；signature/nested article、孤儿 floor、重复 data-floor、HTML 分支持久断言；20MB 解析/quota。W4R：站点规则硬编码、非 `floorN` 卡片静默回 body。
  - W3：image 的 3.2s/onScreen/`KIND_LABELS.image` 断言欠账、占位卡未调 `drawSceneTag`、编号从 001 起的帮助文案。W1/W2：坏节点校验/回滚、UTF-16 BOM、自动保存轮询等。
- **未关闭必须项：无**。非阻塞建议不阻塞任何已完成工单，但不代表风险消失。

### 未闭环 / 离 R1 还差什么（真素材验收前快照）

- **R1 按真素材验收尚未正式闭合**：用户只给了 HTML 样本，没有给会另存的 17 张本地图片；17/17 自动匹配与抽帧都是自制纯色编号图（真 image key 文件名）做的**链路验证**，不能称为真素材验收。真素材上屏效果、文件名实际匹配、真实图片体积/解码都待补。
- 真实 12 楼全文 388.2s > R1 的 1–3 分钟承诺；已用 **3–5 楼 123.3s** 片段验证。整本 3629 楼粗估约 32 小时，长片分章属 M5，不在 R1；不要求整帖导出。
- 未做功能：W6 格式（推后）、远程图片/链接取页（W8/W9 后置）、floor/author 持久化、音频/BGM、长期 M1–M5、复杂骰/语义标注等；不因 M0 可跑就宣称完成。
- 数据安全风险：W4 HTML 可到 20MB 且 `source.text` 全文进项目 JSON，自动保存可能触 localStorage 配额；项目 JSON 打开只做最小 schema 校验，坏节点可能写入/回滚问题归 R2。未有新证据表明已发生损坏。
- R1 链路验证期间没有新页面错误；0 warning。测试产物不入库；本轮没有重跑三命令（只在 W7c 后实跑并记录基线）。

### 下一步建议（真素材验收后，等用户点名再派工单）

1. **R2a、R2b、W4b、W7d、W7e、W7f 已完成（2026-12-17 晚，M4 通过）**。**下一张未派（等用户点名）**：候选如远程拉取（需先向用户确认版权/隐私与「不下载远程内容」口径；可把导入时自动拉图一起问）、W6、W4 其余边界小修、W8/W9；W7d/W7f 都是本机用户选择，W7e 导出、W7f 导入只读本地 zip，均不发网络。素材随行导出→换机→导入→落库闭环已完成；多站点未做。一次一张、经用户确认再派。
2. 用户新提的两项后续需求（**素材随行拉取**；**NGA / 贴吧文本+素材支持**）已记入 ROADMAP/WORK-ORDERS/账本；先按各自真实样本拆工单再排期，不默认与 R2 并行，开工前需取 NGA/贴吧真实样本核对 DOM、登录要求与图片形态。
3. W6 继续推后；W8/W9 原「链接取页/书签脚本」的范围需按新需求重议；M1–M5 不全面铺开；不报工期/百分比。
4. 新接手只读本页顶部最新节；下方为当天时间线与原检查单，有冲突以最新节为准。

## 现在到哪、什么是基线

- 项目：`D:\DSworkspace\anke-video-demo`。本地演示：<http://127.0.0.1:4316>（2026-12-16 晚核对时未在运行，需要时在项目目录 `npm start`）。不要为跑测试启动或重启它；它只在 `src/server.mjs` 改了且要体验新行为时才重启。
- 已交付且用户夸“可以啊”：三栏编辑台、原创样例、两套皮肤、骰点只读重演、真实短导出/成片。**保住现在能体验的闭环**。
- 交付成片：`exports/雾港夜班邮局-M0试映.mp4`，1920×1080/30fps/62.1s/1863帧/13.31MiB/H.264静音。SHA-256 `536fe8ae778ef735cf2350ef9a4dd5359aa809a38277ae001c1a8f8319a36257`。未被要求不要重渲染或改它。
- 不夸大：这是 M0 味觉样片；未做音频、用户素材、复杂战斗/对抗/多骰、模型标注。M1–M5 的研究仍在本机 `D:\DSworkspace\项目进程文件\进程中-视频安科制作器.md` 的账本里，不用重读来开工。

## 2026-12-17 复盘（03:15，历史快照）

> 以下是 03:15 复盘历史快照；与顶部「全天复盘（最新总表）」冲突时，以顶部总表为准。

- 截至核对：W1、W2、W3a、W3b、W3c、W4 均通过 M4；`main` = `origin/main` = `f21488f`，工作树干净；`npm test` 19/19、`check:ui` 18、`--import` 25、`check:export` 18。
- **R1 还没闭环**：剩余 W5 → W7a → W7b → W6 未做（W6 视真实样本格式占比可推后）；W4 的 HTML 断言全是合成夹具，真样本到位后必须复核容器（article→body）与跳过规则，不符返工。R1 只承诺 1–3 分钟片段导出。
- **W5 未开工（03:15 复盘原记录；之后真实样本已到位，见下节）**：W4 的 `linearize` 返回 floors/assets，但当前 `handleFile` 只把 `text` 放入 `sourceInput`，**楼层元信息没有持久化进项目，也没有“作者楼层/全量”开关**。样本到位后先 W4R，W5 范围重议。
- M4 首审退回 W1/W2/W4 均已修并复审通过；无未关闭必须项。非阻塞清单见本页下方；W7 前优先修 `origin.offset` 的 `indexOf`、image 断言欠账，并按真实样本重定 W7a 匹配口径。
- **下一步建议**：先拿真样本做结构核对 → 细化并验收 W5 → W7a → W7b（含真实短导出）→ W6（视格式占比）。R1 完成前不扩 M1–M5；R2 先做坏节点校验回滚与 localStorage 配额等数据安全。本轮只复盘文档，未开新工单。

## 2026-12-17 真实样本核对（骨碌碌书 88，前 12 楼）

- 用户给出 <https://www.gululu.world/book/88>。规划方把浏览器已渲染的前 12 楼 DOM 保存为 `samples/gululu-book88-floor1-12.html`（约 356 KB，**只在本机，`.gitignore` 的 `samples/` 排除，不入公开仓库**）。用户明确：只是给个例子，**不要再拉更多楼层**。
- 真实结构：无 `article`、无 `data-floor/data-author`。楼层卡 `div[class*="ContentCard_card"][id="floorN"]`；作者 `[class*="AuthorDetails_infoWrapper"] strong`；正文在 `[class*="FloorContent_richText"]`，直接子元素为 `div[class*="RichTextParagraph_container"]`（内有一个 `<p>`，可含 `b/i/br`）与独立 `img`。段内的 `RichTextParagraph_inlineCommentNumber`（评论数字）、`RichTextParagraph_menuBtn`（菜单）是噪声；头像、书名 h1、日期、楼层标、`N条评论`按钮都不属于正文。正文图只有 `src/alt/class/loading/resize`，无 width/height。
- 旧 `extractBlocks` 实跑：0 `article` → body 兜底 → **仅 1 个楼层（author null）**、文本 2747 字混入「目录章节…」/作者/日期/评论数字/`74条评论`；29 个 asset 里 12 个是各楼头像，正文图实为 17 张。**W4 返工 = W4R（已完成，M4 通过，见下节）。**
- W5 经 M4 同意取消：12 层页面显示的作者名与头像全相同（王子2326），保存页无从区分；签名档/编辑记录也没见到，目录是模态层。原「默认只留作者楼层/可切全量」前提不成立，去噪已由 W4R 的站点适配吸收。**不再派发 W5；之后 W7a、W7b、W7c 已完成，W6 实测推后，R1 链路验证已过；下一张待真素材 / R2。**

## 2026-12-17 W4R 通过（骨碌碌读者页适配）

- 改动：`src/core/html-blocks.js` 在 `article` 分支前加 cards 分支（`[class*="ContentCard_card"]` + `/^floor\d+$/`；`index=Number(id.slice(5))`；作者取 `[class*="AuthorDetails_infoWrapper"] strong`；只从 `[class*="FloorContent_richText"]` 当正文根）、`isSkipped` 增 `RichTextParagraph_inlineCommentNumber` 与 `RichTextParagraph_menuBtn` 整棵跳过；`linearize` 与 article/body 分支未动。`scripts/check-ui.mjs` 的 `--import` 在 br 后新增自制骨碌碌夹具 4 条断言（`--import` 25 → 29）。工单里我原写的预期文本块间 `\n\n` 是笔误，执行方按规则 8 上报，已改为块间 `\n`、楼层间 `\n\n`。**M4 审阅通过，无必须项。**
- 验证：`node --check` 两文件过；`node --test --test-isolation=none tests/parser.test.mjs tests/server.test.mjs`（TEMP 指向可写目录）19/19；用 Playwright MCP 按同页面同夹具重放 `--import` 逻辑 11/11（原 6 + br 1 + 新 4），按同一顺序重放默认界面 18/18，均无页面脚本错误。**本会话沙箱拦截 Node 子进程（spawn EPERM）**：仓库自带 `--import`/`check:ui` 未能整脚本起浏览器；`check:export` 也跑不成（到 #exportStart 后服务端返回 500「导出没有启动：服务端错误：spawn EPERM」），不是断言失败。上一轮整跑基线 19/25/18/18 仍在；**下次在有权限环境补跑一次，尤其 check:export**（M4 也建议）。
- 真实样本独立复核（本机）：12 层、index 1..12、作者均王子2326、assets 17 全是正文图（无头像）、文本 2298 字、17 个 `{{img:NNN}}`、区间首尾相接且等于界面 sourceInput；界面导入拆出 90 段内容 / 10 段对白 / 8 条骰点。独立解析核对：17 张 src 全唯一、段落容器内 img=0（全为独立图块）。样本与临时文件未入库、临时 4321 服务已停。

## 2026-12-17 W7a 通过（本地图片绑定，画面仍占位）

- 改动：新建 `src/core/image-bindings.js`（`imageMatchKey`：src pathname 末段去 `~` 后/去扩展名/小写，空、data:/blob:、<6 字符 → null；`matchImageNames`：本地文件名不区分大小写**子串**匹配，恰 1 个 → matched，多候选 → ambiguous 不猜，0 → unmatched；不哈希/不读文件/不发请求）与 `tests/image-bindings.test.mjs`（6 条，npm test 19→25）。`app.js`：normalizeProject 补 `project.assets=[]`；`splitSource(...,{imageAssets})` 把 HTML 导入 `linearize(...).assets` 的 `{id,src,alt,width,height}` 按 image 节点写入 `project.assets`；`state.imageBindings`（Map，assetId→{name,size,type,url}）是**会话级**，`loadProject` revoke 旧 blob URL 并清空，**不写 project JSON/localStorage**（刷新后需重选，UI 已说明）。左栏 `#imageBindPanel`（已绑定 X/Y、选择图片文件夹 `webkitdirectory`、自动匹配、每行缩略图/状态、点条目 select-image 跳该分镜、bind-image 手动选图、unbind-image 清除）；右栏 imageInspector 改为绑定状态 + 缩略图 + 文件大小（仍无 `#fieldKind/#fieldText`），加「在原文中定位」→ sourceInput 选区覆盖 node.sourceStart..sourceEnd。**`renderer.js` 未动，绑定后仍显示 W3b 占位卡。**
- 校验：`node --check image-bindings.js / app.js / check-ui.mjs` 过；`node --test --test-isolation=none tests/parser.test.mjs tests/server.test.mjs tests/image-bindings.test.mjs` **25/25**。用 Playwright MCP 按同服务同操作重放：默认 UI **25/25**、`--import` **36/36**，errors=0。**后补官方整跑**：在 `mcp__python__run_code` 的 subprocess 里把 `TEMP/TMP/TMPDIR` 指到 `D:\DSworkspace\.tmp-tests` 后，`node scripts/check-ui.mjs` **25/25**、`--import` **36/36**、`--export` **18/18** 全部实际通过（`--export` 约 105 秒）。此前直接沙箱里 `spawn EPERM` 的说法作废；这个办法是后续验收的首选。
- 真实样本（不入库）：界面导入前 12 楼后 `project.assets=17`（src 17 全唯一）、17 个 image 节点；17 个 imageMatchKey 全非空且唯一；模拟本地名（含 key）喂 matchImageNames → 17 matched / 0 ambiguous / 0 unmatched；正文仍 2298 字、17 占位、无噪声。
- 过程：执行方写的 test 用带 buffer 的 setInputFiles 给 webkitdirectory，Playwright 报需传目录；规划方改为 `fs.mkdtempSync(os.tmpdir())` + 写 1×1 PNG + `setInputFiles(目录)` + `rmSync`，顶部 import os（M4 认可此必要修正）。**M4 审阅通过，无必须项。**

## 2026-12-17 W7b 通过（真图上屏）

- 改动：`renderer.js` `drawFrame(canvas,project,time,images=null)`（images 可为 Map 或对象）传经 drawNode；有已解码图（naturalWidth/Height>0）→ `drawImageFrame`：沿用场景/暗化/enter，等比 **contain** 在最大 1120×620 居中区域（不拉伸/不裁切），圆角 clip + 描边/阴影，小号 `图片 {{assetId}}` label 在 `Math.min(VIEW_H - 22, y + h + 30)`（永远在图底边下方，**M4 首审退回 fixed y=702 压图**，这一行已修）；无图仍走完全未改的 `drawImagePlaceholder`。`app.js`：`state.imageElements`（assetId→已解码 Image）；binding 记录加 `file`，`loadBindingImage` await `img.decode()` 成功才放 map 并 `drawNow()`（失败 toast），换图/loadProject/解绑清；`drawNow` 传 imageElements。时间线 image footer：已绑定「本地图片 · 已绑定」/未绑定仍是「占位符 · 素材未绑定」，绑/解绑后 `renderTimeline()`。导出：`#exportImageNotice` + `syncExportImageNotice`：缺 N 张→「还有 N 张图片未绑定：{{img:xxx}}…请回到左侧本地图片绑定后再导出」+ `#exportStart.disabled=true`；全绑定→「已绑定 N 张图片…」+ enabled；无图→hidden + enabled。`startExport` 开头再查 missing（不 POST），`buildExportImageData()` 用 FileReader 把 binding.file 转 dataURL；**仅本次请求** POST `JSON.stringify({...state.project, imageData})`（不写回 state.project/localStorage/下载 JSON）。`server.mjs` `EXPORT_BODY_LIMIT=160*1024*1024` 仅用于 /api/export。`render-video.mjs` 读后取 `imageData` 并 `delete project.imageData`，字体/Worker ready 后 `RenderWorker.loadImages(data)`；`export-worker.js` 建 images Map，逐项 `new Image()+decode()`（失败抛「图片 {{id}} 解码失败」），renderAt 传 images。
- 验证：`node --check` 全部过；`npm test` **25/25**；官方（`mcp__python__run_code` subprocess + `TEMP/TMP/TMPDIR=D:\DSworkspace\.tmp-tests`）`node scripts/check-ui.mjs` **28/28**、`--import` **39/39**、`--export` **22/22**（约 152 秒，含新增 6.6s 含图短导出 + 11.6s 旧短检定导出；job JSON 有 imageData 而 localStorage 没有）。另直接 `render-video` 自造 120×60 红图 → 1280×720/198帧/6.6s，抽 4.5s 帧见红色圆角大图；方形 240×240 绿图复核 label 在图底边下方不压图。所有临时产物只在 .tmp-tests，未入库。
- 过程：M4 首审退回 1 条（label fixed y=702 对 h≥288 图压图）；只改 renderer 那一行为 `Math.min(VIEW_H - 22, y + h + 30)`，补方形/竖图目检 + 官方三档重跑全过；**M4 复审通过，无必须项**。旧 `--import` 11 条夹具与未绑占位卡断言未改；授权改的只有原「W7a 绑定前后哈希相同」→ W7b 真实图片（drawImage spy w/h>0 + hash 变）；新增默认 3 条、export 4 条。
- M4 非阻塞（未做）：broken 状态（decode 失败仍显示已绑定、可导出到 renderer 才报错；建议 binding.broken、exportImageStatus 把 broken 计入 missing，优先级最高）；jobs/<id>.json 导出后仍带 imageData 会累积，建议用完删/清理；160 MB 是 HTTP JSON 上限（base64 约 +33%，原始图约 120 MB 且 CDP 大消息有风险），文档注明；`readBody` 超限 `req.destroy()` 可能让前端收不到 400 文案，建议 drain+413；`JSON.stringify(project,null,2)` 大 base64 可改不缩进；旧遗留（W4/W7a 的 toast、updateActiveCard 重建等）照旧。另已知边界：`drawImageFrame` 对极小图会等比放大（1×1→620×620），这是 contain 的正常结果。

## 2026-12-17 W7c 通过（重拆保留图片 src 元信息，R1 端到端回归修复）

- 问题（真实样本实测，资料不入库）：改 `#sourceInput` 后点「拆解为分镜」把 project.assets 的 src 清空。原 2298 字/90 节点/17 assets → 只取前 80 行重拆：65 节点/9 image，但 assets 的 src 全空 → imageMatchKey 全 null → 文件夹匹配 0 命中。根因：`splitSource` 默认 `imageAssets=[]`，`#parseButton` 不传 → 空覆盖当前 assets。
- 改动（2 文件 14 行）：`splitSource(..., { skipConfirm=false, imageAssets=null } = {})`，null 表示未显式提供→在 loadProject 前继承当前 `state.project.assets`（`sourceAssetsArg`，非数组按 []），按同 assetId 写回 `{id,src,alt,width,height}`；显式数组（含 []）只用该数组。`#parseButton` 不传→继承；`handleFile` HTML 传 result.assets、TXT 传 []→不误继承。`check-ui` 在 W7a !withExport 块 HTML 导入 assets 断言后、beforeBindingCanvas 前 +1 条：「W7c 手动重新拆解后仍保留图片 src 元信息」（parse 后 assets 仍 2、src 两条含原 key、#imageBindCount 0 / 2）；旧断言未改，之后原 folder 自动匹配 1/2 继续证明可用。
- 验证：node --check 过；npm test 25/25；官方 check:ui **29/29**、--import **40/40**、--export **22/22**（约 184s）；真实样本切前 80 行重拆 9 image/9 assets、9 src 全非空、9 imageMatchKey 全非 null、绑定 0 / 9。M4 实测 assetId 来自占位符文本（乱序/中段/删行不改 id）→ 按 id 继承不会错位；**M4 通过，无必须项**。
- 非阻塞（未做）：重拆后 imageBindings 被 loadProject 清空（W7a 既有设计——只改一个字也要重新选 17 张图；可将来在 assetId+src 完全相同才保留绑定，另起工单）；新断言只覆盖「原样重拆」，M4 手工验证了中段/删行仍正确，建议以后加一条锁语义；重复编号共享同一 src/绑定（合理，记 DATA-CONTRACT）。
- 契约：手动重拆继承**当前项目同 id** 的 assets 元信息；HTML/TXT 文件导入用显式传入资产（TXT [] 不继承）；assetId 由 `{{img:NNN}}` 文本本身决定，不因重拆重编号。

## 2026-12-17 R1 端到端链路验证通过（非真素材验收）

- 用户未提供本地图片文件（只给了真实页面 HTML）。按 M4 2026-12-17 方向：用 17 张 **400×400 纯色底 + 白色 `{{NNN}}` 编号**的自制 PNG（文件名含真实 src 的图片 ID key，例如 `另存-d38d0f47-…png`）仅做**链路验证**，不称为真素材验收；测试图与样本不入库。
- 全量真实样本（12 楼）：2298 字、90 节点 / 91 镜、388.2s（6.47min）、0 warning、17 assets / 17 image。未绑定时 `#exportImageNotice` 报「还有 17 张图片未绑定…」且 `#exportStart.disabled`（链路正确）。`#imageFolderInput` 选自制图目录 → **已绑定 17 / 17**；逐个点 17 个 `.shot-card.kind-image`，按编号期望色读画布像素 → 17/17 在阈值内（抽样差 3–4/255），页面 0 错误 → 占位符与图片编号顺序一一对应。
- 切出**完整 3–5 楼**（原文 char 461..1150；`前略…` → `…得知了圣德太子的存在。`，无截断骰点）重新拆解：**689 字 / 30 节点 / 31 镜 / 123.3s（2:03，含片头）/ 0 warning / 4 image（002–005）**，assets 4 条 src 全保留（W7c 有效），文件夹自动匹配 4/4、颜色 4/4。
- 点导出选 1280×720 → `#exportDone` 显示、回放 metadata 1280×720 / 123.3s；ffprobe：H.264、30fps、**3699 帧**、123.300s、15,460,390 bytes、bit_rate 1,003,107；job `imageData` 仅 002–005。图片镜头起点 002@27.0s、003@77.1s、004@108.3s、005@115.3s；在 28.5 / 78.6 / 109.8 / 116.8s 抽帧，背景色与期望 RGB 差 2–7/255，编号色块与占位符一一对应（拼图目检），无错位。测试产物不入库（2026-12-17 保留在工作区外 `D:\DSworkspace\r1-evidence` 供查看）。
- **结论**：R1 **链路验证**通过（端到端真实原文 → 切片重拆 → 自动绑定 → 真图预览 → 1280×720 视频导出 → 回放/抽帧）；**真素材验收未做，等用户提供这 17 张本地图片**。接着可做真素材验收，或先做 R2 数据安全（等用户点名）。W6 仍推后。

## 最小验收阶梯（由便宜到贵，跑够用就停）

| 层级 | 命令/动作 | 何时用 |
|---|---|---|
| 0 语法/纯文档 | `node --check 改动文件.mjs` | 只动注释、文档、日志措辞时；纯文档无需测试 |
| 1 自动单测 | `npm test`（约 0.3 秒，当前 25 条：解析/时间线/本地服务 + 6 条图片匹配） | 改 `src/core` 或 `src/server.mjs` 后必跑 |
| 2 界面冒烟 | `npm run check:ui`（约数秒，当前 29 条断言，无截图） | 改 UI、交互、样式行为后；也可作为开工前健康检查 |
| 2b HTML 线性化 | `node scripts/check-ui.mjs --import`（当前 40 条 = 默认 29 + 7 条通用夹具 + 4 条骨碌碌式夹具） | 改 `src/core/html-blocks.js` 或 HTML 导入接线后；真实样本（前 12 楼本机）已核对 |
| 3 真实短导出 | `npm run check:export`（当前 22 条，含 1280×720/11.6s 真导出与新增 6.6s 含图短导出、回放、下载与自清理，约 152 秒） | 改 `renderer.js`、Canvas 美术、导出流程后 |
| 4 人工看图/成片 | 只截**一张**改动后画面；成片只抽受影响的关键帧或一张精简总览 | 仅在视觉确需人判时；不要把每张 1080p 图都 read 进上下文 |
| 5 全片重渲染 | `npm run export:demo`（本机约 105 秒，输出约 40 条进度） | 只在要更新最终 1080p 交付时；中间别反复全渲染 |

`check:ui`/`check:export` 自己起临时回环端口和独立浏览器，同目录导出物若新增会自动清理，不依赖也不动正在运行的 4316 服务。拒绝用一次性巨型内联 Playwright 脚本验收；先扩展或复用 `scripts/check-ui.mjs`（保持短、只断言关键事实）。**测试环境（W7b 实测）**：直接在 DSH sandbox 跑 chromium.launch 会 `spawn EPERM`，但在 `mcp__python__run_code` 的 Python subprocess 里把 `TEMP/TMP/TMPDIR` 指到 `D:\DSworkspace\.tmp-tests`（工作区可写）后，官方整脚本可跑；`--export` 约 150 秒，用 Popen 写日志再轮询，避免 MCP 请求超时。

## 默认工作循环（一轮只做一小片）

1. 从本页确认目标 → 用 `rg -n` 在确实要改的文件取少量上下文；大文件（`renderer.js` 约 1400 行、`app.js` 约 1130 行、`scenes.js` 约 1140 行，行数会变，以 `rg` 定位为准）禁止整份重读/回贴。
2. 选**一个可验收切片**。若同时要改解析保真 + 渲染/皮肤 + 导出三处，拆轮；别顺手重构。改动前读相关文件是为了安全，但只读所需的片段。
3. 跑刚好够的验收层级。用 DOM 状态、断言、画布哈希等价比多张截图便宜；只有视觉变化才看图，一次一张或一张小总览，看完即止。
4. 文档只写一处关键状态：更新本页“当前状态/下一步”；进程账本只添一行实际变更与验证；README 仅在面向用户的用法/命令变了时小改。不要把同一段验证复制进四个文件。
5. 最终回复短：可打开链接（若仍在线）、改了什么、验证了什么、还剩什么风险；三五句即可，不重述全套立项背景。

## 省 token 的硬护栏（来自这次真实踩坑）

- 本轮大开销来自：反复 `read_image` 多张 1600×1000/1920×1080 截图、反复重写大段内联验收脚本、把全量进度日志读进上下文、长文档互相重复。**不是写功能代码本身最大。**
- 后台渲染用 `run_in_background` 后只 `job_output(wait:true)` 收一次；不要忙轮询。`render-video.mjs` 现在每片最多约 40 条 `PROGRESS`。
- 不 dump 整个项目 JSON、整份时间线或成片 base64；需要数值就 `node -e` 只打印结论。日志只取末尾几行。
- 不重复全盘 `glob`、重读摘要/旧长文或重复截图。对旧成片只读本页哈希与规格即可；只有要交付新成片才重抽受影响帧。
- 如果用户只追加想法/流程，不要重新验全盘；同步文档并做当轮最小的实物改进即可停。
- 对预算诚实：先前 M0 “6–12 万 token”估算已被用户反馈实际显著超出，**不要再用它暗示成本上限**；拿不到精确账单时不编数字，后续以少读少截少写一次性脚本来控。

## 当前文件角色（避免读错东西）

- `README.md`：给体验者/使用者的短说明与命令、交付链接。尽量保持短。
- `docs/DATA-CONTRACT.md`：数据字段、支持文法与只读不变量；改解析/字段才读对应段。
- `docs/HANDOFF.md`：本页，接管入口与精简规则。
- `docs/ROADMAP.md`：2026-12-17 重审后的近期制作计划（R1 真帖导入、W7a/W7b 拆分、真样本规则、R1 风险与长期范围池）。
- `docs/IMPORT-PLAN.md`：导入文件、链接、扒取原帖文本与图片并还原格式位置的方案（为什么、是什么、取舍）。
- `docs/WORK-ORDERS.md`：M骑D 工单池（怎么做、改哪里、怎么验）。执行方只读这一份。
- `D:\DSworkspace\项目进程文件\进程中-视频安科制作器.md`：历史账本/研究/预算与验收记录，可只追加不重读全文。
- `scripts/check-ui.mjs`：可复用界面/导出冒烟；`scripts/render-video.mjs`：实际逐帧导出。
- `exports/`：成品与预览，勿随手删或重渲染。`exports/jobs` 为运行时目录，可为空。

## M骑D 怎么跑（2026-12-17 起；Git + 跨会话审阅）

规划方 MiniMax-M4 写工单与审阅，执行方 DeepSeek-V4.1-Flash 一次做一张。

1. 规划方从 `docs/WORK-ORDERS.md` 取一张工单；派发前用 `rg` 核对「必读」锚点，跑一遍工单基线。
2. 派发：把「通用规则」+ 那一张工单交给执行方（DSH 子代理 `deepseek-official/deepseek-flash` 或手动粘贴）。执行方只改工作区，不执行 `git add/commit/push/checkout/reset`。
3. 执行方改完按固定 5 行汇报。规划方复跑工单验收命令并核对 `git diff --name-only`；改到 `scripts/check-ui.mjs` 要连跑 `check:ui` 与 `check:export`（共用脚本，防止 `--export` 分支回归）。
4. 跨会话审阅：规划方用 `session_send_message` 把工单、提交/工作区、验收结果与审阅要求发给 M4 的普通会话（2026-12-17 晚当前待命会话 `session-212a1479-8023-4f1d-b17c-12797d715285`，已从旧会话 `session-676b1282-0e8e-4bd7-bda3-ac7de96c1297` 换过来；换会话时重新确认）。`tool-session-control` 已在 Web profile 的 `cordis.patch.yml` 启用；回执只代表进入收件箱。请 M4 用同一工具把唯一最终结论发回本会话（自己的 id 可取 `$env:DSH_SESSION_ID`）。不要互发客套或自动来回，控制唤醒成本。
5. M4 结论为「通过」才提交/推送（`git push`）。「退回」则按必须项最小修复，复跑验收后再送复审；非阻塞建议记待办，不在当前工单扩范围。
6. 收尾：账本追加一行（工单号、改动、验收、审阅结论），在 `WORK-ORDERS.md` 状态表改状态。

一次只跑一张，不并行（同一批文件会冲突）。执行方卡住就停，不换方案。

Git：远端 `origin` 为公开 <https://github.com/caronsoraii/anke-video-demo>；基线 `e8067a2`（M0+W1），W1 首审退回项修复为 `cd5ad43`（`check-ui.mjs` 新增断言包进 `if (!withExport)`），W2 及其后的提交见 `git log --oneline`。`node_modules/`、`exports/jobs/`、日志由 `.gitignore` 排除。测试条数随工单递增，以实际输出为准。

W1–W4 已用两轮只读探测（子代理 `deepseek-official/deepseek-flash`）核对过可理解性。之后若改了工单的接口或验收口径，派发前最好再探测一次。

## 持续简化待办（可做但不抢跑，一次拿一小条）

- [x] 固化可复用 `npm run check:ui` / `check:export`，以后不再每次现写巨型脚本。
- [x] 渲染进度日志从每 5 帧一条压到每片约 40 条；验收只看结论。
- [x] 新增本页，作为新对话唯一默认入口；README 去重变短。
- [ ] 下次真要改某个大函数时，再顺手把该函数抽成逻辑段/导出可测小函数；不要为“看起来整齐”全量拆文件或大改架构。
- [ ] 若某条验收开始反复人工看，就只给 `scripts/check-ui.mjs` 加一条断言，比截图便宜。
- [ ] 如果用户要新功能：先确认是否值得放弃/延后哪项，先做最短垂直切片，再按上面的阶梯验证；不默认恢复“大而全里程碑冲刺”。
- [x] 导入方向已立项并重审：工单在 `docs/WORK-ORDERS.md`；W1–W4、W4R、W7a、W7b、W7c 已完成；W5 经 M4 同意取消；**W6 2026-12-17 实测推后（有效格式约 1%）**。**R1 链路验证已通过**（真实样本 3–5 楼 → 自制编号图验证链路 → 123.3s 导出抽帧已对；非真素材验收；等用户给本地真图）。下一候选：真素材验收或 R2 数据安全（W8/W9 在 R2 后按需）；仍一次一张、等用户点名。
- [ ] W1 审阅非阻塞建议（未做，待点名）：成功提示标题兜底、读文件错误文案区分、坏节点校验与回滚、12 MB 配额说明、跨项目 `selectedId` 回落断言、自动保存改轮询。
- [ ] W2 审阅非阻塞建议（未做）：UTF-16 BOM 友好解码；UTF-8 分支也检查纯 ASCII 二进制。不要删 `\uFFFD` 内容检查（能抓纯中文 UTF-16LE）；「无法识别这份文件的编码」分支保留用于运行环境不支持 gb18030 的情形。
- [x] W3c 已收口 W3a/W3b 三条非阻塞欠账：`{{img:000}}` 口径（001–999 才算 image）、时间线 image 卡标题/footer、用 `ctx.fillText` 捕获断言占位卡文案。仍未纳入：image 的 3.2 秒 / onScreen / `KIND_LABELS.image` 断言、占位卡 `drawSceneTag`。右栏只读断言已通过。
- [ ] W3c 审阅非阻塞建议（未做）：在 W4/W5 的 UI 文案或帮助里注明「图片编号从 001 起」；补 1 条 image 的 3.2 秒 / onScreen / 无 warning / `KIND_LABELS.image` 断言（W4 已过、仍未做，建议 W7 前）；`fillText` 包装不还原、记录会增长（测试量小，后续可限制或清零）；`imageCardText` 断言与卡片结构耦合，改结构要同步。
- [ ] W4 审阅非阻塞（未做）：`toDimension` 的空串/空白口径改 `null`；跳过的 `article` 自身/在 nav、footer 内及是否保留楼层元信息；`origin.offset` 用 `indexOf`（W7 前修）；孤儿 floor 不发 assets；嵌套 article 去重；重复 `data-floor` 的区间；HTML `handleFile` 分支缺持久断言；20 MB 解析耗时与 localStorage 配额提示。data URI 匹配口径已知不适用骨碌碌 CDN src（见下）。
- [ ] W4R 审阅非阻塞（未做）：站点适配规则目前硬编码进 `html-blocks.js` 的 `isSkipped` / `extractBlocks`，以后站点多了再集中（现在不重构）；`id` 不匹配 `floorN`（如 `floor-7`/`post-7`）的卡片会被过滤后静默走 body 兜底吞噪声，以后考虑可感知提示或明确失败；作者 `author` 在骨碌碌是「书籍作者」（12 层全同）不是楼层作者，下游不要当楼层作者用。
- [x] W7a 已按 M4 建议的匹配口径完成：按 src 图片 ID 段在本地文件名子串匹配（恰 1 个才绑定）+ 手动绑定兜底；真实样本 17 key 全唯一。原「src basename 匹配 + 内容哈希去重」已废弃（CDN URL 含 `~`/`:`、另存改名、压缩 webp 字节不同）。
- [ ] W7a 审阅非阻塞（未做）：(1) `handleImageFolderChange` 的 toast 在 `project.assets` 为空（TXT/手动拆解含 `{{img:001}}`）时显示「0 张可手动选择」，其实 image 节点可手动绑——manual 应用「image 节点数−已绑定数」；(2) `updateActiveCard` 里每次全量 `renderImageBindings()`（播放时最多约 0.4 次/秒）会重建 17 行 innerHTML/blob 缩略图、打断 hover/键盘焦点，建议拆成只在绑定/项目变化时全量渲染、updateActiveCard 只切 `is-active`；(3) check-ui 的 `fs.rmSync(bindingFolder)` 在断言前就删目录，依赖 Chrome 已读入内存（当前实跑通过），建议移到断言后或 try/finally；(4) check:export 已在 W7b 期间补跑通过；(5) 子串匹配固有边界：互为子串的 key 或 6 字符短 key 可误配，真实 key 36–40 字符概率极低，已记 DATA-CONTRACT；(6) 会话级绑定不持久——W7b 已把「导出前检查未绑定并给可读提示」写进验收并实现；(7) revealSource 滚动按 `\n`×lineHeight 估算，自动换行会略偏（工单只要求附近，够用）；(8) W4 起遗留照旧。
- [ ] W7b 审阅非阻塞（未做）：broken 状态（预览 decode 失败 toast 但 binding 留存→UI 显示已绑定/占位卡且可点导出，到 renderer 才报错；建议 binding.broken、exportImageStatus 把 broken 计入 missing，或 decode 失败即 unbind——优先级最高）；jobs/<id>.json 导出完成后仍带 imageData base64，会累积，建议用完删/清理；160 MB 是 HTTP JSON 上限（base64 约 +33%，约原始图 120 MB，CDP 大消息有风险），文档注明；readBody 超限 req.destroy 可能前端收不到 400 文案，建议 drain+413；大 base64 JSON.stringify 可改不缩进；极小图 contain 会放大是已知边界。W4/W7a 其它遗留照旧。
- [ ] W7c 审阅非阻塞（未做）：重拆后绑定清空（改一个字也要重选 17 张图；W7a 既有设计，建议 assetId+src 相同才保留绑定，另起）；补一条「中段/删行重拆 assetId 保持原文编号」的断言；重复编号共享 src/绑定记 DATA-CONTRACT。
- [ ] R1 风险：W4 的 HTML 分支上限 20 MB，`source.text` 全文进项目 JSON；自动保存可能触 localStorage 配额（界面有提示但用户未必注意），R2 与坏节点校验一并处理。

## 新对话可直接这样说

> 先读 `D:\DSworkspace\anke-video-demo\docs\HANDOFF.md`。这轮只做【一个小切片】，按最少必要验收后告诉我结果。

> 先读 `D:\DSworkspace\anke-video-demo\docs\HANDOFF.md`。把 `docs/WORK-ORDERS.md` 里的【W编号】派给 DeepSeek-V4.1-Flash 执行，跑完工单里的验收命令后告诉我结果。
