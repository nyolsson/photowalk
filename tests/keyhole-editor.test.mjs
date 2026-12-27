import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, realpathSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {Script} from 'node:vm';
import {editor, previewRenderer} from '../scripts/keyhole-editor.mjs';
import {preview} from '../scripts/preview.mjs';
import {read} from '../scripts/catalog.mjs';

const host = '127.0.0.1:4351';
async function request(handler, url, method='GET', body='', headers={}) {
  const req = Object.assign(Readable.from([Buffer.from(body)]), {
    method, url, headers:{host, origin:'http://'+host, 'content-type':'application/json', ...headers}
  });
  const res = {
    statusCode:200, headers:{},
    setHeader(name,value) { this.headers[name] = value; },
    writeHead(status,headers) { this.statusCode = status; Object.assign(this.headers,headers); },
    end(data) { this.body = data; }
  };
  await handler(req,res);
  return res;
}

test('only the local paint server exposes editing and the patched museum', async () => {
  const local = editor();
  const page = await request(local, '/');
  assert.equal(page.statusCode,200);
  assert.equal(page.headers['X-Frame-Options'],'DENY');
  assert.match(page.body,/index\.html#through/);
  assert.match(page.body,/'Heather':'#5e4c67'/);
  new Script(page.body.match(/<script>([^]*?)<\/script>/)[1]);
  assert.equal((await request(local, '/index.html', 'HEAD')).statusCode,200);
  assert.equal((await request(local, '/counts', 'POST')).statusCode,204);
  assert.equal((await request(local, '/scripts/keyhole-editor.mjs')).statusCode,404);
  assert.equal((await request(preview, '/editor', 'GET', '', {host:'127.0.0.1:4350'})).statusCode,404);
  const js = await request(local, '/gallery/museum.js?rev=123');
  assert.equal(js.statusCode,200);
  assert.match(js.body,/style\.x==1\. && style\.y==-2\.\) \? wallPaint : tint/);
  assert.match(js.body,/uniform3fv\(paintLocation,[^;]+;\s+invalidateView\(\)/);
  new Script(js.body);
  assert.doesNotMatch(read('gallery/museum.js'), /wallPaint|window\.keyhole/);
});

test('preview rejects missing or ambiguous renderer hooks and finishes', () => {
  const source = read('gallery/museum.js');
  for (const anchor of ['C=tint;', 'out vec3 P,N,C;', 'render.resume = invalidateView;']) {
    assert.throws(() => previewRenderer(source + anchor), /renderer/);
    assert.throws(() => previewRenderer(source.replace(anchor,'')), /renderer/);
  }
  assert.throws(() => previewRenderer(source.replace("walk:'#", "walk:'#000000',walk:'#")), /finish/);
});

test('preview uses the museum RGB scale and invalidates reflections on every change', () => {
  const previewJS = previewRenderer(read('gallery/museum.js'));
  const controller = previewJS.slice(previewJS.indexOf('render.resume = invalidateView;'), previewJS.indexOf('render.dispose ='));
  let invalidations = 0, tint;
  const state = {
    window:{}, render:{}, finishKit:{walk:'#613e58'}, program:{},
    gl:{
      getUniformLocation:(_, name) => name,
      useProgram() {},
      uniform3fv(name, channels) { assert.equal(name,'wallPaint'); tint = [...channels]; }
    },
    invalidateView() { invalidations++; }
  };
  new Script(controller).runInNewContext(state);
  assert.deepEqual(tint,[97/255,62/255,88/255]);
  state.window.keyhole.paint('#8033ff');
  assert.deepEqual(tint,[128/255,51/255,1]);
  assert.equal(invalidations,2);
  assert.equal(state.finishKit.walk,'#613e58');
});

function fixture(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'keyhole-test-')));
  t.after(() => rmSync(dir,{recursive:true}));
  const file = join(dir, 'museum.js');
  const source = "const finishKit = {stone:'#613e58', walk:'#613e58', metal:'#dcc399'};\n";
  writeFileSync(file,source);
  const post = (body,headers) => request(editor(file),'/paint','POST',body,headers);
  return {dir,file,source,post};
}
const change = JSON.stringify({saved:'#613e58',color:'#BB7755'});

test('local save changes only the wall hex and protects other edits and stale tabs', async t => {
  const {dir,file,source,post} = fixture(t);
  writeFileSync(file,source+'// another local edit\n');
  assert.equal((await post(change)).statusCode,204);
  const expected = source.replace("walk:'#613e58'", "walk:'#bb7755'")+'// another local edit\n';
  assert.equal(readFileSync(file,'utf8'),expected);
  assert.deepEqual(readdirSync(dir),['museum.js']);
  assert.equal((await post(change)).statusCode,409);
  assert.equal(readFileSync(file,'utf8'),expected);
});

test('save requires same host, same origin, JSON and precisely two hex colors', async t => {
  const {file,source,post} = fixture(t);
  assert.equal((await post(change,{host:'example.org'})).statusCode,400);
  assert.equal((await post(change,{origin:'http://127.0.0.1:4350'})).statusCode,403);
  assert.equal((await post(change,{origin:undefined})).statusCode,403);
  assert.equal((await post(change,{'content-type':'text/plain'})).statusCode,415);
  assert.equal((await post('x'.repeat(129))).statusCode,413);
  for (const body of ['null','{',change.replace('#BB7755',"#fff';oops"),change.replace('#BB7755','#345'),
    change.replace('}',',"file":"index.html"}')]) {
    assert.equal((await post(body)).statusCode,400);
  }
  assert.equal(readFileSync(file,'utf8'),source);
});
