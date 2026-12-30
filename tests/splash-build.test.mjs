import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import test from 'node:test';
import { splashAction } from '../.github/cloudflare/splash.mjs';

const site = resolve(import.meta.dirname, '..');
const stage = resolve(site, '.github/cloudflare/public');
const photo = Buffer.from('red');
const preview = Buffer.from('sky');
const pair = ['red', 'sky'].map(value => createHash('sha1').update('blob 3\0' + value).digest('hex'));

test('only an unchanged print and preview can skip encoding in the release', () => {
  assert.equal(splashAction(stage, photo, preview, pair), 'keep');
  assert.equal(splashAction(stage, Buffer.from('tan'), preview, pair), 'refresh');
  assert.equal(splashAction(stage, photo, Buffer.from('sea'), pair), 'refresh');
  assert.equal(splashAction(stage, photo, preview, undefined), 'refresh');
  assert.equal(splashAction(stage, photo, null, pair), 'create');
});

test('local generation fills gaps without replacing checked-in exports', () => {
  assert.equal(splashAction(site, Buffer.from('tan'), preview, pair), 'keep');
  assert.equal(splashAction(site, photo, null, undefined), 'create');
});
