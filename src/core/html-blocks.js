// 单文件网页线性化：只保留楼层、正文块与图片占位信息，不下载图片，也不识别图片格式。

const SKIP_TAGS = new Set(["script", "style", "noscript", "iframe", "video", "audio", "svg", "nav", "footer"]);
const BLOCK_TAGS = new Set(["p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "li", "blockquote", "pre", "table"]);

const fold = (text) => text.replace(/\s+/g, " ").trim();

function tagName(node) {
  return typeof node.tagName === "string" ? node.tagName.toLowerCase() : "";
}

function isSkipped(node) {
  if (SKIP_TAGS.has(tagName(node))) return true;
  const className = node.getAttribute("class") || "";
  return className.includes("signature") ||
    className.includes("RichTextParagraph_inlineCommentNumber") ||
    className.includes("RichTextParagraph_menuBtn");
}

// NGA 专用图片地址：优先已是 http(s) 的 src，其次 data-srclazy；其余（about:blank、空、data:、相对路径）跳过。
function ngaImageSrc(img) {
  const src = (img.getAttribute("src") || "").trim();
  if (/^https?:\/\//i.test(src)) return src;
  const lazy = (img.getAttribute("data-srclazy") || "").trim();
  if (/^https?:\/\//i.test(lazy)) return lazy;
  return null;
}

// 只在 NGA 分支使用的跳过规则；骨碌碌与通用分支仍只用 isSkipped。
function isNgaSkipped(node) {
  if (isSkipped(node)) return true;
  const className = node.getAttribute("class") || "";
  if (/urltip|collapse_btn|collapse_content|goodbad|postinfob/.test(className)) return true;
  const id = node.getAttribute("id") || "";
  if (/^post(?:subject|attach)\d+$/.test(id)) return true;
  if (tagName(node) === "img") {
    if (className.includes("smile")) return true;
    if (/display\s*:\s*none/i.test(node.getAttribute("style") || "")) return true;
    return ngaImageSrc(node) === null;
  }
  return false;
}

function isNgaDomain(value) {
  let host;
  try {
    host = new URL(value, "https://example.invalid/").hostname.toLowerCase();
  } catch {
    return false;
  }
  return host === "nga.cn" || host.endsWith(".nga.cn") ||
    host === "nga.178.com" || host.endsWith(".nga.178.com");
}

// NGA 判定证据：标题含站点名，或页面的链接/资源指向 nga.cn / nga.178.com（含子域）。
function hasNgaEvidence(doc) {
  if (String(doc.title || "").includes("NGA玩家社区")) return true;
  const nodes = doc.querySelectorAll("[href], [src], [data-srclazy]");
  for (const node of nodes) {
    for (const name of ["href", "src", "data-srclazy"]) {
      const value = node.getAttribute(name);
      if (value && isNgaDomain(value.trim())) return true;
    }
  }
  return false;
}

// 折叠内容不计入正文，但有可见文字或有效 http(s) 图片时要让调用方提示用户。
function hasReadableCollapseContent(element) {
  for (const child of element.childNodes) {
    if (child.nodeType === 3) {
      if ((child.nodeValue || "").replace(/[\s\u200B-\u200D\uFEFF]/g, "") !== "") return true;
    } else if (child.nodeType === 1) {
      if (isNgaSkipped(child)) continue;
      if (tagName(child) === "img") return true;
      if (hasReadableCollapseContent(child)) return true;
    }
  }
  return false;
}

function countCollapsedContent(container) {
  let count = 0;
  for (const element of container.querySelectorAll(".collapse_content")) {
    if (hasReadableCollapseContent(element)) count += 1;
  }
  return count;
}

function toDimension(img, name) {
  const raw = img.getAttribute(name);
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isNaN(value) ? null : value;
}

function imageInfo(img) {
  return {
    src: img.getAttribute("src") ?? "",
    alt: img.getAttribute("alt") ?? "",
    width: toDimension(img, "width"),
    height: toDimension(img, "height")
  };
}

function ngaImageInfo(img) {
  return {
    src: ngaImageSrc(img) ?? "",
    alt: img.getAttribute("alt") ?? "",
    width: toDimension(img, "data-nw"),
    height: toDimension(img, "data-nh")
  };
}

// 收集块内文字和图片：遇到块级子元素也继续取内容，但不再让它单独成块。
function collectParts(element, parts, options) {
  const skip = options?.skip ?? isSkipped;
  for (const child of element.childNodes) {
    if (child.nodeType === 3) {
      parts.push({ text: child.nodeValue ?? "" });
    } else if (child.nodeType === 1) {
      if (skip(child)) continue;
      const tag = tagName(child);
      if (tag === "img") parts.push({ img: child });
      else if (tag === "br") parts.push({ br: true });
      else collectParts(child, parts, options);
    }
  }
}

function emitBlock(element, floor, blocks, nextId, options) {
  const parts = [];
  collectParts(element, parts, options);
  const describeImage = options?.image ?? imageInfo;
  const rawText = parts.filter((part) => !part.img && !part.br).map((part) => part.text).join("");
  const hasText = fold(rawText) !== "";
  const images = parts.filter((part) => part.img);
  if (!hasText && images.length === 0) return;

  if (!hasText) {
    // 块内只有图片：每张图都是独立图片块，编号同样按出现顺序占用。
    for (const part of images) {
      nextId();
      blocks.push({ type: "image", floor, ...describeImage(part.img), inline: false });
    }
    return;
  }

  // 块内既有文字又有图片：图片是行内图片，在文字原位置写入占位符；br 是显式换行。
  const segments = [""];
  const inlineBlocks = [];
  const inlinePlacements = [];
  for (const part of parts) {
    if (part.img) {
      const id = nextId();
      const placeholder = `{{img:${id}}}`;
      const segmentIndex = segments.length - 1;
      // 用折叠后的长度反推占位符在当前段内的起点；后续追加文字或折叠空白都不会移动它。
      const posInSegment = fold(segments[segmentIndex] + placeholder).length - placeholder.length;
      segments[segmentIndex] += placeholder;
      inlineBlocks.push({ type: "image", floor, ...describeImage(part.img), inline: true });
      inlinePlacements.push({ segmentIndex, posInSegment });
    } else if (part.br) {
      segments.push("");
    } else {
      segments[segments.length - 1] += part.text;
    }
  }
  // 每段各自折叠空白；去掉首尾空段，中间的 br 空段保留为空行。
  const folded = segments.map((segment) => fold(segment));
  let removedLeading = 0;
  while (folded.length > 0 && folded[0] === "") {
    folded.shift();
    removedLeading += 1;
  }
  while (folded.length > 0 && folded[folded.length - 1] === "") folded.pop();
  blocks.push({ type: "text", floor, text: folded.join("\n") });
  inlineBlocks.forEach((block, index) => {
    const { segmentIndex, posInSegment } = inlinePlacements[index];
    // 被去掉的前导空段不贡献换行；其余存活段按各自折叠后的长度加一个换行累加。
    let offset = posInSegment;
    for (let foldedIndex = segmentIndex - removedLeading; foldedIndex > 0; foldedIndex -= 1) {
      offset += folded[foldedIndex - 1].length + 1;
    }
    block.textOffset = offset;
  });
  blocks.push(...inlineBlocks);
}

// 只走楼层容器的元素子节点：裸文字忽略；非块级元素透明地继续往下找。
function walkFloor(parent, floor, blocks, nextId) {
  for (const child of parent.childNodes) {
    if (child.nodeType !== 1) continue;
    if (isSkipped(child)) continue;
    const tag = tagName(child);
    if (tag === "img") {
      nextId();
      blocks.push({ type: "image", floor, ...imageInfo(child), inline: false });
    } else if (BLOCK_TAGS.has(tag)) {
      emitBlock(child, floor, blocks, nextId);
    } else {
      walkFloor(child, floor, blocks, nextId);
    }
  }
}

// 返回 { blocks, floors }：floors 只有元信息，偏移量由 linearize 生成。
// options.expectedUid：链接导入已确认的楼主 UID；没有 #0 的后续页也按它过滤，#0 不一致则硬错。
// options.imageStart：链接导入跨页累计的图片编号初值（sequence 的初值，不是事后替换）。
export function extractBlocks(doc, options = {}) {
  const blocks = [];
  const floors = [];
  if (!doc) return { blocks, floors };

  const imageStart = Number(options?.imageStart ?? 0);
  let sequence = Number.isInteger(imageStart) && imageStart >= 0 ? imageStart : 0;
  const nextId = () => {
    sequence += 1;
    return String(sequence).padStart(3, "0");
  };
  const expectedUidRaw = options?.expectedUid;
  const expectedUid = expectedUidRaw === undefined || expectedUidRaw === null || String(expectedUidRaw).trim() === ""
    ? null
    : String(expectedUidRaw).trim();

  // NGA 保存页：先认 .postbox + NGA 正文特征；必须在卡片/文章分支之前，且不能吃掉通用兜底。
  const postboxes = Array.from(doc.querySelectorAll(".postbox"));
  const isNga = postboxes.length > 0 &&
    (doc.querySelector(".postcontent.ubbcode") !== null || doc.querySelector('[id^="postcontentandsubject"]') !== null);
  if (isNga) {
    const confirmed = hasNgaEvidence(doc);
    const ngaPosts = postboxes.map((postbox) => {
      const floorAnchor = Array.from(postbox.querySelectorAll("a"))
        .find((anchor) => /^#\d+$/.test(anchor.textContent.trim()));
      const index = floorAnchor ? Number(floorAnchor.textContent.trim().slice(1)) : null;
      const authorAnchor = postbox.querySelector("a.author");
      const uidMatch = (authorAnchor?.getAttribute("href") || "").match(/[?&]uid=(\d+)/);
      const authorText = authorAnchor ? authorAnchor.textContent.trim() : "";
      const uid = uidMatch ? uidMatch[1] : null;
      return {
        postbox,
        index,
        // 只认第一个 a.author 的 href 取 uid；文本为空才回退，绝不再找后续非空 a.author（那是被引用者）。
        author: authorText !== "" ? authorText : (uid ? `UID:${uid}` : null),
        uid
      };
    });
    const mainPost = ngaPosts.find((post) => post.index === 0);
    if (expectedUid && mainPost && mainPost.uid !== expectedUid) {
      return {
        blocks: [],
        floors: [],
        error: "主楼（#0）的 UID 与已确认的楼主 UID 不一致，无法确认楼主",
        skipped: [],
        collapsedContentCount: 0,
        site: "nga",
        confirmed,
        mainUid: mainPost.uid || null
      };
    }
    if (!expectedUid && (!mainPost || !mainPost.uid)) {
      return {
        blocks: [],
        floors: [],
        error: "未找到主楼（#0），无法确认楼主，请保存含第 1 楼的页面",
        skipped: [],
        collapsedContentCount: 0,
        site: "nga",
        confirmed,
        mainUid: mainPost?.uid || null
      };
    }
    const targetUid = expectedUid || mainPost.uid;
    const skipped = [];
    let collapsedContentCount = 0;
    ngaPosts.forEach((post) => {
      if (post.uid !== targetUid) return;
      if (post.index === null) {
        skipped.push({ index: null, reason: "楼层号无法识别" });
        return;
      }
      // 先按楼层号精准找容器；找不到时接受同 postbox 内的第一个正文容器（容器后缀不一定等于楼层号）。
      const container = post.postbox.querySelector(`[id="postcontentandsubject${post.index}"]`) ||
        post.postbox.querySelector('[id^="postcontentandsubject"]');
      if (!container) {
        skipped.push({ index: post.index, reason: "正文容器未找到" });
        return;
      }
      floors.push({ index: post.index, author: post.author });
      collapsedContentCount += countCollapsedContent(container);
      emitBlock(container, post.index, blocks, nextId, { skip: isNgaSkipped, image: ngaImageInfo });
    });
    return { blocks, floors, skipped, collapsedContentCount, site: "nga", confirmed, mainUid: mainPost?.uid || null };
  }

  const cards = Array.from(doc.querySelectorAll('[class*="ContentCard_card"]')).filter((card) => /^floor\d+$/.test(card.id));
  const articles = Array.from(doc.querySelectorAll("article"));
  if (cards.length > 0) {
    cards.forEach((card) => {
      const index = Number(card.id.slice(5));
      const author = card.querySelector('[class*="AuthorDetails_infoWrapper"] strong')?.textContent.trim() || null;
      floors.push({ index, author });
      const rich = card.querySelector('[class*="FloorContent_richText"]');
      if (rich) walkFloor(rich, index, blocks, nextId);
    });
  } else if (articles.length > 0) {
    articles.forEach((article, order) => {
      const raw = article.getAttribute("data-floor");
      let index = order + 1;
      if (raw !== null && raw.trim() !== "") {
        const parsed = Number(raw);
        if (!Number.isNaN(parsed)) index = parsed;
      }
      floors.push({ index, author: article.getAttribute("data-author") || null });
      walkFloor(article, index, blocks, nextId);
    });
  } else if (doc.body) {
    floors.push({ index: 1, author: null });
    walkFloor(doc.body, 1, blocks, nextId);
  }

  return { blocks, floors };
}

// 返回 { text, assets, floors }：这里才生成楼层区间与素材偏移。
// 传入的 floors 元信息按原顺序输出，其中没有块的楼层保留为零宽区间。
export function linearize(blocks, floors, options = {}) {
  const sourceBlocks = Array.isArray(blocks) ? blocks : [];
  const metas = Array.isArray(floors) ? floors : [];

  // W8 链接导入的合并结果必须拒绝重复 floor.index：slotByIndex 只取首个 slot，重复会静默丢块。
  // 旧单页文件导入的既有重复 floor 语义（含旧断言）保持不变，因此由严格模式显式启用。
  if (options?.rejectDuplicateFloors === true) {
    const seenFloors = new Set();
    for (const floor of metas) {
      if (seenFloors.has(floor?.index)) {
        return { text: "", assets: [], floors: [], error: `楼层号重复（#${floor.index}），无法合并导入；已停止，当前项目未改动。` };
      }
      seenFloors.add(floor?.index);
    }
  }

  // 占位符只有三位编号；>999 张会生成 {{img:1000}} 并被 parser 静默当叙事，必须前置硬拒。
  let imageCount = 0;
  sourceBlocks.forEach((block) => {
    if (block && block.type === "image") imageCount += 1;
  });
  if (imageCount > 999) {
    return { text: "", assets: [], floors: [], error: "图片超过 999 张，无法导入；请缩小导入范围。" };
  }

  // 图片编号按 blocks 中的出现顺序重新编号，与 extractBlocks 写入的占位符一致。
  const imageIds = new Map();
  let sequence = 0;
  sourceBlocks.forEach((block, blockIndex) => {
    if (block && block.type === "image") {
      sequence += 1;
      imageIds.set(blockIndex, String(sequence).padStart(3, "0"));
    }
  });

  const slotByIndex = new Map();
  metas.forEach((floor, slot) => {
    if (!slotByIndex.has(floor.index)) slotByIndex.set(floor.index, slot);
  });

  const linesBySlot = metas.map(() => []);
  // 记录图片块在所属 slot 的行下标：独立图自己占一行；行内图沿用同一 slot 最近的文本块行。
  const imageLineByBlockIndex = new Map();
  const inlineTextLineByBlockIndex = new Map();
  const lastTextLineBySlot = metas.map(() => -1);
  sourceBlocks.forEach((block, blockIndex) => {
    if (!block || !slotByIndex.has(block.floor)) return;
    const slot = slotByIndex.get(block.floor);
    if (block.type === "image") {
      if (block.inline !== true) {
        imageLineByBlockIndex.set(blockIndex, linesBySlot[slot].length);
        linesBySlot[slot].push(`{{img:${imageIds.get(blockIndex)}}}`);
      } else {
        inlineTextLineByBlockIndex.set(blockIndex, lastTextLineBySlot[slot]);
      }
    } else if (block.type === "text") {
      lastTextLineBySlot[slot] = linesBySlot[slot].length;
      linesBySlot[slot].push(block.text ?? "");
    }
  });

  let text = "";
  const starts = metas.map(() => null);
  metas.forEach((floor, slot) => {
    const content = linesBySlot[slot].join("\n");
    if (content.length === 0) return;
    if (text.length > 0) text += "\n\n";
    starts[slot] = text.length;
    text += content;
  });

  // 没有块的楼层起点指向下一个楼层的起点（后面都没有内容时就是文末）。
  let nextStart = text.length;
  for (let slot = metas.length - 1; slot >= 0; slot -= 1) {
    if (starts[slot] === null) starts[slot] = nextStart;
    else nextStart = starts[slot];
  }

  // 每行在楼内拼接文本中的起点：前面各行长度之和，加上每个换行的一个字符。
  const lineStartsBySlot = linesBySlot.map((lines) => {
    const lineStarts = [];
    let cursor = 0;
    lines.forEach((line) => {
      lineStarts.push(cursor);
      cursor += line.length + 1;
    });
    return lineStarts;
  });

  const resultFloors = metas.map((floor, slot) => ({
    index: floor.index,
    author: floor.author ?? null,
    start: starts[slot],
    end: slot + 1 < metas.length ? starts[slot + 1] : text.length
  }));

  const assets = [];
  sourceBlocks.forEach((block, blockIndex) => {
    if (!block || block.type !== "image") return;
    const id = imageIds.get(blockIndex);
    const placeholder = `{{img:${id}}}`;
    let offset = -1;
    const slot = slotByIndex.get(block.floor);
    if (slot !== undefined) {
      const base = starts[slot];
      if (block.inline !== true) {
        const lineIndex = imageLineByBlockIndex.get(blockIndex);
        if (lineIndex !== undefined) offset = base + lineStartsBySlot[slot][lineIndex];
      } else {
        const lineIndex = inlineTextLineByBlockIndex.get(blockIndex);
        if (lineIndex !== undefined && lineIndex >= 0) {
          const line = linesBySlot[slot][lineIndex];
          const lineStart = base + lineStartsBySlot[slot][lineIndex];
          const textOffset = block.textOffset;
          if (Number.isInteger(textOffset) && textOffset >= 0 && line.startsWith(placeholder, textOffset)) {
            offset = lineStart + textOffset;
          } else {
            const found = line.indexOf(placeholder);
            if (found >= 0) offset = lineStart + found;
          }
        }
      }
    }
    assets.push({
      id,
      src: block.src ?? "",
      alt: block.alt ?? "",
      width: block.width ?? null,
      height: block.height ?? null,
      origin: {
        floor: block.floor,
        blockIndex,
        offset
      }
    });
  });

  return { text, assets, floors: resultFloors };
}
