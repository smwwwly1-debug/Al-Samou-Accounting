import test from 'node:test';
import assert from 'node:assert/strict';
import { makeJournalEntry, buildInvoiceJournal, buildVoucherJournal } from './accountingEngine.js';

test('journal entry accepts balanced debit and credit', () => {
  const entry = makeJournalEntry({ date: '2026-01-01', source: 'test', lines: [
    { accountCode: '1000', debit: 10 }, { accountCode: '4000', credit: 10 }
  ]});
  assert.equal(entry.debit, 10);
  assert.equal(entry.credit, 10);
});

test('journal entry rejects imbalance and invalid one-sided lines', () => {
  assert.throws(() => makeJournalEntry({ date: '2026-01-01', source: 'test', lines: [
    { accountCode: '1000', debit: 10 }, { accountCode: '4000', credit: 9 }
  ]}), /UNBALANCED_ENTRY/);
  assert.throws(() => makeJournalEntry({ date: '2026-01-01', source: 'test', lines: [
    { accountCode: '1000', debit: 10, credit: 1 }, { accountCode: '4000', credit: 9 }
  ]}), /INVALID_LINE/);
});

test('credit sale produces balanced receivable and revenue entry', () => {
  const entry = buildInvoiceJournal({ id: 1, type: 'بيع', date: '2026-01-01', total: 120, paid: 20, contactId: 7, costOfGoods: 50 });
  assert.equal(entry.debit, 170);
  assert.equal(entry.credit, 170);
  assert.deepEqual(entry.lines.map(x => [x.accountCode, x.debit, x.credit]), [
    ['1000', 20, 0], ['1100', 100, 0], ['4000', 0, 120], ['5100', 50, 0], ['1200', 0, 50]
  ]);
});

test('cash-only invoice cannot leave an unpaid balance', () => {
  assert.throws(() => buildInvoiceJournal({ type: 'بيع', date: '2026-01-01', total: 100, paid: 50 }), /INVALID_INVOICE_SETTLEMENT/);
});

test('purchase voucher balances payable against cash', () => {
  const entry = buildVoucherJournal({ id: 2, type: 'صرف', date: '2026-01-01', amount: 25 }, { id: 4, type: 'مورد' });
  assert.equal(entry.debit, 25);
  assert.equal(entry.credit, 25);
});


test('purchase return journal balances when refund differs from inventory cost', () => {
  const entry = buildInvoiceJournal({
    id: 9, type: 'مرتجع شراء', date: '2026-01-02',
    total: 120, paid: 20, contactId: 12, costOfGoods: 100
  });
  assert.equal(entry.debit, 120);
  assert.equal(entry.credit, 120);
  assert.deepEqual(entry.lines.map(x => [x.accountCode, x.debit, x.credit]), [
    ['1000', 20, 0],
    ['2000', 100, 0],
    ['1200', 0, 100],
    ['4090', 0, 20]
  ]);
});

test('purchase return with a refund equal to inventory cost does not double-credit returns', () => {
  const entry = buildInvoiceJournal({
    id: 10, type: 'مرتجع شراء', date: '2026-01-03',
    total: 80, paid: 80, contactId: 12, costOfGoods: 80
  });
  assert.equal(entry.debit, 80);
  assert.equal(entry.credit, 80);
  assert.deepEqual(entry.lines.map(x => [x.accountCode, x.debit, x.credit]), [
    ['1000', 80, 0],
    ['1200', 0, 80]
  ]);
});


test('trial balance aggregates posted entries and ignores drafts', async () => {
  const { buildTrialBalance } = await import('./accountingEngine.js');
  const result = buildTrialBalance([
    { status: 'posted', date: '2026-01-01', lines: [{ accountCode: '1000', debit: 100 }, { accountCode: '4000', credit: 100 }] },
    { status: 'draft', date: '2026-01-02', lines: [{ accountCode: '1000', debit: 50 }, { accountCode: '4000', credit: 50 }] }
  ], [{ code: '1000', name: 'الصندوق' }]);
  assert.equal(result.debit, 100);
  assert.equal(result.credit, 100);
  assert.equal(result.balanced, true);
  assert.equal(result.rows[0].accountName, 'الصندوق');
});

test('general ledger returns a chronological running debit-credit balance', async () => {
  const { buildGeneralLedger } = await import('./accountingEngine.js');
  const result = buildGeneralLedger([
    { id: 1, status: 'posted', date: '2026-01-01', lines: [{ accountCode: '1000', debit: 100, credit: 0 }] },
    { id: 2, status: 'posted', date: '2026-01-02', lines: [{ accountCode: '1000', debit: 0, credit: 30 }] }
  ], '1000');
  assert.deepEqual(result.map(row => row.balance), [100, 70]);
});

test('income statement and balance sheet calculate from account types', async () => {
  const { buildIncomeStatement, buildBalanceSheet } = await import('./accountingEngine.js');
  const accounts = [
    { code: '1000', name: 'Cash', type: 'asset' },
    { code: '3000', name: 'Capital', type: 'equity' },
    { code: '4000', name: 'Sales', type: 'revenue' },
    { code: '5000', name: 'Expense', type: 'expense' }
  ];
  const entries = [{ status: 'posted', date: '2026-01-01', lines: [
    { accountCode: '1000', debit: 150, credit: 0 },
    { accountCode: '3000', debit: 0, credit: 100 },
    { accountCode: '4000', debit: 0, credit: 100 },
    { accountCode: '5000', debit: 50, credit: 0 }
  ] }];
  const income = buildIncomeStatement(entries, accounts);
  assert.equal(income.netIncome, 50);
  const sheet = buildBalanceSheet(entries, accounts);
  assert.equal(sheet.totalAssets, 150);
  assert.equal(sheet.totalLiabilities + sheet.totalEquity, 150);
  assert.equal(sheet.balanced, true);
});


test('cash flow statement summarizes posted cash movements by activity', async () => {
  const { buildCashFlowStatement } = await import('./accountingEngine.js');
  const accounts = [
    { code: '4000', name: 'Sales', type: 'revenue' },
    { code: '1500', name: 'Equipment', type: 'asset', isNonCurrentAsset: true },
    { code: '3000', name: 'Capital', type: 'equity' }
  ];
  const entries = [
    { status: 'posted', date: '2026-01-01', source: 'sale', lines: [
      { accountCode: '1000', debit: 100, credit: 0 }, { accountCode: '4000', debit: 0, credit: 100 }
    ] },
    { status: 'posted', date: '2026-01-02', source: 'equipment', lines: [
      { accountCode: '1500', debit: 40, credit: 0 }, { accountCode: '1000', debit: 0, credit: 40 }
    ] },
    { status: 'draft', date: '2026-01-03', lines: [
      { accountCode: '1000', debit: 500, credit: 0 }, { accountCode: '3000', debit: 0, credit: 500 }
    ] }
  ];
  const result = buildCashFlowStatement(entries, accounts);
  assert.equal(result.operating.net, 100);
  assert.equal(result.investing.net, -40);
  assert.equal(result.financing.net, 0);
  assert.equal(result.netChange, 60);
});
