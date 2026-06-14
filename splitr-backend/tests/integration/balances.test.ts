import { describe, it, expect } from 'vitest';

/**
 * Integration test for balance computation.
 * Requires a running PostgreSQL instance with seeded data.
 */

describe('Balance Computation Integration', () => {
  it.todo('should compute correct net balances from expense_splits');
  it.todo('should include settlement offsets in net balance');
  it.todo('should scope balances by membership dates (Sam joined mid-April)');
  it.todo('should exclude Meera from April expenses (left March 31)');
  it.todo('should convert USD expenses to INR for balance computation');
  it.todo('should produce minimum transactions via debt simplifier');
  it.todo('should return correct drill-down between Rohan and Aisha');
  it.todo('should return empty state when no expenses exist');
  it.todo('should exclude guest shares from balance math');
});
