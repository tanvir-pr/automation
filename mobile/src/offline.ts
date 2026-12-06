import { api, deviceId } from "./api";
import { storageGet, storageSet } from "./storage";

const QUEUE_KEY = "dokan_mobile_offline_sales";

export type QueuedSale = {
  client_id: string;
  device_id: string;
  created_at: string;
  sale: Record<string, unknown>;
};

function uuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function getOfflineQueue(): Promise<QueuedSale[]> {
  try {
    const raw = await storageGet(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedSale[]) : [];
  } catch {
    return [];
  }
}

async function saveQueue(items: QueuedSale[]) {
  await storageSet(QUEUE_KEY, JSON.stringify(items));
}

export async function enqueueOfflineSale(sale: Record<string, unknown>): Promise<QueuedSale> {
  const item: QueuedSale = {
    client_id: uuid(),
    device_id: deviceId(),
    created_at: new Date().toISOString(),
    sale,
  };
  const q = await getOfflineQueue();
  q.push(item);
  await saveQueue(q);
  return item;
}

export async function flushOfflineQueue(): Promise<{ synced: number; failed: number }> {
  const q = await getOfflineQueue();
  if (!q.length) return { synced: 0, failed: 0 };
  const res = (await api.syncSales({
    device_id: deviceId(),
    items: q.map((item) => ({
      client_id: item.client_id,
      device_id: item.device_id,
      created_at: item.created_at,
      sale: item.sale,
    })),
  })) as { results?: { client_id: string; status: string }[] };
  const results = res.results || [];
  const ok = new Set(
    results
      .filter((r) => r.status === "synced" || r.status === "already_synced")
      .map((r) => r.client_id),
  );
  const remaining = q.filter((item) => !ok.has(item.client_id));
  await saveQueue(remaining);
  return { synced: q.length - remaining.length, failed: remaining.length };
}
