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
