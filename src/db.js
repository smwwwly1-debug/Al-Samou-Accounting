import Dexie from 'dexie';
export const db=new Dexie('AlSamouAccounting');
db.version(1).stores({items:'++id,&code,&barcode,name,category,updatedAt',contacts:'++id,name,type,phone',invoices:'++id,number,type,contactId,date',movements:'++id,itemId,date,type',vouchers:'++id,type,contactId,date',settings:'&key'});
db.version(2).stores({items:'++id,&code,&barcode,name,category,updatedAt',contacts:'++id,name,type,phone',invoices:'++id,number,type,contactId,date',movements:'++id,itemId,date,type,reference',vouchers:'++id,type,contactId,date,number',settings:'&key',users:'++id,&username,role,active',audit:'++id,date,action,entity,entityId,userId',stockCounts:'++id,date,status'});
export const money=n=>new Intl.NumberFormat('ar-SY',{maximumFractionDigits:2}).format(Number(n)||0);
export const today=()=>{const d=new Date();const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${day}`};