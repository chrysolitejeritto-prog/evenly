import assert from 'node:assert/strict';
import { parseToPaise, formatPaise } from './format.js';
import { computeBalances, simplifyTransfers } from './settle.js';

// 1. parseToPaise
assert.equal(parseToPaise('100'), 10000);
assert.equal(parseToPaise('1,200.50'), 120050);
assert.equal(parseToPaise('99.5'), 9950);
assert.throws(() => parseToPaise('0'));
assert.throws(() => parseToPaise('-10'));
assert.throws(() => parseToPaise('10.123'));

// 2. formatPaise
assert.equal(formatPaise(123450), '₹1,234.50');
assert.equal(formatPaise(-500), '-₹5.00');

// 3. ₹100 split 3 ways + zero-sum invariant
const members = [
  { id: 'm1', name: 'Alice' },
  { id: 'm2', name: 'Bob' },
  { id: 'm3', name: 'Charlie' },
];
const expenses = [
  { paidBy: 'm1', amountPaise: 10000, participants: ['m3', 'm1', 'm2'] },
];
const balances = computeBalances(members, expenses);
assert.equal(balances.m1, 6666);
assert.equal(balances.m2, -3333);
assert.equal(balances.m3, -3333);
assert.equal(balances.m1 + balances.m2 + balances.m3, 0);
assert.equal(simplifyTransfers(balances).length, 2);

// 4. Exact minimum test: +600, +400, -400, -300, -300 -> 3 transfers (not 4!)
const t4 = simplifyTransfers({ a: 600, b: 400, c: -400, d: -300, e: -300 });
assert.equal(t4.length, 3);

// 5. Rejects bad balances that don't sum to 0
assert.throws(() => simplifyTransfers({ a: 100, b: -50 }));

console.log('All tests passed! Exact minimum transfers:', t4);
