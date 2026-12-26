import test from 'node:test';
import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { read } from '../scripts/catalog.mjs';
function loadOptics() {
  const window = {}, context = createContext({window});
  const scripts = read('index.html').matchAll(/<script\b[^>]*\bsrc=["'](gallery\/foyer-(?:blueprint-(?:body|lens)|optics)\.js)[?"']/g);
  for (const [,file] of scripts) runInContext(read(file),context,{filename:file});
  return window;
}

const lenses = [
  {id:'ef', name:'EF 16–35mm f/4L IS USM', record:'ef432', elements:16, groups:12,
    ud:[13,15], asph:[1,2,16], isGroup:[9,10,11,12], asc:0},
  {id:'rf24', name:'RF 24–70mm f/2.8L IS USM', record:'rf485', elements:21, groups:15,
    ud:[13,18,20], asph:[5,11,15], isGroup:[13,14], asc:1},
  {id:'rf70', name:'RF 70–200mm f/4L IS USM', record:'rf501', elements:16, groups:11,
    ud:[3,7,11,15], asph:[], isGroup:[4,5,6], asc:1}
];

for (const lens of lenses) test(lens.name+' section matches the Canon construction',()=>{
  const {html,caption} = loadOptics().foyerGearInfo(lens.id);
  assert(html.includes(lens.name));
  assert.match(html,/Official Canon Camera Museum/);
  assert(html.includes('href="https://global.canon/en/c-museum/product/'+lens.record+'.html"'));
  assert.equal(caption,lens.elements+' elements in '+lens.groups+' groups');
  assert.doesNotMatch(html,/NaN|Infinity|undefined/);

  const paths = Array.from(html.matchAll(/<path\b[^>]*\bclass="([^"]+)"[^>]*>/g),
    ([tag,classes])=>({tag,parts:classes.split(/\s+/)}));
  const elements = paths.filter(({parts})=>parts.some(p=>['glass','ud','asph'].includes(p)));
  assert.equal(elements.length,lens.elements);
  assert.equal(paths.filter(({parts})=>parts.includes('asc')).length,lens.asc);
  for (const part of ['ud','asph','isGroup']) {
    const positions = elements.flatMap(({parts},i)=>parts.includes(part)?[i+1]:[]);
    assert.deepEqual(positions,lens[part],part+' element positions');
  }

  // A shared cemented face is traced twice, with opposite sweep directions.
  const faces = new Set();
  for (const {tag} of elements) {
    const arcs = [...tag.matchAll(/A([\d.]+) [\d.]+ 0 0 [01] ([\d.]+) -?([\d.]+)/g)];
    assert.equal(arcs.length,2);
    for (const [,radius,x,h] of arcs) faces.add([radius,x,h].join(','));
  }
  assert.equal(faces.size-elements.length,lens.groups);
});

test('EOS R5 shows 45 MP, twelve RF contacts and official Canon links',()=>{
  const {html,draw} = loadOptics().foyerGearInfo('r5');
  assert.equal(typeof draw,'function');
  assert.match(html,/Canon EOS R5/);
  assert.match(html,/45\s*MP/);
  assert.doesNotMatch(html,/(?:new|2020) sensor/i);
  assert.equal([...html.matchAll(/<circle\b[^>]*class="contacts"/g)].length,12);
  assert.doesNotMatch(html,/NaN|Infinity|undefined/);
  for (const section of ['shop','support']) {
    assert(html.includes('href="https://www.usa.canon.com/'+section+'/p/eos-r5'));
  }
});

test('R5 uses the Through the Frame drawing without loading photos',()=>{
  const window = loadOptics();
  const {html,draw} = window.foyerGearInfo('r5');
  assert.doesNotMatch(html,/<img|<image|\.webp|\.jpg/i);
  assert.match(html,/5\.76M dots/);
  assert.match(html,/up to 120 fps/);
  assert.match(html,/Magnesium alloy/);
  assert.doesNotMatch(html,/drip seals|card covers/i);
  const context = {scale(){}, translate(){}};
  let rendered;
  window.drawFoyerBody = ctx => { rendered = ctx; };
  draw({getContext:()=>context});
  assert.equal(rendered,context);
});

test('unsupported models and missing shared drawings leave details unavailable',()=>{
  const window = loadOptics();
  for (const model of ['unknown','constructor','__proto__']) assert.equal(window.foyerGearInfo(model),null);
  delete window.drawFoyerBody;
  delete window.foyerRF24Section;
  assert.equal(window.foyerGearInfo('r5'),null);
  assert.equal(window.foyerGearInfo('rf24'),null);
  assert(window.foyerGearInfo('ef'));
  assert(window.foyerGearInfo('rf70'));
});
