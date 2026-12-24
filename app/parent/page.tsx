import {requireRole} from '@/lib/access';
import {Shell} from '@/components/shell';
export default async function Parent(){
  const role=await requireRole(['teacher','parent']);
  return <Shell role={role} page="parent"><h1>학습 현황</h1><p>아직 공개된 학습 기록이 없습니다.</p></Shell>
}
