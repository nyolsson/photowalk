import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';

const museum = read('gallery/museum.js');
const html = read('index.html').match(/<dialog id="viewer"[\s\S]*?<\/dialog>/)[0];
function section(start,end='\n') {
  const a = museum.indexOf(start), b = museum.indexOf(end,a+1);
  assert(a >= 0 && b > a, 'Update viewer test boundaries for '+start);
  return museum.slice(a,b);
}

// The film belongs to print 50, regardless of its position in the slideshow.
function setup() {
  const photos = Array.from({length:50},(_,id)=>({id,title:'Print '+(id+1)}));
  const nodes = {}, timers = new Map();
  let focused;
  for (const [tag,id] of html.matchAll(/<[^>]+\sid="([^"]+)"[^>]*>/g)) {
    const classes = new Set();
    nodes[id] = {
      hidden:/\shidden\b/.test(tag),
      classList:{add:name=>classes.add(name), remove:name=>classes.delete(name),
        contains:name=>classes.has(name), toggle:(name,on)=>on?classes.add(name):classes.delete(name)},
      setAttribute(key,value){this[key]=value;}, removeAttribute(key){delete this[key];},
      focus(){focused=id;},
      showModal(){this.open=true;}, close(){this.open=false;this.onclose();}
    };
  }
  nodes.slideshow = {};
  const {viewer,stage,big} = nodes;
  let finish;
  const living = {
    has:id=>id===49,
    playInViewer(id,target,onFinish) {
      assert.equal(id,49);
      assert.equal(target,stage);
      assert.equal(typeof onFinish,'function');
      assert(!finish,'Only one film may play at a time');
      finish = onFinish;
    },
    stop(){finish=null;}
  };
  const showPhoto = runInNewContext([
    "'use strict';", section('let current = 0,'), section('const number = (i)'),
    section("$('slideshow').onclick",'let swipeStart'), 'showPhoto'
  ].join('\n'), {
    $:id=>nodes[id], viewer,stage,big,living,photos,routeOrder:[photos[0],photos[49],photos[8]],
    window:{}, stopInput(){}, schedule(){}, printNotes:{}, printCaption:()=>'Yosemite 2026',
    previews:{tiles:photos.map(()=>[0,0,480,320])}, thumbnail:()=>({toDataURL:()=>'data:image/png'}),
    MuseumArt:{url:async id=>'print-'+id}, setTimeout(fn,ms){timers.set(fn,ms);return fn;},
    clearTimeout:fn=>timers.delete(fn)
  });
  function advance() {
    assert.equal(timers.size,1);
    const [[next,delay]] = timers;
    assert.equal(delay,5000);
    timers.delete(next);
    next();
  }
  return {nodes,showPhoto,timers,advance,click:id=>nodes[id].onclick(),
    get focused(){return focused;},
    get active(){return !!finish;},
    end(failed=false){const done=finish;finish=null;done(failed);}
  };
}

test('the slideshow opens on its caption and leaves keyboard focus alone as it advances',()=>{
  const s=setup();
  s.click('slideshow');
  assert.equal(s.focused,'caption');
  s.nodes.back.focus();
  s.advance();
  assert.equal(s.focused,'back');
});

test('only a film print offers playback and a still stays paused after the film ends', () => {
  const s = setup(), {bringToLife,filmLabel,play} = s.nodes;
  s.showPhoto(0);
  assert(bringToLife.hidden);
  s.showPhoto(49);
  assert(!bringToLife.hidden && !s.active);
  s.click('notesButton');
  assert(!s.nodes.printNotes.hidden);
  s.click('bringToLife');
  assert(s.active && s.nodes.printNotes.hidden);
  assert.equal(filmLabel.textContent,'Back to still');
  s.end();
  assert.equal(filmLabel.textContent,'Bring to life');
  assert(!bringToLife.classList.contains('running'));
  assert.equal(play.textContent,'Play');
  assert.equal(s.timers.size,0);
});

test('a requested film holds the current slide until playback finishes, then restores autoplay', () => {
  const s = setup(), {caption,bringToLife,play} = s.nodes;
  s.click('slideshow');
  s.advance();
  assert.equal(caption.textContent,'Print 50');
  assert(!bringToLife.hidden && !s.active);
  s.click('bringToLife');
  assert(s.active);
  assert.equal(s.timers.size,0);
  assert.equal(play.textContent,'Play');
  assert.equal(play['aria-label'],'Play slideshow');
  s.end();
  assert.equal(play.textContent,'Pause');
  assert.equal(play['aria-label'],'Pause slideshow');
  s.advance();
  assert.equal(caption.textContent,'Print 9');
  assert(bringToLife.hidden && !s.active);
});

test('a failed film leaves the still and retry button available', () => {
  const s = setup(), {filmLabel,stage,big} = s.nodes;
  s.showPhoto(49,true);
  s.click('bringToLife');
  s.end(true);
  assert.equal(filmLabel.textContent,'Retry film');
  assert(big.src && !s.active);
  assert.equal(s.timers.size,0);
  s.click('bringToLife');
  assert(s.active);
  assert.equal(filmLabel.textContent,'Back to still');
  s.click('zoom');
  assert(stage.classList.contains('zoom'));
  s.click('bringToLife');
  assert(s.active && !stage.classList.contains('zoom'));
});

test('leaving a film cancels it without reviving the old slide timer', () => {
  for (const control of ['bringToLife','notesButton','zoom','big','left','right','play','back']) {
    const s = setup();
    s.showPhoto(49,true);
    s.click('bringToLife');
    assert(s.active);
    s.click(control);
    assert(!s.active,control);
    assert.equal(s.timers.size,control==='play'?1:0,control);
    assert.equal(s.nodes.filmLabel.textContent,'Bring to life',control);
    assert(!s.nodes.bringToLife.classList.contains('running'),control);
  }
});
