import React,{useEffect,useState}from'react';
import{createRoot}from'react-dom/client';
import './style.css';

const b64u=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=+$/,'').replace(/\\+/g,'-').replace(/\\//g,'_');
const enc=text=>b64u(new TextEncoder().encode(text));
const pem=buf=>'-----BEGIN PUBLIC KEY-----\\n'+btoa(String.fromCharCode(...new Uint8Array(buf))).match(/.{1,64}/g).join('\\n')+'\\n-----END PUBLIC KEY-----';
async function derive(password,salt){
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function App(){
 const[pass,setPass]=useState(''),[unlocked,setUnlocked]=useState(false),[ready,setReady]=useState(!!localStorage.vault),
 [plan,setPlan]=useState('lifetime'),[code,setCode]=useState(''),[pub,setPub]=useState(localStorage.pubkey||''),
 [err,setErr]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{setReady(!!localStorage.vault)},[]);
 async function setup(){
  if(pass.length<8){setErr('اجعل كلمة مرور المطور 8 أحرف على الأقل');return}
  setBusy(true);setErr('');
  try{
   const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
   const pkcs=await crypto.subtle.exportKey('pkcs8',pair.privateKey),spki=await crypto.subtle.exportKey('spki',pair.publicKey);
   const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(pass,salt);
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,pkcs);
   const publicPem=pem(spki);
   localStorage.vault=JSON.stringify({salt:Array.from(salt),iv:Array.from(iv),cipher:Array.from(new Uint8Array(cipher))});
   localStorage.pubkey=publicPem;setPub(publicPem);
   window.vendorPrivate=await crypto.subtle.importKey('pkcs8',pkcs,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
   setUnlocked(true);setReady(true);setPass('');
  }catch(e){setErr('تعذر إنشاء خزنة المطور: '+(e?.message||'خطأ غير معروف'))}
  finally{setBusy(false)}
 }
 async function unlock(){
  setBusy(true);setErr('');
  try{
   const v=JSON.parse(localStorage.vault);
   const key=await derive(pass,new Uint8Array(v.salt));
   const pkcs=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(v.iv)},key,new Uint8Array(v.cipher));
   window.vendorPrivate=await crypto.subtle.importKey('pkcs8',pkcs,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
   const existingPub=localStorage.pubkey||'';
   setPub(existingPub);setUnlocked(true);setPass('');
  }catch{setErr('كلمة مرور المطور غير صحيحة، أو أن خزنة المفاتيح تالفة.')}
  finally{setBusy(false)}
 }
 async function generate(){
  setErr('');setCode('');
  try{
   if(!window.vendorPrivate)throw new Error('افتح خزنة المطور أولاً');
   const now=Date.now(),exp=plan==='lifetime'?null:now+(plan==='year'?365:30)*86400000;
   const payload={plan,iat:now,exp},part=enc(JSON.stringify(payload));
   const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},window.vendorPrivate,new TextEncoder().encode(part));
   setCode(part+'.'+b64u(signature));
  }catch(e){setErr('فشل توليد الكود: '+(e?.message||'تعذر التوقيع'))}
 }
 async function copy(text,label){try{await navigator.clipboard.writeText(text);setErr('تم نسخ '+label)}catch{setErr('تعذر النسخ تلقائياً؛ اضغط مطولاً على النص لنسخه')}}
 return <main dir="rtl">
  <h1>مولد أكواد السمعو</h1><p>توليد تراخيص موقعة رقمياً دون اتصال، دون رقم تعريف الجهاز.</p>
  {!unlocked?<section>
   <h3>{ready?'دخول المطور':'إنشاء خزنة المطور'}</h3>
   <label>كلمة مرور المطور</label>
   <input type="password" autoComplete="current-password" placeholder={ready?'أدخل كلمة مرور المطور':'أنشئ كلمة مرور من 8 أحرف على الأقل'} value={pass} onChange={e=>setPass(e.target.value)} onKeyDown={e=>e.key==='Enter'&&(ready?unlock():setup())}/>
   <button disabled={busy} onClick={ready?unlock:setup}>{busy?'يرجى الانتظار…':ready?'فتح خزنة المطور':'إنشاء الخزنة والمفاتيح'}</button>
   {!ready&&<small>هذه كلمة مرور المطور لحماية المفتاح الخاص. احفظها جيداً؛ لا يمكن استعادة الخزنة إذا فُقدت كلمة المرور.</small>}
  </section>:<>
   <section>
    <label>مدة الترخيص</label>
    <select value={plan} onChange={e=>{setPlan(e.target.value);setCode('')}}>
     <option value="month">شهر</option><option value="year">سنة</option><option value="lifetime">دائم</option>
    </select>
    <button onClick={generate}>توليد كود التفعيل</button>
    {code&&<><textarea readOnly value={code}/><button onClick={()=>copy(code,'الكود')}>نسخ الكود</button></>}
   </section>
   <section>
    <h3>المفتاح العام للتطبيق الأساسي</h3>
    {pub?<><textarea readOnly value={pub}/><button onClick={()=>copy(pub,'المفتاح العام')}>نسخ المفتاح العام</button><small>يجب وضع هذا المفتاح في PUBLIC_KEY_PEM داخل src/license.js في التطبيق الأساسي، ثم إعادة بناء APK. المفتاح الخاص محمي بكلمة مرور المطور.</small></>:<small>لا يوجد مفتاح عام محفوظ لهذه الخزنة. إذا كانت هذه خزنة قديمة، استعد نسخة المفتاح العام السابقة قبل إصدار أكواد جديدة.</small>}
   </section>
   <button className="secondary" onClick={()=>{window.vendorPrivate=null;setUnlocked(false);setPass('');setCode('')}}>قفل خزنة المطور</button>
  </>}
  {err&&<p className="error" role="alert">{err}</p>}
 </main>
}
createRoot(document.getElementById('root')).render(<App/>);
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
