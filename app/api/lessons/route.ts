import {sameOrigin,sessionHash} from '@/lib/access';
import {rpc} from '@/lib/rpc.mjs';
import {validDate} from '@/lib/lessons';

const text = (value:unknown, limit = 4000) => typeof value === 'string' && value.length <= limit;
const date = (value:unknown) => typeof value === 'string' && validDate(value);
const time = (value:unknown) => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const integer = (value:unknown,min:number,max:number) => typeof value==='number' && Number.isInteger(value) && value>=min && value<=max;
const percent = (value:unknown) => typeof value==='number' && value>=0 && value<=100 &&
  /^\d+(?:\.\d{1,2})?$/.test(String(value));

function valid(operation:string, p:Record<string,unknown>) {
  if (operation==='settings') return date(p.startDate) && time(p.tuesdayStart) && time(p.saturdayStart) &&
    integer(p.defaultMinutes,1,1440) && integer(p.hourlyRate,1,2147483647);
  if (!date(p.date)) return false;
  switch(operation){
    case 'schedule':
      return ['regular','makeup'].includes(String(p.kind)) && ['planned','completed','cancelled'].includes(String(p.status)) &&
        time(p.startTime) && integer(p.plannedMinutes,1,1440) &&
        (p.status==='completed' ? integer(p.actualMinutes,1,1440) : p.actualMinutes===null);
    case 'notes':
      return text(p.grammar) && text(p.reading) && text(p.comment);
    case 'homework':
      return text(p.content) && (p.percent===null || (percent(p.percent) && date(p.assignmentDate)));
    case 'score':
      return (p.id===null || integer(p.id,1,Number.MAX_SAFE_INTEGER)) &&
        integer(p.year,2000,2200) && integer(p.grade,1,3) && integer(p.semester,1,2) &&
        ['midterm','final'].includes(String(p.examKind)) && percent(p.score);
    default: return false;
  }
}

export async function POST(req:Request){
  if (!sameOrigin(req)) return new Response(null,{status:403});
  const digest = await sessionHash();
  if (!digest) return new Response(null,{status:401});
  const data = await req.json().catch(()=>null);
  if (!data?.payload || !valid(data.operation,data.payload)) return new Response(null,{status:400});
  try {
    const result = await rpc('tutor_lesson_write',{
      session_hash:digest,operation:data.operation,payload:data.payload
    });
    return new Response(null,{status:result===true?204:403});
  } catch {
    return new Response(null,{status:502});
  }
}
