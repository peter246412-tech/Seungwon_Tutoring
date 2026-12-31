import {requireRole} from '@/lib/access';
import {Shell} from '@/components/shell';
import {LessonCalendar} from '@/components/lesson-calendar';
import {validDate} from '@/lib/lessons';
export default async function Lesson({searchParams}:{searchParams:Promise<{date?:string;section?:string}>}){
  const role=await requireRole(['teacher','student']);
  const {date,section:requested}=await searchParams;
  const section=requested==='homework'?'homework':requested==='notes'&&role==='teacher'?'notes':'lesson';
  const title={lesson:'수업 달력',notes:'학습 기록',homework:'숙제'}[section];
  const selected=typeof date==='string'&&validDate(date)?date:undefined;
  return <Shell role={role} page={section} date={selected}><h1>{title}</h1><LessonCalendar view={role} dateParam={selected} section={section}/></Shell>;
}
