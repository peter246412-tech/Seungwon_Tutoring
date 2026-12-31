export function lessonLabel(lesson:{kind:'regular'|'makeup';status:'planned'|'completed'|'cancelled'}){
  if (lesson.status==='cancelled') return '휴강';
  if (lesson.kind==='makeup') return lesson.status==='completed'?'보강 완료':'보강 예정';
  return lesson.status==='planned'?'예정':'수업 완료';
}

export function duration(minutes:number){
  if (minutes===0) return '0시간';
  if (minutes%60===0) return `${minutes/60}시간`;
  return minutes<60?`${minutes}분`:`${Math.floor(minutes/60)}시간 ${minutes%60}분`;
}
