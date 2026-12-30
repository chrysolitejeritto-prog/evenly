const compareIds = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const MAX_EXACT = 15;

/**
 * Pure function: derives net balance (integer paise) per member from expenses.
 * Positive = creditor (is owed money). Negative = debtor (owes money).
 */
export function computeBalances(members, expenses) {
  const balances = {};
  for (const m of members) {
    balances[m.id] = 0;
  }

  for (const exp of expenses) {
    const { paidBy, amountPaise, participants } = exp;

    if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
      throw new Error('Expense amountPaise must be a positive integer.');
    }
    if (!Object.hasOwn(balances, paidBy)) {
      throw new Error(`Unknown payer ID: ${paidBy}`);
    }
    if (!Array.isArray(participants) || participants.length === 0) {
      throw new Error('Expense must have at least one participant.');
    }

    const uniqueSorted = [...new Set(participants)].sort(compareIds);

    for (const id of uniqueSorted) {
      if (!Object.hasOwn(balances, id)) {
        throw new Error(`Unknown participant ID: ${id}`);
      }
    }

    balances[paidBy] += amountPaise;

    const n = uniqueSorted.length;
    const base = Math.floor(amountPaise / n);
    const remainder = amountPaise % n;

    uniqueSorted.forEach((id, idx) => {
      const share = base + (idx < remainder ? 1 : 0);
      balances[id] -= share;
    });
  }

  return balances;
}

function greedy(entries) {
  const byAmountDesc = (a, b) => b.amount - a.amount || compareIds(a.id, b.id);
  const toItem = ([id, bal]) => ({ id, amount: Math.abs(bal) });
  const creditors = entries.filter(([, b]) => b > 0).map(toItem).sort(byAmountDesc);
  const debtors = entries.filter(([, b]) => b < 0).map(toItem).sort(byAmountDesc);

  const transfers = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount);
    transfers.push({ from: debtors[i].id, to: creditors[j].id, amountPaise: amount });
    debtors[i].amount -= amount;
    creditors[j].amount -= amount;
    if (debtors[i].amount === 0) i += 1;
    if (creditors[j].amount === 0) j += 1;
  }
  return transfers;
}

// Splits balances into as many zero-sum groups as possible.
function zeroSumGroups(entries) {
  const size = 1 << entries.length;
  const sum = new Array(size).fill(0);
  const best = new Array(size).fill(0);

  for (let mask = 1; mask < size; mask++) {
    for (let i = 0; i < entries.length; i++) {
      if (!(mask & (1 << i))) continue;
      const prev = mask ^ (1 << i);
      sum[mask] = sum[prev] + entries[i][1];
      best[mask] = Math.max(best[mask], best[prev]);
    }
    if (sum[mask] === 0) best[mask] += 1;
  }

  const groups = [];
  let group = [];
  let mask = size - 1;
  while (mask) {
    const target = best[mask] - (sum[mask] === 0 ? 1 : 0);
    const i = entries.findIndex(
      (_, k) => mask & (1 << k) && best[mask ^ (1 << k)] === target
    );
    group.push(entries[i]);
    mask ^= 1 << i;
    if (sum[mask] === 0) {
      groups.push(group);
      group = [];
    }
  }
  return groups;
}

/**
 * Minimum transfers for up to 15 non-zero balances;
 * plain greedy above that.
 */
export function simplifyTransfers(balances) {
  const entries = Object.entries(balances)
    .filter(([, b]) => b !== 0)
    .sort(([a], [b]) => compareIds(a, b));

  const total = entries.reduce((acc, [, b]) => acc + b, 0);
  if (!entries.every(([, b]) => Number.isSafeInteger(b)) || total !== 0) {
    throw new Error('Balances must be integers that sum to zero.');
  }

  if (entries.length > MAX_EXACT) return greedy(entries);
  return zeroSumGroups(entries).flatMap(greedy);
}
