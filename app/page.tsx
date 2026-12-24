import {role} from '@/lib/access';
import {redirect} from 'next/navigation';
export default async function Home(){
  const current=await role();
  if(current) redirect(current==='parent'?'/parent':'/lesson');
  return <main><h1>영어 과외</h1><p>전달받은 비공개 링크로 접속해 주세요.</p></main>
}
