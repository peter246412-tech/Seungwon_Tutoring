import {requireRole} from '@/lib/access';
import {Shell} from '@/components/shell';
import {LinkManager} from './links';
export default async function Settings(){
  const role=await requireRole(['teacher']);
  return <Shell role={role} page="settings"><h1>접속 링크</h1><LinkManager/></Shell>
}
