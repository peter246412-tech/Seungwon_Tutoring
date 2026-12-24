import {requireRole} from '@/lib/access';
import {Shell} from '@/components/shell';
export default async function Lesson(){
  const role=await requireRole(['teacher','student']);
  return <Shell role={role} page="lesson"><h1>수업</h1><p>아직 등록된 수업이 없습니다.</p></Shell>
}
