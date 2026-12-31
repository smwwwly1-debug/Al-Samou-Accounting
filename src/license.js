// Offline ECDSA licensing. Replace PUBLIC_KEY_PEM with the public key exported by /keygen-app.
export const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
REPLACE_WITH_VENDOR_PUBLIC_KEY
-----END PUBLIC KEY-----`;
const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const unb64u = s => decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/'))));
export function getDeviceId(){
 let id=localStorage.getItem('alsamou.deviceId');
 if(!id){id='SAM-'+Array.from(crypto.getRandomValues(new Uint8Array(16))).map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();localStorage.setItem('alsamou.deviceId',id)}
 return id;
}
async function importPublicKey(){
 if(PUBLIC_KEY_PEM.includes('REPLACE_WITH')) throw new Error('لم يتم إعداد المفتاح العام للمطور بعد');
 const pem=PUBLIC_KEY_PEM.replace(/-----[^-]+-----/g,'').replace(/\s/g,'');
 const raw=Uint8Array.from(atob(pem),c=>c.charCodeAt(0));
 return crypto.subtle.importKey('spki',raw,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
}
export async function verifyActivation(code,deviceId){
 const parts=String(code||'').trim().split('.');
 if(parts.length!==2) return null;
 try{
  const payload=JSON.parse(unb64u(parts[0]));
  const key=await importPublicKey();
  const signature=Uint8Array.from(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const valid=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature,new TextEncoder().encode(parts[0]));
  if(!valid||payload.deviceId!==deviceId||!['lifetime','year','month'].includes(payload.plan)) return null;
  if(payload.exp && Date.now()>payload.exp) return null;
  return payload;
 }catch{return null}
}
export async function saveActivation(code,deviceId){
 const payload=await verifyActivation(code,deviceId);if(!payload)return false;
 localStorage.setItem('alsamou.activation',JSON.stringify({code,deviceId}));return true;
}
export async function readActivation(){
 const raw=localStorage.getItem('alsamou.activation');if(!raw)return null;
 try{const x=JSON.parse(raw);if(x.deviceId!==getDeviceId())return null;return await verifyActivation(x.code,x.deviceId)}catch{return null}
}
