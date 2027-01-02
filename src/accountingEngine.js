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
