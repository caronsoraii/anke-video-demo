# 制作计划（2026-12-17 重审）

> 依据：公开仓库 `main`（最新见 `git log`）；W1–W4、W4R、W7a、W7b、W7c、**R2a、R2b、W4b、W7d、W7e、W7f** 已通过验收与 M4 审阅；最近官方整跑全过：`npm test` 60/60、`check:ui` 48、`--import` 60、`--export` 22（W7f 后；`mcp__python__run_code` subprocess + TEMP 指到 `D:\DSworkspace\.tmp-tests`，见 HANDOFF）。
> 这是**近期执行计划**。旧 M1–M5 回到“长期范围池”，不再是近期排期或估算依据。
> 2026-12-17 发给 MiniMax-M4 跨会话审定；按它“需修订”的 5 条意见修订后定稿。
> **2026-12-17 晚**：W1–W4、W4R、W7a、W7b、W7c 已通过验收与 M4；W5 取消、W6 实测推后；**R1 真素材验收已通过**（真实样本的 17 张正文图，CDN 压缩版、本机保存不入库；自动匹配 17/17，切片 4/4，123.3s 导出抽帧通过）。**R2a 坏项目校验与事务加载已完成（M4 通过）**；**R2b 自动保存失败可感知 + 图片解码失败状态已完成（2026-12-17 晚，M4 通过）**；**W4b origin.offset 契约修正已完成（2026-12-17 晚，M4 通过，无必须项）**；**W7d 本地图片绑定 IndexedDB 持久化已完成（2026-12-17 晚，M4 通过）**；**W7e 导出带图项目包已完成（2026-12-17 晚，M4 通过）**；**W7f 导入带图项目包已完成（2026-12-17 晚，M4 通过）**；下一张未派。用户新提后续需求：**素材随行拉取**、**多站点（骨碌碌/NGA/贴吧文本与素材）**，见下方「后续完整流程需求（未排期）」；W7d 绑定缓存→W7e 带图 ZIP 导出→W7f 导入回载/落库已闭环；远程拉取尚未做。无未关闭 M4 必须项。完整总表见 [HANDOFF.md](HANDOFF.md) 顶部最新节。

> **2026-12-17 晚最新用户决定（优先于下方“未排期/后置/需确认”口径）**：用户点名做 **链接导入**，与**文本导入**、**文件导入**并列三种入口；NGA **只取楼主楼层**；**已授权远程拉取正文图**。计划已提报新 M4（`session-212a1479-8023-4f1d-b17c-12797d715285`）；M4 计划审阅已回：**需修订（必须项 7 条）**，修订后 **W7g 可直接派发（执行中）**，新顺序 **W7g → W7p 真机探针 → W7h → W8**。**22:31 用户经 M4 授权：登录改 CDP 附加骰幕专用浏览器**（系统 Chrome/Edge 可见窗口、`--remote-debugging-port=9333`、独立仓库外 `--user-data-dir`；用户手动登录；不读默认浏览器 cookie/不导出 cookies），本轮只 NGA。W7p 待执行（需用户在场登录一次），W7h/W8 未派。真实 NGA 保存页初核与方案详见 HANDOFF 顶部、WORK-ORDERS 末尾。

## 总方向

先打穿一条真实路径：**用户自己保存的真实帖子 HTML → 去噪 → 用本地图片 → 可编辑 → 可预览 → 能导出 1–3 分钟片段**。R1 完成、拿真稿验收过后，再决定 R2；不先把旧 M1–M5 全面铺开，也不报总工期或完成百分比。

## 现在到哪

- **已经能用**：M0 的三栏编辑台、两套皮肤、骰点只读重演、原创样例、真实 MP4 导出与 62 秒样片。
- **导入地基**：W1 打开项目 JSON；W2 UTF-8/GBK 文本与非文本拒绝；W3a 整行 `{{img:NNN}}` 的 image 节点；W3b 两套皮肤下的占位卡与只读右栏；W3c 001–999 编号/时间线文案/画布文案断言；W4 单文件 HTML 线性化（通用夹具 7 条）；W4R 骨碌碌读者页适配（M4 通过，真实样本前 12 楼核对）；**W7a 本地图片绑定**；**W7b 真图上屏**（预览与导出画真实图片、未绑定拦截提示、时间线文案）；**W7c 重拆保留图片 src 元信息**（M4 通过）；**R2a 坏项目校验与事务加载**（校验硬错/软警告两级、loadProject 事务回滚、坏存档启动时不恢复并另存备份；M4 通过）；**R2b 自动保存失败可感知 + 图片解码失败状态**（broken 拦导出、配额 toast/常驻错误态且成功复位；M4 通过）；**W4b origin.offset 契约修正**（独立图结构化、行内 textOffset、字面占位不再抢偏移；M4 通过）；**W7d 本地图片绑定 IndexedDB 持久化**（按 src key 缓存 File/Blob 快照，刷新/重拆自动恢复；来源标签、20MB/300MB 上限、清除入口；M4 通过）；**W7e 导出带图项目包**（客户端 store ZIP，project/manifest/安全 assets，缺图不拦进 missing+toast，400MB，普通安全 key 解压后可被 W7a 匹配；M4 通过）；**W7f 导入带图项目包**（读取侧逐名安全校验/512MB/2000条+project64MiB/manifest4MiB、两阶段后 loadProject+bindImageFile、坏包不动现状、缺图+本机缓存恢复、data URL 合法放行、递归 imageData 硬拒；M4 通过）。
- **还没做**：**W6 格式区间已实测推后**（扣掉骰点记号与默认正文色后有效约 1%，见下）；**R1 真素材验收已通过（2026-12-17 晚，仅骨碌碌前 12 楼；见下）**；**R2a、R2b、W4b、W7d、W7e、W7f 已完成；下一张未派**；W5 已取消；素材随行 W7d→W7e→W7f（导出→换机→导入→落库）已闭环；远程拉取、多站点（NGA/贴吧）尚未开工；W8/W9 仍未做；旧 M1–M5 大项未完成；缺音频/BGM、长片分章、复杂骰/对抗、语义标注。
- **成本口径**：旧 token/人日估算已失效，不再作为预算或工期承诺。

## 真实样本到位（2026-12-17）

- 用户给出真实作品页 <https://www.gululu.world/book/88>；只取浏览器已渲染的前 12 楼 DOM 存为 `samples/gululu-book88-floor1-12.html`（约 356 KB，本机，`.gitignore` 排除，不入公开仓库）。用户明确只是给个例子，不要再拉更多楼层。
- 真实 DOM：无 `article`/`data-floor`/`data-author`；楼层卡 `div[class*="ContentCard_card"][id="floorN"]`，作者在 `[class*="AuthorDetails_infoWrapper"] strong`，正文在 `[class*="FloorContent_richText"]`（直接子元素为 `RichTextParagraph_container` 与独立 `img`）。段落里混有 `RichTextParagraph_inlineCommentNumber`（评论数字）与 `RichTextParagraph_menuBtn`（菜单）；头像、书名、日期、楼层标、`N条评论`按钮不属于正文。
- 旧 `extractBlocks` 对真实样本实跑：0 个 `article` → body 兜底 → **仅 1 个楼层（author null）**、文本混入导航/书名/作者/日期/评论数字、29 个 asset 里 12 个是头像（正文图 17 张）。**W4R 已完成并通过 M4：12 层、作者均王子2326、assets 17（无头像）、2298 字、17 个占位、无噪声。**
- W5 经 M4 同意取消：保存页里 12 层显示的作者名/头像都相同（「王子2326」），「只看作者/全量」在此 DOM 上无从区分；签名档/编辑记录也没见到，目录是模态层。去噪已由 W4R 的站点适配吸收。
- **W7a 已完成（M4 2026-12-17 审阅通过）**：按真实 CDN src 的图片 ID 段在本地文件名中子串匹配（恰 1 个才自动绑定，歧义不猜）+ 手动绑定兜底。骨碌碌 src 的 basename 含 Windows 非法字符会被另存改名、压缩 webp 与原图字节不同，所以废弃「basename 匹配 + 内容哈希」。W7a 时绑定只存当前页面会话、不写 project JSON；**W7d 起成功绑定副本缓存在本机 IndexedDB（仍不写项目）**；W7a 时画面仍占位卡，**W7b 已补上真图**。真实样本导入后 assets=17、key 全唯一、匹配 17/17。

## 复盘（2026-12-17 03:15，历史快照）

> 以下是 03:15 复盘原记录（历史快照）。后续：W4R、W7a、W7b、W7c 已通过，W5 经 M4 同意取消，W6 实测推后，R1 链路验证已通过（非真素材验收、真素材待本地图）。当前状态以文首和 HANDOFF 顶部「全天复盘（最新总表）」为准。

- **今天已完成**：W1–W4（含 W3c）全部通过 M4；验收 `npm test` 19/19、`check:ui` 18、`--import` 25、`check:export` 18；`main`/`origin` 到 `f21488f`，工作树干净。M4 首审退回的 W1/W2/W4 均已修复并复审通过，无未关闭必须项；非阻塞清单在 HANDOFF。
- **R1 还没闭环**：按 6 步清单只走完 W3c、W4（张数，不是工作量/工期），剩 W5 → W7a → W7b → W6；W6 视真样本格式占比可推后。当前所有 HTML 绿灯都来自合成夹具，**还没有用真实帖子保存页跑通端到端**，也没有实测 1–3 分钟真稿导出。
- **W5 未开工（03:15 复盘原记录）**：当时尚未收到真实样本路径。W5 要解决的关键实现缺口：`extractBlocks` 返回的 floors 元信息目前没有持久化进项目（`handleFile` 只保留线性化 text），也没有“默认作者楼层 / 全量”的开关。**当日真实样本已到位（见上）：先 W4R，W5 范围重议。**
- **下一步**：先拿真样本核对 `article`/`body`、`data-floor`/`data-author`、签名/编辑记录/目录楼、图片 src 与 `<br>` 的真实形态；不符就修 W4，再写 W5 工单。随后 W7a 本地图片绑定 → W7b 真实图片上屏（含真实短导出）→ W6 格式区间（视占比）。W7 前先修 `origin.offset` 的 `indexOf` 等边界；R1 完成后再做 R2 数据安全（坏节点全量校验/回滚、localStorage 配额）。不扩 M1–M5。
- **此时没有拿到样本的替代做法**：不凭想象写站点规则，也不默默拿合成夹具当真实验证；若确实拿不到，需要用户明确批准放松“W5 前有真样本”的前置。

> 上节为 03:15 复盘口径（历史）；当前 W4R、W7a、W7b、W7c 已通过，W5 经 M4 同意取消，W6 实测推后，R1 链路验证已通过（非真素材验收、真素材待本地图）。完整总表见 HANDOFF。

## R1：真帖导入（当前唯一主线）

**目标**：一份用户真实保存的单文件 HTML → 去噪成可读原文 → 用本地图片文件夹绑定图片 → 保留有用格式 → 修改、预览、保存 → 导出 **1–3 分钟片段**。

### 工单顺序

0. **W3c 图片占位小修（已完成，M4 审阅通过）**：`{{img:000}}` 不算图片，只接受 001–999，按普通文本保留；时间线 image 卡标题改「图片 {{assetId}}」、footer 改「占位符 · 素材未绑定」；补 1 条 parser 单测与 2 条 UI 断言（其中用 `ctx.fillText` 捕获验证占位卡文案）。
1. **W4 单文件 HTML 线性化（已完成，M4 复审通过）**：`DOMParser`，不新增依赖、不改渲染；HTML 分支上限 20 MB、文本分支仍 2 MB；`<br>` 保留换行（首审退回后修复）。真实样本实跑不符合原 article/body 假设。
   - **W4R 返工（已完成，2026-12-17 M4 审阅通过）**：按真实骨碌碌读者页 DOM 适配 `extractBlocks`：从 `ContentCard_card[id=floorN]` 取楼层号、作者栏取作者、只走 `FloorContent_richText` 正文根，跳过段内评论数字与菜单按钮；保留原通用分支。`--import` 25 → 29；真实前 12 楼样本核对通过。
2. ~~**W5 楼层过滤与去噪**~~ **已取消（M4 同意）**：原设想的「默认只留作者楼层，可切回全量」在样本上无法从保存页区分；去噪已由 W4R 承担。未来「楼层范围选择」按真实需求另起工单，不沿用旧口径。
3. **W7a 图片文件夹绑定（已完成，2026-12-17 M4 审阅通过）**：按 src 图片 ID 段子串匹配、缩略图、原文位置互跳、手动绑定兜底；当轮绑定只在当前页面会话（**W7d 已完成 IndexedDB 持久化，见上方最新节**）；**当轮画面仍显示 W3b 占位卡**。`npm test` 19→25、`check:ui` 18→25、`--import` 29→36；真实样本 assets 17 全匹配。
4. **W7b 真实图片上屏（已完成，2026-12-17 M4 复审通过）**：预览与导出画真实图片（`drawFrame` 第 4 参 images；1120×620 等比 contain、圆角，未绑定仍占位卡）；导出前未绑定拦截并给可读提示；导出请求临时带 imageData，render-video 预解码后交同一 drawFrame；时间线卡已绑定文案。M4 首审退回 label 固定 y=702 压图，改为图下 `Math.min(VIEW_H - 22, y + h + 30)` 后复审通过。`check:ui` 25→28、`--import` 36→39、`--export` 18→22；含 6.6s 含图短导出，并抽帧目检真图上屏。
4b. **W7c 重拆保留图片 src 元信息（已完成，2026-12-17 M4 通过）**：手动改 `#sourceInput` 后点「拆解为分镜」（`splitSource` 无显式 imageAssets）继承当前项目同 id 的 src/alt/width/height；HTML/TXT 文件导入仍用显式新 assets（TXT [] 不继承）。修复真实样本前 80 行重拆后 9 image 的 src 全空→自动匹配 0 的问题。assetId 取原文占位编号、不重排；重复编号共享 src/绑定；重拆仍会清空会话绑定（W7a 既有）。`check:ui` 28→29、`--import` 39→40、`--export` 22 不变；真实样本切前80行重拆后 9 assets src 全非空、9 key 全非 null。
5. **W6 格式区间：实测推后（2026-12-17）**。真实样本 13 处格式看似覆盖 176/2298 字 = 7.66%，但扣除无效部分后收益极低：9 处 `b` 中 8 处是【1d13:9】类骰点记号（parser 已识别为 roll，已有专门骰点面板，格式对其无作用）；3 处颜色全是 `rgb(51,51,51)` 的论坛默认正文色，与无格式正文无视觉差异；居中/对齐 0 处。真正有视觉意义的仅 1 处粗体（投骰结果「9 神灵庙」）+ 1 处斜体（符卡名）约几十字、**约 1%**。W6 要动 parser、renderer、app 与数据契约四处，成本远大于收益；以后遇到真实居中/多色样本再重评，不机械按编号派。**不要用 7.66% 当理由，它包含无效格式。**

**W7 素材口径（2026-12-17 真实样本核对后重定）**：只绑定用户本地文件夹里的文件，不下载 HTML 里的远程 `src`。真实样本 17 张图 src 全是 CDN URL（如 `...jpg~tplv-4e5doqvu2n-compressed:900:900:q30.webp`），basename 含 Windows 非法字符 `~` `:`、浏览器另存会改名，**按 src basename 匹配不可行**；CDN 返回压缩 webp，与另存原图字节不同，**按内容哈希去重也对不上**。W7a 已按此完成（M4 通过）：按 src 里的图片 ID 段在本地文件名中做子串匹配（恰 1 个才绑定）+ 手动绑定兜底；不做内容哈希；绑定只存本次页面会话、不写项目 JSON。W7b 起已绑定的图在预览与导出画真图、未绑定仍占位；17 张 src 全唯一、全是独立图块。若用户拿不到对应本地图片，用逐张手动绑定即可。

**W8/W9 暂缓，不是永久砍掉**：链接取页、书签脚本放在 R2 之后按需再定；本轮不做承诺。2026-12-17 晚用户新提的素材随行拉取与多站点需求见下方新节，W8/W9 的范围届时一并重议。

**下一步：R2a、R2b、W4b、W7d、W7e、W7f 已完成（M4 通过）；下一张未派（等用户点名），候选如远程拉取（需先向用户确认版权/隐私口径；可把导入时自动拉图一并问）、W6、W4 其余边界小修、W8/W9。** W7a/W7b/W7c 已通过；R1 真素材验收已过（骨碌碌）；W5 经 M4 同意取消；W6 实测后推后（见下）。

### 真实样本与退出标准

- **真实样本已到位（前 12 楼，本机）**，W4R 已按真实 DOM 适配并通过 M4；以后站点规则要有本机样本核对，不凭想象写。
- **公开仓库不存真实样本**：真实 HTML 留在本机，仓库夹具只用自制合成内容。
- **R1 退出（2026-12-17 M4 更新）**：真实样本端到端走通 + 现有回归全绿；**必须绑定全部图片**（未绑定被 W7b 的导出前检查拦住本身也算链路正确，不允许默默出占位卡成片）。用户没给本地图片文件时，只用自制「编号＝真实 key」的图做**链路验证，不能称为真素材验收**。**导出只承诺 1–3 分钟片段**：用原文中一个完整场景重新拆解得到，不在骰点→命中选项→结果中间切断；整帖（12 楼已 6.47 分钟，整本 3629 楼粗估 32 小时）不在 R1 内，分章属 M5。

### R1 端到端状态与计划（2026-12-17）

- 真实样本导入现状（本机，不入库）：2298 字、90 节点 / 91 镜、**388.2 秒（6.47 分钟）**、0 warning、17 assets / 17 image、已绑定 0/17；点导出 → notice「还有 17 张图片未绑定…」且开始按钮 disabled。**用户未提供本地图片文件**（2026-12-17 晚已由助手按 HTML 的 src 下载真实图并补做真素材验收，见下节）。
- 回归：修改 `#sourceInput` 后点「拆解为分镜」会把现有 `project.assets` 的 src 全清空（实测从前 12 楼截前 80 行重拆：65 节点 / 9 image，但 assets 全空）→ 自动匹配 0 命中，只能手绑。**W7c 已修（M4 通过）**：手动重拆继承当前同 id 的 src/alt/width/height；HTML/TXT 文件导入仍用显式新 assets。
- 端到端最小验收计划（2026-12-17 已执行）：导入真实样本 → 从 `#sourceInput` 取一个完整场景（1–3 楼/有头有尾的段落），删掉其余内容→「拆解为分镜」，确认 ≤3 分钟且不截断骰点候选区 → 用 400×400、纯色底+白色 `{{001}}` 编号的自制图，文件名含真实 src 的图片 ID 段 → 自动匹配 17/17（或所用片段对应数量）→ 导出 1280×720 短片段并回放；抽帧确认「占位符编号与图片编号一一对应」而非错位。验收文案明确写「链路验证，非真素材验收」；真正素材要等用户提供本地图。
- **R1 链路验证结果（2026-12-17，非真素材验收）**：用 17 张 400×400 纯色底+白编号 `{{NNN}}` 的自制 PNG（文件名含真实 src 的图片 ID key）→ 真实 12 楼导入后 `#imageFolderInput` 自动匹配 **17 / 17**；逐个点 17 个 `.shot-card.kind-image`，画布采样 RGB 与编号期望全部在阈值内（17/17，抽样差 3–4/255），页面无错误。再把原文切到 **3–5 楼** 后「拆解为分镜」：**689 字 / 30 节点 / 31 镜 / 123.3s（2:03，含片头）/ 0 warning / 4 image（002–005）**，4 条 src 保留，文件夹自动匹配 4/4，颜色 4/4。点导出选 1280×720 → `#exportDone` 显示，回放 metadata **1280×720 / 123.3s**；ffprobe 确认 H.264、**3699 帧**、15,460,390 bytes；job JSON 的 imageData 仅 002–005。在图片镜头时刻 28.5 / 78.6 / 109.8 / 116.8s 抽帧，颜色与期望 RGB 差 2–7/255，4 张编号色块与占位符一一对应、无错位（制作拼图目检通过）。**结论：R1 链路走通；真素材验收仍需用户提供本地图片**（用户目前只给了 HTML 样本）。测试产物不入库。
- 2026-12-17 R1 **链路验证**通过（非真素材验收）；W6 实测推后。W8/W9 仍 R2 后按需。

### 2026-12-17 晚 R1 真素材验收通过（骨碌碌）

- **真素材**：按用户授权，从已保存 HTML 的 17 个正文图 `src` 下载 CDN 原样返回的真实图片到本机 `samples/gululu-book88-real-images/`（1 JPEG + 16 WebP，natural 尺寸 277×255–580×917，共 574,430 字节；是 `900:900:q30` 的压缩版，不是原上传图）。清单 `samples/gululu-book88-real-images-manifest.json`。均不入公开仓库，未再抓楼层或头像。
- **验收**：真实 12 楼导入 2298 字 / 90 节点 / 91 镜 / 388.2s / 0 warning / 17 assets；未绑定时导出被拦（17 张）。选真实图片文件夹自动匹配 **17/17**，逐个点 17 个图片分镜 `drawImage` 用对应 blob 图（dimensions>0）且右栏显示对应文件名。切 3–5 楼（原 char 461..1150，含边界空行 689 字）重拆 689 字 / 30 节点 / 31 镜 / 123.3s / 0 warning / 4 image（002–005），4 src 保留，匹配 **4/4**。界面导出 1280×720：H.264 High / 30fps / 3699 帧 / 123.300s / 15,784,797 字节，job `imageData` 仅 002–005。在 reveal+0.6s（29.84 / 79.94 / 111.14 / 118.14s）抽帧：真实图在屏（带编号角标），与源图内部区域平均绝对像素差 4.92 / 4.96 / 6.31 / 7.08（0–255；错配 ≥54），contact sheet 目检通过；页面 0 错误。
- **结论与边界**：R1 真素材验收通过（仅骨碌碌前 12 楼样本）；本轮未改代码、未重跑正式三命令整套回归。证据在 `D:\DSworkspace\r1-evidence\real-material\`（不入库）。原用自制编号图的链路验证仍是历史记录；之后 R2a 已完成（见下节）。

### 2026-12-17 晚 R2a 坏项目校验与事务加载通过（数据安全）

- **已完成（M4 通过，无必须项）**：新增只读 `validateProject`（硬错拒绝带 path、软警告放行）；`loadProject` 先准备后提交、提交期抛错回滚旧 state 及绑定并重绘；`handleProjectFile` 先校验再确认；`loadSaved` 坏存档回退示例；软警告 toast。4 文件：`src/web/app.js`、新建 `src/core/project-validation.mjs`、新建 `tests/project-validation.test.mjs`、`scripts/check-ui.mjs`；实施细节与 M4 非阻塞见 WORK-ORDERS R2a 节。**口径修正（R2b 补修）**：坏存档启动时不恢复、坏 raw 立即另存 `dice-reel-demo-project-v1-bad`；主键在 beforeunload/下次保存会被示例覆盖，备份跨关闭保留可找回。
- **验证**：`npm test` 37/37、`check:ui` 33/33、`--import` 44/44、`--export` 22/22；真实样本与旧演示 JSON validate 0/0。`roll.options` 非数组只软警告是 M4 接受的已知边界（事务兜底回滚，数据安全不受影响）。
- **后续**：R2b 已完成（见下节）；W4b `origin.offset` 也已完成（见下节）。

### 2026-12-17 晚 R2b 自动保存失败可感知 + 图片解码失败状态通过（数据安全续）

- **已完成（M4 通过）**：`binding.broken`：decode 失败时 identity 内标 broken，并重绘左栏/右栏/时间线/导出提示；broken 不计已绑定、不渲染坏缩略图/预览、`lock-result-line` 非 pass、时间线「无法显示」；missing 含 broken，导出被禁用/拦截、buildExportImageData 也守；重绑有效图恢复。autosave：`saveLocalNow` 失败 → `#saveStatus` 持久「自动保存失败…请立即点“保存项目”导出备份」+ `.status-left.is-error` 红点/浅红字 + 失败 streak 首次 toast；成功清错误态并写回「项目已自动保存 · HH:MM」；下载/导出不因存储失败抛错或 return。3 文件：app.js、styles.css、check-ui.mjs。
- **坏存档补修**：M4 复核发现 beforeunload 会用示例覆盖主键，使 R2a「原始存档仍保留」不成立；已让 `loadSaved` 三条有 raw 的失败分支先另存独立键 `dice-reel-demo-project-v1-bad`（toast「原始存档已另存备份」），并扩展现有 R2a D 断言：dispatch beforeunload 后主键变了、备份键仍逐字等于坏 raw。**准确口径：启动瞬间不覆盖主键；关闭或下次保存会覆盖主键，但坏 raw 已另存备份，跨关闭可找回。**
- **验证**：`npm test` 37/37、`check:ui` 37/37、`--import` 48/48、`--export` 22/22；4 条 R2b 断言通过；M4 复审必须项已关闭、R2b 可提交。M4 非阻塞（如 saveLocalNow 成功路径改写 status 时间、`.is-broken` 盖 `.is-active`、备份键只留最新且不清理等）未做，详见 WORK-ORDERS。

### 2026-12-17 晚 W4b origin.offset 契约修正通过（HTML 线性化）

- **已完成（M4 通过，无必须项）**：`src/core/html-blocks.js` 的 `linearize` 不再用 `text.indexOf` 找占位符：独立图按 `linesBySlot` 行起点结构化算 offset；`emitBlock` 给 inline 图块记可选 `textOffset`（fold 长度算术，含 `<br>` 空行与首尾空段），`linearize` 优先用它、无效仅在所属文本块行内回退；孤儿 floor 仍 -1、重复 floor 仍首 slot、空楼层零宽与 `\n\n` 归前楼、text 串逐字不变。新增 `tests/html-blocks.test.mjs` 8 条、`--import` 1 条集成断言、`docs/DATA-CONTRACT.md` §7 offset 语义。**不是运行时行为变化**（origin 无消费者），是契约正确性小修；R1 真实样本 17 assets 全独立图，2298 字/12 层结果不变。
- **验证**：`npm test` 45/45、`check:ui` 37/37、`--import` 49/49、`--export` 22/22；旧/新对比 3 个官方 HTML 夹具输出 JSON 全等；真实样本 17 个 offset 全指向真占位；M4 独立验 9 组 linearize + 8 组 br/空段 textOffset 边界全对。非阻塞（手写 blocks 缺 textOffset 且同块有同 id 字面回退边界等）已写入 WORK-ORDERS/DATA-CONTRACT。

### 2026-12-17 晚 W7f 导入带图项目包通过（读取侧校验，M4 通过）

- **已完成**：工具栏独立 `#openBundleButton`「打开带图项目包」+ hidden `#bundleInput`（accept .zip,application/zip）；`handleBundleFile` 先 file.size>512MiB拦（arrayBuffer前）→读字节→`validateBundleArchive`（parseStoredZip逐名 validateZipEntryName/重名/CRC/store/加密/截断，project.json>64MiB/manifest>4MiB，manifest path逐字等于条目且在 assets/下、id000–999唯一、size==字节、key==imageMatchKey(project.assets[id].src)、schema、validateProject硬错、递归 imageData 任意层硬拒；**data:image/ 字符串合法放行**（data URL src→key null→assets/<id>-image.<ext>，原文出现也放行）；extras/missing矛盾/title/src/无image节点/软警告仅警告）→全过才 `askDiscardEdits("打开项目")`→loadProject(R2a)→逐项 `bindImageFile(id,new File(...))`→未覆盖的缓存binding再decode→N/M/K汇总。N=manifest.assets.length；**M=逐项bind后仍 source==="cache"的条数**；K=bind后无binding的image节点（broken已建binding不算）。M4复审必须项：M从plan的「bind前」改到bind后，同key旧缓存再导入 M=0，不重复N+M；UI W7f A含回归。
- **约束/安全**：第1–4步只读不碰state/DOM/cache/localStorage、不弹confirm；硬错当前项目/绑定/缓存/画面/localStorage全不变；不动 JSON「打开项目」/保存/导出视频；decode失败只走R2b broken不回滚；缺图可导；source仍session→刷新来自cache不新增；超20MB/300MB/配额/旧key失败保留等沿用W7d；`loadProject`可选deferImageDecode仅导入；`bindImageFile`可选deferredRevokes避免已撤URL console error；不远程、不落盘、不支持deflate/加密包。
- **验证**：node --check0；`npm test` **60/60**(+10)；`check:ui` **48/48**(+3)；`--import` **60/60**；`--export` **22/22**（日志 `.tmp-tests/w7f-review-export2.log`）；console/pageerror0。A 成功W7e包→2/2本次选择+IDB2→reload来自缓存→同key旧缓存再导toast N2/M0/K0；B dirty后5坏包（越界名/缺manifest/path不符/顶层+嵌套imageData）每次旧状态/IDB/blob src/canvas/localStorage不变/dialog0/download0，undo+reload恢复；C 清缓存后缺图包0/2仍缺2可再导出missing2。Python外部zip（deflate/加密flag/traversal/CRC坏）真#bundleInput全拒状态不变；真 `w7e-sample.zip` 合法外部导入2/2→reload缓存。
- **M4复审通过（1必须项已修）**：计划先裁决 data:image 不拒/补64MiB+4MiB/toast即时；最终复审指 M 计数时点为计划口径缺陷，已修+UI回归，其余通过。非阻塞未做：loadProject成功后极低概率异常catch文案仍「无法导入」；assetId类型畸形警告undefined；decode失败包内图仍计N；N对orphan asset也计入。**未做**：远程拉取、磁盘解压、deflate/加密包支持、格式迁移。**素材随行导出→换机→导入→落库闭环已完成。**

### 2026-12-17 晚 W7e 导出带图项目包通过（ZIP store，M4 通过）

- **已完成**：项目工具栏 `#saveBundleButton`「导出带图项目包」与「保存项目」并排；客户端零依赖标准 ZIP store（method0/flag0、CRC32、local/central/EOCD、无压缩无服务端无目录选择器），外层 `骰幕素材包-<净化标题>.zip`。条目固定 `dice-reel-bundle/project.json`、`manifest.json`、`assets/<assetId>-<safeKey>.<ext>` 全 ASCII；`project.json` 字节与保存项目 JSON 逐字一致（入口第一行同步快照 + plan/createdAt，后续只用快照）。manifest `dice-reel.bundle/1` / ISO createdAt / project{schema,title} / assets{id,key,path,originalName,type,size,src} / missing{id,key,reason}；只取当前 nonbroken 有 file 的绑定，缺图/坏图不拦、写入 missing 并 toast「有 N 张图片未能随包」，无图也能导。safeBundleKey 只留 ASCII `[a-z0-9._-]`、折叠 _/..、trim、空→image、>64 前55+8位 FNV-1a；扩展 file.type→原名→.bin；`<assetId>-` 前缀+重名拒绝；普通安全 key 原样保留、解压后可继续 W7a 选文件夹自动匹配（危险/超长 key 不保证，manifest.key exact）。图片合计 >400MiB 构建前拒、CRC 按 1MiB file.slice 分块、Blob parts 原 File 引用；全程只读不写 localStorage/IDB、不改 project/bindings/elements、不联网。
- **验证**：`npm test` **50/50**（+5：CRC 已知/分块、ZIP store 往返/坏名/重名/CRC 损坏、safeKey 危险/编码/空、超长 hash/两 asset 唯一/扩展/W7a match、manifest mixed/去重/400MiB+1）、`check:ui` **45/45**（+2：W7e A 0/2 缺图包、W7e B 2/2 成功包；W7d A–F 不动）、`--import` **57/57**、`--export` **22/22**；errors0、exports/jobs0。规划方用 W7E_SAMPLE_DIR 新生成真实 zip，Python `zipfile.testzip()` None、4 names 全 ASCII、project bytes==保存JSON、assets==SELF_MADE_PNG、manifest 字段正确；解压后 matchImageNames matched2/ambiguous0/unmatched0。子代理另做真 UI 选解压文件夹绑定2/2探针。
- **M4 复审：通过，无必须项。** 非阻塞：W7f 导入外部 zip 时必须对 parseStoredZip 的每个 name 补 validateZipEntryName；busy 判断前多序列化一次无害；非000–999 assetId 抛错、空 assetId 畸形节点被跳过（已补 DATA-CONTRACT）；400MiB 未计 ZIP 每条约100B头开销；svg 白名单保持。**本单未做**：W7f 导入、远程拉取、deflate、服务端、目录选择器。

### 2026-12-17 晚 W7d 本地图片绑定持久化通过（IndexedDB，M4 通过）

- **已完成**：本地图片绑定按 `imageMatchKey(src)` 存入浏览器 IndexedDB（`dice-reel-image-bindings`/store `bindings`，存 File/Blob 快照，不存 blob URL/assetId；不写项目 JSON/localStorage、不发网络）。刷新页面、重拆、换同 src 不同 assetId 的 HTML 后自动恢复并重建 objectURL→decode/broken；有效状态标 `本次选择`/`来自上次缓存`，session-only 追加 `未写入缓存`。单图 20 MB、单项目去重 key 总量 300 MB（全局不设硬上限）；decode 失败/超限/配额失败/键无效都不删旧缓存，只显式 unbind/清除才删。新增 `#imageCacheClearButton` 二次确认清空 IDB+当前绑定并归零。`loadProject` 按新 assets src key 恢复，`previous` 快照与 R2a 回滚保持；成功/回滚旧 URL 都延迟回收避免旧 `<img>` 报错。`init` 同步渲染后异步追补，不覆盖新选；IDB 不可用降级会话绑定+toast。src 继承/W7c 不变；仍不下载远程图、不做导出带图包。
- **验证**：`npm test` 45/45（不变）、`check:ui` **43/43**、`--import` **55/55**、`--export` 22/22（W7d 后 6 条新断言 A–F；真导出完整实跑）。旧 W7a 句子更新为「W7a/W7d 绑定写 IndexedDB 而不写 localStorage」仍一条；新增 A 刷新恢复 2/2；B 反序 HTML 两行文件名互换证明按 key 非 assetId；C 清除归零刷新不复活；D 超 20 MB 不写并保留旧缓存刷新回旧；E IDB 配额失败提示、当前会话可用标未写入、旧缓存保留；F 复审必须项：选图后同一 JS 任务立刻重拆仍补写，刷新恢复来自上次缓存。三枚探针全过（unbind、坏图旧缓存、取消清除、R2a 抛错回滚旧 URL、IDB 不可用降级、重拆恢复、300MB 边界/全局320MB不封顶等）。
- **M4 复审**：首轮回「需修订」1 必须——`!binding.restored` 会在选图后立刻重拆时使旧 persist identity 失效、新 restored binding 又不补写，17 张批量选图后立刻改字重拆会全丢。已改为只在缓存没有**这次文件**时补写（`!binding.restored || state.imageCache.get(binding.key)?.file !== binding.file`，保留 cacheNote 门），新增 F 持久断言（42/54→43/55）；F 还暴露成功路径同步 revoke 旧 URL 的 console `ERR_FILE_NOT_FOUND`，已改延迟 `setTimeout(0)`。M4 确认该行修完即可提交（无需再复审）；其余必须项均过。
- **非阻塞（未做）**：unbind 在 getAll 未完成前依赖队列内二次 delete 兜底（现正确，以后可统一内存删/merge）；批量绑定 toast 先报「已自动绑定 N 张」，后续超限/配额靠「未写入缓存」提示；R2b 旧非阻塞与 W4 其余边界仍未做。

### 后续完整流程需求（2026-12-17 晚用户提出，未排期）

- **素材随行**：保存 HTML 目前只保留 `src` 引用；W7d 已做了第一小单（把用户本地选择的图片绑定按 src key 缓存在本机 IndexedDB，刷新/重拆复用，不下载远程 src、不随项目文件携带），W7e 已做了第二小单（导出带图项目包 `.zip`，含 project/manifest/原始图片字节，缺图不拦；仍不读远程），W7f 已做了第三小单（导入 `.zip`、校验后恢复项目与图片并重新落库；仍不读远程）。**只存 HTML 就自动下载远程图片**仍未做（远程拉取尚未排期，需先向用户确认版权/隐私口径；改动另起工单）；W7a「只绑定用户本地文件夹、不下载远程 src」仍是当前实现口径。
- **多站点**：完整流程需支持 **骨碌碌**（目前唯一做过 R1 真素材验收）、**NGA**、**贴吧**（留作备选）的安科文本与素材拉取。NGA 之前只做过登录态页面 1 页人工核对（访客入口 403）；贴吧还未核对。各站先用真实页面样本核对文本 DOM、作者/楼层/读者回复、图片 URL/懒加载/登录要求，再拆站点工单；不能把骨碌碌的 `ContentCard_card[id=floorN]` 规则当作通用规则。
- 两项都不改变当前下一步：先等用户点名；不报工期/百分比，不并行铺开 M1–M5。

### R1 风险

- **localStorage 配额**：W4 的 HTML 分支放宽到 20 MB，导入后 `source.text` 全文进入项目 JSON，自动保存（`saveLocalNow`）可能因配额失败。坏节点校验在 R2a、配额与保存失败提示在 R2b 已处理（失败 toast + 常驻错误态 + 成功复位）；坏存档备份键占用双倍存储是非阻塞遗留。
- **真实 HTML 结构与 W4 假设不符**：骨碌碌读者页 DOM 已核对，W4R 已适配通过；W7a 已按真实 CDN src 重定并完成匹配；不能只凭合成夹具自证。
- **图片与长文**：W7d 已定本地绑定缓存形态（IndexedDB、不随项目）；W7e 导出带图项目包格式已定（列出见上）；W7f 导入包已定并实现（本机 zip，回载并落库）；远程拉取仍未定，R1 只做最小承诺。

## R2：从“能导入”到“能发一部真片”

R1 真素材验收已过（骨碌碌）、R2a/R2b/W4b/W7d/W7e/W7f 已完成（M4 通过）、W6 推后；素材随行 W7d 绑定缓存→W7e 带图 ZIP 导出→W7f 导入回载/落库闭环已完成，远程拉取与多站点需求已记入上方后续需求节。以下是候选优先级，不是已排期工单（等用户点名）：

1. **数据安全（R2a+R2b 已完成）、导入契约（W4b 已完成）、绑定缓存（W7d 已完成）、带图导出包（W7e 已完成）与带图导入包（W7f 已完成）**：坏项目全量校验与事务回滚、坏存档另存备份、localStorage 配额/保存失败可感知提示、broken 图片拦截与恢复、origin.offset 真占位契约、IndexedDB 绑定缓存/恢复/上限/清除、W7e 客户端 store ZIP 导出/project 逐字/安全文件名/400MB/Python zipfile 交叉验证、W7f 读取侧逐名安全校验/manifest映射/两阶段导入/bindImageFile自动落库/坏包零副作用/缺图与data URL 边界；无未关闭必须项。下一步等用户点名。
2. **用真实稿件做 1–3 分钟成片**，只修真正阻断发布的 3 项以内问题。
3. 音频/BGM、字幕节奏与增强导出：先问用户要不要，不默认大做。
4. 审阅效率（批量接受、按风险筛选、版本差异）：真稿长到需要时再做。

## 长期范围池（明确后置）

- M1 泛化骰点规则：没拿到真实样本前不扩。
- M2 语义标注：可选、依赖外部模型密钥、默认关闭。
- M3 余下的审阅队列与批量流程。
- M4 余下的对抗/战斗皮肤、多骰扩展、音频/缓存等增强。
- M5 长片分章、时长校准、QC 与交付打包。
- W8/W9：R2 之后按需；范围按 2026-12-17 晚新需求重议（素材随行拉取、NGA/贴吧多站点）。

## 执行与审阅口径

- 一次只做一张工单；每张先验收，再送 M4 审阅，通过后才 commit/push。
- 工单验收固定写三条命令的预期，条数写成“基线 + N”，并列出断言名；改共用 `scripts/check-ui.mjs` 时 `check:ui` 与 `check:export` 都要过。
- 不新增依赖、不顺手重构、不重渲染成片；`npm test` / `check:ui` / `check:export` 跑够用就停，视觉改动最多截一张图。
- 在 R1 出真实样本结果前，不再扩范围或追加“远期大功能”。
