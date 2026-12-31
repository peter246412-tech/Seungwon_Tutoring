import {NextResponse} from 'next/server';
import {cookieName,isRole} from '@/lib/access';
import {createLocalSession,localEntryEnabled} from '@/lib/local-entry';

export async function POST(request:Request) {
  if (!localEntryEnabled()) return new Response(null,{status:404});
  const origin = process.env.APP_ORIGIN!;
  const requestOrigin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  // A no-referrer policy serializes Origin as null on browser form navigation.
  const localFormNavigation = requestOrigin === 'null' && fetchSite === 'same-origin'
    && request.headers.get('sec-fetch-mode') === 'navigate';
  if (request.headers.get('host') !== new URL(origin).host
    || (fetchSite !== null && fetchSite !== 'same-origin')
    || (requestOrigin !== origin && !localFormNavigation)) {
    return new Response(null,{status:403});
  }
  const form = await request.formData().catch(()=>null);
  const selected = form?.get('role');
  if (!isRole(selected)) return new Response(null,{status:400});
  const session = await createLocalSession(selected).catch(()=>null);
  if (!session) return NextResponse.redirect(new URL('/?localError=1',origin),303);
  const response = NextResponse.redirect(new URL(selected==='parent'?'/parent':'/lesson',origin),303);
  response.cookies.set(cookieName,session,{httpOnly:true,sameSite:'strict',path:'/',maxAge:604800});
  return response;
}
