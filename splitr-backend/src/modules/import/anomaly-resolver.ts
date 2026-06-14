/**
 * Anomaly Resolver
 *
 * Handles user decisions on flagged anomalies during import review.
 * Maps custom action data shapes to concrete changes.
 */

import { db } from '../../config/database.js';
import { createModuleLogger } from '../../config/logger.js';

const log = createModuleLogger('anomaly-resolver');

// ─── Types ───

export interface ResolveInput {
  action: 'approve' | 'reject' | 'custom';
  data?: Record<string, unknown>;
}

export interface ResolutionResult {
  anomalyId: string;
  status: 'approved' | 'rejected';
  resolvedAction: string;
  modifiedData?: Record<string, unknown>;
}

// ─── Resolve Single Anomaly ───

export async function resolveAnomaly(
  anomalyId: string,
  input: ResolveInput,
  userId: string
): Promise<ResolutionResult> {
  const anomaly = await db
    .selectFrom('import_anomalies')
    .selectAll()
    .where('id', '=', anomalyId)
    .executeTakeFirst();

  if (!anomaly) {
    const error = new Error('Anomaly not found.');
    Object.assign(error, { statusCode: 404, code: 'ANOMALY_NOT_FOUND' });
    throw error;
  }

  if (anomaly.status !== 'pending') {
    const error = new Error(`Anomaly is already ${anomaly.status}.`);
    Object.assign(error, { statusCode: 409, code: 'ANOMALY_ALREADY_RESOLVED' });
    throw error;
  }

  let resolvedAction: string;
  let status: 'approved' | 'rejected';
  let modifiedData: Record<string, unknown> | undefined;

  switch (input.action) {
    case 'approve':
      status = 'approved';
      resolvedAction = anomaly.auto_action ?? `User approved: ${anomaly.anomaly_type}`;
      break;

    case 'reject':
      status = 'rejected';
      resolvedAction = `User rejected: ${anomaly.anomaly_type} — row will be skipped`;
      break;

    case 'custom':
      status = 'approved';
      modifiedData = input.data;
      resolvedAction = resolveCustomAction(anomaly.anomaly_type, input.data ?? {});
      break;

    default: {
      const error = new Error('Invalid action. Must be approve, reject, or custom.');
      Object.assign(error, { statusCode: 400, code: 'INVALID_ACTION' });
      throw error;
    }
  }

  // Update anomaly record
  await db
    .updateTable('import_anomalies')
    .set({
      status,
      resolved_action: resolvedAction,
      resolved_by: userId,
      resolved_at: new Date(),
      resolved_data: input.data ? (input.data as any) : null,
    })
    .where('id', '=', anomalyId)
    .execute();

  // Audit log
  await db
    .insertInto('audit_log')
    .values({
      actor_id: userId,
      entity_type: 'import_anomaly',
      entity_id: anomalyId,
      action: 'RESOLVE_ANOMALY',
      metadata: {
        anomalyType: anomaly.anomaly_type,
        resolution: input.action,
        customData: input.data,
      } as Record<string, unknown>,
    })
    .execute();

  log.info(
    { anomalyId, anomalyType: anomaly.anomaly_type, action: input.action },
    'Anomaly resolved'
  );

  return { anomalyId, status, resolvedAction, modifiedData };
}

/**
 * Map custom action data to a human-readable resolution string.
 */
function resolveCustomAction(anomalyType: string, data: Record<string, unknown>): string {
  switch (anomalyType) {
    case 'MISSING_PAYER':
      return `User assigned payer: ${data['paidByUserId'] as string}`;

    case 'DATE_AMBIGUOUS':
    case 'DATE_FORMAT':
      return `User confirmed date: ${data['confirmedDate'] as string}`;

    case 'CONFLICTING_DUPLICATE':
      return `User chose to keep row ${data['keepRowNum'] as number}, discard row ${data['discardRowNum'] as number}`;

    case 'NAME_AMBIGUOUS':
      return `User mapped to user: ${data['resolvedUserId'] as string}`;

    case 'PERCENTAGE_OVERFLOW':
      return `User chose: ${data['action'] as string}`;

    case 'MISSING_CURRENCY':
      return `User set currency: ${data['currency'] as string}`;

    default:
      return `Custom resolution for ${anomalyType}: ${JSON.stringify(data)}`;
  }
}

/**
 * Check if all blocking/error anomalies are resolved for a session.
 */
export async function canCommitSession(sessionId: string): Promise<{
  canCommit: boolean;
  pendingBlocking: number;
  pendingErrors: number;
}> {
  const pendingBlocking = await db
    .selectFrom('import_anomalies')
    .select(db.fn.countAll<string>().as('count'))
    .where('import_session_id', '=', sessionId)
    .where('severity', '=', 'blocking')
    .where('status', '=', 'pending')
    .executeTakeFirstOrThrow();

  const pendingErrors = await db
    .selectFrom('import_anomalies')
    .select(db.fn.countAll<string>().as('count'))
    .where('import_session_id', '=', sessionId)
    .where('severity', '=', 'error')
    .where('status', '=', 'pending')
    .executeTakeFirstOrThrow();

  const blocking = parseInt(pendingBlocking.count, 10);
  const errors = parseInt(pendingErrors.count, 10);

  return {
    canCommit: blocking === 0 && errors === 0,
    pendingBlocking: blocking,
    pendingErrors: errors,
  };
}
