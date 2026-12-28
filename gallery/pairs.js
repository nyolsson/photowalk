'use strict';
// Permanent, one-based print numbers. Only Rome has a continuous 3D route.
// Keep the exhibition separate from both the hanging order and the slideshow.
window.createPairShow = function({index, photos, printNotes, thumbnail, showPhoto, stopInput, enter}) {
  const places = new Map([
    ['rome', {
      name:'Rome', prints:[2, 41],
      story:'Rome at dawn, 24 April 2025. Choose “Walk to” inside either photograph to follow the pavement between two exposures made five and a half minutes apart.'
    }],
    ['monte', {
      name:'Monte Sant’Angelo', prints:[22, 30],
      story:'Seven minutes separate the bend in the street from the figure at the parapet. The view narrows from 24 mm to 56 mm.'
    }],
    ['big-sur', {
      name:'Big Sur', prints:[53, 67],
      story:'At dusk the coast tells you where the road goes. After dark, the headlights do. These prints hang on opposite sides of one wall.'
    }],
    ['cities', {
      name:'Rome & Madrid', prints:[17, 16],
      story:'Follow the curve of the street from Rome to Madrid. What stays sharp while the city moves?'
    }]
  ]);
  const get = id => document.getElementById(id);
  const panel = get('pairs'), menu = get('pairPlaces'), prints = get('pairPrints');
  let previousScroll = null;

  // Paint from the existing sheet immediately. On larger displays decode
  // just the two selected prints into bounded canvases, one at a time.
  async function sharpen(items) {
    if (innerWidth < 760 || navigator.connection?.saveData || !window.createImageBitmap) return;
    for (const {p, preview} of items) {
      if (!preview.isConnected) return;
      try {
        const source = await window.MuseumArt.blob(p.id);
        if (!preview.isConnected) return;
        const bitmap = await createImageBitmap(source, {resizeWidth:1440, resizeQuality:'high'});
        try {
          if (!preview.isConnected) return;
          const image = document.createElement('canvas');
          image.width = bitmap.width;
          image.height = bitmap.height;
          image.getContext('2d').drawImage(bitmap,0,0);
          preview.replaceWith(image);
        } finally {
          bitmap.close();
        }
      } catch { /* The sheet remains usable offline and without AVIF decoding. */ }
    }
  }

  function display(key) {
    const pair = places.get(key);
    for (const button of menu.children) button.setAttribute('aria-pressed', String(button.dataset.place === key));
    prints.replaceChildren();
    const items = pair.prints.map(number => {
      const p = photos[number-1], info = printNotes[number];
      const figure = document.createElement('figure');
      const enlarge = document.createElement('button');
      const preview = thumbnail(p,480);
      enlarge.setAttribute('aria-label','Enlarge ' + p.title);
      enlarge.append(preview);
      enlarge.onclick = () => showPhoto(p.id);

      const caption = document.createElement('figcaption');
      const title = document.createElement('strong');
      title.textContent = p.title;
      caption.append(title);
      if (info?.capture) {
        const time = document.createElement('span');
        time.textContent = info.capture.split(' · ')[0];
        caption.append(time);
      }
      const action = document.createElement('button');
      action.textContent = p.walk ? 'Enter walk' : 'Visit print';
      action.setAttribute('aria-label',action.textContent + ' · ' + p.title);
      action.append(' →');
      action.onclick = () => enter(p);
      figure.append(enlarge,caption,action);
      prints.append(figure);
      return {p, preview};
    });
    get('pairStory').textContent = pair.story;
    sharpen(items);
  }

  for (const [key, pair] of places) {
    if (pair.prints.some(number => photos[number-1].offDisplay)) {
      places.delete(key);
      continue;
    }
    const button = document.createElement('button');
    button.dataset.place = key;
    button.textContent = pair.name;
    button.onclick = () => display(key);
    menu.append(button);
  }

  function open(key) {
    stopInput();
    previousScroll = index.open ? index.scrollTop : null;
    index.classList.add('paired');
    index.setAttribute('aria-labelledby','pairsTitle');
    panel.hidden = false;
    display(key);
    if (!index.open) index.showModal();
    index.scrollTop = 0;
    menu.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  function reset() {
    if (panel.hidden) return;
    panel.hidden = true;
    prints.replaceChildren();
    index.classList.remove('paired');
    index.setAttribute('aria-labelledby','indexHeading');
    if (index.open && previousScroll !== null) {
      index.scrollTop = previousScroll;
      get('pairIndex').focus({preventScroll:true});
    }
    previousScroll = null;
  }
  get('pairIndex').onclick = () => open('rome');
  get('exitPairs').onclick = () => previousScroll === null ? index.close() : reset();
  index.oncancel = event => {
    if (!panel.hidden && previousScroll !== null) {
      event.preventDefault();
      reset();
    }
  };
  return {has:key => places.has(key), open, reset};
};
