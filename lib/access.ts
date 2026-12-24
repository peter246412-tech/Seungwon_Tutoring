import 'server-only';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {hash,rpc} from './rpc.mjs';
export const roles = ['teacher','student','parent'] as const;
export type Role = typeof roles[number];
export const isRole = (v:unknown): v is Role => roles.some(r=>r===v);
export const cookieName = process.env.NODE_ENV==='production'?'__Host-tutor':'tutor';
export async function sessionHash(){
  const raw=(await cookies()).get(cookieName)?.value;
  return raw && /^[\w-]{43}$/.test(raw) ? hash(raw) : null;
}
export async function role(){
  const digest=await sessionHash();
  const result=digest && await rpc('tutor_session',{session_hash:digest});
  return isRole(result)?result:null;
}
export async function requireRole(allowed:Role[]){
  const current=await role();
  if(!current || !allowed.includes(current)) redirect('/');
  return current;
}
export function sameOrigin(req:Request){
  return req.headers.get('origin')===process.env.APP_ORIGIN && req.headers.get('content-type')?.split(';')[0]==='application/json';
}
export const labels={teacher:'선생님',student:'학생',parent:'학부모'};
