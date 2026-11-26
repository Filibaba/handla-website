const RUNTIME = 'https://unpkg.com/@splinetool/runtime@1.12.98/build/runtime.js';

// The hero's iPhone Air is a Spline scene with the app preview video on its screen
// (gfx/hero/handla-hero-<lang>.splinecode). main.js tilts it with the cursor and the scroll.
// While it loads, a phone drawn in CSS stands in its place (styles.css, as on plantry.app); the 3D phone
// replaces it in one step once its screen shows the video's first frame, so it never appears with a blank screen.
const canvas = document.getElementById('spline-canvas');

// The screen's video is a <video> the runtime creates off-page; catch it so we can start it ourselves.
function catchVideos() {
  const videos = [];
  const create = Document.prototype.createElement;
  Document.prototype.createElement = function (tag, ...rest) {
    const el = create.call(this, tag, ...rest);
    if (String(tag).toLowerCase() === 'video') videos.push(el);
    return el;
  };
  return { videos, release: () => { Document.prototype.createElement = create; } };
}

// Resolves once the playing video has presented a frame (not just loaded one), so the 3D screen can draw it
function framePresented(video) {
  return new Promise(resolve => {
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(() => resolve());
    else video.addEventListener('timeupdate', () => resolve(), { once: true });
  });
}

const frames = n => new Promise(resolve => {
  const tick = () => (--n > 0 ? requestAnimationFrame(tick) : resolve());
  requestAnimationFrame(tick);
});

const box = canvas.parentElement;

async function start() {
  const { Application } = await import(RUNTIME);
  const app = new Application(canvas);
  const caught = catchVideos();
  try { await app.load(canvas.dataset.scene); } finally { caught.release(); }

  const phone = app.findObjectByName('IPhone Air');
  if (phone) {
    window.__splinePhone     = phone;
    window.__splinePhoneBase = { rx: phone.rotation.x, ry: phone.rotation.y, rz: phone.rotation.z };
  }

  const { videos } = caught;
  const video = videos.find(v => v.src.startsWith('data:video') || v.duration > 1) ?? videos.at(-1);
  if (video) {
    video.currentTime = 0;
    video.play().catch(() => {});
    await Promise.race([framePresented(video), new Promise(r => setTimeout(r, 3000))]);
  }
  await frames(4);                          // a few frames for Spline to draw it onto the screen (as on plantry.app)
  box.classList.add('is-ready');            // swaps the placeholder for the 3D phone (styles.css)
}

// No runtime, no WebGL or no scene: the placeholder stays, without the shimmer
start().catch(() => box.classList.add('is-failed'));
