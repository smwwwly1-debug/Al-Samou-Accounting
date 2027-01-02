import test from 'node:test';
import assert from 'node:assert/strict';
import { computePayroll } from './VipOperations.jsx';
test('computes net payroll with allowances and deductions',()=>{assert.deepEqual(computePayroll({baseSalary:1000,allowances:150,deductions:50}),{baseSalary:1000,allowances:150,deductions:50,net:1100})});
test('rejects deductions greater than gross pay',()=>{assert.throws(()=>computePayroll({baseSalary:100,allowances:10,deductions:111}),/INVALID_PAYROLL/)});
test('rejects negative payroll values',()=>{assert.throws(()=>computePayroll({baseSalary:-1}),/INVALID_PAYROLL/)});
