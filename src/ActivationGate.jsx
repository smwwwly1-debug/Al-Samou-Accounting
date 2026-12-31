import React,{useEffect,useState} from 'react';
import {getDeviceId,saveActivation,readActivation,getTrialAccess,startFreeTrial} from './license.js';
import {ShieldCheck,Copy,LockKeyhole,Clock3,KeyRound} from 'lucide-react';
export default function ActivationGate({children}){
 const [mode,setMode]=useState('checking'),[trial,setTrial]=useState(null),[code,setCode]=useState(''),[error,setError]=useState(''),[showActivation,setShowActivation]=useState(false);
 const deviceId=getDeviceId();
 async function refreshAccess(){
  const license=await readActivation();
  if(license){setMode('licensed');setTrial(null);return}
  const access=await getTrialAccess();setTrial(access);setMode(access.active?'trial':'locked');
 }
 useEffect(()=>{refreshAccess().catch(()=>{setMode('locked');setTrial({available:false,expired:true})})},[]);
 useEffect(()=>{if(mode!=='trial')return;const timer=setInterval(()=>refreshAccess(),60000);return()=>clearInterval(timer)},[mode]);
 async function activate(e){e.preventDefault();setError('');try{const ok=await saveActivation(code,deviceId);if(!ok){setError('كود التفعيل غير صحيح أو لا يخص هذا الجهاز أو انتهت مدته.');return}setCode('');setShowActivation(false);await refreshAccess()}catch{setError('تعذر التحقق من الكود. تأكد من إعداد المفتاح العام.')} }
 async function beginTrial(){setError('');try{const r=await startFreeTrial();if(!r.ok){setError('سبق استخدام الفترة التجريبية على هذا التثبيت. يرجى إدخال كود التفعيل.');await refreshAccess();return}await refreshAccess()}catch{setError('تعذر إنشاء الفترة التجريبية على هذا الجهاز.')} }
 if(mode==='checking')return <div className="activation-screen">جارٍ التحقق من الترخيص…</div>;
 if(mode==='licensed')return children;
 if(mode==='trial'&&!showActivation)return <><div className="trial-banner" dir="rtl"><span>نسخة تجريبية - متبقي {trial?.remaining??0} أيام على انتهاء الفترة المجانية</span><button onClick={()=>setShowActivation(true)}><KeyRound size={16}/> تفعيل الآن</button></div>{children}</>;
 const canStart=!!trial?.available&&!showActivation;
 return <div className="activation-screen" dir="rtl"><form className="activation-card" onSubmit={activate}><div className="activation-icon"><LockKeyhole size={30}/></div><h1>تفعيل السمعو للمحاسبة</h1><p>{trial?.rollback?'تم اكتشاف إرجاع تاريخ الجهاز. يلزم كود تفعيل للمتابعة.':trial?.expired?'انتهت الفترة التجريبية أو تعذر التحقق منها. أدخل كود التفعيل للمتابعة.':'أدخل كود التفعيل الذي استلمته من البائع، أو ابدأ تجربتك المجانية.'}</p><label>رقم تعريف هذا الجهاز</label><div className="device-id"><code>{deviceId}</code><button type="button" onClick={()=>navigator.clipboard?.writeText(deviceId)}><Copy size={17}/> نسخ</button></div>{!canStart&&<><label>كود التفعيل</label><textarea required rows="3" value={code} onChange={e=>setCode(e.target.value)} placeholder="الصق كود التفعيل هنا"/><button className="primary activation-submit"><ShieldCheck size={18}/> تحقق وفعّل البرنامج</button></>}{canStart&&<><button type="button" className="primary activation-submit trial-start" onClick={beginTrial}><Clock3 size={18}/> بدء فترة تجريبية مجانية لمدة 7 أيام</button><button type="button" className="secondary activation-submit" onClick={()=>setShowActivation(true)}><KeyRound size={17}/> لدي كود تفعيل</button></>}{showActivation&&<button type="button" className="secondary activation-submit" onClick={()=>{setShowActivation(false);setError('')}}>العودة إلى الخيارات</button>}{error&&<div className="activation-error">{error}</div>}<small>التحقق من الترخيص والفترة التجريبية يتم محلياً دون الحاجة إلى اتصال بالإنترنت.</small></form></div>
}
