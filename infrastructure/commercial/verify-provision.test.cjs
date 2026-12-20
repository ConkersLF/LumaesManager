'use strict';
// Run only with disposable tmpfs, network none and no commercial mounts.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {random} = require('./common.cjs');
const {metadata,binding} = require('./verify-provision.cjs');
process.on('uncaughtException',err=>{console.error('FAILED',err.code||err.name,err.stack.match(/test\.cjs:\d+/g));process.exit(1)});
const root = '/keys';
assert.equal(process.env.SYNTHETIC_POSIX,'1');
for(const path of [root,'/prior','/tmp']){
  assert.equal(fs.statfsSync(path).type,0x01021994);
  assert.equal(fs.readdirSync(path).length,0);
}
for(const name of ['pg','redis','admin','web','api','proxy','receiver','tunnel'])fs.mkdirSync(root+'/'+name);
const input=JSON.stringify({owner:random(),seller:'9007199254740993123',deferClient:true});
const provision=()=>spawnSync(process.execPath,[__dirname+'/provision.cjs'],{input});
assert.equal(provision().status,0);
const read=()=>metadata(root,'closed');
const before=read();
const target=root+'/web/owner_digest';
const pass=label=>console.log('PASS '+label);
assert(JSON.stringify(read())===JSON.stringify(before));pass('repeat');
assert.notEqual(provision().status,0);assert(JSON.stringify(read())===JSON.stringify(before));pass('no replacement');
for(const [label,change,undo] of [
 ['mode',()=>fs.chmodSync(target,0o440),()=>fs.chmodSync(target,0o400)],
 ['uid',()=>fs.chownSync(target,2000,1000),()=>fs.chownSync(target,1000,1000)],
 ['gid',()=>fs.chownSync(target,1000,2000),()=>fs.chownSync(target,1000,1000)],
 ['missing',()=>fs.renameSync(target,'/keys/away'),()=>fs.renameSync('/keys/away',target)],
 ['extra',()=>fs.writeFileSync(target+'.extra','x'),()=>fs.renameSync(target+'.extra','/keys/extra')],
 ['link',()=>{fs.renameSync(target,'/keys/orig');fs.symlinkSync('/keys/orig',target)},()=>{fs.renameSync(target,'/keys/link');fs.renameSync('/keys/orig',target)}],
 ['empty',()=>{fs.renameSync(target,'/keys/nonempty');fs.writeFileSync(target,'',{mode:0o400});fs.chownSync(target,1000,1000)},()=>{fs.renameSync(target,'/keys/blank');fs.renameSync('/keys/nonempty',target)}],
]){
 change();assert.throws(read);undo();pass(label);
}
assert(JSON.stringify(read())===JSON.stringify(before));pass('identity and keys unchanged');
const config=root+'/admin/config';
fs.writeFileSync(config,JSON.stringify({...JSON.parse(before['admin/config']),marker:'wrong'}));
const corrupt=read();
fs.writeFileSync(config,before['admin/config']);
const after=read();
process.setgroups([]);process.setgid(1000);process.setuid(1000);
const clean=binding(root,after,'closed');
assert(clean.client_deferred);pass('deferred');
assert.throws(()=>binding(root,{...after,'pg/pass':'wrong'},'closed'));pass('different db credential');
// Test actual altered config via an isolated owner-readable copy.
const dir=fs.mkdtempSync('/tmp/posix-');
fs.cpSync(root+'/admin',dir+'/admin',{recursive:true});
for(const d of ['web','api','receiver','proxy'])fs.cpSync(root+'/'+d,dir+'/'+d,{recursive:true});
fs.chmodSync(dir+'/admin/config',0o600);
fs.writeFileSync(dir+'/admin/config',corrupt['admin/config']);
fs.chmodSync(dir+'/admin/config',0o400);
assert.throws(()=>binding(dir,corrupt,'closed'));pass('marker');

