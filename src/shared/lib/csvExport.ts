import type { FoodOrder, ServiceRequest } from '@/shared/types/domain';

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize CSV formula injection in Excel/Sheets
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface RoomFolioSummary {
  roomNumber: string;
  orderCount: number;
  billableOrders: number;
  folioTotal: number;
}

export function computeRoomFolioSummaries(orders: FoodOrder[]): RoomFolioSummary[] {
  const map = new Map<string, RoomFolioSummary>();

  for (const order of orders) {
    const roomNumber = order.rooms?.room_number ?? 'Unknown';
    const curr = map.get(roomNumber) ?? {
      roomNumber,
      orderCount: 0,
      billableOrders: 0,
      folioTotal: 0,
    };

    curr.orderCount += 1;
    if (order.status !== 'rejected' && order.status !== 'cancelled') {
      curr.billableOrders += 1;
      curr.folioTotal = Number((curr.folioTotal + Number(order.subtotal || 0)).toFixed(2));
    }

    map.set(roomNumber, curr);
  }

  return Array.from(map.values()).sort((a, b) =>
    a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
  );
}

export function generateShiftReportCsv(
  hotelName: string,
  dateLabel: string,
  currencyCode: string,
  orders: FoodOrder[],
  requests: ServiceRequest[]
): string {
  const roomSummaries = computeRoomFolioSummaries(orders);
  const grandFolioTotal = roomSummaries.reduce((acc, r) => acc + r.folioTotal, 0);

  const rows: unknown[][] = [];

  rows.push(['HOTEL', hotelName, 'SHIFT DATE', dateLabel, 'CURRENCY', currencyCode]);
  rows.push([]);
  rows.push(['=== ROOM-WISE OFFLINE FOLIO SUMMARY ===']);
  rows.push(['Room Number', 'Total Orders', 'Billable Orders', `Offline Folio Total (${currencyCode})`]);

  for (const r of roomSummaries) {
    rows.push([r.roomNumber, r.orderCount, r.billableOrders, r.folioTotal.toFixed(2)]);
  }
  rows.push(['GRAND TOTAL', orders.length, roomSummaries.reduce((a, b) => a + b.billableOrders, 0), grandFolioTotal.toFixed(2)]);

  rows.push([]);
  rows.push(['=== DETAILED FOOD ORDERS ===']);
  rows.push(['Order Code', 'Time', 'Room', 'Status', 'Items', 'Special Instructions', `Subtotal (${currencyCode})`, 'Payment Mode']);
  for (const o of orders) {
    const items = o.food_order_items
      ?.map((i) => `${i.item_name_snapshot} x${i.quantity}`)
      .join('; ') ?? '';
    rows.push([
      o.order_code,
      new Date(o.created_at).toLocaleString(),
      o.rooms?.room_number ?? '',
      o.status,
      items,
      o.special_instructions ?? '',
      Number(o.subtotal).toFixed(2),
      o.payment_mode,
    ]);
  }

  rows.push([]);
  rows.push(['=== SERVICE REQUESTS LOG ===']);
  rows.push(['Request Code', 'Time', 'Room', 'Status', 'Services', 'Notes']);
  for (const r of requests) {
    const items = r.service_request_items
      ?.map((i) => `${i.service_name_snapshot} x${i.quantity}`)
      .join('; ') ?? '';
    rows.push([
      r.request_code,
      new Date(r.created_at).toLocaleString(),
      r.rooms?.room_number ?? '',
      r.status,
      items,
      r.special_instructions ?? '',
    ]);
  }

  return buildCsvContent(['Section / Column 1', 'Col 2', 'Col 3', 'Col 4', 'Col 5', 'Col 6', 'Col 7', 'Col 8'], rows);
}
