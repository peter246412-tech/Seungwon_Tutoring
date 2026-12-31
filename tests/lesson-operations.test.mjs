import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {hash,secret} from '../lib/rpc.mjs';

test('calendar, actual lessons, homework, exam records and role boundaries',async()=>{
  const db=new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role;');
    for(const migration of ['202612240001_access.sql','202612290001_lesson_operations.sql','202612310001_fee_overview.sql']){
      await db.exec(await readFile(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8'));
    }
    const call=async(name,...args)=>(await db.query(
      'select public.tutor_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args
    )).rows[0].result;
    await db.exec('set role anon');
    await assert.rejects(call('calendar',null,'2020-02-01'),{code:'42501'});
    await db.exec('reset role; set role service_role');
    const teacher=hash(secret());
    const teacherLink=hash(secret());
    await call('recover',teacherLink);
    await call('enter',teacherLink,teacher);
    const student=hash(secret()),parent=hash(secret());
    for(const [role,session] of [['student',student],['parent',parent]]){
      const token=hash(secret());
      await call('change',role,token,teacher);
      await call('enter',token,session);
    }
    const write=(operation,payload,session=teacher)=>call('lesson_write',session,operation,JSON.stringify(payload));
    const calendar=(session=teacher,month='2020-02-01')=>call('calendar',session,month);
    assert.equal(await calendar(null),null);
    assert.deepEqual(await calendar(),[]);
    assert.equal(await call('teacher_data',parent,'2020-02-04'),null);
    const settings={startDate:'2020-02-04',tuesdayStart:'19:00',saturdayStart:'10:30',defaultMinutes:90,hourlyRate:42000};
    assert.equal(await write('settings',settings,student),false);
    await write('settings',settings);
    const initial=await calendar();
    assert.equal(initial.length,8);
    assert.equal(initial[0].date,'2020-02-04');
    assert.equal(initial[0].startTime,'19:00');
    assert.equal(initial[1].startTime,'10:30');
    assert.ok(initial.every(l=>l.status==='planned'&&l.actualMinutes===null));
    assert.equal(initial.at(-1).date,'2020-02-29');
    assert.deepEqual(await calendar(),initial);
    const planned={kind:'regular',startTime:'19:00',plannedMinutes:90};
    assert.equal(await write('notes',{date:'2020-02-04',grammar:'x',reading:'',comment:''},parent),false);
    await assert.rejects(write('schedule',{...planned,date:'2020-02-04',status:'completed',actualMinutes:null}));
    await write('schedule',{...planned,date:'2020-02-04',status:'cancelled'});
    await write('schedule',{...planned,kind:'makeup',date:'2020-02-05',status:'completed',actualMinutes:155});
    await write('notes',{date:'2020-02-05',grammar:'가상 문법',reading:'가상 독해',comment:'가상 코멘트'});
    await write('homework',{date:'2020-02-05',content:'가상 숙제',percent:null});
    const homework={date:'2020-02-08',content:'',assignmentDate:'2020-02-05'};
    for(const percent of [0,87.5,100]){
      await write('homework',{...homework,percent});
      assert.equal((await calendar(parent)).find(l=>l.date===homework.date).review.percent,percent);
    }
    await assert.rejects(write('homework',{...homework,percent:100.01}),{code:'22023'});
    await write('homework',{...homework,percent:null});
    const parentRows=await calendar(parent);
    assert.equal(parentRows.find(l=>l.date===homework.date).review,null);
    assert.equal(parentRows[0].actualMinutes,0);
    const makeup=parentRows.find(l=>l.kind==='makeup');
    assert.equal(makeup.actualMinutes,155);
    assert.equal(makeup.notes.comment,'가상 코멘트');
    assert.equal(makeup.homework,null);
    assert.equal('hourlyRate' in makeup,false);
    const studentMakeup=(await calendar(student)).find(l=>l.kind==='makeup');
    assert.equal(studentMakeup.homework,'가상 숙제');
    assert.equal(studentMakeup.notes,null);
    await write('settings',{...settings,startDate:'2021-01-01',hourlyRate:45000});
    assert.deepEqual(await calendar(parent),parentRows);
    const exam={date:'2027-04-23',id:null,year:2027,grade:2,semester:1,examKind:'midterm',score:94.75};
    await write('score',exam);
    await assert.rejects(write('score',exam),{code:'23505'});
    const data=await call('teacher_data',teacher,'2020-02-08');
    assert.equal(data.assignment.date,'2020-02-05');
    assert.equal(data.scores[0].score,94.75);
    await write('score',{...exam,id:data.scores[0].id,score:96});
    assert.equal((await call('teacher_data',teacher,'2020-02-08')).scores[0].score,96);

    await write('schedule',{...planned,date:'2020-12-24',status:'completed',actualMinutes:120});
    await write('schedule',{...planned,date:'2021-01-22',kind:'makeup',status:'completed',actualMinutes:155});
    await write('schedule',{...planned,date:'2021-01-23',status:'completed',actualMinutes:60});
    await write('schedule',{...planned,date:'2021-01-24',status:'planned'});
    await write('schedule',{...planned,date:'2021-01-21',status:'cancelled'});
    const fees=await call('fee_overview',parent,'2021-01-01');
    assert.equal(fees.periodStart,'2020-12-24');
    assert.equal(fees.periodEnd,'2021-01-22');
    assert.equal(fees.settlementDate,'2021-01-23');
    assert.equal(fees.lessonCount,2);
    assert.equal(fees.totalMinutes,275);
    assert.equal(fees.totalWon,206250);
    assert.equal(fees.regularMinutes,90);
    assert.equal(fees.exception.date,'2021-01-23');
    assert.equal(fees.exception.actualMinutes,60);
    assert.equal(fees.lessons.some(lesson=>lesson.date==='2021-01-23'),false);
    assert.equal((await call('fee_overview',parent,'2021-02-01')).lessonCount,0);
    assert.equal(await call('fee_overview',student,'2021-01-01'),null);
    assert.equal(await call('fee_overview',null,'2021-01-01'),null);
    await call('change','student',null,teacher);
    assert.equal(await calendar(student),null);
  } finally { await db.close(); }
});
