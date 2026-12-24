import {NextResponse} from 'next/server';
import {sameOrigin,cookieName,isRole} from '@/lib/access';
import {hash,rpc,secret} from '@/lib/rpc.mjs';
export async function POST(req:Request){
  if(!sameOrigin(req)) return new Response(null,{status:403});
  const token=(await req.json().catch(()=>null))?.token;
  if(typeof token!=='string'|| !/^[\w-]{43}$/.test(token)) return new Response(null,{status:401});
  const session=secret();
  if(!isRole(await rpc('tutor_enter',{link_hash:hash(token),session_hash:hash(session)}))) return new Response(null,{status:401});
  const res=new NextResponse(null,{status:204});
  res.cookies.set(cookieName,session,{secure:process.env.NODE_ENV==='production',httpOnly:true,sameSite:'strict',path:'/',maxAge:604800});
  return res;
}
