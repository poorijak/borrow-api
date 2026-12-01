import { mergeBookings } from './merge-bookings';

it('combines only morning and afternoon for the same lab and date', () => {
  const date = new Date('2026-12-01T00:00:00Z');
  const bookings = [
    {
      id: 'morning',
      laboratoryId: 'lab',
      bookingDate: date,
      slot: 'morning' as const,
    },
    {
      id: 'afternoon',
      laboratoryId: 'lab',
      bookingDate: new Date(date),
      slot: 'afternoon' as const,
    },
    {
      id: 'other-lab',
      laboratoryId: 'other',
      bookingDate: date,
      slot: 'morning' as const,
    },
  ];

  expect(mergeBookings(bookings)).toEqual([
    { ...bookings[0], slot: 'full_day' },
    bookings[2],
  ]);
});
