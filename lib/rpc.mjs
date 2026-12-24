import {randomBytes,createHash} from 'node:crypto';
export const secret = () => randomBytes(32).toString('base64url');
export const hash = value => createHash('sha256').update(value).digest('hex');
export async function rpc(name, args) {
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const base=process.env.SUPABASE_URL;
  if (!key || !base) throw new Error('서버 환경 설정을 확인하세요.');
  const response=await fetch(new URL('/rest/v1/rpc/'+name,base),{
    method:'POST',cache:'no-store',
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(args)
  });
  if (!response.ok) throw new Error('데이터베이스 연결을 확인하세요.');
  const body=await response.text();
  return body ? JSON.parse(body) : null;
}
