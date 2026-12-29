import {requireRole} from '@/lib/access';
import {Shell} from '@/components/shell';
import {LessonCalendar} from '@/components/lesson-calendar';
export default async function Parent({searchParams}:{searchParams:Promise<{date?:string}>}){
  const role=await requireRole(['teacher','parent']);
  return <Shell role={role} page="parent"><h1>학습 현황</h1><LessonCalendar view="parent" dateParam={(await searchParams).date}/></Shell>;
}
