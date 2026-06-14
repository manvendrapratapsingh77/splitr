import { describe, it, expect } from 'vitest';
import { detectAnomalies, type MemberInfo } from '../../src/modules/import/anomaly-detector.js';
import { normalizeRow, type RawCsvRow } from '../../src/modules/import/csv-parser.js';

// ─── Test Helpers ───

const members: MemberInfo[] = [
  { userId: 'u1', displayName: 'Aisha', email: 'aisha@test.com', joinedAt: '2026-01-01', leftAt: null },
  { userId: 'u2', displayName: 'Rohan', email: 'rohan@test.com', joinedAt: '2026-01-01', leftAt: null },
  { userId: 'u3', displayName: 'Priya', email: 'priya@test.com', joinedAt: '2026-01-01', leftAt: null },
  { userId: 'u4', displayName: 'Meera', email: 'meera@test.com', joinedAt: '2026-01-01', leftAt: '2026-03-31' },
  { userId: 'u5', displayName: 'Dev', email: 'dev@test.com', joinedAt: '2026-01-01', leftAt: null },
  { userId: 'u6', displayName: 'Sam', email: 'sam@test.com', joinedAt: '2026-04-08', leftAt: null },
];

const membersByName = new Map<string, MemberInfo>();
for (const m of members) {
  membersByName.set(m.displayName.toLowerCase(), m);
}

function makeRow(overrides: Partial<RawCsvRow>, rowNum = 2): ReturnType<typeof normalizeRow> {
  const raw: RawCsvRow = {
    date: '01-02-2026',
    description: 'Test expense',
    paid_by: 'Aisha',
    amount: '1000',
    currency: 'INR',
    split_type: 'equal',
    split_with: 'Aisha;Rohan;Priya;Meera',
    split_details: '',
    notes: '',
    ...overrides,
  };
  return normalizeRow(raw, rowNum);
}

function detect(row: ReturnType<typeof normalizeRow>, allRows?: ReturnType<typeof normalizeRow>[]) {
  const rows = allRows ?? [row];
  const idx = rows.indexOf(row);
  return detectAnomalies(row, {
    allRows: rows,
    members,
    membersByName,
    currentRowIndex: idx >= 0 ? idx : 0,
  });
}

// ─── Tests ───

describe('Detector 1: Missing Date', () => {
  it('flags missing date as blocking', () => {
    const row = makeRow({ date: '' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'MISSING_DATE')).toBe(true);
    expect(anomalies.find(a => a.anomalyType === 'MISSING_DATE')?.severity).toBe('blocking');
  });
});

describe('Detector 2: Ambiguous Date', () => {
  it('detects Mar-14 format', () => {
    const row = makeRow({ date: 'Mar-14' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'DATE_FORMAT')).toBe(true);
  });

  it('detects DD-MM ambiguity when both ≤ 12', () => {
    const row = makeRow({ date: '04-05' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'DATE_AMBIGUOUS')).toBe(true);
  });
});

describe('Detector 3: Missing Payer', () => {
  it('flags missing payer as blocking', () => {
    const row = makeRow({ paid_by: '' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'MISSING_PAYER')).toBe(true);
    expect(anomalies.find(a => a.anomalyType === 'MISSING_PAYER')?.severity).toBe('blocking');
  });
});

describe('Detector 4: Missing Currency', () => {
  it('defaults to INR when currency is empty', () => {
    const row = makeRow({ currency: '' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'MISSING_CURRENCY')).toBe(true);
    expect(anomalies.find(a => a.anomalyType === 'MISSING_CURRENCY')?.autoAction).toContain('INR');
  });
});

describe('Detector 5: Comma in Amount', () => {
  it('strips commas from amount', () => {
    const row = makeRow({ amount: '1,200' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'COMMA_IN_AMOUNT')).toBe(true);
    expect(anomalies.find(a => a.anomalyType === 'COMMA_IN_AMOUNT')?.severity).toBe('info');
  });
});

describe('Detector 6: Zero Amount', () => {
  it('flags zero amount for skipping', () => {
    const row = makeRow({ amount: '0' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'ZERO_AMOUNT')).toBe(true);
  });
});

describe('Detector 7: Negative Amount', () => {
  it('treats negative + "refund" keyword as refund (info)', () => {
    const row = makeRow({ amount: '-30', description: 'Parasailing refund' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'NEGATIVE_AMOUNT_REFUND')).toBe(true);
    expect(anomalies.find(a => a.anomalyType === 'NEGATIVE_AMOUNT_REFUND')?.severity).toBe('info');
  });

  it('flags negative without refund keyword as error', () => {
    const row = makeRow({ amount: '-30', description: 'Some expense' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'NEGATIVE_AMOUNT')).toBe(true);
    expect(anomalies.find(a => a.anomalyType === 'NEGATIVE_AMOUNT')?.severity).toBe('error');
  });
});

describe('Detector 8: Sub-Rupee Amount', () => {
  it('rounds 899.995 to 900.00 using ROUND_HALF_UP', () => {
    const row = makeRow({ amount: '899.995' });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'SUB_RUPEE_AMOUNT')).toBe(true);
    const fix = anomalies.find(a => a.anomalyType === 'SUB_RUPEE_AMOUNT');
    expect(fix?.suggestedFix?.amount).toBe(900.00);
  });
});

describe('Detector 9: Exact Duplicate', () => {
  it('detects exact duplicate rows', () => {
    const row1 = makeRow({
      date: '08-02-2026',
      description: 'Dinner at Marina Bites',
      paid_by: 'Dev',
      amount: '3200',
      split_with: 'Aisha;Rohan;Priya;Dev',
    }, 5);
    const row2 = makeRow({
      date: '08-02-2026',
      description: 'dinner - marina bites',
      paid_by: 'Dev',
      amount: '3200',
      split_with: 'Aisha;Rohan;Priya;Dev',
    }, 6);

    const anomalies = detect(row2, [row1, row2]);
    expect(anomalies.some(a => a.anomalyType === 'EXACT_DUPLICATE')).toBe(true);
  });
});

describe('Detector 12: Settlement Row', () => {
  it('detects settlement from blank split_type + keyword', () => {
    const row = makeRow({
      description: 'Rohan paid Aisha back',
      split_type: '',
      notes: 'this is a settlement not an expense??',
    });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'SETTLEMENT_MISCLASSIFIED')).toBe(true);
  });
});

describe('Detector 13: Deposit Row', () => {
  it('detects deposit row', () => {
    const row = makeRow({
      description: 'Sam deposit share',
      split_with: 'Aisha',
    });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'DEPOSIT_MISCLASSIFIED')).toBe(true);
  });
});

describe('Detector 14: Percentage Overflow', () => {
  it('flags percentages summing to > 100', () => {
    const row = makeRow({
      split_type: 'percentage',
      split_details: 'Aisha 30%; Rohan 30%; Priya 30%; Meera 20%',
    });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'PERCENTAGE_OVERFLOW')).toBe(true);
    expect(anomalies.find(a => a.anomalyType === 'PERCENTAGE_OVERFLOW')?.severity).toBe('blocking');
  });
});

describe('Detector 15: Conflicting Metadata', () => {
  it('flags equal split with share_details', () => {
    const row = makeRow({
      split_type: 'equal',
      split_details: 'Aisha 1; Rohan 1; Priya 1; Sam 1',
    });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'METADATA_CONFLICT')).toBe(true);
    expect(anomalies.find(a => a.anomalyType === 'METADATA_CONFLICT')?.severity).toBe('info');
  });
});

describe('Detector 16: Inactive Member', () => {
  it('flags Meera in April (left March 31)', () => {
    const row = makeRow({
      date: '02-04-2026',
      split_with: 'Aisha;Rohan;Priya;Meera',
    });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'INACTIVE_MEMBER')).toBe(true);
  });

  it('does NOT flag Meera on March 31 (inclusive left_at)', () => {
    const row = makeRow({
      date: '31-03-2026',
      split_with: 'Aisha;Rohan;Priya;Meera',
    });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'INACTIVE_MEMBER')).toBe(false);
  });

  it('does NOT flag Meera on March 28 (farewell dinner)', () => {
    const row = makeRow({
      date: '28-03-2026',
      split_with: 'Aisha;Rohan;Priya;Meera',
    });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'INACTIVE_MEMBER')).toBe(false);
  });
});

describe('Detector 17: Unknown Member', () => {
  it('detects truly unknown member (Kabir)', () => {
    const row = makeRow({
      split_with: "Aisha;Rohan;Priya;Dev;Dev's friend Kabir",
    });
    const anomalies = detect(row);
    expect(anomalies.some(a => a.anomalyType === 'UNKNOWN_MEMBER')).toBe(true);
  });
});
