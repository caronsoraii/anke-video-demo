// W8：NGA 帖子链接导入的纯函数——URL/范围解析、待抓 URL 计划、逐页候选合并与图片占位校验。
// 这里不联网、不碰 DOM、不读 Cookie；所有导航都只生成 bbs.nga.cn/read.php 的地址。

export const NGA_LINK_HOST = "bbs.nga.cn";
export const NGA_LINK_MAX_PAGES = 20;
export const NGA_LINK_MAX_IMAGES = 999;
export const NGA_LINK_MAX_URL_LENGTH = 4096;
export const NGA_LINK_MAX_NUMBER = 999999999999999;
export const NGA_LINK_IMAGE_LIMIT_MESSAGE = "图片超过 999 张，无法导入；请缩小页码范围。";

const limit = (text) => ({ ok: false, error: text });

function parsePositiveIntegerParam(params, name) {
  const values = params.getAll(name);
  if (values.length === 0) return { present: false, value: null };
  if (values.length > 1) return limit(`链接里的 ${name} 只能出现一次。`);
  const raw = values[0];
  if (!/^[1-9]\d{0,14}$/.test(raw)) return limit(`链接里的 ${name} 必须是正整数。`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value > NGA_LINK_MAX_NUMBER) return limit(`链接里的 ${name} 数字过大。`);
  return { present: true, value };
}

/**
 * 只接受 http/https、无 userinfo、默认端口、hostname 严格等于 bbs.nga.cn、pathname 恰为 /read.php 的链接。
 * 必填正整数 tid；可选 authorid/page 也必须是正整数。其它查询参数（含站点自动加的 rand）一律忽略。
 */
export function parseNgaLink(input) {
  if (typeof input !== "string") return limit("请粘贴 NGA 帖子链接。");
  const raw = input.trim();
  if (!raw) return limit("请粘贴 NGA 帖子链接。");
  if (raw.length > NGA_LINK_MAX_URL_LENGTH) return limit("链接过长，只接受 bbs.nga.cn 的单个帖子链接。");
  if (/[\u0000-\u0020\u007f]/.test(raw)) return limit("链接里不能含有空白或控制字符，请只粘贴帖子链接。");
  if (!/^https?:\/\//i.test(raw)) return limit("链接必须以 http:// 或 https:// 开头，并且只接受 bbs.nga.cn 的帖子链接。");
  let url;
  try {
    url = new URL(raw);
  } catch {
    return limit("无法解析这个链接，请粘贴 bbs.nga.cn 的完整帖子链接。");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return limit("只接受 http/https 的 NGA 帖子链接。");
  if (url.username !== "" || url.password !== "" || /@/.test(raw.slice(raw.indexOf("://") + 3).split(/[/?#\\]/, 1)[0])) {
    return limit("链接里不能带用户名或密码。");
  }
  if (url.port !== "") return limit("链接只接受默认端口，不接受自定义端口。");
  if (url.hostname !== NGA_LINK_HOST) return limit("只接受 bbs.nga.cn 的帖子链接；其它域名、子域、IP 或伪后缀都不支持。");
  if (url.pathname !== "/read.php") return limit("只接受 bbs.nga.cn/read.php 的帖子链接。");

  const tid = parsePositiveIntegerParam(url.searchParams, "tid");
  if (tid.present === false) return limit("链接缺少 tid（帖子编号），无法导入。");
  if (tid.ok === false) return tid;
  const authorid = parsePositiveIntegerParam(url.searchParams, "authorid");
  if (authorid.ok === false) return authorid;
  const page = parsePositiveIntegerParam(url.searchParams, "page");
  if (page.ok === false) return page;
  return {
    ok: true,
    tid: tid.value,
    authorId: authorid.present ? authorid.value : null,
    page: page.present ? page.value : null
  };
}

/** 范围必须显式给出：整数、1≤start≤end、总页数≤20。 */
export function validateNgaRange(startPage, endPage) {
  if (!Number.isInteger(startPage) || !Number.isInteger(endPage)) return limit("起始页和结束页必须是整数页码。");
  if (startPage < 1 || endPage < 1) return limit("起始页和结束页都必须大于等于 1。");
  if (startPage > NGA_LINK_MAX_NUMBER || endPage > NGA_LINK_MAX_NUMBER) return limit("页码范围过大。");
  if (startPage > endPage) return limit("起始页不能大于结束页。");
  const totalPages = endPage - startPage + 1;
  if (totalPages > NGA_LINK_MAX_PAGES) return limit(`一次最多导入 ${NGA_LINK_MAX_PAGES} 页；请缩小页码范围。`);
  return { ok: true, startPage, endPage, totalPages };
}

/** 生成唯一允许的导航地址形状；不含 rand、不转发用户给的查询串。 */
export function buildNgaPageUrl({ tid, authorId = null, page = 1 }) {
  const author = authorId === null || authorId === undefined ? "" : `&authorid=${authorId}`;
  return `https://${NGA_LINK_HOST}/read.php?tid=${tid}${author}&page=${page}`;
}

/**
 * 计划：永远先用普通第 1 页确认楼主 UID；正文页按范围顺序。
 * 普通模式且范围包含第 1 页时，确认页的渲染后 DOM 可直接复用为正文第 1 页（不重复请求）。
 */
export function buildNgaLinkPlan(link, range) {
  const totalPages = range.ok ? range.totalPages : range.endPage - range.startPage + 1;
  const authorMode = link.authorId !== null && link.authorId !== undefined;
  const bodyPages = [];
  for (let page = range.startPage; page <= range.endPage; page += 1) {
    const reuseConfirm = !authorMode && page === 1;
    bodyPages.push({
      page,
      reuseConfirm,
      url: reuseConfirm ? null : buildNgaPageUrl({ tid: link.tid, authorId: authorMode ? link.authorId : null, page })
    });
  }
  const requests = [{ kind: "confirm", page: 1, url: buildNgaPageUrl({ tid: link.tid, page: 1 }) }];
  for (const body of bodyPages) {
    if (!body.reuseConfirm) requests.push({ kind: "body", page: body.page, url: body.url });
  }
  return { totalPages, bodyPages, requests };
}

export function countNgaImageBlocks(blocks) {
  if (!Array.isArray(blocks)) return 0;
  let count = 0;
  for (const block of blocks) if (block && block.type === "image") count += 1;
  return count;
}

/** 按页序合并；同一 floor.index 出现两次即硬错（不依赖 linearize 的 slotByIndex 首 slot 语义）。 */
export function mergeNgaExtractions(extractions) {
  const blocks = [];
  const floors = [];
  const seen = new Map();
  if (!Array.isArray(extractions)) return { blocks, floors, error: "缺少逐页提取结果，无法合并导入。" };
  for (let pageIndex = 0; pageIndex < extractions.length; pageIndex += 1) {
    const page = extractions[pageIndex];
    if (!page || !Array.isArray(page.blocks) || !Array.isArray(page.floors)) {
      return { blocks: [], floors: [], error: `第 ${pageIndex + 1} 个页面的提取结果不完整，无法合并导入。` };
    }
    for (const floor of page.floors) {
      const index = floor?.index;
      if (seen.has(index)) {
        return {
          blocks: [],
          floors: [],
          error: `楼层号重复（#${index}）：第 ${seen.get(index) + 1} 页与第 ${pageIndex + 1} 页出现同一楼层号，已停止合并，当前项目未改动。`
        };
      }
      seen.set(index, pageIndex);
      floors.push(floor);
    }
    blocks.push(...page.blocks);
  }
  return { blocks, floors };
}

/**
 * 校验合并后 linearize 的结果：id 必须为全局连续 001..n，text 的占位与 assets[].id 对应，
 * 每个 origin.offset 指向真正的占位，origin.blockIndex/floor 与合并 blocks 一致。返回错误文案或 null。
 */
export function verifyNgaLinearization(result, mergedBlocks = null) {
  if (!result || result.error) return result?.error || "线性化结果缺失，无法导入。";
  if (typeof result.text !== "string" || !Array.isArray(result.assets)) return "线性化结果格式不正确，无法导入。";
  const imageBlocks = Array.isArray(mergedBlocks)
    ? mergedBlocks.map((block, blockIndex) => ({ block, blockIndex })).filter((item) => item.block?.type === "image")
    : null;
  if (imageBlocks && imageBlocks.length !== result.assets.length) {
    return "图片节点数与素材数量不一致，已停止导入。";
  }
  if (result.assets.length > NGA_LINK_MAX_IMAGES) return NGA_LINK_IMAGE_LIMIT_MESSAGE;
  const seen = new Set();
  for (let index = 0; index < result.assets.length; index += 1) {
    const asset = result.assets[index];
    const expectedId = String(index + 1).padStart(3, "0");
    if (!asset || asset.id !== expectedId || seen.has(asset.id)) return `图片编号不连续（期望 ${expectedId}），已停止导入。`;
    seen.add(asset.id);
    const placeholder = `{{img:${asset.id}}}`;
    const offset = asset.origin?.offset;
    if (!Number.isInteger(offset) || offset < 0 || result.text.slice(offset, offset + placeholder.length) !== placeholder) {
      return `图片 {{img:${asset.id}}} 的偏移没有指向真实占位，已停止导入。`;
    }
    if (imageBlocks) {
      const item = imageBlocks[index];
      if (asset.origin.blockIndex !== item.blockIndex || asset.origin.floor !== item.block.floor) {
        return `图片 {{img:${asset.id}}} 的楼层归属不正确，已停止导入。`;
      }
    }
  }
  return null;
}
