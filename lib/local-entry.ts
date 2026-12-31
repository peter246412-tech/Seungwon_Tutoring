import 'server-only';
import {readFile} from 'node:fs/promises';
import {hash,rpc,secret} from './rpc.mjs';
import type {Role} from './access';

export function localEntryEnabled() {
  if (process.env.NODE_ENV !== 'development' || process.env.LOCAL_ROLE_ENTRY !== '1') return false;
  try {
    const origin = new URL(process.env.APP_ORIGIN ?? '');
    return origin.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(origin.hostname);
  } catch {
    return false;
  }
}

export async function createLocalSession(role:Role) {
  const file = process.env[`LOCAL_${role.toUpperCase()}_LINK_FILE`];
  if (!file) return null;
  const link = new URL((await readFile(file,'utf8')).trim());
  const token = link.hash.slice(1);
  if (link.pathname !== '/access' || !/^[\w-]{43}$/.test(token)) return null;
  const session = secret();
  const resolved = await rpc('tutor_enter',{link_hash:hash(token),session_hash:hash(session)});
  return resolved === role ? session : null;
}
