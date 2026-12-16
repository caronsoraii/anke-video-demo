// 本地图片按图片 ID 段匹配的纯函数：无依赖、无 DOM，不读文件内容、不发网络请求。

export function imageMatchKey(src) {
  if (typeof src !== "string") return null;
  const raw = src.trim();
  if (!raw || /^(?:data|blob):/i.test(raw)) return null;
  let pathname;
  try {
    pathname = new URL(raw, "https://example.invalid/").pathname;
  } catch {
    return null;
  }
  const segment = pathname.split("/").pop() || "";
  let name;
  try {
    name = decodeURIComponent(segment);
  } catch {
    name = segment;
  }
  const tilde = name.indexOf("~");
  if (tilde >= 0) name = name.slice(0, tilde);
  const dot = name.lastIndexOf(".");
  if (dot >= 0) name = name.slice(0, dot);
  const key = name.trim().toLowerCase();
  if (key.length < 6) return null;
  return key;
}

export function matchImageNames(assets, fileNames) {
  const matched = [];
  const ambiguous = [];
  const unmatched = [];
  const names = Array.isArray(fileNames) ? fileNames.filter((name) => typeof name === "string") : [];
  for (const asset of Array.isArray(assets) ? assets : []) {
    const id = asset?.id;
    const key = imageMatchKey(asset?.src);
    if (key === null) {
      unmatched.push({ id, key: null });
      continue;
    }
    const candidates = names.filter((name) => name.toLowerCase().includes(key));
    if (candidates.length === 1) matched.push({ id, name: candidates[0] });
    else if (candidates.length > 1) ambiguous.push({ id, key, names: candidates });
    else unmatched.push({ id, key });
  }
  return { matched, ambiguous, unmatched };
}
