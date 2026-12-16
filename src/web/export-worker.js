import { drawFrame } from "./renderer.js";
import { deriveTimeline } from "../core/timeline.mjs";

const canvas = document.getElementById("film");
const query = new URLSearchParams(location.search);
canvas.width = Number(query.get("width")) || 1920;
canvas.height = Number(query.get("height")) || 1080;
let project = window.__PROJECT__ || null;

window.RenderWorker = {
  setProject(next) {
    project = next;
    return true;
  },
  info() {
    if (!project) return null;
    const timeline = deriveTimeline(project);
    return { total: timeline.total, fps: project.export?.fps || 30, width: canvas.width, height: canvas.height, shots: timeline.shots.length };
  },
  renderAt(time) {
    drawFrame(canvas, project, time);
    return true;
  },
  jpeg(quality = 0.95) {
    return canvas.toDataURL("image/jpeg", quality);
  }
};
window.dispatchEvent(new Event("render-worker-ready"));
