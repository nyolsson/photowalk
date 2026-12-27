// Classic Three.js walks. Loaded after inside.js and maps.js, before the scene.
// The scene owns its camera, walkable space, route and draw loop. Each document
// has one player and is unloaded by the museum when the visitor returns.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const movement = new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowLeft',
    'ArrowRight','ArrowDown','PageUp','PageDown','ShiftLeft','ShiftRight']);
  const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));

  window.PhotoWalk = class PhotoWalk {
    constructor() {
      this.canvas = $('view');
      this.info = $('info');
      this.coarse = matchMedia('(pointer: coarse)').matches;
      this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
      this.keys = new Set();
      this.keycaps = Array.from($('instructions').querySelectorAll('kbd'));
      this.ready = this.want = this.failed = this.clean = false;
      this.frame = 0;
    }

    message(text, ms=3900) {
      const hint = $('hint');
      clearTimeout(this.hintTimer);
      hint.textContent = text;
      hint.classList.toggle('visible',!!text);
      this.hintTimer = setTimeout(() => hint.classList.remove('visible'),ms);
    }

    toggleClean(value=!this.clean) {
      this.clean = value;
      document.body.classList.toggle('clean',value);
      this.message('');
    }

    // Two figure studies. The embedded route skips the standalone still,
    // so hold the same full composition over the calibrated camera briefly.
    // Any departure can interrupt it. Input is never delayed.
    moment(phase) {
      clearTimeout(this.exposureTimer);
      clearTimeout(this.captionTimer);
      const body = document.body.classList, caption = $('moment').classList;
      body.toggle('exposure',phase === 'arrival');
      body.toggle('departed',phase === 'away');
      caption.remove('quiet');
      if (phase === 'arrival') {
        this.exposureTimer = setTimeout(() => body.remove('exposure'),2200);
      }
      if (phase !== 'print') {
        this.captionTimer = setTimeout(() => caption.add('quiet'),phase === 'away' ? 3800 : 6200);
      }
    }

    get motionEnabled() {
      return MuseumVisit.motionEnabled && !this.reducedMotion.matches;
    }

    showKeys() {
      for (const cap of this.keycaps) {
        const key = cap.textContent;
        cap.classList.toggle('pressed', key === 'Shift'
          ? this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') : this.keys.has('Key'+key));
      }
    }

    showError() {
      this.failed = true;
      this.sceneHooks.home();
      $('notice').style.display = 'block';
      $('notice').textContent = 'The walk needs WebGL 2. Open this file in Safari or Chrome with hardware acceleration enabled.';
    }

    mount(hooks) {
      this.sceneHooks = hooks;
      this.bindControls(hooks);
      MuseumVisit.connect(() => this.load(hooks));
      // A persisted page keeps its GPU state for Back/Forward navigation.
      window.addEventListener('pagehide', event => {
        if (event.persisted || this.disposed) return;
        this.disposed = true;
        this.ready = false;
        cancelAnimationFrame(this.frame);
        clearTimeout(this.hintTimer);
        clearTimeout(this.exposureTimer);
        clearTimeout(this.captionTimer);
        hooks.dispose?.();
        MuseumVisit.release(hooks.scene,hooks.tex,this.renderer);
      });
    }

    async load(hooks) {
      const {scene,camera,tex,size,draw,build,animate,home,enter,refresh} = hooks;
      try {
        this.want = true;
        size();
        const renderer = this.renderer = new THREE.WebGLRenderer({
          canvas:this.canvas, alpha:false, antialias:true, powerPreference:'high-performance'
        });
        renderer.setClearColor(0x101e32);
        const images = await WalkMaps.first();
        if (this.disposed) return;
        for (const [key,bitmap] of images) {
          const map = tex[key] = new THREE.Texture(bitmap);
          map.needsUpdate = true;
          if (hooks.configureMap) hooks.configureMap(key,map);
          else map.anisotropy = this.coarse ? 2 : 5;
        }
        size();
        const options = {limit:this.coarse ? 2700 : 0,width:2460};
        const detail = hooks.preloadMs && WalkMaps.detail(tex,refresh,{...options,preloadMs:hooks.preloadMs});
        const preparing = build(renderer,detail);
        if (preparing) await preparing;
        if (this.disposed) return;
        if (hooks.splats !== false) MuseumVisit.addSplats?.(hooks.id,scene,renderer,camera,refresh);
        await MuseumVisit.standby(draw);
        if (this.disposed) return;
        this.ready = true;
        this.canvas.addEventListener('webglcontextlost', e => {
          e.preventDefault();
          this.ready = false;
          this.showError();
        });
        this.canvas.addEventListener('webglcontextrestored', () => {
          this.failed = false;
          $('notice').style.display = 'none';
          this.ready = true;
          home();
        });
        const pending = this.want;
        this.want = false;
        if (pending) enter(pending === true);
        else draw();
        document.body.classList.add('loaded');
        document.body.classList.remove('opening');
        hooks.checkOrientation?.();
        this.frame = requestAnimationFrame(animate);
        if (!hooks.preloadMs) WalkMaps.detail(tex,refresh,options);
      } catch (error) {
        if (this.disposed) return;
        if (MuseumVisit.embedded) throw error;
        console.error(error);
        this.showError();
      }
    }

    bindControls(hooks) {
      const {canvas,info,keys} = this;
      const {enter,home,size,interrupt,target,clearMotion,refresh} = hooks;
      this.navigation = MuseumVisit.controls(canvas,{
        active:() => hooks.walking && !info.open,
        change:(_, gesture) => {
          if (gesture === 'look' && hooks.lookAround) hooks.lookAround();
          else interrupt();
        },
        rotate:(turn,tilt) => {
          hooks.state.yaw += turn;
          hooks.state.pitch = clamp(hooks.state.pitch+tilt,-1.54,1.04);
          refresh(2);
        },
        tap:() => { if (this.clean) { this.toggleClean(false); return false; } },
        target
      });
      canvas.onwheel = e => {
        if (!hooks.walking || e.ctrlKey) return;
        e.preventDefault();
        if (hooks.lookAround) hooks.lookAround();
        else interrupt();
        hooks.state.zoom = clamp(hooks.state.zoom*Math.exp(-e.deltaY*.0012),.8,1.6);
        refresh(3);
      };
      const full = async () => {
        try {
          if (document.fullscreenElement || document.webkitFullscreenElement) {
            await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
          } else {
            const el = document.documentElement;
            await (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
          }
        } catch { this.message('Full screen is unavailable in this browser.',3200); }
      };
      const help = () => {
        hooks.stopArrival?.();
        clearMotion();
        if (info.open) info.close();
        else info.showModal();
      };
      $('enter').onclick = () => enter();
      const original = $('home');
      original.onclick = original.ariaKeyShortcuts === 'O' ? () => {
        home();
        $('enter').focus({preventScroll:true});
      } : home;
      $('fs').onclick = full;
      $('help').onclick = $('close').onclick = help;
      $('clean').onclick = () => this.toggleClean();
      info.onclick = e => {
        if (e.target !== info) return;
        const b = info.getBoundingClientRect();
        if (e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom) info.close();
      };
      document.addEventListener('fullscreenchange', () => {
        document.body.classList.toggle('fullscreen',!!document.fullscreenElement);
        size();
      });
      if (!document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen) {
        $('fs').style.display = 'none';
      }
      window.addEventListener('keydown', e => {
        if (e.altKey || e.metaKey || e.ctrlKey || info.open) return;
        const name = e.code;
        if (movement.has(name)) {
          if (name.startsWith('Shift')) { keys.add(name); this.showKeys(); return; }
          e.preventDefault();
          if (!hooks.walking) enter();
          if (hooks.walking) { interrupt(); keys.add(name); this.showKeys(); }
          return;
        }
        if (e.repeat) return;
        if (name === 'KeyO' && hooks.walking && original.ariaKeyShortcuts === 'O') original.click();
        if (name === 'KeyH') this.toggleClean();
        if (name === 'KeyR' && hooks.walking) {
          clearMotion();
          hooks.state.pitch = 0;
          hooks.state.zoom = 1;
          refresh(3);
        }
        if (name === 'KeyF') full();
        if (name === 'Slash') help();
        if (name === 'Escape' && this.clean) this.toggleClean(false);
        if (name === 'Enter' && !hooks.walking && e.target.tagName !== 'BUTTON') enter();
      });
      window.addEventListener('keyup', e => { if (keys.delete(e.code)) this.showKeys(); });
      window.addEventListener('blur',clearMotion);
      window.addEventListener('resize',size);
      $('cover').addEventListener('click', () => { if (!hooks.walking) this.toggleClean(); });
    }
  };
})();
