import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {hash,secret} from '../lib/rpc.mjs';
const db=new PGlite();
const origin='http://127.0.0.1:47829';
const functions={
  tutor_session:['session_hash'],tutor_enter:['link_hash','session_hash'],tutor_change:['target','new_hash','teacher_session'],
  tutor_calendar:['session_hash','month_start'],tutor_teacher_data:['session_hash','selected_date'],
  tutor_lesson_write:['session_hash','operation','payload'],tutor_fee_overview:['session_hash','month_start']
};
const gateway=http.createServer(async(req,res)=>{
  const name=req.url.split('/').pop();
  try {
    assert.ok(Object.hasOwn(functions,name));
    let body='';
    for await(const part of req) body+=part;
    const args=JSON.parse(body);
    const params=functions[name].map(key=>args[key]);
    const placeholders=params.map((_,i)=>'$'+(i+1)).join(',');
    const result=await db.query('select public.'+name+'('+placeholders+') as value',params);
    res.end(JSON.stringify(result.rows[0].value));
  } catch {res.writeHead(500).end()}
});
let app;
try{
  await db.exec('create role anon;create role authenticated;create role service_role;');
  await db.exec(await readFile(new URL('../supabase/migrations/202612240001_access.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/202612290001_lesson_operations.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/202612310001_fee_overview.sql',import.meta.url),'utf8'));
  const teacherToken=secret();
  await db.query('select public.tutor_recover($1)',[hash(teacherToken)]);
  gateway.listen(0,'127.0.0.1');
  await once(gateway,'listening');
  app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','47829'],{stdio:'ignore',env:{...process.env,NODE_ENV:'production',APP_ORIGIN:origin,SUPABASE_URL:'http://127.0.0.1:'+gateway.address().port,SUPABASE_SERVICE_ROLE_KEY:'test-only'}});
  for(let i=0;i<80;i++){
    if(app.exitCode!==null) throw Error('Test server exited');
    try{await fetch(origin);break}catch{await new Promise(resolve=>setTimeout(resolve,100))}
  }
  const get=(path,cookie='')=>fetch(origin+path,{headers:{cookie},redirect:'manual'});
  const post=(path,data,cookie='')=>fetch(origin+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(data)});
  async function enter(token){
    const result=await post('/api/enter',{token});
    assert.equal(result.status,204);
    const cookie=result.headers.get('set-cookie');
    for(const flag of ['HttpOnly','Secure','SameSite=strict']) assert.ok(cookie.toLowerCase().includes(flag.toLowerCase()));
    return cookie.split(';')[0];
  }
  assert.equal((await get('/settings')).status,307);
  assert.equal((await fetch(origin+'/api/local-entry',{
    method:'POST',headers:{origin},body:new URLSearchParams({role:'teacher'})
  })).status,404);
  assert.equal((await get('/?role=teacher')).status,200);
  const teacher=await enter(teacherToken);
  assert.equal((await get('/settings',teacher)).status,200);
  assert.equal((await get('/lesson/scores',teacher)).status,200);
  assert.equal((await get('/parent/fees',teacher)).status,200);
  assert.equal((await get('/?role=teacher',teacher)).headers.get('location'),'/lesson');
  const write=(operation,payload,cookie=teacher)=>post('/api/lessons',{operation,payload},cookie);
  assert.equal((await write('settings',{
    startDate:'2020-02-01',tuesdayStart:'19:00',saturdayStart:'10:30',defaultMinutes:90,hourlyRate:42000
  })).status,204);
  assert.equal((await get('/lesson?date=2020-02-04',teacher)).status,200);
  assert.equal((await write('notes',{date:'2020-02-04',grammar:'가상공개문법',reading:'',comment:''})).status,204);
  assert.equal((await write('homework',{date:'2020-02-04',content:'가상학생숙제',percent:null})).status,204);
  if (process.env.PLAYWRIGHT_MODULE) {
    const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
    const browser=await chromium.launch({channel:'chrome',headless:true});
    try {
      const context=await browser.newContext({viewport:{width:390,height:844}});
      const page=await context.newPage();
      const [entry]=await Promise.all([
        page.waitForResponse(r=>r.url()===origin+'/api/enter',{timeout:8000}),
        page.goto(origin+'/access#'+teacherToken)
      ]);
      assert.equal(entry.status(),204);
      await page.waitForURL(origin+'/',{timeout:8000});
      await page.goto(origin+'/lesson?date=2020-02-04');
      await page.getByText('일정 편집',{exact:true}).click();
      await page.getByLabel('상태').selectOption('completed');
      assert.equal(await page.getByLabel('실제 수업 시간 (분)',{exact:true}).inputValue(),'90');
      await page.getByLabel('실제 수업 시간 (분)',{exact:true}).fill('75');
      const [saved]=await Promise.all([
        page.waitForResponse(r=>r.url()===origin+'/api/lessons'),
        page.getByRole('button',{name:'저장',exact:true}).click()
      ]);
      assert.equal(saved.status(),204);
      await page.getByText('수업 완료 · 19:00~20:30 · 실제 1시간 15분',{exact:true}).waitFor();
      await page.goto(origin+'/parent/fees?month=2020-02');
      await page.getByText('52,500원',{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      console.log('Chrome completion defaults, saved actual minutes and fee rendering passed');
    } finally {
      await browser.close();
    }
  }
  for(const [target,allowed,forbidden] of [['student','/lesson','/parent'],['parent','/parent','/lesson']]){
    const issue=await post('/api/links',{target,action:'issue'},teacher);
    const token=new URL((await issue.json()).link).hash.slice(1);
    const cookie=await enter(token);
    assert.equal((await get(allowed,cookie)).status,200);
    assert.equal((await get('/?role='+target,cookie)).headers.get('location'),allowed);
    assert.equal((await get('/?role=teacher',cookie)).status,200);
    assert.equal((await get(forbidden,cookie)).status,307);
    assert.equal((await get('/lesson/scores',cookie)).status,307);
    const fees=await get('/parent/fees?month=2020-02',cookie);
    assert.equal(fees.status,target==='parent'?200:307);
    if(target==='parent') assert.ok((await fees.text()).includes('총 과외비'));
    const page=await (await get(allowed+'?date=2020-02-04',cookie)).text();
    assert.equal(page.includes('가상공개문법'),target==='parent');
    assert.equal(page.includes('가상학생숙제'),target==='student');
    assert.equal(page.includes('42000'),false);
    assert.equal((await write('notes',{date:'2020-02-04',grammar:'가상 변경',reading:'',comment:''},cookie)).status,403);
    assert.equal((await post('/api/links',{target,action:'issue'},cookie)).status,403);
    assert.equal((await post('/api/links',{target,action:'revoke'},teacher)).status,200);
    assert.equal((await get(allowed,cookie)).status,307);
    assert.equal((await post('/api/enter',{token})).status,401);
  }
  const rotate = () => post('/api/links',{target:'teacher',action:'issue'},teacher);
  const renewed = await rotate();
  assert.equal(renewed.status,200);
  const replacement = new URL((await renewed.json()).link).hash.slice(1);
  assert.equal((await rotate()).status,401);
  assert.equal((await get('/settings',teacher)).status,307);
  assert.equal((await get('/settings',await enter(replacement))).status,200);
  console.log('HTTP role and revocation checks passed');
}finally{
  if(app && app.exitCode===null){const stopped=once(app,'exit');app.kill();await stopped}
  gateway.closeAllConnections();gateway.close();await db.close();
}
