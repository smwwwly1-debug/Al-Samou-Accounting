// Offline signed licenses + encrypted local trial state.
// Note: a fully offline browser cannot provide hardware-backed, tamper-proof time.
export const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE7fQ7YPyo2SnPSUWSSYKeHidPti3T
sIO06t+qJ9VUddi2Mz1Ycsmqw52JnUeU5xFpkug2NTMxfcX8tWJ5xqsuRg==
-----END PUBLIC KEY-----`;
const DB_NAME='AlSamouLicenseVault', STORE='vault', KEY_ID='aes-key', STATE_ID='trial-state';
const b64u=s=>btoa(unescape(encodeURIComponent(s))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const decodeB64u=s=>{let v=String(s).replace(/-/g,'+').replace(/_/g,'/');v+='='.repeat((4-v.length%4)%4);return Uint8Array.from(atob(v),c=>c.charCodeAt(0))};
const unb64u=s=>new TextDecoder().decode(decodeB64u(s));
function openVault(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function vaultGet(id){const db=await openVault();return new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readonly').objectStore(STORE).get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function vaultPut(id,value){const db=await openVault();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}
async function cryptoKey(){let key=await vaultGet(KEY_ID);if(!key){key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await vaultPut(KEY_ID,key)}return key}
async function readTrialState(){const record=await vaultGet(STATE_ID);if(!record)return null;try{const key=await cryptoKey(),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(record.iv)},key,new Uint8Array(record.data));return JSON.parse(new TextDecoder().decode(plain))}catch{return {used:true,corrupt:true}}}
async function writeTrialState(state){const key=await cryptoKey(),iv=crypto.getRandomValues(new Uint8Array(12)),plain=new TextEncoder().encode(JSON.stringify(state)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain);await vaultPut(STATE_ID,{iv:Array.from(iv),data:Array.from(new Uint8Array(data))})}
export function getDeviceId(){let id=localStorage.getItem('alsamou.deviceId');if(!id){id='SAM-'+Array.from(crypto.getRandomValues(new Uint8Array(16))).map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();localStorage.setItem('alsamou.deviceId',id)}return id}
async function importPublicKey(){if(PUBLIC_KEY_PEM.includes('REPLACE_WITH'))throw new Error('لم يتم إعداد المفتاح العام للمطور بعد');const pem=PUBLIC_KEY_PEM.replace(/-----[^-]+-----/g,'').replace(/\s/g,'');const raw=Uint8Array.from(atob(pem),c=>c.charCodeAt(0));return crypto.subtle.importKey('spki',raw,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])}
export async function verifyActivation(code,deviceId){const parts=String(code||'').trim().split('.');if(parts.length!==2)return null;try{const payload=JSON.parse(unb64u(parts[0])),key=await importPublicKey(),signature=decodeB64u(parts[1]);const valid=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature,new TextEncoder().encode(parts[0]));if(!valid||(payload.deviceId&&deviceId&&payload.deviceId!==deviceId)||!['lifetime','year','month'].includes(payload.plan))return null;if(payload.exp&&Date.now()>payload.exp)return null;return payload}catch{return null}}
export async function saveActivation(code,deviceId){const payload=await verifyActivation(code,deviceId);if(!payload)return false;localStorage.setItem('alsamou.activation',JSON.stringify({code,deviceId:payload.deviceId||null}));return true}
export async function readActivation(){const raw=localStorage.getItem('alsamou.activation');if(!raw)return null;try{const x=JSON.parse(raw);if(x.deviceId&&x.deviceId!==getDeviceId())return null;return await verifyActivation(x.code,x.deviceId||undefined)}catch{return null}}
export async function getTrialAccess(){
 const state=await readTrialState();if(!state)return {available:true,active:false,expired:false,rollback:false,remaining:0};
 if(state.corrupt||state.used!==true)return {available:false,active:false,expired:true,rollback:false,remaining:0};
 const now=Date.now();
 if(now+120000<state.lastSeen){state.locked=true;state.reason='rollback';await writeTrialState({...state,lastSeen:Math.max(state.lastSeen,now),locked:true});return {available:false,active:false,expired:true,rollback:true,remaining:0}}
 if(state.locked||now>=state.expiresAt){state.locked=true;await writeTrialState({...state,lastSeen:Math.max(state.lastSeen,now),locked:true});return {available:false,active:false,expired:true,rollback:state.reason==='rollback',remaining:0}}
 state.lastSeen=Math.max(state.lastSeen,now);await writeTrialState(state);
 return {available:false,active:true,expired:false,rollback:false,remaining:Math.max(1,Math.ceil((state.expiresAt-now)/86400000)),expiresAt:state.expiresAt}
}
export async function startFreeTrial(){
 const old=await readTrialState();if(old)return {ok:false,reason:'used'};
 const now=Date.now();await writeTrialState({used:true,startedAt:now,expiresAt:now+7*86400000,lastSeen:now,locked:false,deviceId:getDeviceId()});
 return {ok:true,remaining:7,expiresAt:now+7*86400000}
}
