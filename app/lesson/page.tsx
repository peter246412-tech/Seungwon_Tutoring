import {requireRole} from '@/lib/access';
import {Shell} from '@/components/shell';
import {LessonCalendar} from '@/components/lesson-calendar';
export default async function Lesson({searchParams}:{searchParams:Promise<{date?:string}>}){
  const role=await requireRole(['teacher','student']);
  return <Shell role={role} page="lesson"><h1>수업</h1><LessonCalendar view={role==='teacher'?'teacher':'student'} dateParam={(await searchParams).date}/></Shell>;
}
