import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {read} from '../scripts/catalog.mjs';

function gallery({mobile=false}={}) {
  const requests=[], textures=[], window={};
  const {promise,resolve}=Promise.withResolvers();
  let moving=false, detail=true, closed=0;
  runInNewContext(read('gallery/print-detail.js'),{
    window, document:{hidden:false}, performance:{now:()=>100}, clearTimeout,
    createImageBitmap: async (_,opts)=>({
      width:opts.resizeWidth, height:opts.resizeHeight, close(){closed++}
    })
  });
  const prints = window.createPrintDetail({
    gl:{getParameter:()=>4096,isContextLost:()=>false}, mobile,
    art:{blob(id){requests.push(id);return promise}},
    texture(unit,image){textures.push([unit,image.width,image.height]);return image},
    displaySizes:[[3600,2400]], moved:()=>moving, busy:()=>false,
    currentRoom:()=>1, visibleTo:()=>true, schedule(){}, allowDetail:()=>detail
  });
  const p={id:0,row:1,x:0,y:300,z:-500,width:1042,height:709,n:[0,0,1]};
  const v={x:0,z:0,c:1,s:0,cp:1,sp:0,height:300,pixels:1200,
    closePrints:[0],visible:()=>true,halls:[{prints:[{...p,p}]}]};
  return {prints,requests,textures,p,v,move(){moving=true},light(){detail=false},
    closed:()=>closed,async finish(){resolve({});await new Promise(r=>setImmediate(r))}};
}

test('wall detail uses the projected frame, quality, and device limits',async()=>{
  for(const [mobile,light,width] of [[false,false,3600],[true,false,2048],[false,true,1560]]){
    const g=gallery({mobile});
    if(light)g.light();
    assert.equal(g.prints.requestsFull(g.v,g.p),!mobile&&!light);
    g.prints.update(g.v,false,100);
    g.prints.update(g.v,false,101);
    assert.deepEqual(g.requests,[0]);
    await g.finish();
    assert.deepEqual(g.textures,[[1,width,Math.round(width*2/3)]]);
    assert.equal(g.closed(),1);
    assert.equal(g.prints.cache.get(0).size,width);
    g.prints.dispose();
    assert.equal(g.prints.cache.size,0);
  }
});

test('wall detail discards stale downloads after movement or context disposal',async()=>{
  for(const action of ['move','dispose']){
    const g=gallery();
    g.prints.update(g.v,false,100);
    if(action==='move')g.move();
    else g.prints.dispose();
    await g.finish();
    assert.deepEqual(g.requests,[0]);
    assert.deepEqual(g.textures,[]);
    assert.equal(g.prints.cache.size,0);
  }
});
