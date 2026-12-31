import { describe, expect, it } from 'vitest';
import {
  extractScheduleInfo,
  isRequestOverdue,
} from '@/features/admin/lib/requestUtils';
import { scoreServiceQuery } from '@/shared/lib/serviceSearch';
import type { ServiceRequest } from '@/shared/types/domain';

describe('Admin Operations Utilities', () => {
  it('extracts wake-up call schedule details when present', () => {
    const req = {
      id: '1',
      hotel_id: 'h1',
      room_id: 'r1',
      stay_id: 's1',
      request_code: 'SR-1010',
      category_id: null,
      status: 'submitted',
      priority: 'normal',
      guest_name: null,
      special_instructions: null,
      internal_notes: null,
      rejection_reason: null,
      assigned_to: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      service_request_items: [
        {
          id: 'i1',
          service_id: 'srv1',
          service_name_snapshot: 'Wake-Up Call',
          quantity: 1,
          details_json: {
            wake_up_date: '2099-01-01',
            wake_up_time: '06:00',
            summary: 'Tomorrow at 6:00 AM',
          },
        },
      ],
    } as ServiceRequest;

    const info = extractScheduleInfo(req);
    expect(info.isScheduledService).toBe(true);
    expect(info.hasSchedule).toBe(true);
    expect(info.label).toBe('Tomorrow at 6:00 AM');
    expect(info.state).toBe('upcoming');
  });

  it('flags missing schedule information for historical wake-up calls without metadata', () => {
    const req = {
      id: '2',
      hotel_id: 'h1',
      room_id: 'r1',
      stay_id: 's1',
      request_code: 'SR-1008',
      category_id: null,
      status: 'submitted',
      priority: 'normal',
      guest_name: null,
      special_instructions: null,
      internal_notes: null,
      rejection_reason: null,
      assigned_to: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      service_request_items: [
        {
          id: 'i2',
          service_id: 'srv1',
          service_name_snapshot: 'Wake-Up Call',
          quantity: 1,
          details_json: {},
        },
      ],
    } as ServiceRequest;

    const info = extractScheduleInfo(req);
    expect(info.isScheduledService).toBe(true);
    expect(info.hasSchedule).toBe(false);
    expect(info.state).toBe('missing');
    expect(info.label).toBe('Schedule information unavailable');
  });

  it('identifies overdue unresolved requests (> 30m) and ignores completed/cancelled ones', () => {
    const oldTime = new Date(Date.now() - 45 * 60 * 1000).toISOString();
    expect(isRequestOverdue({ status: 'submitted', created_at: oldTime })).toBe(true);
    expect(isRequestOverdue({ status: 'completed', created_at: oldTime })).toBe(false);
    expect(isRequestOverdue({ status: 'cancelled', created_at: oldTime })).toBe(false);
  });

  it('ranks drinking hot water above bathroom hot water issue when searching hot water', () => {
    const drinking = scoreServiceQuery({ name: 'Hot Water', description: null }, 'hot water');
    const issue = scoreServiceQuery(
      { name: 'Hot Water Issue', description: 'Bathroom plumbing' },
      'hot water'
    );
    expect(drinking).toBeGreaterThan(issue);
  });
});
