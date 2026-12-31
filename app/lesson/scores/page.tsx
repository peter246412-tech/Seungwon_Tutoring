import {requireRole} from '@/lib/access';
import {currentDate,readTeacher} from '@/lib/lessons';
import {ExamScores} from '@/components/lesson-form';
import {Shell} from '@/components/shell';

export default async function Scores(){
  const role=await requireRole(['teacher']);
  const data=await readTeacher(currentDate()).catch(()=>null);
  return <Shell role={role} page="scores">
    <h1>내신 성적 관리</h1>
    {data?<ExamScores scores={data.scores}/>:<p role="status">성적을 불러오지 못했습니다.</p>}
  </Shell>;
}
