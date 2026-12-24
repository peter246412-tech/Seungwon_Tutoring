import {writeFileSync,unlinkSync} from 'node:fs';
import {resolve} from 'node:path';
import {homedir} from 'node:os';
import {hash,secret,rpc} from '../lib/rpc.mjs';
const origin=new URL(process.env.APP_ORIGIN);
if(origin.origin!==process.env.APP_ORIGIN || !(origin.protocol==='https:'||origin.hostname==='localhost')) throw new Error('APP_ORIGIN 설정을 확인하세요.');
const token=secret();
const path=resolve(homedir(),'teacher-link-'+Date.now()+'.txt');
writeFileSync(path,origin.origin+'/access#'+token+'\n',{flag:'wx',mode:0o600});
try { await rpc('tutor_recover',{new_hash:hash(token)}); }
catch { unlinkSync(path); throw new Error('발급 확인 실패. 설정 확인 후 다시 실행하세요.'); }
console.log('새 선생님 링크를 저장했습니다.',path);
