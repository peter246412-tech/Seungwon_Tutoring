import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {hash,secret} from '../lib/rpc.mjs';

test('link lifecycle and isolated roles',async()=>{
  const db=new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role;');
    await db.exec(await readFile(new URL('../supabase/migrations/202612240001_access.sql',import.meta.url),'utf8'));
    const call=async(name,...args)=>(await db.query('select public.tutor_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result;
    for(const role of ['anon','authenticated']){
      await db.exec('set role '+role);
      await assert.rejects(call('recover',hash(secret())),{code:'42501'});
      await assert.rejects(db.query('select * from tutoring_private.links'),{code:'42501'});
      await db.exec('reset role');
    }
    await db.exec('set role service_role');
    const teacher=hash(secret()), ts=hash(secret()), student=hash(secret()), parent=hash(secret());
    await call('recover',teacher);
    assert.equal(await call('enter',teacher,ts),'teacher');
    assert.equal(await call('change','student',student,ts),true);
    assert.equal(await call('change','parent',parent,ts),true);
    const s1=hash(secret()),s2=hash(secret()),p=hash(secret());
    assert.equal(await call('enter',student,s1),'student');
    assert.equal(await call('enter',student,s2),'student');
    assert.equal(await call('enter',parent,p),'parent');
    for(const session of [s1,p,null]) assert.equal(await call('change','teacher',hash(secret()),session),false);
    const renewed=hash(secret());
    assert.equal(await call('change','student',renewed,ts),true);
    for(const session of [s1,s2]) assert.equal(await call('session',session),null);
    assert.equal(await call('enter',student,hash(secret())),null);
    assert.equal(await call('enter',renewed,s1),'student');
    assert.equal(await call('change','student',null,ts),true);
    assert.equal(await call('session',s1),null);
    assert.equal(await call('enter',renewed,s2),null);
    assert.equal(await call('session',p),'parent');
    await call('recover',hash(secret()));
    assert.equal(await call('session',ts),null);
    assert.equal(await call('enter',teacher,hash(secret())),null);
  } finally {await db.close()}
});
