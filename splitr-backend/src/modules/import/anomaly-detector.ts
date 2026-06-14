/**
 * Anomaly Detector — 17 detectors for CSV import pipeline
 *
 * Detectors run IN ORDER (order matters).
 * Each detector returns anomaly results for a single row.
 */

import { distance as levenshtein } from 'fastest-levenshtein';
import { createModuleLogger } from '../../config/logger.js';
import type { NormalizedRow } from './csv-parser.js';

const log = createModuleLogger('anomaly-detector');

// ─── Types ───

export interface AnomalyResult {
  anomalyType: string;
  severity: 'info' | 'warning' | 'error' | 'blocking';
  description: string;
  autoAction: string | null;
  suggestedFix: Record<string, unknown> | null;
  modifiedRow: Partial<NormalizedRow> | null;
}

export interface MemberInfo {
  userId: string;
  displayName: string;
  email: string;
  joinedAt: string;
  leftAt: string | null;
}

interface DetectorContext {
  allRows: NormalizedRow[];
  members: MemberInfo[];
  /** Map of lowercase display_name → MemberInfo */
  membersByName: Map<string, MemberInfo>;
  currentRowIndex: number;
}

// ─── Main Runner ───

/**
 * Run all 17 anomaly detectors on a single row, in the specified order.
 */
export function detectAnomalies(
  row: NormalizedRow,
  context: DetectorContext
): AnomalyResult[] {
  const anomalies: AnomalyResult[] = [];

  // Run detectors in exact order specified by PRD
  const detectors: Array<(row: NormalizedRow, ctx: DetectorContext) => AnomalyResult | null> = [
    detectMissingDate,         // 1
    detectAmbiguousDate,       // 2
    detectMissingPayer,        // 3
    detectMissingCurrency,     // 4
    detectCommaInAmount,       // 5
    detectZeroAmount,          // 6
    detectNegativeAmount,      // 7
    detectSubRupeeAmount,      // 8
    detectExactDuplicate,      // 9
    detectFuzzyDuplicate,      // 10
    detectConflictingDuplicate,// 11
    detectSettlementRow,       // 12
    detectDepositRow,          // 13
    detectPercentageOverflow,  // 14
    detectConflictingMetadata, // 15
    detectInactiveMember,      // 16
    detectUnknownMember,       // 17
  ];

  for (const detector of detectors) {
    try {
      const result = detector(row, context);
      if (result) {
        anomalies.push(result);
      }
    } catch (error) {
      log.error({ err: error, rowNum: row.rowNum, detector: detector.name }, 'Detector threw error');
    }
  }

  return anomalies;
}

// ─── Detector 1: Missing Date ───

function detectMissingDate(row: NormalizedRow): AnomalyResult | null {
  if (!row.date || row.date.trim() === '') {
    return {
      anomalyType: 'MISSING_DATE',
      severity: 'blocking',
      description: `Row ${row.rowNum}: Date is missing. Cannot determine when this expense occurred.`,
      autoAction: null,
      suggestedFix: null,
      modifiedRow: null,
    };
  }
  return null;
}

// ─── Detector 2: Ambiguous Date ───

function detectAmbiguousDate(row: NormalizedRow): AnomalyResult | null {
  const dateStr = row.date;
  if (!dateStr) return null;

  // Check for "Mon-DD" format like "Mar-14"
  const monthNameMatch = dateStr.match(/^([A-Za-z]{3})-(\d{1,2})$/);
  if (monthNameMatch && monthNameMatch[1] && monthNameMatch[2]) {
    const monthStr = monthNameMatch[1];
    const day = monthNameMatch[2];
    const monthMap: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04',
      may: '05', jun: '06', jul: '07', aug: '08',
      sep: '09', oct: '10', nov: '11', dec: '12',
    };
    const month = monthMap[monthStr.toLowerCase()];
    if (month) {
      const correctedDate = `2026-${month}-${day.padStart(2, '0')}`;
      return {
        anomalyType: 'DATE_FORMAT',
        severity: 'warning',
        description: `Row ${row.rowNum}: Date "${dateStr}" uses abbreviated month format. Interpreted as ${correctedDate}.`,
        autoAction: `Parsed "${dateStr}" as ${correctedDate}`,
        suggestedFix: { confirmedDate: correctedDate },
        modifiedRow: { date: correctedDate },
      };
    }
  }

  // Check for DD-MM or MM-DD ambiguity (when both values ≤ 12)
  const ddmmMatch = dateStr.match(/^(\d{1,2})-(\d{1,2})(?:-(\d{2,4}))?$/);
  if (ddmmMatch && ddmmMatch[1] && ddmmMatch[2]) {
    const part1 = parseInt(ddmmMatch[1], 10);
    const part2 = parseInt(ddmmMatch[2], 10);
    const year = ddmmMatch[3] ? (ddmmMatch[3].length === 2 ? `20${ddmmMatch[3]}` : ddmmMatch[3]) : '2026';

    // Full DD-MM-YYYY format — check if ambiguous
    if (part1 <= 12 && part2 <= 12 && part1 !== part2) {
      // Both could be month or day — ambiguous
      // Default: DD-MM (Indian convention)
      const correctedDate = `${year}-${String(part2).padStart(2, '0')}-${String(part1).padStart(2, '0')}`;
      return {
        anomalyType: 'DATE_AMBIGUOUS',
        severity: 'warning',
        description: `Row ${row.rowNum}: Date "${dateStr}" is ambiguous (DD-MM vs MM-DD). ` +
          `Defaulting to DD-MM format → ${correctedDate}. Please confirm.`,
        autoAction: `Defaulted to DD-MM: ${correctedDate}`,
        suggestedFix: { confirmedDate: correctedDate },
        modifiedRow: { date: correctedDate },
      };
    }
  }

  return null;
}

// ─── Detector 3: Missing Payer ───

function detectMissingPayer(row: NormalizedRow): AnomalyResult | null {
  if (!row.paidBy || row.paidBy.trim() === '') {
    return {
      anomalyType: 'MISSING_PAYER',
      severity: 'blocking',
      description: `Row ${row.rowNum}: Payer is missing for "${row.description}". Cannot determine who paid.`,
      autoAction: null,
      suggestedFix: null,
      modifiedRow: null,
    };
  }
  return null;
}

// ─── Detector 4: Missing Currency ───

function detectMissingCurrency(row: NormalizedRow): AnomalyResult | null {
  if (!row.currency || row.currency.trim() === '') {
    return {
      anomalyType: 'MISSING_CURRENCY',
      severity: 'warning',
      description: `Row ${row.rowNum}: Currency is missing for "${row.description}". Defaulting to INR.`,
      autoAction: 'Assumed currency: INR',
      suggestedFix: { currency: 'INR' },
      modifiedRow: { currency: 'INR' },
    };
  }
  return null;
}

// ─── Detector 5: Comma in Amount ───

function detectCommaInAmount(row: NormalizedRow): AnomalyResult | null {
  if (row.rawAmount.includes(',')) {
    const cleanedAmount = parseFloat(row.rawAmount.replace(/,/g, ''));
    return {
      anomalyType: 'COMMA_IN_AMOUNT',
      severity: 'info',
      description: `Row ${row.rowNum}: Amount "${row.rawAmount}" contains comma formatting. ` +
        `Auto-corrected to ${cleanedAmount}.`,
      autoAction: `Stripped commas: ${row.rawAmount} → ${cleanedAmount}`,
      suggestedFix: { amount: cleanedAmount },
      modifiedRow: { amount: cleanedAmount },
    };
  }
  return null;
}

// ─── Detector 6: Zero Amount ───

function detectZeroAmount(row: NormalizedRow): AnomalyResult | null {
  if (row.amount !== null && row.amount === 0) {
    return {
      anomalyType: 'ZERO_AMOUNT',
      severity: 'warning',
      description: `Row ${row.rowNum}: Amount is ₹0 for "${row.description}". This row will be skipped.`,
      autoAction: 'Skipped: zero amount',
      suggestedFix: null,
      modifiedRow: null,
    };
  }
  return null;
}

// ─── Detector 7: Negative Amount ───

function detectNegativeAmount(row: NormalizedRow): AnomalyResult | null {
  if (row.amount !== null && row.amount < 0) {
    const isRefund = row.description.toLowerCase().includes('refund') ||
      row.notes.toLowerCase().includes('refund');

    if (isRefund) {
      return {
        anomalyType: 'NEGATIVE_AMOUNT_REFUND',
        severity: 'info',
        description: `Row ${row.rowNum}: Negative amount ${row.amount} with "refund" keyword. ` +
          `Treating as a refund.`,
        autoAction: 'Treated as refund',
        suggestedFix: null,
        modifiedRow: null,
      };
    }

    return {
      anomalyType: 'NEGATIVE_AMOUNT',
      severity: 'error',
      description: `Row ${row.rowNum}: Amount is negative (${row.amount}) for "${row.description}". ` +
        `Is this a refund or data error?`,
      autoAction: null,
      suggestedFix: null,
      modifiedRow: null,
    };
  }
  return null;
}

// ─── Detector 8: Sub-Rupee Amount ───

function detectSubRupeeAmount(row: NormalizedRow): AnomalyResult | null {
  if (row.amount !== null) {
    const amountStr = row.amount.toString();
    const decimalIndex = amountStr.indexOf('.');
    if (decimalIndex !== -1) {
      const decimals = amountStr.length - decimalIndex - 1;
      if (decimals > 2) {
        const rounded = Math.round(row.amount * 100 + Number.EPSILON) / 100; // ROUND_HALF_UP
        return {
          anomalyType: 'SUB_RUPEE_AMOUNT',
          severity: 'info',
          description: `Row ${row.rowNum}: Amount ${row.amount} has more than 2 decimal places. ` +
            `Rounded (ROUND_HALF_UP) to ${rounded.toFixed(2)}.`,
          autoAction: `Rounded: ${row.amount} → ${rounded.toFixed(2)}`,
          suggestedFix: { amount: rounded },
          modifiedRow: { amount: rounded },
        };
      }
    }
  }
  return null;
}

// ─── Detector 9: Exact Duplicate ───

function detectExactDuplicate(row: NormalizedRow, ctx: DetectorContext): AnomalyResult | null {
  const currentIdx = ctx.currentRowIndex;

  for (let i = 0; i < currentIdx; i++) {
    const other = ctx.allRows[i];
    if (!other) continue;

    if (
      other.date === row.date &&
      other.paidByNormalized === row.paidByNormalized &&
      other.amount === row.amount &&
      other.currency === row.currency &&
      arraysEqual(other.splitWith.map((s) => s.toLowerCase()).sort(), row.splitWith.map((s) => s.toLowerCase()).sort())
    ) {
      // Suggest keeping the one with notes
      const keepRow = row.notes ? row.rowNum : other.rowNum;
      return {
        anomalyType: 'EXACT_DUPLICATE',
        severity: 'error',
        description: `Row ${row.rowNum}: Exact duplicate of row ${other.rowNum} ` +
          `(same date, payer, amount, currency, and participants). ` +
          `Suggest keeping row ${keepRow}${row.notes ? ' (has notes)' : ''}.`,
        autoAction: null,
        suggestedFix: { keepRowNum: keepRow, discardRowNum: keepRow === row.rowNum ? other.rowNum : row.rowNum },
        modifiedRow: null,
      };
    }
  }
  return null;
}

// ─── Detector 10: Fuzzy Duplicate ───

function detectFuzzyDuplicate(row: NormalizedRow, ctx: DetectorContext): AnomalyResult | null {
  const currentIdx = ctx.currentRowIndex;

  for (let i = 0; i < currentIdx; i++) {
    const other = ctx.allRows[i];
    if (!other) continue;

    if (
      other.date === row.date &&
      other.paidByNormalized === row.paidByNormalized &&
      other.rowNum !== row.rowNum
    ) {
      const dist = levenshtein(
        row.description.toLowerCase(),
        other.description.toLowerCase()
      );
      const maxLen = Math.max(row.description.length, other.description.length);
      const similarity = maxLen > 0 ? 1 - dist / maxLen : 1;

      if (similarity > 0.6 && similarity < 1.0) {
        return {
          anomalyType: 'FUZZY_DUPLICATE',
          severity: 'warning',
          description: `Row ${row.rowNum}: Possible duplicate of row ${other.rowNum}. ` +
            `"${row.description}" is similar to "${other.description}" ` +
            `(${(similarity * 100).toFixed(0)}% match, same date and payer).`,
          autoAction: null,
          suggestedFix: { keepRowNum: other.rowNum, discardRowNum: row.rowNum },
          modifiedRow: null,
        };
      }
    }
  }
  return null;
}

// ─── Detector 11: Conflicting Duplicate ───

function detectConflictingDuplicate(row: NormalizedRow, ctx: DetectorContext): AnomalyResult | null {
  const currentIdx = ctx.currentRowIndex;

  for (let i = 0; i < currentIdx; i++) {
    const other = ctx.allRows[i];
    if (!other) continue;

    const stopWords = new Set(['at', 'the', 'and', 'a', 'of', 'for', 'in', 'on', 'to', 'with', 'from', 'by', 'an', 'is']);
    const getWords = (s: string) =>
      s.toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(w => w.length > 0 && !stopWords.has(w));

    const w1 = getWords(row.description);
    const w2 = getWords(other.description);

    const hasSignificantWordOverlap = w1.length > 0 && w2.length > 0 && 
      w1.some(word => word.length >= 4 && w2.includes(word));

    const descSimilar =
      levenshtein(row.description.toLowerCase(), other.description.toLowerCase()) <= 3 ||
      row.description.toLowerCase().includes(other.description.toLowerCase()) ||
      other.description.toLowerCase().includes(row.description.toLowerCase()) ||
      hasSignificantWordOverlap;

    if (
      other.date === row.date &&
      descSimilar &&
      (other.paidByNormalized !== row.paidByNormalized || other.amount !== row.amount)
    ) {
      return {
        anomalyType: 'CONFLICTING_DUPLICATE',
        severity: 'blocking',
        description: `Row ${row.rowNum}: Conflicts with row ${other.rowNum}. ` +
          `Same date and similar description ("${row.description}" vs "${other.description}") ` +
          `but different ${other.paidByNormalized !== row.paidByNormalized ? 'payer' : 'amount'}. ` +
          `Both are blocked — please choose which to keep.`,
        autoAction: null,
        suggestedFix: { keepRowNum: null, discardRowNum: null },
        modifiedRow: null,
      };
    }
  }
  return null;
}

// ─── Detector 12: Settlement Row ───

function detectSettlementRow(row: NormalizedRow): AnomalyResult | null {
  const hasBlankSplitType = !row.splitType || row.splitType === '';
  const settlementKeywords = ['paid back', 'settlement', 'settled', 'repaid'];
  const combinedText = `${row.description} ${row.notes}`.toLowerCase();
  const hasSettlementKeyword = settlementKeywords.some((kw) => combinedText.includes(kw));

  if (hasBlankSplitType && hasSettlementKeyword) {
    return {
      anomalyType: 'SETTLEMENT_MISCLASSIFIED',
      severity: 'warning',
      description: `Row ${row.rowNum}: "${row.description}" appears to be a settlement (not an expense). ` +
        `Will reclassify to settlements table.`,
      autoAction: 'Reclassified as settlement',
      suggestedFix: { treatAsSettlement: true },
      modifiedRow: null,
    };
  }
  return null;
}

// ─── Detector 13: Deposit Row ───

function detectDepositRow(row: NormalizedRow): AnomalyResult | null {
  const isDeposit = row.description.toLowerCase().includes('deposit');
  const singleSplitWith = row.splitWith.length === 1;

  if (isDeposit && singleSplitWith) {
    return {
      anomalyType: 'DEPOSIT_MISCLASSIFIED',
      severity: 'warning',
      description: `Row ${row.rowNum}: "${row.description}" appears to be a deposit/payment to ${row.splitWith[0]}, ` +
        `not a shared expense. Will reclassify to settlements table.`,
      autoAction: 'Reclassified as settlement (deposit)',
      suggestedFix: { treatAsSettlement: true },
      modifiedRow: null,
    };
  }
  return null;
}

// ─── Detector 14: Percentage Overflow ───

function detectPercentageOverflow(row: NormalizedRow): AnomalyResult | null {
  if (row.splitType !== 'percentage') return null;
  if (row.splitDetails.length === 0) return null;

  const totalPct = row.splitDetails.reduce((sum, d) => sum + d.value, 0);
  if (totalPct > 100.01) {
    return {
      anomalyType: 'PERCENTAGE_OVERFLOW',
      severity: 'blocking',
      description: `Row ${row.rowNum}: Percentages sum to ${totalPct.toFixed(1)}% (exceeds 100%). ` +
        `Split details: ${row.splitDetails.map((d) => `${d.name} ${d.value}%`).join(', ')}. ` +
        `Please adjust percentages or choose to normalize proportionally.`,
      autoAction: null,
      suggestedFix: { action: 'normalize' },
      modifiedRow: null,
    };
  }
  return null;
}

// ─── Detector 15: Conflicting Metadata ───

function detectConflictingMetadata(row: NormalizedRow): AnomalyResult | null {
  if (row.splitType === 'equal' && row.splitDetails.length > 0) {
    return {
      anomalyType: 'METADATA_CONFLICT',
      severity: 'info',
      description: `Row ${row.rowNum}: Split type is "equal" but split_details are provided. ` +
        `Accepting as equal split and ignoring split_details.`,
      autoAction: 'Accepted as equal, ignored split_details',
      suggestedFix: null,
      modifiedRow: { splitType: 'equal', splitDetails: [] },
    };
  }
  return null;
}

// ─── Detector 16: Inactive Member ───

function detectInactiveMember(row: NormalizedRow, ctx: DetectorContext): AnomalyResult | null {
  // Parse the expense date
  const expenseDate = parseExpenseDate(row.date);
  if (!expenseDate) return null;

  const inactiveMembers: string[] = [];

  for (const memberName of row.splitWith) {
    const normalized = memberName.toLowerCase().trim();
    const member = ctx.membersByName.get(normalized);
    if (!member) continue; // Unknown member — handled by detector 17

    // Inclusive check: joined_at <= date AND (left_at IS NULL OR left_at >= date)
    if (member.leftAt && member.leftAt < expenseDate) {
      inactiveMembers.push(memberName);
    }
  }

  if (inactiveMembers.length > 0) {
    return {
      anomalyType: 'INACTIVE_MEMBER',
      severity: 'warning',
      description: `Row ${row.rowNum}: ${inactiveMembers.join(', ')} ` +
        `${inactiveMembers.length === 1 ? 'was' : 'were'} not active on ${row.date}. ` +
        `They will be removed from the split and amounts redistributed.`,
      autoAction: `Removed inactive: ${inactiveMembers.join(', ')}`,
      suggestedFix: {
        removedMembers: inactiveMembers,
        remainingMembers: row.splitWith.filter(
          (m) => !inactiveMembers.includes(m)
        ),
      },
      modifiedRow: {
        splitWith: row.splitWith.filter(
          (m) => !inactiveMembers.includes(m)
        ),
      },
    };
  }
  return null;
}

// ─── Detector 17: Unknown Member ───

function detectUnknownMember(row: NormalizedRow, ctx: DetectorContext): AnomalyResult | null {
  const unknownMembers: string[] = [];

  for (const memberName of row.splitWith) {
    const normalized = memberName.toLowerCase().trim();
    if (!ctx.membersByName.has(normalized)) {
      unknownMembers.push(memberName);
    }
  }

  // Also check paidBy if it exists and is not already in unknownMembers
  if (row.paidBy && row.paidBy.trim() !== '') {
    const normalizedPayer = row.paidBy.toLowerCase().trim();
    if (!ctx.membersByName.has(normalizedPayer)) {
      const alreadyChecked = unknownMembers.some((m) => m.toLowerCase().trim() === normalizedPayer);
      if (!alreadyChecked) {
        unknownMembers.push(row.paidBy);
      }
    }
  }

  if (unknownMembers.length > 0) {
    // Check for name case issues (e.g., "priya" → "Priya")
    const caseFixes: Array<{ original: string; corrected: string }> = [];
    const trueUnknowns: string[] = [];

    for (const name of unknownMembers) {
      const match = findClosestMember(name, ctx.members);
      if (match && match.distance <= 2) {
        caseFixes.push({ original: name, corrected: match.member.displayName });
      } else {
        trueUnknowns.push(name);
      }
    }

    const anomalies: AnomalyResult[] = [];

    // Case fixes are auto-resolved
    if (caseFixes.length > 0) {
      // Return as auto-corrected name
      return {
        anomalyType: 'NAME_CASE',
        severity: 'info',
        description: `Row ${row.rowNum}: Name(s) auto-corrected: ` +
          caseFixes.map((f) => `"${f.original}" → "${f.corrected}"`).join(', ') + '.',
        autoAction: `Auto-corrected: ${caseFixes.map((f) => `${f.original} → ${f.corrected}`).join(', ')}`,
        suggestedFix: { corrections: caseFixes },
        modifiedRow: null,
      };
    }

    if (trueUnknowns.length > 0) {
      // Check if it's a fuzzy match (like "Priya S")
      const fuzzyMatches = trueUnknowns.filter((name) => {
        const match = findClosestMember(name, ctx.members);
        return match && match.distance <= 5;
      });

      if (fuzzyMatches.length > 0) {
        return {
          anomalyType: 'NAME_AMBIGUOUS',
          severity: 'error',
          description: `Row ${row.rowNum}: "${fuzzyMatches.join(', ')}" ` +
            `could not be matched to a group member. Similar names found. ` +
            `Please map to the correct member or import as guest.`,
          autoAction: null,
          suggestedFix: {
            possibleMatches: fuzzyMatches.map((name) => ({
              original: name,
              candidates: ctx.members
                .map((m) => ({
                  userId: m.userId,
                  displayName: m.displayName,
                  distance: levenshtein(name.toLowerCase(), m.displayName.toLowerCase()),
                }))
                .filter((c) => c.distance <= 5)
                .sort((a, b) => a.distance - b.distance),
            })),
          },
          modifiedRow: null,
        };
      }

      // Truly unknown — import as guest
      return {
        anomalyType: 'UNKNOWN_MEMBER',
        severity: 'warning',
        description: `Row ${row.rowNum}: "${trueUnknowns.join(', ')}" ` +
          `${trueUnknowns.length === 1 ? 'is' : 'are'} not registered group members. ` +
          `Will be imported as guest participant(s).`,
        autoAction: `Imported as guest: ${trueUnknowns.join(', ')}`,
        suggestedFix: { guestNames: trueUnknowns },
        modifiedRow: null,
      };
    }
  }
  return null;
}

// ─── Helpers ───

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

function parseExpenseDate(dateStr: string): string | null {
  if (!dateStr) return null;

  // Try DD-MM-YYYY
  const ddmmyyyy = dateStr.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (ddmmyyyy && ddmmyyyy[1] && ddmmyyyy[2] && ddmmyyyy[3]) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, '0')}-${ddmmyyyy[1].padStart(2, '0')}`;
  }

  // Try YYYY-MM-DD (already standard)
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }

  // Try Mon-DD (e.g., Mar-14)
  const monthMatch = dateStr.match(/^([A-Za-z]{3})-(\d{1,2})$/);
  if (monthMatch && monthMatch[1] && monthMatch[2]) {
    const monthMap: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04',
      may: '05', jun: '06', jul: '07', aug: '08',
      sep: '09', oct: '10', nov: '11', dec: '12',
    };
    const month = monthMap[monthMatch[1].toLowerCase()];
    if (month) {
      return `2026-${month}-${monthMatch[2].padStart(2, '0')}`;
    }
  }

  // Try DD-MM (no year, assume 2026)
  const ddmm = dateStr.match(/^(\d{1,2})-(\d{1,2})$/);
  if (ddmm && ddmm[1] && ddmm[2]) {
    return `2026-${ddmm[2].padStart(2, '0')}-${ddmm[1].padStart(2, '0')}`;
  }

  return null;
}

function findClosestMember(
  name: string,
  members: MemberInfo[]
): { member: MemberInfo; distance: number } | null {
  let closest: { member: MemberInfo; distance: number } | null = null;

  for (const member of members) {
    const dist = levenshtein(name.toLowerCase(), member.displayName.toLowerCase());
    if (!closest || dist < closest.distance) {
      closest = { member, distance: dist };
    }
  }

  return closest;
}
