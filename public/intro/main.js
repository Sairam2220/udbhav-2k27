/* The cinematic sequence: video, impact, title, button. */
(() => {
const C = window.DOOMSDAY_CONFIG, query = new URLSearchParams(location.search);
const LANDING = parseFloat(query.get("landing")) || C.LANDING_TIMESTAMP;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = id => document.getElementById(id);
const stage = $("stage"), camera = $("camera"), film = $("film"), poster = $("poster"), fade = $("fade"), glow = $("glow"), flash = $("flash"),
      host = $("title"), cta = $("cta"), link = $("register"), enter = $("enter");
const events = new AbortController(), on = (target, type, fn) => target.addEventListener(type, fn, { signal: events.signal });
const timers = [], later = (fn, ms) => timers.push(setTimeout(fn, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

link.href = C.REGISTER_URL;
const magic = cta.querySelector(".magic");
const title = window.createDoomTitle(host, { speed: C.TITLE_SPEED, rings: C.BACKGROUND_RINGS });
if (!title) host.classList.add("no-webgl");

let time = 0, revealed = false, blocked = false, stillMode = false, frameId = 0, rafId = 0, lastProgress = performance.now();

/* ---------- framing: always cover the area and keep him in view ---------- */
let box = { W: 0, H: 0, vw: 0, vh: 0, top: 0 };
function focusAt(t) {
  const f = C.FOCUS;
  if (t <= f[0][0]) return f[0][1];
  for (let i = 1; i < f.length; i++) if (t <= f[i][0]) {
    const p = (t - f[i - 1][0]) / (f[i][0] - f[i - 1][0]);
    return f[i - 1][1] + (f[i][1] - f[i - 1][1]) * p * p * (3 - 2 * p);
  }
  return f[f.length - 1][1];
}
/* Wide screens: the picture stays still. Narrow ones: it follows him, as a browser animation timed to
   the video, which is smoother than moving it from script on every video frame. */
let panner = null;
const at = f => `translate3d(${clamp(box.W / 2 - f * box.vw, box.W - box.vw, 0)}px, ${box.top}px, 0)`;
function frameVideo(tall) {
  const end = C.FOCUS[C.FOCUS.length - 1];
  if (panner) { panner.cancel(); panner = null; }
  film.style.transform = poster.style.transform = at(end[1]);
  if (!tall) return;
  const frames = Array.from({ length: 49 }, (_, i) => ({ transform: at(focusAt(end[0] * i / 48)) }));
  panner = film.animate(frames, { duration: end[0] * 1000, fill: "both" });
  syncPan();
}
function syncPan() {
  if (!panner) return;
  panner.currentTime = (stillMode ? film.duration || 9 : film.currentTime) * 1000;
  if (film.paused || film.readyState < 3) panner.pause(); else panner.play();
}
function layout() {
  const W = stage.clientWidth, H = stage.clientHeight, tall = W / H < .8, band = tall ? H * C.PORTRAIT_VIDEO_HEIGHT : H;
  const f = C.FRAME, scale = Math.max(W / f.pictureWidth, band / f.pictureHeight);
  box = { W, H, vw: f.width * scale, vh: f.height * scale, top: (band - f.height * scale) / 2 };
  for (const el of [film, poster]) { el.style.width = box.vw + "px"; el.style.height = box.vh + "px"; }
  /* hide whatever spills below the video area on upright phones */
  camera.style.clipPath = tall ? `inset(0 0 ${H - band}px 0)` : "none";
  fade.style.top = band - H * .2 + "px";
  /* reach past the video edge, so the impact shake never uncovers it */
  fade.style.height = tall && C.PORTRAIT_VIDEO_HEIGHT < 1 ? H - band + H * .2 + "px" : "0";
  fade.style.setProperty("--solid", H * .17 + "px");
  frameVideo(tall);

  /* title and button */
  const short = H < 520 && !tall;
  const width = tall ? Math.min(300, W * .8) : clamp(Math.min(W * .24, H * .44), 210, 400);
  const height = width * 88 / 356, gap = short ? 2 : Math.min(18, H * .018);
  cta.style.width = width + "px";
  cta.style.setProperty("--bw", width + "px");
  const spec = tall ? { cy: .7, maxW: .92, maxH: .3, tall } : short ? { cy: .55, maxW: .6, maxH: .46, tall } : { cy: .66, maxW: .64, maxH: .36, tall };
  let rect = title ? title.layout(spec) : { bottom: H * (spec.cy + .14) };
  const over = rect.bottom + gap + height + 10 - H;
  if (over > 0) { spec.cy -= over / H; rect = title ? title.layout(spec) : { bottom: rect.bottom - over }; }
  stage.style.setProperty("--title-y", spec.cy * 100 + "%");
  cta.style.top = rect.bottom + gap + "px";
}

/* ---------- the sequence ---------- */
function impact(live) {
  if (revealed) return;
  revealed = true;
  stage.classList.add("is-impact");
  if (live && !calm) {
    /* one smooth thud, then a slow push-in that carries on after the video has come to rest */
    camera.animate([
      { transform: "translate3d(0, 0, 0) scale(1)", easing: "cubic-bezier(.2,.8,.3,1)" },
      { transform: "translate3d(0, 6px, 0) scale(1.035)", offset: .012, easing: "cubic-bezier(.3,0,.3,1)" },
      { transform: "translate3d(0, 0, 0) scale(1.018)", offset: .07, easing: "cubic-bezier(.3,0,.5,1)" },
      { transform: "translate3d(0, 0, 0) scale(1.1)" }
    ], { duration: 16000, fill: "forwards" });
    flash.animate([{ opacity: 0 }, { opacity: .3, offset: .14 }, { opacity: 0 }], { duration: 800, easing: "cubic-bezier(.2,.6,.3,1)" });
  }
  showTitle();
}
function showTitle() {
  host.classList.add("is-on");
  const next = () => later(showButton, C.BUTTON_PAUSE * 1000);
  if (calm) { title && title.showFinal(); host.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 }); later(showButton, 700); return; }
  if (title) title.play(next);
  else { host.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1400, easing: "ease-out" }); later(next, 1500); }
}
function showButton() {
  cta.classList.add("is-in");
  if (!calm) { magic.classList.add("cast"); later(() => magic.classList.remove("cast"), 1900); }
  later(() => cta.removeAttribute("inert"), calm ? 0 : 1100);
}
function showPoster() {
  if (!poster.src) poster.src = C.POSTER_SRC;
  poster.classList.add("is-visible");
}
/* no video (reduced motion, error, very slow network): go straight to the final composition */
function still() {
  stillMode = true;
  stopWatching();
  film.pause();
  syncPan();
  showPoster();
  enter.hidden = true;
  impact(false);
}

/* follow the video frame by frame; no timers decide the reveal */
function tick(t) {
  if (t !== time) lastProgress = performance.now();
  time = t;
  film.classList.toggle("is-visible", t >= C.FIRST_VISIBLE_TIME);
  if (t >= LANDING - .005) impact(true);
  if (debug) debug.textContent = `time    ${t.toFixed(3)} s\nlanding ${LANDING.toFixed(3)} s\nspace: play/pause   , .: one frame   R: restart`;
}
function watch() {
  if ("requestVideoFrameCallback" in HTMLVideoElement.prototype) {
    const step = (now, meta) => { tick(meta.mediaTime); frameId = film.requestVideoFrameCallback(step); };
    frameId = film.requestVideoFrameCallback(step);
  } else {
    const step = () => { if (!film.paused) tick(film.currentTime); rafId = requestAnimationFrame(step); };
    rafId = requestAnimationFrame(step);
  }
}
function stopWatching() {
  if (frameId) film.cancelVideoFrameCallback(frameId);
  cancelAnimationFrame(rafId);
  frameId = rafId = 0;
}
function play() {
  lastProgress = performance.now();
  const started = film.play();
  if (started) started.then(() => { blocked = false; enter.hidden = true; }).catch(error => {
    if (error.name !== "NotAllowedError" || revealed) return;
    blocked = true;           /* the browser refused autoplay (for example iPhone low power mode) */
    showPoster(); poster.style.opacity = ".35";
    enter.hidden = false;
  });
}

let leaving = false;
on(link, "click", e => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (calm || !C.REGISTER_URL || C.REGISTER_URL.startsWith("#")) return;
  const overlay = $("portal-exit");
  if (!overlay) return;
  e.preventDefault();
  if (leaving) return;
  leaving = true;
  try { sessionStorage.setItem("udbhav-portal-entry", "1"); } catch {}
  const r = link.getBoundingClientRect();
  overlay.style.setProperty("--px", (r.left + r.width / 2) + "px");
  overlay.style.setProperty("--py", (r.top + r.height / 2) + "px");
  overlay.classList.add("is-active");
  later(() => { location.href = C.REGISTER_URL; }, 540);
});

on(enter, "click", () => {
  enter.hidden = true;
  poster.style.opacity = ""; poster.classList.remove("is-visible");
  blocked = false;
  film.play().catch(still);
});
for (const type of ["playing", "pause", "waiting", "seeked", "ended"]) on(film, type, syncPan);
on(film, "error", still);
on(film, "ended", () => { impact(true); if (C.END_MODE === "poster") showPoster(); });
on(film, "timeupdate", () => { if (!film.paused && film.currentTime >= LANDING + .25) impact(true); }); /* backup only */
/* browsers pause video in hidden tabs: carry on where it left off, never restart */
on(document, "visibilitychange", () => { if (!document.hidden && !calm && !blocked && !stillMode && !debug && film.paused && !film.ended) play(); });
let resizeId = 0;
on(window, "resize", () => { cancelAnimationFrame(resizeId); resizeId = requestAnimationFrame(layout); }); /* once per frame at most */
on(window, "pageshow", e => {
  const overlay = $("portal-exit");
  if (overlay) overlay.classList.remove("is-active");
  leaving = false;
  if (e.persisted) {
    /* Restored from browser back-forward cache after leaving: reload cleanly so the intro replays. */
    location.reload();
  }
});

on(window, "pagehide", e => {
  const overlay = $("portal-exit");
  if (overlay) overlay.classList.remove("is-active");
  leaving = false;
  if (e.persisted) return;
  events.abort(); stopWatching(); timers.forEach(clearTimeout); title && title.destroy();
});

/* index.html?debug shows the video time, to fine-tune LANDING_TIMESTAMP */
let debug = null;
if (query.has("debug")) {
  debug = document.createElement("pre"); debug.id = "debug"; document.body.append(debug);
  on(window, "keydown", e => {
    if (e.code === "Space") { e.preventDefault(); film.paused ? film.play() : film.pause(); }
    if (e.key === "," || e.key === ".") { film.pause(); film.currentTime += (e.key === "." ? 1 : -1) / 23.976; }
    if (e.key.toLowerCase() === "r") location.reload();
  });
}

layout();
document.fonts && document.fonts.ready.then(layout);
if (calm) still();
else {
  film.muted = film.defaultMuted = true;
  /* start once the video can run through without pausing (or after 1.5 s at most) */
  let begun = false;
  const begin = () => { if (!begun && !stillMode) { begun = true; play(); } };
  on(film, "canplaythrough", begin);
  later(begin, 1500);
  film.src = C.VIDEO_SRC;
  watch();
  /* if nothing moves for 12 seconds (and the tab is visible), show the final composition */
  const guard = setInterval(() => {
    if (revealed) return clearInterval(guard);
    if (!document.hidden && !blocked && !debug && performance.now() - lastProgress > 12000) { clearInterval(guard); still(); }
  }, 1000);
  timers.push(guard);
}
})();
