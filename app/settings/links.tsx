'use client';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
const roles={student:'학생',parent:'학부모',teacher:'선생님'};
export function LinkManager(){
  const [teacherEnded,setTeacherEnded]=useState(false);
  const [link,setLink]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  async function change(target:keyof typeof roles,action:'issue'|'revoke'){
    const warning = target === 'teacher' ? '현재 접속도 종료됩니다. ' : '';
    if(!confirm(warning+roles[target]+'의 기존 링크와 접속 세션을 종료하고 '+(action==='issue'?'새 링크를 발급할까요?':'링크를 폐기할까요?'))) return;
    setBusy(true);setLink('');setMessage('');
    try {
      const response=await fetch('/api/links',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({target,action})});
      if (!response.ok) {
        const errors: Record<number,string> = {
          400: '역할과 작업을 확인해 주세요.',
          401: '세션이 없습니다. 선생님 링크로 다시 접속하세요.',
          403: '선생님 전용 주소와 접속 권한을 확인해 주세요.',
          502: '데이터베이스에서 링크 변경을 확인하지 못했습니다.',
        };
        setMessage(errors[response.status] ?? '서버가 요청을 처리하지 못했습니다.');
        return;
      }
      const data=await response.json();
      if (target === 'teacher') setTeacherEnded(true);
      setLink(data.link||'');setMessage(roles[target]+(data.link?' 링크를 발급했습니다. 지금 복사해 보관하세요.':' 링크를 폐기했습니다.'));
    } catch {setMessage('변경을 확인할 수 없습니다. 접속 권한과 연결을 확인해 주세요.');}
    finally{setBusy(false)}
  }
  return <>
    {!teacherEnded && (Object.keys(roles) as (keyof typeof roles)[]).map(r =>
      <div className="flex items-center gap-2 border-b border-gray-200 py-4" key={r}>
        <strong className="mr-auto">{roles[r]}</strong>
        <Button disabled={busy} onClick={()=>change(r,'issue')}>새 링크 발급</Button>
        <Button variant="outline" disabled={busy} onClick={()=>change(r,'revoke')}>폐기</Button>
      </div>
    )}
    <p className="my-4" role="status">{message}</p>
    {link && <div className="flex gap-2">
      <input className="min-w-0 flex-1 rounded border px-2" readOnly aria-label="새 비공개 링크" value={link} onFocus={e=>e.target.select()}/>
      <Button onClick={()=>navigator.clipboard.writeText(link).then(()=>setMessage('복사했습니다.'),()=>setMessage('링크를 선택해 복사하세요.'))}>복사</Button>
    </div>}
    {teacherEnded && (link
      ? <Button className="mt-4" onClick={()=>window.location.replace(link)}>새 선생님 링크로 접속</Button>
      : <p>접속이 종료되었습니다. 복구하려면 관리자 발급 명령을 실행하세요.</p>)}
  </>;
}
