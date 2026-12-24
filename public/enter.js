(async function enter(){
  const token=location.hash.slice(1);
  history.replaceState(null,'','/access');
  const status=document.querySelector('[role=status]');
  try {
    const response=await fetch('/api/enter',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token}),cache:'no-store'});
    if(response.ok) location.replace('/');
    else status.textContent=response.status===401?'사용할 수 없는 링크입니다. 새 링크를 요청하세요.':'접속에 실패했습니다. 원래 링크를 다시 열어 주세요.';
  } catch {status.textContent='연결을 확인한 뒤 원래 링크를 다시 열어 주세요.'}
})();
