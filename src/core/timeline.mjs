const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

/** 只根据文案长度与表演类型估算停留时间；可由用户逐镜覆盖。 */
export function autoDuration(node) {
  if (!node) return 3;
  if (node.kind === "choiceRoll") {
    const rows = node.roll?.options?.length || 0;
    return Math.round(clamp(6.3 + Math.max(0, rows - 5) * 0.26, 7, 11) * 10) / 10;
  }
  if (node.kind === "checkRoll") return 8.2;
  if (node.kind === "valueRoll") return 6.5;
  if (node.kind === "aside") return 4.6;
  if (node.kind === "image") return 3.2;
  const len = Array.from(node.text || "").length;
  const base = 1.05 + len * 0.145;
  return Math.round(clamp(base, 2.4, 8.4) * 10) / 10;
}

export function nodeDuration(node) {
  return Number.isFinite(node.duration) && node.duration > 0 ? node.duration : autoDuration(node);
}

export function deriveTimeline(project) {
  const shots = [];
  let cursor = 0;
  const cover = project.cover || {};
  const titleDuration = Number.isFinite(cover.duration) && cover.duration > 0 ? cover.duration : 3.2;
  shots.push({
    id: "opening",
    nodeId: null,
    kind: "titleCard",
    title: project.title,
    start: 0,
    duration: titleDuration,
    end: titleDuration
  });
  cursor = titleDuration;
  for (const node of project.nodes || []) {
    if (node.onScreen === false) continue;
    const duration = nodeDuration(node);
    const shot = {
      id: node.id,
      nodeId: node.id,
      kind: node.kind,
      title: node.roll ? `${node.roll.notation} → ${node.roll.total ?? "?"}` : node.text,
      start: cursor,
      duration,
      end: cursor + duration
    };
    shots.push(shot);
    cursor += duration;
  }
  return { shots, total: cursor, videoShots: shots.length };
}

export function shotAt(timeline, time) {
  const t = clamp(Number(time) || 0, 0, Math.max(0, timeline.total - 0.0001));
  return timeline.shots.find((s) => t >= s.start && t < s.end) || timeline.shots[timeline.shots.length - 1];
}

export function formatTime(seconds, decimals = false) {
  const n = Math.max(0, seconds || 0);
  const mins = Math.floor(n / 60);
  const secs = n - mins * 60;
  if (decimals) return `${String(mins).padStart(2, "0")}:${secs.toFixed(1).padStart(4, "0")}`;
  return `${String(mins).padStart(2, "0")}:${String(Math.floor(secs)).padStart(2, "0")}`;
}
