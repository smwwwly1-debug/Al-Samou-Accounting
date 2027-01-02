import Dexie from 'dexie';

const edition = import.meta.env.VITE_EDITION === 'standard' ? 'Standard' : 'Royal';
export const db = new Dexie(`AlSamouAccounting-${edition}`);

db.version(1).stores({
  items: '++id,&code,&barcode,name,category,updatedAt',
  contacts: '++id,name,type,phone',
  invoices: '++id,number,type,contactId,date',
  movements: '++id,itemId,date,type',
  vouchers: '++id,type,contactId,date',
  settings: '&key'
});

db.version(2).stores({
  items: '++id,&code,&barcode,name,category,updatedAt',
  contacts: '++id,name,type,phone',
  invoices: '++id,number,type,contactId,date',
  movements: '++id,itemId,date,type,reference',
  vouchers: '++id,type,contactId,date,number',
  settings: '&key',
  users: '++id,&username,role,active',
  audit: '++id,date,action,entity,entityId,userId',
  stockCounts: '++id,date,status'
});

// Version 3 adds accounting, warehouse, currency and operations tables.
db.version(3).stores({
  items: '++id,&code,&barcode,name,category,updatedAt',
  contacts: '++id,name,type,phone',
  invoices: '++id,number,type,contactId,date',
  movements: '++id,itemId,date,type,reference,warehouseId',
  vouchers: '++id,type,contactId,date,number',
  settings: '&key',
  users: '++id,&username,role,active',
  audit: '++id,date,action,entity,entityId,userId',
  stockCounts: '++id,date,status',
  accounts: '++id,&code,name,type,parentCode,active',
  journalEntries: '++id,&number,date,source,sourceId,status',
  journalLines: '++id,entryId,accountCode,contactId,itemId,warehouseId,costCenterId,currencyCode',
  warehouses: '++id,&code,name,active',
  transfers: '++id,number,date,fromWarehouseId,toWarehouseId,status',
  returns: '++id,number,type,invoiceId,date,contactId,status',
  orders: '++id,number,type,date,contactId,status',
  currencies: '&code,name,active',
  costCenters: '++id,&code,name,active',
  productionOrders: '++id,number,date,productItemId,status',
  cashboxes: '++id,&code,name,currencyCode,active'
});

export const money = value =>
  new Intl.NumberFormat('ar-SY', { maximumFractionDigits: 2 }).format(Number(value) || 0);

export const today = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

 
// Version 4 adds operational records used by the Royal edition modules.
db.version(4).stores({
  items: '++id,&code,&barcode,name,category,updatedAt',
  contacts: '++id,name,type,phone',
  invoices: '++id,number,type,contactId,date',
  movements: '++id,itemId,date,type,reference,warehouseId',
  vouchers: '++id,type,contactId,date,number',
  settings: '&key',
  users: '++id,&username,role,active',
  audit: '++id,date,action,entity,entityId,userId',
  stockCounts: '++id,date,status',
  accounts: '++id,&code,name,type,parentCode,active',
  journalEntries: '++id,&number,date,source,sourceId,status',
  journalLines: '++id,entryId,accountCode,contactId,itemId,warehouseId,costCenterId,currencyCode',
  warehouses: '++id,&code,name,active,branchId',
  transfers: '++id,number,date,fromWarehouseId,toWarehouseId,status',
  returns: '++id,number,type,invoiceId,date,contactId,status',
  orders: '++id,number,type,date,contactId,status',
  currencies: '&code,name,active',
  costCenters: '++id,&code,name,active',
  productionOrders: '++id,number,date,productItemId,status',
  cashboxes: '++id,&code,name,currencyCode,active',
  companies: '++id,&code,name,taxNumber,active',
  branches: '++id,&code,name,companyId,active',
  documents: '++id,title,category,createdAt',
  tasks: '++id,title,status,dueDate,assignee',
  notifications: '++id,type,status,createdAt',
  loginSessions: '++id,userId,startedAt,endedAt',
  stockBatches: '++id,itemId,batchNumber,expiryDate,warehouseId',
  installments: '++id,contactId,invoiceId,dueDate,status',
  backupSchedules: '++id,active,nextRunAt'
});


// Version 5 adds warehouse-specific balances for transfer and stocktake workflows.
db.version(5).stores({
  items: '++id,&code,&barcode,name,category,updatedAt',
  contacts: '++id,name,type,phone',
  invoices: '++id,number,type,contactId,date',
  movements: '++id,itemId,date,type,reference,warehouseId',
  vouchers: '++id,type,contactId,date,number',
  settings: '&key',
  users: '++id,&username,role,active',
  audit: '++id,date,action,entity,entityId,userId',
  stockCounts: '++id,date,status,warehouseId,itemId',
  accounts: '++id,&code,name,type,parentCode,active',
  journalEntries: '++id,&number,date,source,sourceId,status',
  journalLines: '++id,entryId,accountCode,contactId,itemId,warehouseId,costCenterId,currencyCode',
  warehouses: '++id,&code,name,active,branchId',
  transfers: '++id,number,date,fromWarehouseId,toWarehouseId,status,itemId',
  returns: '++id,number,type,invoiceId,date,contactId,status',
  orders: '++id,number,type,date,contactId,status',
  currencies: '&code,name,active',
  costCenters: '++id,&code,name,active',
  productionOrders: '++id,number,date,productItemId,status',
  cashboxes: '++id,&code,name,currencyCode,active',
  companies: '++id,&code,name,taxNumber,active',
  branches: '++id,&code,name,companyId,active',
  documents: '++id,title,category,createdAt',
  tasks: '++id,title,status,dueDate,assignee',
  notifications: '++id,type,status,createdAt',
  loginSessions: '++id,userId,startedAt,endedAt',
  stockBatches: '++id,itemId,batchNumber,expiryDate,warehouseId',
  installments: '++id,contactId,invoiceId,dueDate,status',
  backupSchedules: '++id,active,nextRunAt',
  warehouseStocks: '++id,&[warehouseId+itemId],warehouseId,itemId,updatedAt'
});

 // Version 6 adds HR, payroll, fixed assets, maintenance and distribution workflows.
 db.version(6).stores({
  items: '++id,&code,&barcode,name,category,updatedAt',
  contacts: '++id,name,type,phone',
  invoices: '++id,number,type,contactId,date',
  movements: '++id,itemId,date,type,reference,warehouseId',
  vouchers: '++id,type,contactId,date,number',
  settings: '&key',
  users: '++id,&username,role,active',
  audit: '++id,date,action,entity,entityId,userId',
  stockCounts: '++id,date,status,warehouseId,itemId',
  accounts: '++id,&code,name,type,parentCode,active',
  journalEntries: '++id,&number,date,source,sourceId,status',
  journalLines: '++id,entryId,accountCode,contactId,itemId,warehouseId,costCenterId,currencyCode',
  warehouses: '++id,&code,name,active,branchId',
  transfers: '++id,number,date,fromWarehouseId,toWarehouseId,status,itemId',
  returns: '++id,number,type,invoiceId,date,contactId,status',
  orders: '++id,number,type,date,contactId,status',
  currencies: '&code,name,active',
  costCenters: '++id,&code,name,active',
  productionOrders: '++id,number,date,productItemId,status',
  cashboxes: '++id,&code,name,currencyCode,active',
  companies: '++id,&code,name,taxNumber,active',
  branches: '++id,&code,name,companyId,active',
  documents: '++id,title,category,createdAt',
  tasks: '++id,title,status,dueDate,assignee',
  notifications: '++id,type,status,createdAt',
  loginSessions: '++id,userId,startedAt,endedAt',
  stockBatches: '++id,itemId,batchNumber,expiryDate,warehouseId',
  installments: '++id,contactId,invoiceId,dueDate,status',
  backupSchedules: '++id,active,nextRunAt',
  warehouseStocks: '++id,&[warehouseId+itemId],warehouseId,itemId,updatedAt',
  employees: '++id,employeeNo,name,department,active',
  payrollRuns: '++id,number,employeeId,date,status',
  assets: '++id,assetCode,name,category,status',
  maintenanceOrders: '++id,number,assetId,date,status',
  distributionOrders: '++id,number,contactId,date,status'
 });
