import Link from 'next/link';
import {labels,type Role} from '@/lib/access';
export function Shell({role,page,children}:{role:Role,page:string,children:React.ReactNode}){
  return <><header><div><strong>영어 과외</strong><nav aria-label="주 메뉴">{(role==='teacher'?['lesson','parent']:[role==='parent'?'parent':'lesson']).map(p=><Link key={p} href={'/'+p} aria-current={page===p?'page':undefined}>{p==='parent'?'학부모':'수업'}</Link>)}</nav><span className="ml-auto text-sm">{labels[role]}</span>{role==='teacher'&&<Link href="/settings" title="설정" aria-label="설정">⚙</Link>}</div></header><main>{children}</main></>
}
