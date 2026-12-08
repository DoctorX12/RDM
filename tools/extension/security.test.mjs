import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fakeIndexedDB } from './fake-idb.mjs';

const source = fs.readFileSync(new URL('../../extension/background.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const helpers = source.slice(source.indexOf('async function fetchLimited('), source.indexOf('// Why the browser couldn'));
const ctx = vm.createContext({ AbortController, setTimeout, clearTimeout, TextDecoder, Uint8Array, indexedDB: fakeIndexedDB() });
vm.runInContext(helpers, ctx);
let signal, cancelled, reads;
function stream(chunks, length = null) {
  cancelled = false; reads = 0;
  return { ok: true, status: 200, headers: { get: () => length }, body: { getReader: () => ({
    read: async () => { reads++; return chunks.length ? { value: chunks.shift(), done: false } : { done: true }; },
    cancel: async () => { cancelled = true; },
  }) } };
}
ctx.fetch = async (_, options) => { signal = options.signal; return stream([new Uint8Array(5), new Uint8Array(5), new Uint8Array(5)]); };
await assert.rejects(ctx.fetchLimited('https://test/', {}, 8), /too large/);
assert.equal(reads, 2); assert.ok(signal.aborted && cancelled);
ctx.fetch = async (_, options) => { signal = options.signal; return stream([new Uint8Array(9)], '9'); };
await assert.rejects(ctx.fetchLimited('https://test/', {}, 8), /too large/);
assert.equal(reads, 0); assert.ok(signal.aborted);
ctx.fetch = async (_, options) => { signal = options.signal; return stream([new TextEncoder().encode('hello')]); };
assert.equal((await ctx.fetchLimited('https://test/', {}, 5)).text, 'hello');
assert.ok(signal.aborted && cancelled);
assert.equal((await ctx.fetchLimited('https://test/', {}, 3, 100, true)).text, 'hel');
ctx.fetch = (_, options) => { signal = options.signal; return new Promise(() => {}); };
await assert.rejects(ctx.fetchLimited('https://test/', {}, 8, 10), /timeout/);
assert.ok(signal.aborted);
ctx.fetch = async (_, options) => {
  signal = options.signal; cancelled = false;
  return { ok: true, headers: { get: () => null }, body: { getReader: () => ({
    read: () => new Promise(() => {}), cancel: async () => { cancelled = true; },
  }) } };
};
await assert.rejects(ctx.fetchLimited('https://test/', {}, 8, 10), /timeout/);
assert.ok(signal.aborted && cancelled);
console.log('ok - bounded streaming, prefix reads, header and body timeouts abort requests');

// Exercise the actual vault with separate records; no extension storage API is available.
await vm.runInContext('remoteStorage.set({remote: {url:"https://server/", token:"secret"}, remotes:[]})', ctx);
assert.equal((await vm.runInContext('remoteStorage.get({remote:null})', ctx)).remote.token, 'secret');
assert.doesNotMatch(source, /ext\.storage\.local\.(?:get|set)\(\{\s*remotes?\b/);
await vm.runInContext('remoteStorage.set({remote:null})', ctx);
assert.equal((await vm.runInContext('remoteStorage.get({remote:null})', ctx)).remote, null);
console.log('ok - pairing credentials use the extension-origin vault, never storage.local');

const drop = source.slice(source.indexOf('async function drop(item)'), source.indexOf('// A download left to the browser'));
const calls = [];
let states = [];
ctx.ext = { downloads: {
  search: async () => states.shift(),
  cancel: async () => calls.push('cancel'),
  erase: async () => calls.push('erase'),
  removeFile: async () => { throw Error('completed files must never be deleted'); },
} };
ctx.firstUrl = x => x.url;
ctx.closeLeftTab = async () => calls.push('closeTab');
vm.runInContext(drop, ctx);
states = [[{state:'complete'}]];
await ctx.drop({id:1}); assert.deepEqual(calls, []);
states = [[{state:'in_progress'}], [{state:'complete'}]];
await ctx.drop({id:1}); assert.deepEqual(calls.splice(0), ['cancel']);
states = [[{state:'in_progress'}], []];
await ctx.drop({id:1}); assert.deepEqual(calls.splice(0), ['cancel']);
states = [[{state:'in_progress'}], [{state:'interrupted'}]];
await ctx.drop({id:1}); assert.deepEqual(calls.splice(0), ['cancel','erase','closeTab']);
console.log('ok - completed downloads and completion races retain files and history');

const manifest = JSON.parse(fs.readFileSync(new URL('../../extension/manifest.json', import.meta.url)));
const id = [...crypto.createHash('sha256').update(Buffer.from(manifest.key,'base64')).digest().subarray(0,16)]
  .map(b => String.fromCharCode(97+(b>>4),97+(b&15))).join('');
const rust = fs.readFileSync(new URL('../../crates/ipc/src/extension.rs', import.meta.url),'utf8');
assert.ok(rust.includes(`pub const UNPACKED_ID: &str = "${id}"`));
assert.notEqual(id, 'oogbclbbninliongijffeeggalppliok');
assert.ok(rust.includes('pub const STORE_ID: &str = "REZ_STORE_ID_PENDING"'));
assert.ok(source.includes('const HOST = "com.rezdownloadmanager.host"'));
const ff = JSON.parse(fs.readFileSync(new URL('../../extension/manifest.firefox.json', import.meta.url)));
assert.equal(ff.browser_specific_settings.gecko.id, 'integration@rezdownloadmanager.local');
console.log('ok - Rez manifest key, Chromium ID, Firefox ID and native host identity agree');
