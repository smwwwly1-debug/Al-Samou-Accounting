import React,{useEffect,useState} from 'react';
import {getDeviceId,saveActivation,readActivation} from './license.js';
import {ShieldCheck,Copy,LockKeyhole} from 'lucide-react';
export default function ActivationGate({children}){
 const [active,setActive]=useState(false),[ready,setReady]=useState(false),[code,setCode]=useState(''),[error,setError]=useState('');
 const deviceId=getDeviceId();
 useEffect(()=>{readActivation().then(x=>{setActive(!!x);setReady(true)})},[]);
 async function activate(e){e.preventDefault();setError('');try{const ok=await saveActivation(code,deviceId);if(!ok){setError('كود التفعيل غير صحيح أو لا يخص هذا الجهاز أو انتهت مدته.');return}setActive(true)}catch{setError('تعذر التحقق من الكود.')} }
 if(!ready)return <div className="activation-screen">جارٍ التحقق من الترخيص…</div>;
 if(active)return children;
 return <div className="activation-screen" dir="rtl"><form className="activation-card" onSubmit={activate}><div className="activation-icon"><LockKeyhole size={30}/></div><h1>تفعيل السمعو للمحاسبة</h1><p>أدخل كود التفعيل الذي استلمته من البائع لفتح البرنامج.</p><label>رقم تعريف هذا الجهاز</label><div className="device-id"><code>{deviceId}</code><button type="button" onClick={()=>navigator.clipboard?.writeText(deviceId)}><Copy size={17}/> نسخ</button></div><label>كود التفعيل</label><textarea required rows="3" value={code} onChange={e=>setCode(e.target.value)} placeholder="الصق كود التفعيل هنا"/>{error&&<div className="activation-error">{error}</div>}<button className="primary activation-submit"><ShieldCheck size={18}/> تحقق وفعّل البرنامج</button><small>يعمل التحقق محلياً دون الحاجة إلى اتصال بالإنترنت.</small></form></div>
}
