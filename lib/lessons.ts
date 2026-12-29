import 'server-only';
import {sessionHash} from './access';
import {rpc} from './rpc.mjs';

export const currentDate = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Seoul'}).format(new Date());

export function validDate(value:string) {
  if (!/^(20\d{2}|21\d{2}|2200)-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0,10) === value;
}

export type Lesson = {
  date:string;
  kind:'regular'|'makeup';
  status:'planned'|'completed'|'cancelled';
  startTime:string;
  plannedMinutes:number;
  actualMinutes:number|null;
  notes:{grammar:string; reading:string; comment:string}|null;
  homework:string|null;
  review:{assignmentDate:string; percent:number}|null;
};
export type Settings = {
  startDate:string;
  tuesdayStart:string;
  saturdayStart:string;
  defaultMinutes:number;
  hourlyRate:number;
};
export type Score = {
  id:number;
  exam_date:string;
  school_year:number;
  grade:number;
  semester:number;
  exam_kind:'midterm'|'final';
  score:number;
};
export type TeacherData = {
  settings:Settings|null;
  assignment:{date:string; content:string}|null;
  scores:Score[];
};

export async function readLessons(month:string):Promise<Lesson[]> {
  return (await rpc('tutor_calendar',{session_hash:await sessionHash(),month_start:month+'-01'})) ?? [];
}
export async function readTeacher(date:string):Promise<TeacherData|null> {
  return rpc('tutor_teacher_data',{session_hash:await sessionHash(),selected_date:date});
}
