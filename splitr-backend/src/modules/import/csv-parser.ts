/**
 * CSV Parser for Splitr Import Pipeline
 *
 * Phase 1: Parse raw CSV with BOM detection and relaxed quotes.
 * Phase 2: Normalize each row's fields.
 */

import { parse } from 'csv-parse/sync';
import { createModuleLogger } from '../../config/logger.js';

const log = createModuleLogger('csv-parser');

// ─── Types ───

export interface RawCsvRow {
  date: string;
  description: string;
  paid_by: string;
  amount: string;
  currency: string;
  split_type: string;
  split_with: string;
  split_details: string;
  notes: string;
}

export interface NormalizedRow {
  rowNum: number;
  raw: RawCsvRow;
  date: string; // Raw date string, kept for anomaly detection
  description: string;
  paidBy: string; // Trimmed, original case
  paidByNormalized: string; // Trimmed + lowercase for comparison
  amount: number | null; // Parsed, null if NaN
  rawAmount: string; // Raw amount string before parsing
  currency: string; // Trimmed + uppercase
  splitType: string; // Trimmed + lowercase
  splitWith: string[]; // Split on ';', trimmed
  splitDetails: ParsedSplitDetail[];
  notes: string;
}

export interface ParsedSplitDetail {
  name: string;
  value: number; // Amount, percentage, or share ratio
}

// ─── Parse CSV ───

export function parseCsv(content: string): RawCsvRow[] {
  // Phase 1: Strip UTF-8 BOM
  let cleaned = content;
  if (cleaned.charCodeAt(0) === 0xfeff) {
    cleaned = cleaned.slice(1);
    log.info('Stripped UTF-8 BOM from CSV');
  }

  // Parse with relaxed options
  const records = parse(cleaned, {
    columns: true,
    skip_empty_lines: true,
    relax_quotes: true,
    trim: false, // We handle trimming in normalization
    cast: false, // Keep everything as strings
  }) as RawCsvRow[];

  log.info({ rowCount: records.length }, 'CSV parsed');
  return records;
}

// ─── Normalize Row ───

export function normalizeRow(raw: RawCsvRow, rowNum: number): NormalizedRow {
  // Parse amount: strip commas, handle quoted amounts
  const rawAmount = (raw.amount ?? '').trim();
  const cleanedAmount = rawAmount.replace(/,/g, '').replace(/"/g, '');
  const amount = cleanedAmount === '' ? null : parseFloat(cleanedAmount);

  // Parse split_with
  const splitWith = (raw.split_with ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  // Parse split_details
  const splitDetails = parseSplitDetails(raw.split_details ?? '');

  return {
    rowNum,
    raw,
    date: (raw.date ?? '').trim(),
    description: (raw.description ?? '').trim(),
    paidBy: (raw.paid_by ?? '').trim(),
    paidByNormalized: (raw.paid_by ?? '').trim().toLowerCase(),
    amount: amount === null || isNaN(amount) ? null : amount,
    rawAmount,
    currency: (raw.currency ?? '').trim().toUpperCase(),
    splitType: (raw.split_type ?? '').trim().toLowerCase(),
    splitWith,
    splitDetails,
    notes: (raw.notes ?? '').trim(),
  };
}

/**
 * Parse split_details string in formats:
 * - "Name amount; Name amount" (unequal)
 * - "Name X%; Name Y%" (percentage)
 * - "Name X; Name Y" (share ratio — same as unequal format)
 */
function parseSplitDetails(raw: string): ParsedSplitDetail[] {
  if (!raw.trim()) return [];

  const parts = raw.split(';').map((s) => s.trim()).filter((s) => s.length > 0);
  const details: ParsedSplitDetail[] = [];

  for (const part of parts) {
    // Match "Name value%" or "Name value"
    const pctMatch = part.match(/^(.+?)\s+([\d.]+)%$/);
    if (pctMatch && pctMatch[1] && pctMatch[2]) {
      details.push({
        name: pctMatch[1].trim(),
        value: parseFloat(pctMatch[2]),
      });
      continue;
    }

    const valMatch = part.match(/^(.+?)\s+([\d.]+)$/);
    if (valMatch && valMatch[1] && valMatch[2]) {
      details.push({
        name: valMatch[1].trim(),
        value: parseFloat(valMatch[2]),
      });
      continue;
    }

    // Can't parse — will be caught by anomaly detector
    log.warn({ part }, 'Could not parse split_details segment');
  }

  return details;
}

/**
 * Parse the full CSV content and return normalized rows.
 */
export function parseAndNormalize(content: string): NormalizedRow[] {
  const rawRows = parseCsv(content);
  return rawRows.map((raw, idx) => normalizeRow(raw, idx + 2)); // +2 because row 1 is header, CSV is 1-indexed
}
