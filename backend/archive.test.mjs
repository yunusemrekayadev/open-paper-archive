import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { PutObjectCommand,GetObjectCommand } from '@aws-sdk/client-s3';
import test from 'node:test';
import { document,detail,objects,queryInput,rebuild,request,search } from './archive.mjs';
import { api } from './server.mjs';

test('validates filters and source metadata',()=>{
  assert.deepEqual(queryInput(new URLSearchParams({q:' veri ',language:'tr',year:'2016',topic:'data',page:'2'})),
    {term:'veri',language:'tr',topic:'data',year:2016,page:2});
  for(const raw of ['page=0','page=51','topic=unknown','language=fr','year=99','q=a%09b']) {
    assert.throws(()=>queryInput(new URLSearchParams(raw)),{status:400});
  }
  assert.throws(()=>document({id:'../x',doi:'example'}),{status:400});
});

test('rejects unauthorized queries before reading OpenSearch',async(t)=>{
  const key='a'.repeat(64);
  const server=api(key,{search:async(input)=>({q:input.term}),detail:async(id)=>({id})});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise((resolve)=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  assert.equal((await fetch(base+'/v1/papers')).status,401);
  const headers={authorization:'Bearer '+key};
  assert.equal((await fetch(base+'/v1/papers?page=51',{headers})).status,400);
  assert.deepEqual(await (await fetch(base+'/v1/papers?q=study',{headers})).json(),{q:'study'});
  assert.deepEqual(await (await fetch(base+'/v1/papers/sample',{headers})).json(),{paper:{id:'sample'}});
});

test('builds from S3, analyzes both languages, and keeps the prior alias on a bad source',
  {skip:process.env.PAPERS_LIVE_TEST!=='1',timeout:65000},async(t)=>{
    const archive=objects();
    const suffix=randomBytes(5).toString('hex');
    const env={...process.env,PAPERS_ALIAS:'papers-test-'+suffix};
    t.after(async()=>{
      try { await request('/'+env.PAPERS_ALIAS+'-v*',{method:'DELETE',env}); }
      catch(error) { if(error.status!==404) throw error; }
      finally { archive.client.destroy(); }
    });
    const first=await rebuild(archive,env);
    const second=await rebuild(archive,env);
    assert.notEqual(first.index,second.index);
    const state=await request('/_alias/'+env.PAPERS_ALIAS,{env});
    assert.deepEqual(Object.keys(state),[second.index]);
    const before=await search(queryInput(new URLSearchParams({q:'verilerinin',language:'tr',topic:'data',year:'2016'})),env);
    assert.deepEqual(before.items.map((record)=>record.id),['fair-principles']);
    const en=await search(queryInput(new URLSearchParams({q:'reproducible',language:'en'})),env);
    assert.ok(en.items.some((item)=>item.id==='reproducible-research'));
    assert.equal((await detail('fair-principles',env)).year,2016);
    const page=await search(queryInput(new URLSearchParams({page:'2'})),env);
    assert.equal(page.total,6);
    assert.equal(page.items.length,2);
    const source=await archive.client.send(new GetObjectCommand({Bucket:archive.bucket,Key:'manifest.json'}));
    const previous=await source.Body.transformToString();
    try {
      await archive.client.send(new PutObjectCommand({Bucket:archive.bucket,Key:'manifest.json',
        Body:JSON.stringify({schema:1,records:['records/missing-source.json']})}));
      await assert.rejects(()=>rebuild(archive,env));
      assert.deepEqual(Object.keys(await request('/_alias/'+env.PAPERS_ALIAS,{env})),[second.index]);
      assert.equal((await search(queryInput(new URLSearchParams()),env)).total,6);
    } finally {
      await archive.client.send(new PutObjectCommand({Bucket:archive.bucket,Key:'manifest.json',Body:previous}));
    }
  });
