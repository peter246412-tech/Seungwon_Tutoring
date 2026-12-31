import Link from 'next/link';
import {currentDate,readLessons,readTeacher,validDate,type Lesson,type TeacherData} from '@/lib/lessons';
import {HomeworkForm,NotesForm,ScheduleForm} from './lesson-form';
import {duration,lessonLabel as label} from '@/lib/lesson-display';

const weekdays=['일','월','화','수','목','금','토'];
function timeRange(start:string,minutes:number){
  const [hours,mins]=start.split(':').map(Number);
  const end=hours*60+mins+minutes;
  const clock=[Math.floor(end/60)%24,end%60].map(n=>String(n).padStart(2,'0')).join(':');
  return `${start}~${end>=1440?'다음 날 ':''}${clock}`;
}

export async function LessonCalendar({view,dateParam,section='lesson'}:{view:'teacher'|'student'|'parent';dateParam?:string;section?:'lesson'|'notes'|'homework'}){
  const today=currentDate();
  const selected=typeof dateParam==='string'&&validDate(dateParam)?dateParam:today;
  const month=selected.slice(0,7);
  const first=new Date(month+'-01T00:00:00Z');
  const offset=first.getUTCDay();
  const days=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  const adjacent=(delta:number)=>new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+delta,1)).toISOString().slice(0,10);
  const path=view==='parent'?'/parent':'/lesson';
  const href=(date:string)=>path+'?date='+date+(section==='lesson'?'':'&section='+section);
  let lessons:Lesson[];
  let teacher:TeacherData|null;
  try {
    [lessons,teacher]=await Promise.all([readLessons(month),view==='teacher'?readTeacher(selected):null]);
  } catch {
    return <p role="status">수업 데이터를 불러오지 못했습니다. 잠시 후 다시 열어 주세요.</p>;
  }
  const byDate=new Map(lessons.map(lesson=>[lesson.date,lesson]));
  const chosen=byDate.get(selected);
  const recentHomework=[...lessons].reverse().find(lesson=>lesson.date<=selected&&lesson.homework);
  return <>
    {view==='teacher'&&!teacher?.settings&&<p className="lesson-text"><Link href="/settings">설정에서 정규 수업 일정을 등록하세요.</Link></p>}
    <div className="calendar-layout">
    <section className="lesson-section" aria-label="수업 달력">
      <div className="calendar-heading">
        {validDate(adjacent(-1))?<Link href={href(adjacent(-1))} aria-label="이전 달">‹</Link>:<span/>}
        <h2>{first.getUTCFullYear()}년 {first.getUTCMonth()+1}월</h2>
        {validDate(adjacent(1))?<Link href={href(adjacent(1))} aria-label="다음 달">›</Link>:<span/>}
      </div>
      <div className="lesson-calendar">
        {weekdays.map(day=><span key={day} className="weekday">{day}</span>)}
        {Array.from({length:offset},(_,i)=><span key={'blank'+i}/>)}
        {Array.from({length:days},(_,i)=>{
          const date=month+'-'+String(i+1).padStart(2,'0');
          const lesson=byDate.get(date);
          return <Link href={href(date)} key={date} prefetch={false} aria-current={date===selected?'date':undefined}
            aria-label={lesson?date+' '+label(lesson):date} className="calendar-day">
            <span>{i+1}</span>
            {lesson&&<span className="calendar-status" data-status={lesson.status} data-kind={lesson.kind}>{label(lesson)}</span>}
            {lesson&&lesson.status!=='cancelled'&&<time className="calendar-time">{lesson.startTime}</time>}
          </Link>;
        })}
      </div>
    </section>
    <div className="calendar-detail">
    <section className="lesson-section" aria-label="선택일 수업">
      <h2>{selected}</h2>
      {chosen ? <p>{label(chosen)} · {timeRange(chosen.startTime,chosen.plannedMinutes)}
        {chosen.status==='completed'&&` · 실제 ${duration(chosen.actualMinutes!)}`}</p> : <p>일정 없음</p>}
      {view==='teacher'&&section==='lesson'&&<details open={!chosen}><summary>{chosen?'일정 편집':'수업 등록'}</summary>
        <ScheduleForm key={JSON.stringify(chosen??selected)} date={selected} today={today} lesson={chosen} settings={teacher?.settings??null}/>
      </details>}
    </section>
    {view==='teacher'&&section==='lesson'&&chosen&&<nav className="context-links" aria-label="선택일 기록">
      <Link href={path+'?date='+selected+'&section=notes'}>학습 기록</Link>
      <Link href={path+'?date='+selected+'&section=homework'}>숙제</Link>
    </nav>}
    {view==='teacher'&&section!=='lesson'&&(!chosen
      ? <p><Link href={path+'?date='+selected}>먼저 이 날짜의 수업을 등록하세요.</Link></p>
      : <section className="lesson-section">
        {section==='notes'?<NotesForm key={selected} lesson={chosen}/>:<HomeworkForm key={selected} lesson={chosen} assignment={teacher?.assignment??null}/>}
      </section>)}
    {view==='student'&&<section className="lesson-section">
      <h2>숙제</h2>
      {chosen?.homework?<p className="lesson-text">{chosen.homework}</p>:recentHomework?
        <><p className="muted">{recentHomework.date}</p><p className="lesson-text">{recentHomework.homework}</p></>
        :<p>등록된 숙제가 없습니다.</p>}
    </section>}
    {view==='parent'&&<section className="lesson-section">
      <h2>학습 기록</h2>
      {chosen?.notes?.grammar&&<p className="lesson-text"><strong>문법</strong> · {chosen.notes.grammar}</p>}
      {chosen?.notes?.reading&&<p className="lesson-text"><strong>독해</strong> · {chosen.notes.reading}</p>}
      {chosen?.notes?.comment&&<p className="lesson-text"><strong>선생님 코멘트</strong> · {chosen.notes.comment}</p>}
      {chosen?.review&&<p>숙제 수행률 {chosen.review.percent}%</p>}
      {!chosen?.notes?.grammar&&!chosen?.notes?.reading&&!chosen?.notes?.comment&&!chosen?.review&&<p>저장된 학습 기록이 없습니다.</p>}
    </section>}
    </div>
    </div>
  </>;
}
