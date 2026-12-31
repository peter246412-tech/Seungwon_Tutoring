import Link from 'next/link';
import {isRole,labels,role} from '@/lib/access';
import {redirect} from 'next/navigation';
import {localEntryEnabled} from '@/lib/local-entry';

const entrances = ['teacher','student','parent'] as const;

export default async function Home({searchParams}:{searchParams:Promise<{role?:string;localError?:string}>}){
  const query = await searchParams;
  const selected = query.role;
  const localEntry = localEntryEnabled();
  let message = '';
  if (isRole(selected)) {
    const current = await role();
    if (current===selected || (current==='teacher'&&selected==='parent')) {
      redirect(selected==='parent'?'/parent':'/lesson');
    }
    message = current
      ? `${labels[current]} 권한으로 접속 중입니다. 해당 역할을 선택해 주세요.`
      : '이 브라우저에는 접속 권한이 없습니다. 전달받은 기존 링크를 먼저 열어 주세요.';
  }
  return <main className="role-home">
    <h1>승원의 영어 공부</h1>
    <nav className="role-entrances" aria-label="접속 역할">
      {localEntry ? entrances.map(entrance => <form key={entrance} action="/api/local-entry" method="post">
        <button type="submit" name="role" value={entrance}>{labels[entrance]}</button>
      </form>) : entrances.map(entrance => <Link key={entrance} href={`/?role=${entrance}`} prefetch={false}>
        {labels[entrance]}
      </Link>)}
    </nav>
    {message && <p className="role-message" role="status">{message}</p>}
    {localEntry && query.localError==='1' && <p className="role-message" role="status">로컬 접속을 시작하지 못했습니다. 서버의 접속 설정을 확인해 주세요.</p>}
  </main>;
}
