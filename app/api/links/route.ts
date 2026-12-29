import {isRole,sameOrigin,sessionHash} from '@/lib/access';
import {hash,rpc,secret} from '@/lib/rpc.mjs';
export async function POST(req:Request){
  if(!sameOrigin(req)) return new Response(null,{status:403});
  const data=await req.json().catch(()=>null);
  if(!isRole(data?.target)||!['issue','revoke'].includes(data?.action)) return new Response(null,{status:400});
  const digest=await sessionHash();
  if(!digest) return new Response(null,{status:401});
  const token=data.action==='issue'?secret():null;
  try {
    const ok = await rpc('tutor_change', {
      target: data.target,
      new_hash: token ? hash(token) : null,
      teacher_session: digest,
    });
    if (ok !== true) {
      const activeRole = await rpc('tutor_session', {session_hash:digest});
      return new Response(null, {status:activeRole ? 403 : 401});
    }
  } catch {
    return new Response(null, {status:502});
  }
  return Response.json({link:token?process.env.APP_ORIGIN+'/access#'+token:null},{headers:{'Cache-Control':'no-store'}});
}
