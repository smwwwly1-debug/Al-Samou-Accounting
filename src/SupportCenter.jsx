import React,{useState} from 'react';
import {db} from './db.js';
import {Headphones,Download,ShieldCheck,Copy,CheckCircle2} from 'lucide-react';

function makeCode(){const b=new Uint8Array(5);crypto.getRandomValues(b);return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('').toUpperCase()}
export default function SupportCenter(){
 const [code,setCode]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[consent,setConsent]=useState(false);
 async function createPackage(){
  if(!consent){setStatus('يرجى الموافقة على مشاركة تقرير التشخيص أولاً.');return}
  setBusy(true);setStatus('');
  try{
   const counts={};for(const table of ['items','contacts','invoices','movements','vouchers','settings']){try{counts[table]=await db[table].count()}catch{counts[table]=null}}
   const sessionCode=makeCode();
   const report={product:'السمعو للمحاسبة والمستودعات',kind:'al-samou-support-diagnostic',schemaVersion:1,sessionCode,createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+24*60*60*1000).toISOString(),consent:true,appVersion:'1.0.0',environment:{platform:navigator.platform,userAgent:navigator.userAgent,language:navigator.language,online:navigator.onLine},database:{engine:'IndexedDB / Dexie',recordCounts:counts},notes:'تقرير تشخيصي لا يتضمن أسماء العملاء أو تفاصيل الفواتير أو كلمات المرور أو محتوى قاعدة البيانات.'};
   const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='al-samou-support-'+sessionCode+'.json';a.click();URL.revokeObjectURL(url);
   setCode(sessionCode);setStatus('تم إنشاء التقرير. أرسل رمز الجلسة والملف إلى الدعم الفني. الرمز صالح لمدة 24 ساعة.');
  }catch{setStatus('تعذر إنشاء تقرير التشخيص. حاول مرة أخرى.')}finally{setBusy(false)}
 }
 async function copy(){try{await navigator.clipboard.writeText(code);setStatus('تم نسخ رمز الجلسة.')}catch{setStatus('انسخ الرمز يدوياً.')}}
 return <section className="panel support-center" dir="rtl">
  <div className="panel-head"><div><h3><Headphones size={20}/> الدعم الفني</h3><p className="muted">إنشاء طلب دعم آمن وإرسال معلومات تشخيصية محدودة.</p></div><span className="badge">موافقة العميل مطلوبة</span></div>
  <div className="support-info"><ShieldCheck size={24}/><div><b>خصوصيتك أولاً</b><p>لا تتم مشاركة أسماء الزبائن أو الفواتير أو أرصدة الحسابات أو محتوى قاعدة البيانات. التقرير يضم معلومات تقنية وعدد السجلات فقط.</p></div></div>
  <label className="support-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> أوافق على إنشاء تقرير التشخيص ومشاركته مع فريق دعم السمعو.</label>
  <button className="primary" disabled={busy||!consent} onClick={createPackage}><Download size={18}/>{busy?'جارٍ تجهيز التقرير…':'إنشاء تقرير وطلب دعم'}</button>
  {code&&<div className="support-code"><small>رمز طلب الدعم (صالح 24 ساعة)</small><strong>{code}</strong><button className="secondary" onClick={copy}><Copy size={16}/> نسخ الرمز</button></div>}
  {status&&<p className="notice" role="status">{status}</p>}
  <p className="muted support-foot">هذه النسخة تنشئ ملف تشخيص يرسله العميل للفني. الاتصال المباشر والتحكم عن بُعد غير مفعّلين بعد؛ يتطلبان خادم جلسات آمن وموافقة منفصلة قبل أي تحكم.</p>
 </section>
}