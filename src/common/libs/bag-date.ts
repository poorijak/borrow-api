import dayjs from './day';

export function normalizeBagDate(
  value: unknown,
  boundary: 'start' | 'end' | 'lab',
): Date {
  if (!(value instanceof Date) && typeof value !== 'string')
    return new Date(NaN);
  const dateOnly =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (
    !dayjs(value).isValid() ||
    (dateOnly && dayjs(value).format('YYYY-MM-DD') !== value)
  )
    return new Date(NaN);
  const parsed = dateOnly
    ? dayjs.tz(value, 'Asia/Bangkok')
    : dayjs(value).tz('Asia/Bangkok');
  if (
    !parsed.isValid() ||
    (dateOnly && parsed.format('YYYY-MM-DD') !== value)
  ) {
    return new Date(NaN);
  }
  if (boundary === 'lab')
    return new Date(`${parsed.format('YYYY-MM-DD')}T00:00:00.000Z`);
  return (
    boundary === 'start' ? parsed.startOf('day') : parsed.endOf('day')
  ).toDate();
}
