'use strict';
// Films live in an inert template, keyed by permanent print number. Both
// views share one decoder. The still stays underneath through loading,
// playback and the return dissolve, without repainting the WebGL room.
window.createLivingPrints = function({view, template, project, allowed}) {
  const films = new Map([...template.content.querySelectorAll('video')].map(v => [
    Number(v.dataset.print), v.getAttribute('src')
  ]));
  const has = id => films.has(id + 1);
  let landing = null, video = null, timer, manual = false;

  function stop() {
    clearTimeout(timer);
    if (!video) return;
    const old = video;
    video = null;
    manual = false;
    old.onplaying = old.onwaiting = old.onended = old.onerror = null;
    old.pause();
    old.removeAttribute('src');
    old.load();
    old.remove();
  }

  function start(id, mount, onFinish) {
    stop();
    manual = !!onFinish;
    const clip = video = document.createElement('video');
    clip.className = 'livingPrint';
    clip.setAttribute('aria-hidden', 'true');
    clip.tabIndex = -1;
    clip.muted = clip.defaultMuted = clip.playsInline = true;
    clip.disablePictureInPicture = clip.disableRemotePlayback = true;
    mount(clip);

    // A rejected play() from a previous visit must never stop a new one.
    function finish(failed) {
      if (clip !== video) return;
      stop();
      onFinish?.(failed);
    }
    const failed = () => finish(true);
    function waiting() {
      clearTimeout(timer);
      timer = setTimeout(failed, 10000);
    }
    clip.onerror = failed;
    clip.onwaiting = waiting;
    clip.onplaying = () => {
      clearTimeout(timer);
      clip.style.opacity = '1';
    };
    clip.onended = () => {
      clearTimeout(timer);
      clip.style.opacity = '0';
      timer = setTimeout(() => finish(false), 1500);
    };
    waiting();
    clip.src = films.get(id + 1);
    clip.play().catch(failed);
  }

  function playInViewer(id, stage, onFinish) {
    start(id, clip => stage.append(clip), onFinish);
  }

  function playOnWall() {
    const rect = project(landing);
    if (!rect || !allowed()) return;
    start(landing.id, clip => {
      Object.assign(clip.style, rect);
      view.after(clip);
    });
  }

  function update(p) {
    if (manual) return;
    const rect = p && has(p.id) && project(p);
    if (!rect) {
      if (landing) stop();
      landing = null;
      return;
    }
    if (!allowed()) {
      stop();
      landing = p;
    } else if (landing !== p) {
      stop();
      landing = p;
      timer = setTimeout(playOnWall, 1400);
    } else if (video) {
      Object.assign(video.style, rect);
    }
    // Keep the landing after playback or cancellation. Only a fresh
    // approach can start another film, even if the room redraws.
  }

  return {has, update, stop, playInViewer};
};
