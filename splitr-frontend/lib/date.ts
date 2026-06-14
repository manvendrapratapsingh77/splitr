import dayjs from 'dayjs';

/** Format date as "DD MMM YYYY" */
export function formatDate(date: string): string {
  return dayjs(date).format('DD MMM YYYY');
}

/** Format date as "DD MMM" (compact) */
export function formatDateCompact(date: string): string {
  return dayjs(date).format('DD MMM');
}

/** Format date as ISO YYYY-MM-DD */
export function toISODate(date: Date): string {
  return dayjs(date).format('YYYY-MM-DD');
}

/** Check if a date string is valid */
export function isValidDate(date: string): boolean {
  return dayjs(date, 'YYYY-MM-DD', true).isValid();
}
