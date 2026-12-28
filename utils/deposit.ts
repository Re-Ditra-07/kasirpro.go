import { Transaction } from '../types';

export function hasDepositTriggerPrefix(rawName?: string): boolean {
  return /^\+/.test(String(rawName || '').trimStart());
}

export function cleanCustomerName(rawName?: string): string {
  return String(rawName || '')
    .trim()
    .replace(/^\++\s*/, '')
    .trim();
}

export function normalizeCustomerMatchKey(rawName?: string): string {
  return cleanCustomerName(rawName)
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function generateDepositCode(existingTransactions: Transaction[] = []): string {
  const existingCodes = new Set(
    existingTransactions
      .map((t) => String(t.depositCode || '').trim().toUpperCase())
      .filter(Boolean)
  );
  for (let i = 0; i < 20; i++) {
    const code = `DEP-${Math.floor(100000 + Math.random() * 900000)}`;
    if (!existingCodes.has(code)) return code;
  }
  return `DEP-${Date.now().toString().slice(-6)}`;
}

export function hasActiveDepositBalance(tx: Transaction): boolean {
  return Boolean(
    tx.isRefund &&
      tx.refundMethod === 'deposit' &&
      tx.status !== 'Voided' &&
      (tx.depositRemainingAmount ?? 0) > 0
  );
}

export function getActiveDeposits(transactions: Transaction[]): Transaction[] {
  return transactions
    .filter(hasActiveDepositBalance)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export function findCustomerActiveDeposits(
  transactions: Transaction[],
  rawCustomerName: string
): Transaction[] {
  const key = normalizeCustomerMatchKey(rawCustomerName);
  if (!key) return [];
  return getActiveDeposits(transactions).filter(
    (tx) => normalizeCustomerMatchKey(tx.customerName) === key
  );
}

export function matchDepositByCode(
  transactions: Transaction[],
  rawCustomerName: string,
  rawCode: string
): Transaction | null {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return null;
  const key = normalizeCustomerMatchKey(rawCustomerName);
  if (!key) return null;
  return (
    getActiveDeposits(transactions).find(
      (tx) =>
        normalizeCustomerMatchKey(tx.customerName) === key &&
        String(tx.depositCode || '').trim().toUpperCase() === code
    ) || null
  );
}
