export const ACCOUNT_CODES = Object.freeze({
  CASH: '1000', RECEIVABLES: '1100', INVENTORY: '1200',
  PAYABLES: '2000', SALES: '4000', PURCHASE_RETURNS: '4090',
  SALES_RETURNS: '4095', PURCHASES: '5000', COGS: '5100'
});

const n = value => {
  const result = Number(value);
  if (!Number.isFinite(result)) throw new Error('INVALID_AMOUNT');
  return Math.round((result + Number.EPSILON) * 100) / 100;
};

export function makeJournalEntry({ date, source, sourceId, description, lines }) {
  if (!date || !source || !Array.isArray(lines) || lines.length < 2) throw new Error('INVALID_ENTRY');
  const normalized = lines.map(line => ({
    accountCode: String(line.accountCode || ''),
    debit: n(line.debit || 0),
    credit: n(line.credit || 0),
    contactId: line.contactId ?? null,
    itemId: line.itemId ?? null,
    warehouseId: line.warehouseId ?? null,
    costCenterId: line.costCenterId ?? null,
    currencyCode: line.currencyCode || 'SYP',
    description: line.description || description || ''
  }));
  if (normalized.some(line => !line.accountCode || line.debit < 0 || line.credit < 0 || (line.debit > 0 && line.credit > 0))) {
    throw new Error('INVALID_LINE');
  }
  const debit = n(normalized.reduce((sum, line) => sum + line.debit, 0));
  const credit = n(normalized.reduce((sum, line) => sum + line.credit, 0));
  if (debit <= 0 || debit !== credit) throw new Error('UNBALANCED_ENTRY');
  return { date, source, sourceId: sourceId ?? null, description: description || '', status: 'posted', debit, credit, lines: normalized };
}

export function buildInvoiceJournal(invoice, options = {}) {
  const type = invoice?.type;
  if (!['بيع', 'شراء', 'مرتجع بيع', 'مرتجع شراء'].includes(type)) throw new Error('INVALID_INVOICE_TYPE');
  const total = n(invoice.total);
  const paid = n(invoice.paid || 0);
  const contactId = invoice.contactId ?? null;
  if (total <= 0 || paid < 0 || paid > total || (!contactId && paid !== total)) throw new Error('INVALID_INVOICE_SETTLEMENT');
  const due = n(total - paid);
  const lines = [];
  const add = (accountCode, debit, credit, extra = {}) => lines.push({ accountCode, debit, credit, contactId, ...extra });
  const isSale = type === 'بيع' || type === 'مرتجع بيع';
  const isReturn = type.startsWith('مرتجع');
  const cash = options.cashAccountCode || ACCOUNT_CODES.CASH;
  const receivable = options.receivableAccountCode || ACCOUNT_CODES.RECEIVABLES;
  const payable = options.payableAccountCode || ACCOUNT_CODES.PAYABLES;
  const stock = options.inventoryAccountCode || ACCOUNT_CODES.INVENTORY;

  if (!isReturn && isSale) {
    if (paid) add(cash, paid, 0);
    if (due) add(receivable, due, 0);
    add(options.salesAccountCode || ACCOUNT_CODES.SALES, 0, total);
    const cost = n(invoice.costOfGoods || 0);
    if (cost > 0) { add(options.cogsAccountCode || ACCOUNT_CODES.COGS, cost, 0); add(stock, 0, cost); }
  } else if (!isReturn && !isSale) {
    add(stock, total, 0);
    if (paid) add(cash, 0, paid);
    if (due) add(payable, 0, due);
  } else if (isSale) {
    add(options.salesReturnsAccountCode || ACCOUNT_CODES.SALES_RETURNS, total, 0);
    if (paid) add(cash, 0, paid);
    if (due) add(receivable, 0, due);
    const cost = n(invoice.costOfGoods || 0);
    if (cost > 0) { add(stock, cost, 0); add(options.cogsAccountCode || ACCOUNT_CODES.COGS, 0, cost); }
  } else {
    const returnedCost = n(invoice.costOfGoods ?? total);
    if (paid) add(cash, paid, 0);
    if (due) add(payable, due, 0);
    if (returnedCost > 0) add(stock, 0, returnedCost);
    if (total > returnedCost) add(options.purchaseReturnsAccountCode || ACCOUNT_CODES.PURCHASE_RETURNS, 0, n(total - returnedCost));
    else if (returnedCost > total) add(options.purchaseReturnsAccountCode || ACCOUNT_CODES.PURCHASE_RETURNS, n(returnedCost - total), 0);
  }
  return makeJournalEntry({ date: invoice.date, source: 'invoice', sourceId: invoice.id, description: invoice.number || 'Invoice', lines });
}

export function buildVoucherJournal(voucher, contact) {
  const amount = n(voucher?.amount);
  if (amount <= 0 || !contact?.id || !['قبض', 'صرف'].includes(voucher.type)) throw new Error('INVALID_VOUCHER');
  const cash = voucher.cashAccountCode || ACCOUNT_CODES.CASH;
  const isCustomer = contact.type === 'زبون';
  const lines = voucher.type === 'قبض'
    ? [{ accountCode: cash, debit: amount, credit: 0 }, { accountCode: isCustomer ? ACCOUNT_CODES.RECEIVABLES : ACCOUNT_CODES.PAYABLES, debit: 0, credit: amount, contactId: contact.id }]
    : [{ accountCode: isCustomer ? ACCOUNT_CODES.RECEIVABLES : ACCOUNT_CODES.PAYABLES, debit: amount, credit: 0, contactId: contact.id }, { accountCode: cash, debit: 0, credit: amount }];
  return makeJournalEntry({ date: voucher.date, source: 'voucher', sourceId: voucher.id, description: voucher.note || voucher.type, lines });
}


// Reporting helpers operate on posted journal entries only. Account types may
// be stored in Arabic or English; amounts are normalized to two decimals.
const ACCOUNT_TYPE = Object.freeze({
  asset: ['asset', 'أصول', 'اصل', 'أصل'],
  liability: ['liability', 'خصوم', 'التزامات', 'التزام'],
  equity: ['equity', 'حقوق ملكية', 'رأس مال'],
  revenue: ['revenue', 'income', 'إيراد', 'ايراد', 'دخل'],
  expense: ['expense', 'expenses', 'مصروف', 'مصروفات']
});
const isType = (type, group) => ACCOUNT_TYPE[group].includes(String(type || '').trim().toLowerCase());

function postedLines(entries, { from, to } = {}) {
  return (entries || []).filter(entry => entry?.status === 'posted' &&
    (!from || entry.date >= from) && (!to || entry.date <= to))
    .flatMap(entry => (entry.lines || []).map(line => ({ ...line, date: entry.date, entryId: entry.id ?? null, source: entry.source ?? '' })));
}

export function buildGeneralLedger(entries, accountCode, options = {}) {
  if (!accountCode) throw new Error('ACCOUNT_CODE_REQUIRED');
  const rows = postedLines(entries, options).filter(line => line.accountCode === String(accountCode))
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.entryId).localeCompare(String(b.entryId)));
  let balance = 0;
  return rows.map(line => {
    const debit = n(line.debit || 0), credit = n(line.credit || 0);
    balance = n(balance + debit - credit);
    return { ...line, debit, credit, balance };
  });
}

export function buildTrialBalance(entries, accounts = [], options = {}) {
  const accountMap = new Map(accounts.map(account => [String(account.code), account]));
  const totals = new Map();
  for (const line of postedLines(entries, options)) {
    const code = String(line.accountCode);
    const row = totals.get(code) || { accountCode: code, accountName: accountMap.get(code)?.name || code, debit: 0, credit: 0 };
    row.debit = n(row.debit + n(line.debit || 0));
    row.credit = n(row.credit + n(line.credit || 0));
    totals.set(code, row);
  }
  const rows = [...totals.values()].sort((a, b) => a.accountCode.localeCompare(b.accountCode));
  const debit = n(rows.reduce((sum, row) => sum + row.debit, 0));
  const credit = n(rows.reduce((sum, row) => sum + row.credit, 0));
  return { rows, debit, credit, balanced: debit === credit };
}

export function buildIncomeStatement(entries, accounts = [], options = {}) {
  const totals = buildTrialBalance(entries, accounts, options).rows;
  const revenue = [], expenses = [];
  for (const row of totals) {
    const account = accounts.find(item => String(item.code) === row.accountCode);
    if (!account) continue;
    if (isType(account.type, 'revenue')) revenue.push({ ...row, amount: n(row.credit - row.debit) });
    if (isType(account.type, 'expense')) expenses.push({ ...row, amount: n(row.debit - row.credit) });
  }
  const totalRevenue = n(revenue.reduce((sum, row) => sum + row.amount, 0));
  const totalExpenses = n(expenses.reduce((sum, row) => sum + row.amount, 0));
  return { revenue, expenses, totalRevenue, totalExpenses, netIncome: n(totalRevenue - totalExpenses) };
}

export function buildBalanceSheet(entries, accounts = [], options = {}) {
  const totals = buildTrialBalance(entries, accounts, options).rows;
  const groups = { assets: [], liabilities: [], equity: [] };
  for (const row of totals) {
    const account = accounts.find(item => String(item.code) === row.accountCode);
    if (!account) continue;
    if (isType(account.type, 'asset')) groups.assets.push({ ...row, amount: n(row.debit - row.credit) });
    if (isType(account.type, 'liability')) groups.liabilities.push({ ...row, amount: n(row.credit - row.debit) });
    if (isType(account.type, 'equity')) groups.equity.push({ ...row, amount: n(row.credit - row.debit) });
  }
  const sum = rows => n(rows.reduce((total, row) => total + row.amount, 0));
  const totalAssets = sum(groups.assets), totalLiabilities = sum(groups.liabilities);
  const totalEquity = n(sum(groups.equity) + buildIncomeStatement(entries, accounts, options).netIncome);
  return { ...groups, totalAssets, totalLiabilities, totalEquity, balanced: totalAssets === n(totalLiabilities + totalEquity) };
}


export function buildCashFlowStatement(entries, accounts = [], options = {}) {
  const cashCodes = new Set((options.cashAccountCodes || [ACCOUNT_CODES.CASH]).map(String));
  const accountMap = new Map(accounts.map(account => [String(account.code), account]));
  const totals = {
    operating: { inflows: 0, outflows: 0, net: 0, rows: [] },
    investing: { inflows: 0, outflows: 0, net: 0, rows: [] },
    financing: { inflows: 0, outflows: 0, net: 0, rows: [] }
  };
  for (const entry of (entries || []).filter(item => item?.status === 'posted' &&
    (!options.from || item.date >= options.from) && (!options.to || item.date <= options.to))) {
    const lines = entry.lines || [];
    const cashLines = lines.filter(line => cashCodes.has(String(line.accountCode)));
    if (!cashLines.length) continue;
    const movement = n(cashLines.reduce((sum, line) => sum + n(line.debit || 0) - n(line.credit || 0), 0));
    if (!movement) continue;
    const counterpart = lines.find(line => !cashCodes.has(String(line.accountCode)));
    const account = accountMap.get(String(counterpart?.accountCode || ''));
    const requested = account?.cashFlowActivity || account?.cashFlowType;
    const activity = ['operating', 'investing', 'financing'].includes(requested)
      ? requested
      : (['equity'].includes(String(account?.type || '').toLowerCase()) ||
         ['حقوق ملكية', 'رأس مال'].includes(account?.type) ? 'financing'
        : (account?.isNonCurrentAsset ? 'investing' : 'operating'));
    const bucket = totals[activity];
    const amount = Math.abs(movement);
    if (movement > 0) bucket.inflows = n(bucket.inflows + amount);
    else bucket.outflows = n(bucket.outflows + amount);
    bucket.net = n(bucket.net + movement);
    bucket.rows.push({ date: entry.date, description: entry.description || '', source: entry.source || '', accountCode: counterpart?.accountCode || '', accountName: account?.name || counterpart?.accountCode || '', amount: movement });
  }
  const netChange = n(Object.values(totals).reduce((sum, group) => sum + group.net, 0));
  return { ...totals, netChange, cashAccountCodes: [...cashCodes] };
}
