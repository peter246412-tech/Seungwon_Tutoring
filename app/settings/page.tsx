import {requireRole} from '@/lib/access';
import {Shell} from '@/components/shell';
import {LinkManager} from './links';
import {ScheduleSettings} from '@/components/lesson-form';
import {currentDate,readTeacher} from '@/lib/lessons';
export default async function Settings(){
  const role=await requireRole(['teacher']);
  const data = await readTeacher(currentDate()).catch(()=>null);
  return <Shell role={role} page="settings">
    <h1>설정</h1>
    <section className="lesson-section"><h2>정규 수업</h2>
      {data ? <ScheduleSettings settings={data.settings}/> : <p>수업 설정을 불러오지 못했습니다.</p>}
    </section>
    <section className="lesson-section"><h2>접속 링크</h2><LinkManager/></section>
  </Shell>;
}
