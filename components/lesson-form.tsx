'use client';

import {useState,type FormEvent,type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {Button} from './ui/button';
import type {Lesson,Score,Settings,TeacherData} from '@/lib/lessons';

function Form({operation,serialize,children}:{operation:string; serialize:(form:FormData)=>object; children:ReactNode}){
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy) return;
    const payload=serialize(new FormData(event.currentTarget));
    setBusy(true);
    setMessage('');
    try {
      const response=await fetch('/api/lessons',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation,payload})
      });
      if(response.ok){setMessage('저장했습니다.');router.refresh();}
      else if([401,403].includes(response.status)) setMessage('선생님 링크로 다시 접속해 주세요.');
      else setMessage('저장하지 못했습니다. 입력값과 수업 날짜를 확인해 주세요.');
    } catch {setMessage('연결을 확인한 뒤 다시 저장해 주세요.');}
    finally {setBusy(false);}
  }
  return <form className="lesson-form" onSubmit={submit}>
    <fieldset disabled={busy}>{children}<Button type="submit">{busy?'저장 중…':'저장'}</Button></fieldset>
    <p role="status">{message}</p>
  </form>;
}
const read=(f:FormData,key:string)=>String(f.get(key)??'');
const num=(f:FormData,key:string)=>Number(read(f,key));

export function ScheduleSettings({settings}:{settings:Settings|null}){
  return <Form operation="settings" serialize={f=>({
    startDate:read(f,'startDate'),tuesdayStart:read(f,'tuesdayStart'),saturdayStart:read(f,'saturdayStart'),
    defaultMinutes:num(f,'defaultMinutes'),hourlyRate:num(f,'hourlyRate')
  })}>
    <div className="lesson-fields">
      <label>일정 적용 시작일<input name="startDate" type="date" required defaultValue={settings?.startDate}/></label>
      <label>화요일 시작<input name="tuesdayStart" type="time" required defaultValue={settings?.tuesdayStart??'20:00'}/></label>
      <label>토요일 시작<input name="saturdayStart" type="time" required defaultValue={settings?.saturdayStart??'11:00'}/></label>
      <label>기본 수업 시간 (분)<input name="defaultMinutes" type="number" min="1" max="1440" required defaultValue={settings?.defaultMinutes??120}/></label>
      <label>시급 (원)<input name="hourlyRate" type="number" min="1" max="2147483647" required defaultValue={settings?.hourlyRate??30000}/></label>
    </div>
  </Form>;
}

export function ScheduleForm({date,today,lesson,settings}:{date:string; today:string; lesson?:Lesson; settings:Settings|null}){
  const [status,setStatus]=useState(lesson?.status??'planned');
  const [planned,setPlanned]=useState(String(lesson?.plannedMinutes??settings?.defaultMinutes??120));
  const [actual,setActual]=useState<string|null>(lesson?.actualMinutes&&lesson.status==='completed'?String(lesson.actualMinutes):null);
  return <Form operation="schedule" serialize={f=>({
    date,kind:read(f,'kind'),status,startTime:read(f,'startTime'),plannedMinutes:num(f,'plannedMinutes'),
    actualMinutes:status==='completed'?num(f,'actualMinutes'):null
  })}>
    <div className="lesson-fields">
      <label>수업 구분<select name="kind" defaultValue={lesson?.kind??'makeup'}><option value="regular">정규 수업</option><option value="makeup">보강</option></select></label>
      <label>상태<select value={status} onChange={e=>setStatus(e.target.value as Lesson['status'])}>
        <option value="planned">예정</option><option value="completed" disabled={date>today||!settings}>완료</option><option value="cancelled">휴강</option>
      </select></label>
      <label>예정 시작<input name="startTime" type="time" required defaultValue={lesson?.startTime}/></label>
      <label>예정 시간 (분)<input name="plannedMinutes" type="number" min="1" max="1440" required value={planned} onChange={e=>setPlanned(e.target.value)}/></label>
      {status==='completed'&&<label>실제 수업 시간 (분)<input name="actualMinutes" type="number" min="1" max="1440" required value={actual??planned} onChange={e=>setActual(e.target.value)}/></label>}
    </div>
  </Form>;
}

export function NotesForm({lesson}:{lesson:Lesson}){
  return <Form operation="notes" serialize={f=>({
    date:lesson.date,grammar:read(f,'grammar'),reading:read(f,'reading'),comment:read(f,'comment')
  })}>
    <label>문법<textarea name="grammar" maxLength={4000} defaultValue={lesson.notes?.grammar}/></label>
    <label>독해<textarea name="reading" maxLength={4000} defaultValue={lesson.notes?.reading}/></label>
    <label>학부모 공개 코멘트 (선택)<textarea name="comment" maxLength={4000} defaultValue={lesson.notes?.comment}/></label>
  </Form>;
}

export function HomeworkForm({lesson,assignment}:{lesson:Lesson; assignment:TeacherData['assignment']}){
  return <Form operation="homework" serialize={f=>({
    date:lesson.date,content:read(f,'content'),assignmentDate:assignment?.date??null,
    percent:read(f,'percent')===''?null:num(f,'percent')
  })}>
    <label>다음 숙제<textarea name="content" maxLength={4000} defaultValue={lesson.homework??''}/></label>
    {assignment&&<>
      <p className="lesson-text">지난 숙제 ({assignment.date}) · {assignment.content}</p>
      <label>전체 수행률 (%)<input name="percent" type="number" min="0" max="100" step="0.01" defaultValue={lesson.review?.percent}/></label>
    </>}
  </Form>;
}

function ScoreForm({score}:{score?:Score}){
  return <Form operation="score" serialize={f=>({
    id:score?.id??null,date:read(f,'examDate'),year:num(f,'year'),grade:num(f,'grade'),
    semester:num(f,'semester'),examKind:read(f,'examKind'),score:num(f,'score')
  })}>
    <div className="lesson-fields">
      <label>실제 시험일<input name="examDate" type="date" required defaultValue={score?.exam_date}/></label>
      <label>학년도<input name="year" type="number" min="2000" max="2200" required defaultValue={score?.school_year??2027}/></label>
      <label>학년<select name="grade" defaultValue={score?.grade??2}><option value="1">고1</option><option value="2">고2</option><option value="3">고3</option></select></label>
      <label>학기<select name="semester" defaultValue={score?.semester??1}><option value="1">1학기</option><option value="2">2학기</option></select></label>
      <label>시험<select name="examKind" defaultValue={score?.exam_kind??'midterm'}><option value="midterm">중간고사</option><option value="final">기말고사</option></select></label>
      <label>영어 점수<input name="score" type="number" min="0" max="100" step="0.01" required defaultValue={score?.score}/></label>
    </div>
  </Form>;
}

export function ExamScores({scores}:{scores:Score[]}){
  return <section className="lesson-section">
    {scores.length===0&&<p className="muted">등록된 성적이 없습니다.</p>}
    {scores.map(score=><details key={score.id}><summary>{score.exam_date} · {score.school_year}학년도 고{score.grade} {score.semester}학기 {score.exam_kind==='midterm'?'중간고사':'기말고사'} · {score.score}점</summary>
      <ScoreForm key={JSON.stringify(score)} score={score}/>
    </details>)}
    <details open={scores.length===0}><summary>성적 추가</summary><ScoreForm/></details>
  </section>;
}
