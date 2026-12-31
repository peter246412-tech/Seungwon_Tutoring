import Link from 'next/link';
import {requireRole,sessionHash} from '@/lib/access';
import {currentDate,validDate} from '@/lib/lessons';
import {rpc} from '@/lib/rpc.mjs';
import {Shell} from '@/components/shell';
import {duration,lessonLabel} from '@/lib/lesson-display';

type FeeLesson = {date:string;kind:'regular'|'makeup';status:'planned'|'completed'|'cancelled';actualMinutes:number|null};
type Fee = {periodStart:string;periodEnd:string;settlementDate:string;totalMinutes:number;lessonCount:number;
  regularMinutes:number;totalWon:number;pendingCount:number;lessons:FeeLesson[];exception:FeeLesson|null};

export default async function Fees({searchParams}:{searchParams:Promise<{month?:string}>}){
  const role=await requireRole(['teacher','parent']);
  const requested=(await searchParams).month;
  const month=typeof requested==='string'&&validDate(requested+'-01')?requested:currentDate().slice(0,7);
  const adjacent=(delta:number)=>{
    const date=new Date(month+'-01T00:00:00Z');
    date.setUTCMonth(date.getUTCMonth()+delta);
    return date.toISOString().slice(0,7);
  };
  const data:Fee|null=await rpc('tutor_fee_overview',{session_hash:await sessionHash(),month_start:month+'-01'}).catch(()=>null);
  return <Shell role={role} page="fees">
    <h1>과외비 현황</h1>
    <section className="lesson-section">
      <div className="calendar-heading">
        {validDate(adjacent(-1)+'-01')?<Link href={'?month='+adjacent(-1)} aria-label="이전 정산월">‹</Link>:<span/>}
        <h2>{Number(month.slice(0,4))}년 {Number(month.slice(5))}월 정산</h2>
        {validDate(adjacent(1)+'-01')?<Link href={'?month='+adjacent(1)} aria-label="다음 정산월">›</Link>:<span/>}
      </div>
      {data ? <>
        <p className="muted">{data.periodStart} ~ {data.periodEnd} · 정산일 {data.settlementDate}</p>
        <dl className="fee-totals">
          <div><dt>총 수업 시간</dt><dd>{duration(data.totalMinutes)}</dd></div>
          <div><dt>실제 수업 횟수</dt><dd>{data.lessonCount}회</dd></div>
          <div><dt>정규 수업 환산</dt><dd>{(data.totalMinutes/data.regularMinutes).toLocaleString('ko-KR',{maximumFractionDigits:3})}회</dd></div>
          <div><dt>총 과외비</dt><dd>{data.totalWon.toLocaleString('ko-KR')}원</dd></div>
        </dl>
      </> : <p role="status">정산 정보를 불러오지 못했습니다.</p>}
    </section>
    {data&&<>
      {data.exception&&<section className="lesson-section fee-exception">
        <h2>23일 수업 확인 필요</h2>
        <p>{data.exception.date} · {lessonLabel(data.exception)}{data.exception.actualMinutes!=null&&
          data.exception.status==='completed'&&' · 실제 '+duration(data.exception.actualMinutes)}</p>
      </section>}
      <section className="lesson-section">
        <h2>기간 내 수업</h2>
        {data.pendingCount>0&&<p className="muted">완료 여부를 확인할 지난 예정 수업 {data.pendingCount}건</p>}
        {data.lessons.length?<ul className="fee-lessons">{data.lessons.map(lesson=>
          <li key={lesson.date}><time dateTime={lesson.date}>{lesson.date}</time><span>{lessonLabel(lesson)}</span>
            {lesson.status==='completed'&&lesson.actualMinutes!=null&&<strong>{duration(lesson.actualMinutes)}</strong>}
          </li>)}</ul>:<p>등록된 수업이 없습니다.</p>}
      </section>
    </>}
  </Shell>;
}
