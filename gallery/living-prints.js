'use strict';
// Films live in an inert template, keyed by permanent print number. Both
// views share one decoder. The still stays underneath through loading,
// playback and the return dissolve, without repainting the WebGL room.
window.createLivingPrints = function({view, template, project, allowed, autoplay, wallFilm}) {
  const films = new Map([...template.content.querySelectorAll('video')].map(v => [
    Number(v.dataset.print), v.getAttribute('src')
  ]));
  const filmSettings = new Map([...template.content.querySelectorAll('video')].map(v => [Number(v.dataset.print), v.dataset]));
  const has = id => films.has(id + 1) && filmSettings.get(id + 1).viewer !== '0';
  let landing = null, approaching = null, video = null, timer, revealTimer;
  let inViewer = false, requested = false;

  function stop() {
    clearTimeout(revealTimer);
    clearTimeout(timer);
    approaching = null;
    wallFilm.hidden = true;
    inViewer = requested = false;
    if (!video) return;
    const old = video;
    video = null;
    old.onplaying = old.onwaiting = old.onprogress = old.onended = old.onerror = null;
    old.pause();
    old.removeAttribute('src');
    old.load();
    old.remove();
  }

  function start(id, mount, onFinish) {
    stop();
    inViewer = !!onFinish;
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
      if (onFinish) onFinish(failed);
      else if (failed && landing && allowed()) offerPlayback(project(landing));
    }
    const failed = () => finish(true);
    function waiting() {
      clearTimeout(timer);
      // Count ten seconds without new data. A film can take much longer
      // to buffer even when the connection is making steady progress.
      clip.onprogress = waiting;
      timer = setTimeout(failed, 10000);
    }
    clip.onerror = failed;
    clip.onwaiting = waiting;
    clip.onplaying = () => {
      clip.onprogress = null;
      clearTimeout(timer);
      if (!approaching) clip.style.opacity = '1';
    };
    clip.onended = () => {
      clip.onprogress = null;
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

  // Request playback during the tap itself. Keep the moving image hidden
  // until the camera settles, then rewind without a second play() request.
  function prepare(p) {
    if (inViewer || approaching === p || !allowed() || !autoplay()) return;
    landing = null;
    start(p.id, clip => {
      approaching = p;
      clip.loop = true;
      Object.assign(clip.style, {left:'0px', top:'0px', width:'1px', height:'1px'});
      view.after(clip);
    });
  }

  function offerPlayback(rect) {
    if (!rect) return;
    wallFilm.style.left = parseFloat(rect.left) + parseFloat(rect.width)/2 + 'px';
    wallFilm.style.top = parseFloat(rect.top) + parseFloat(rect.height) - 8 + 'px';
    wallFilm.hidden = false;
  }

  function playOnWall(explicit = false) {
    if (!landing || inViewer || !allowed()) return stop();
    const rect = project(landing);
    if (!rect) return stop();
    if (!explicit && !autoplay()) {
      stop();
      return offerPlayback(rect);
    }
    if (approaching === landing) {
      approaching = null;
      Object.assign(video.style, rect);
      video.loop = false;
      if (video.currentTime > 0) video.currentTime = 0;
      if (video.readyState >= 2) video.style.opacity = '1';
      return;
    }
    start(landing.id, clip => {
      requested = explicit;
      Object.assign(clip.style, rect);
      view.after(clip);
    });
  }
  wallFilm.onclick = () => playOnWall(true);

  function update(p, travelling = false) {
    if (inViewer) return;
    if (approaching) {
      if (approaching !== p || !allowed() || !autoplay()) stop();
      else if (travelling && !landing) return;
    }
    const settings = p && filmSettings.get(p.id + 1);
    const rect = settings && settings.auto !== '0' && project(p);
    if (!rect) {
      if (landing || approaching) stop();
      landing = null;
      return;
    }
    if (!allowed()) {
      stop();
      landing = p;
    } else if (!autoplay() && !requested) {
      stop();
      landing = p;
      offerPlayback(rect);
    } else if (landing !== p) {
      if (!approaching) stop();
      landing = p;
      revealTimer = setTimeout(playOnWall, Number(settings.delay ?? 1400));
    } else if (video && !approaching) {
      Object.assign(video.style, rect);
    } else if (!wallFilm.hidden) {
      offerPlayback(rect);
    }
    // Keep the landing after playback or cancellation. Only a fresh
    // approach can start another film, even if the room redraws.
  }

  return {has, prepare, update, stop, playInViewer};
};
