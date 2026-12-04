import { describe, expect, it } from 'vitest';
import {
  computeRoomFolioSummaries,
  escapeCsvCell,
  generateShiftReportCsv,
} from '@/shared/lib/csvExport';
import type { FoodOrder } from '@/shared/types/domain';

describe('Daily Shift Report & Offline Folio CSV Export', () => {
  it('sanitizes formula injection characters and quotes commas', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('Tea, Coffee')).toBe('"Tea, Coffee"');
  });

  it('computes room-wise offline folio totals excluding rejected and cancelled orders', () => {
    const orders = [
      {
        id: '1',
        order_code: 'FO-2001',
        status: 'delivered',
        subtotal: 450,
        payment_mode: 'offline_hotel_folio',
        created_at: '2026-12-04T10:00:00Z',
        rooms: { room_number: '101' },
      },
      {
        id: '2',
        order_code: 'FO-2002',
        status: 'rejected',
        subtotal: 300,
        payment_mode: 'offline_hotel_folio',
        created_at: '2026-12-04T11:00:00Z',
        rooms: { room_number: '101' },
      },
      {
        id: '3',
        order_code: 'FO-2003',
        status: 'preparing',
        subtotal: 250,
        payment_mode: 'offline_hotel_folio',
        created_at: '2026-12-04T12:00:00Z',
        rooms: { room_number: '202' },
      },
    ] as unknown as FoodOrder[];

    const summaries = computeRoomFolioSummaries(orders);
    expect(summaries).toEqual([
      { roomNumber: '101', orderCount: 2, billableOrders: 1, folioTotal: 450 },
      { roomNumber: '202', orderCount: 1, billableOrders: 1, folioTotal: 250 },
    ]);
  });

  it('generates shift report CSV with room folio and grand total', () => {
    const csv = generateShiftReportCsv('Hotel Kashi Anupam', '2026-12-04', 'INR', [], []);
    expect(csv).toContain('Hotel Kashi Anupam');
    expect(csv).toContain('ROOM-WISE OFFLINE FOLIO SUMMARY');
    expect(csv).toContain('GRAND TOTAL');
  });
});
