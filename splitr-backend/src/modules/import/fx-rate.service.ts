/**
 * FX Rate Service
 *
 * For each non-INR expense:
 * 1. Check exchange_rates table for cached rate
 * 2. If not found: call Open Exchange Rates historical API
 * 3. If API fails: use last known rate with source='fallback'
 * 4. Store rate in DB for future use
 */

import { db } from '../../config/database.js';
import { env } from '../../config/env.js';
import { createModuleLogger } from '../../config/logger.js';
import { roundHalfUp } from '../expenses/split-calculator.js';

const log = createModuleLogger('fx-rate-service');

export interface FxRateResult {
  rate: number;
  rateId: string;
  source: 'live_api' | 'fallback' | 'manual';
  inrEquivalent: number;
}

/**
 * Get exchange rate for a currency pair on a specific date.
 * Follows the fallback chain: DB cache → Live API → Last known rate.
 */
export async function getExchangeRate(
  fromCurrency: string,
  toCurrency: string,
  date: string,
  originalAmount: number
): Promise<FxRateResult> {
  // Step 1: Check DB cache
  const cached = await db
    .selectFrom('exchange_rates')
    .select(['id', 'rate', 'source'])
    .where('from_currency', '=', fromCurrency)
    .where('to_currency', '=', toCurrency)
    .where('rate_date', '=', date)
    .executeTakeFirst();

  if (cached) {
    const rate = parseFloat(cached.rate);
    log.debug({ fromCurrency, date, rate, source: cached.source }, 'FX rate from cache');
    return {
      rate,
      rateId: cached.id,
      source: cached.source as FxRateResult['source'],
      inrEquivalent: roundHalfUp(originalAmount * rate),
    };
  }

  // Step 2: Try Live API
  if (env.OXR_APP_ID) {
    try {
      const apiRate = await fetchLiveRate(fromCurrency, toCurrency, date);
      if (apiRate !== null) {
        const rateRecord = await insertRate(fromCurrency, toCurrency, date, apiRate, 'live_api');
        log.info({ fromCurrency, date, rate: apiRate }, 'FX rate from live API');
        return {
          rate: apiRate,
          rateId: rateRecord.id,
          source: 'live_api',
          inrEquivalent: roundHalfUp(originalAmount * apiRate),
        };
      }
    } catch (error) {
      log.warn({ err: error, fromCurrency, date }, 'Live API failed, falling back');
    }
  }

  // Step 3: Fallback — use last known rate
  const lastKnown = await db
    .selectFrom('exchange_rates')
    .select(['rate', 'rate_date'])
    .where('from_currency', '=', fromCurrency)
    .where('to_currency', '=', toCurrency)
    .orderBy('rate_date', 'desc')
    .executeTakeFirst();

  if (lastKnown) {
    const rate = parseFloat(lastKnown.rate);
    const rateRecord = await insertRate(fromCurrency, toCurrency, date, rate, 'fallback');
    log.warn(
      { fromCurrency, date, rate, lastKnownDate: lastKnown.rate_date },
      'Using fallback FX rate (last known)'
    );
    return {
      rate,
      rateId: rateRecord.id,
      source: 'fallback',
      inrEquivalent: roundHalfUp(originalAmount * rate),
    };
  }

  // No rate available at all
  throw new FxRateError(
    `No exchange rate found for ${fromCurrency} → ${toCurrency} on ${date}, ` +
      'and no historical rates available for fallback.'
  );
}

/**
 * Fetch rate from Open Exchange Rates historical endpoint.
 * GET https://openexchangerates.org/api/historical/{YYYY-MM-DD}.json?app_id=...&symbols=INR
 */
async function fetchLiveRate(
  fromCurrency: string,
  toCurrency: string,
  date: string
): Promise<number | null> {
  const url = `${env.OXR_BASE_URL}/historical/${date}.json?app_id=${env.OXR_APP_ID}&symbols=${toCurrency}`;

  log.debug({ url: url.replace(env.OXR_APP_ID ?? '', '***') }, 'Fetching live FX rate');

  const response = await fetch(url);

  if (!response.ok) {
    log.error({ status: response.status, statusText: response.statusText }, 'OXR API error');
    return null;
  }

  const data = (await response.json()) as {
    base: string;
    rates: Record<string, number>;
  };

  // OXR returns rates relative to USD base
  const toRate = data.rates[toCurrency];
  if (toRate === undefined) {
    log.error({ toCurrency, availableRates: Object.keys(data.rates) }, 'Target currency not in response');
    return null;
  }

  if (fromCurrency === 'USD') {
    // Direct: USD → INR
    return toRate;
  }

  // Cross-rate: fromCurrency → USD → toCurrency
  const fromRate = data.rates[fromCurrency];
  if (fromRate === undefined || fromRate === 0) {
    log.error({ fromCurrency }, 'Source currency not in response');
    return null;
  }

  return toRate / fromRate;
}

/**
 * Insert a rate into the exchange_rates table.
 */
async function insertRate(
  fromCurrency: string,
  toCurrency: string,
  date: string,
  rate: number,
  source: 'live_api' | 'fallback' | 'manual'
) {
  return db
    .insertInto('exchange_rates')
    .values({
      from_currency: fromCurrency,
      to_currency: toCurrency,
      rate: rate.toFixed(6),
      rate_date: date,
      source,
    })
    .onConflict((oc) =>
      oc.constraint('unique_rate_per_day').doUpdateSet({
        rate: rate.toFixed(6),
        source,
      })
    )
    .returning(['id', 'rate', 'source'])
    .executeTakeFirstOrThrow();
}

// ─── Custom Error ───

export class FxRateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FxRateError';
    Object.assign(this, { statusCode: 422, code: 'FX_RATE_ERROR' });
  }
}
