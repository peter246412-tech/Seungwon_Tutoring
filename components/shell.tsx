import Link from 'next/link';
import {labels,type Role} from '@/lib/access';
export function Shell({role,page,date,children}:{role:Role,page:string,date?:string,children:React.ReactNode}){
  const lessonPage = ['lesson','notes','homework','scores'].includes(page);
  const lessonLink=(section?:string)=>{
    const query = new URLSearchParams();
    if (date) query.set('date',date);
    if (section) query.set('section',section);
    return '/lesson'+(query.size?'?'+query.toString():'');
  };
  const tabs = role==='teacher'?['lesson','parent']:[role==='parent'?'parent':'lesson'];
  return <>
    <header><div>
      <Link href="/" prefetch={false} className="brand"><strong>승원의 영어 공부</strong></Link>
      <nav aria-label="주 메뉴">
        {tabs.map(p=><Link key={p} href={'/'+p} aria-current={(p==='lesson'?lessonPage:page==='parent'||page==='fees')?'page':undefined}>{p==='parent'?(role==='teacher'?'학부모 보기':'학습 현황'):'수업'}</Link>)}
      </nav>
      <span className="ml-auto text-sm">{labels[role]}</span>
      {role==='teacher'&&<Link href="/settings" title="설정" aria-label="설정">⚙</Link>}
    </div></header>
    <main>
      {lessonPage&&<nav className="section-nav" aria-label="수업 메뉴">
        <Link href={lessonLink()} aria-current={page==='lesson'?'page':undefined}>수업 달력</Link>
        {role==='teacher'&&<Link href={lessonLink('notes')} aria-current={page==='notes'?'page':undefined}>학습 기록</Link>}
        <Link href={lessonLink('homework')} aria-current={page==='homework'?'page':undefined}>숙제</Link>
        {role==='teacher'&&<Link href="/lesson/scores" aria-current={page==='scores'?'page':undefined}>내신 성적</Link>}
      </nav>}
      {(page==='parent'||page==='fees')&&<nav className="section-nav" aria-label="학부모 메뉴">
        <Link href="/parent" aria-current={page==='parent'?'page':undefined}>수업 달력</Link>
        <Link href="/parent/fees" aria-current={page==='fees'?'page':undefined}>과외비 현황</Link>
      </nav>}
      {children}
    </main>
  </>;
}
