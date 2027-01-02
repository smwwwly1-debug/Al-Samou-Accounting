import React,{useEffect,useState}from'react';
import{db,today,money}from'./db.js';
import{Building2,GitBranch,Warehouse,Coins,Target,ClipboardList,Factory,FileArchive,Plus,Trash2,RefreshCw,Paperclip,Download}from'lucide-react';

const modules=[
 ['companies','الشركات والفروع',Building2],['warehouses','المستودعات',Warehouse],['costCenters','مراكز التكلفة',Target],
 ['currencies','العملات',Coins],['orders','العروض والطلبات',ClipboardList],['production','أوامر التصنيع',Factory],
 ['tasks','المهام والمتابعة',GitBranch],['documents','أرشيف المستندات',FileArchive]
];
const blank={companies:{name:'',code:'',taxNumber:''},branches:{name:'',code:'',companyId:''},warehouses:{name:'',code:'',branchId:''},costCenters:{name:'',code:''},currencies:{name:'',code:'',rate:1},orders:{type:'عرض سعر',date:today(),number:'',contactId:'',total:0,note:''},production:{date:today(),productItemId:'',quantity:1,note:''},tasks:{title:'',assignee:'',dueDate:today(),status:'مفتوحة'},documents:{title:'',category:'فاتورة',file:null}};
const tableFor={companies:'companies',branches:'branches',warehouses:'warehouses',costCenters:'costCenters',currencies:'currencies',orders:'orders',production:'productionOrders',tasks:'tasks',documents:'documents'};
const titles={companies:'شركة',branches:'فرع',warehouses:'مستودع',costCenters:'مركز تكلفة',currencies:'عملة',orders:'طلب',production:'أمر تصنيع',tasks:'مهمة',documents:'مستند'};
export default function VipModules(){
 const[active,setActive]=useState('companies'),[rows,setRows]=useState({}),[form,setForm]=useState(blank.companies),[items,setItems]=useState([]),[contacts,setContacts]=useState([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const notify=t=>{setMessage(t);setTimeout(()=>setMessage(''),3500)};
 async function load(){const names=['companies','branches','warehouses','costCenters','currencies','orders','productionOrders','tasks','documents'];const values=await Promise.all(names.map(n=>db.table(n).toArray()));setRows(Object.fromEntries(names.map((n,i)=>[n,values[i]])));setItems(await db.items.toArray());setContacts(await db.contacts.toArray())}
 useEffect(()=>{load()},[]);
 useEffect(()=>{setForm(blank[active]||{})},[active]);
 const table=tableFor[active],list=rows[table]||[];
 const label=(text,key,type='text',props={})=><label className="field">{text}<input type={type} value={form[key]??''} onChange={e=>setForm(p=>({...p,[key]:e.target.value}))} {...props}/></label>;
 async function save(e){e.preventDefault();setBusy(true);try{
  if(['companies','branches','warehouses','costCenters','currencies'].includes(active)){
   const name=String(form.name||'').trim(),code=String(form.code||'').trim().toUpperCase();
   if(!name||!code)throw new Error('أدخل الاسم والرمز');
   if(active==='currencies'&&(!(Number(form.rate)>0)) )throw new Error('سعر الصرف يجب أن يكون أكبر من صفر');
   await db.table(table).add({...form,name,code,active:true,...(active==='currencies'?{rate:Number(form.rate)}:{})});
  }else if(active==='orders'){
   const total=Number(form.total);if(!Number.isFinite(total)||total<0)throw new Error('أدخل قيمة صحيحة');
   await db.orders.add({...form,number:form.number||'ORD-'+Date.now(),total,contactId:Number(form.contactId)||null,status:'مسودة',createdAt:new Date().toISOString()});
  }else if(active==='production'){
   const quantity=Number(form.quantity),product=await db.items.get(Number(form.productItemId));
   if(!product||quantity<=0)throw new Error('اختر منتجاً وكمية صحيحة');
   await db.productionOrders.add({...form,number:'MFG-'+Date.now(),productItemId:product.id,productName:product.name,quantity,status:'مسودة'});
  }else if(active==='tasks'){
   if(!String(form.title||'').trim())throw new Error('اكتب عنوان المهمة');
   await db.tasks.add({...form,title:form.title.trim(),status:form.status||'مفتوحة',createdAt:new Date().toISOString()});
  }else if(active==='documents'){
   if(!String(form.title||'').trim()||!form.file)throw new Error('أدخل عنوان المستند واختر ملفاً');
   if(form.file.size>5*1024*1024)throw new Error('حجم الملف يتجاوز 5 ميغابايت');
   const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(form.file)});
   await db.documents.add({title:form.title.trim(),category:form.category,fileName:form.file.name,mimeType:form.file.type,size:form.file.size,data,createdAt:new Date().toISOString()});
  }
  setForm(blank[active]||{});await load();notify('تم حفظ '+titles[active]+' بنجاح');
 }catch(err){notify(err.message||'تعذر الحفظ')}finally{setBusy(false)}}
 async function remove(row){if(!confirm('هل تريد حذف هذا السجل؟'))return;await db.table(table).delete(row.id);await load();notify('تم حذف السجل')}
 async function download(row){const a=document.createElement('a');a.href=row.data;a.download=row.fileName||row.title;a.click()}
 return <section className="panel vip-modules">
  <div className="panel-head"><div><h2>مركز وحدات النسخة الملكية</h2><p className="muted">إدارة البيانات التشغيلية المتقدمة — تُحفظ محلياً على هذا الجهاز.</p></div><button className="secondary" onClick={load}><RefreshCw size={16}/> تحديث</button></div>
  {message&&<div className="notice" role="status">{message}</div>}
  <div className="adv-tabs">{modules.map(([key,title,Icon])=><button key={key} className={active===key?'active':''} onClick={()=>setActive(key)}><Icon size={17}/>{title}</button>)}</div>
  <form className="panel adv-form" onSubmit={save}>
   <h3>إضافة {titles[active]}</h3>
   {['companies','branches','warehouses','costCenters','currencies'].includes(active)&&<div className="form-grid">
    {label('الاسم','name','text',{required:true})}{label('الرمز','code','text',{required:true})}
    {active==='companies'&&label('الرقم الضريبي','taxNumber')}
    {active==='currencies'&&label('سعر الصرف مقابل العملة الأساسية','rate','number',{min:'0.000001',step:'any',required:true})}
    {active==='branches'&&<label className="field">الشركة<select value={form.companyId||''} onChange={e=>setForm(p=>({...p,companyId:e.target.value}))}><option value="">اختر الشركة</option>{(rows.companies||[]).map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>}
    {active==='warehouses'&&<label className="field">الفرع<select value={form.branchId||''} onChange={e=>setForm(p=>({...p,branchId:e.target.value}))}><option value="">بدون فرع محدد</option>{(rows.branches||[]).map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>}
   </div>}
   {active==='orders'&&<div className="form-grid">
    <label className="field">نوع المستند<select value={form.type} onChange={e=>setForm(p=>({...p,type:e.target.value}))}><option>عرض سعر</option><option>طلب شراء</option><option>أمر بيع</option></select></label>
    {label('رقم المستند (اختياري)','number')}{label('التاريخ','date','date',{required:true})}
    <label className="field">الحساب<select value={form.contactId||''} onChange={e=>setForm(p=>({...p,contactId:e.target.value}))}><option value="">بدون حساب</option>{contacts.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    {label('القيمة التقديرية','total','number',{min:'0',step:'0.01'})}{label('البيان','note')}
   </div>}
   {active==='production'&&<div className="form-grid">
    {label('التاريخ','date','date',{required:true})}
    <label className="field">المنتج النهائي<select required value={form.productItemId||''} onChange={e=>setForm(p=>({...p,productItemId:e.target.value}))}><option value="">اختر المنتج</option>{items.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
    {label('الكمية المستهدفة','quantity','number',{min:'0.001',step:'0.001',required:true})}{label('ملاحظات','note')}
   </div>}
   {active==='tasks'&&<div className="form-grid">{label('عنوان المهمة','title','text',{required:true})}{label('المسؤول','assignee')}{label('تاريخ الاستحقاق','dueDate','date')}<label className="field">الحالة<select value={form.status} onChange={e=>setForm(p=>({...p,status:e.target.value}))}><option>مفتوحة</option><option>قيد التنفيذ</option><option>مكتملة</option></select></label></div>}
   {active==='documents'&&<div className="form-grid">{label('عنوان المستند','title','text',{required:true})}<label className="field">التصنيف<select value={form.category} onChange={e=>setForm(p=>({...p,category:e.target.value}))}><option>فاتورة</option><option>عقد</option><option>إيصال</option><option>مراسلة</option><option>أخرى</option></select></label><label className="field">الملف<input type="file" required onChange={e=>setForm(p=>({...p,file:e.target.files?.[0]||null}))}/><small>الحد الأقصى 5 ميغابايت لكل ملف.</small></label></div>}
   <button className="primary" disabled={busy}><Plus size={17}/> حفظ {titles[active]}</button>
  </form>
  <section className="panel"><div className="panel-head"><h3>السجلات ({list.length})</h3></div>
   <div className="table-wrap"><table><thead><tr><th>الاسم / الرقم</th><th>التفاصيل</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>
    {list.length?list.slice().reverse().map(row=><tr key={row.id}><td>{row.name||row.title||row.number||row.fileName||row.productName}</td><td>{row.code||row.type||row.category||row.date||row.fileName||row.note||'—'}</td><td>{row.status|| (row.active?'نشط':'—')}</td><td>{active==='documents'?<button className="secondary" onClick={()=>download(row)}><Download size={15}/> تنزيل</button>:<button className="icon-btn danger" onClick={()=>remove(row)}><Trash2 size={15}/></button>}</td></tr>):<tr><td colSpan="4">لا توجد سجلات بعد.</td></tr>}
   </tbody></table></div>
  </section>
 </section>
}