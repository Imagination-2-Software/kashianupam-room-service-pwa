import { supabase } from '@/shared/lib/supabaseClient';
import type { NotificationReceipt } from '@/shared/types/domain';

function dismissedKey(userId: string, hotelId: string) {
  return `smartstay_notif_dismissed_${userId}_${hotelId}`;
}

function readKey(userId: string, hotelId: string) {
  return `smartstay_notif_read_${userId}_${hotelId}`;
}

function loadLocalSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

function saveLocalSet(key: string, set: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set).slice(-200)));
  } catch {
    // ignore quota errors
  }
}

export async function fetchStaffNotificationReceipts(
  userId: string,
  hotelId: string
): Promise<{ readIds: Set<string>; dismissedIds: Set<string> }> {
  const readIds = loadLocalSet(readKey(userId, hotelId));
  const dismissedIds = loadLocalSet(dismissedKey(userId, hotelId));

  try {
    const { data, error } = await supabase
      .from('notification_receipts')
      .select('notification_id, read_at, dismissed_at')
      .eq('user_id', userId)
      .eq('hotel_id', hotelId);

    if (!error && data) {
      for (const row of data as Pick<
        NotificationReceipt,
        'notification_id' | 'read_at' | 'dismissed_at'
      >[]) {
        if (row.read_at) readIds.add(row.notification_id);
        if (row.dismissed_at) dismissedIds.add(row.notification_id);
      }
      saveLocalSet(readKey(userId, hotelId), readIds);
      saveLocalSet(dismissedKey(userId, hotelId), dismissedIds);
    }
  } catch {
    // fallback silently to localStorage if migration not yet applied
  }

  return { readIds, dismissedIds };
}

export async function markNotificationsReadForStaff(
  userId: string,
  hotelId: string,
  notificationIds: string[]
) {
  if (notificationIds.length === 0) return;
  const key = readKey(userId, hotelId);
  const existing = loadLocalSet(key);
  for (const id of notificationIds) existing.add(id);
  saveLocalSet(key, existing);

  const now = new Date().toISOString();
  try {
    await supabase.from('notification_receipts').upsert(
      notificationIds.map((notification_id) => ({
        hotel_id: hotelId,
        notification_id,
        user_id: userId,
        read_at: now,
      })),
      { onConflict: 'notification_id,user_id' }
    );
  } catch {
    // localStorage cache already updated
  }
}

export async function dismissNotificationsForStaff(
  userId: string,
  hotelId: string,
  notificationIds: string[]
) {
  if (notificationIds.length === 0) return;
  const dKey = dismissedKey(userId, hotelId);
  const rKey = readKey(userId, hotelId);
  const dSet = loadLocalSet(dKey);
  const rSet = loadLocalSet(rKey);
  for (const id of notificationIds) {
    dSet.add(id);
    rSet.add(id);
  }
  saveLocalSet(dKey, dSet);
  saveLocalSet(rKey, rSet);

  const now = new Date().toISOString();
  try {
    await supabase.from('notification_receipts').upsert(
      notificationIds.map((notification_id) => ({
        hotel_id: hotelId,
        notification_id,
        user_id: userId,
        read_at: now,
        dismissed_at: now,
      })),
      { onConflict: 'notification_id,user_id' }
    );
  } catch {
    // localStorage cache already updated
  }
}
