import { appLocks } from '@korastock/shared';
import { db, type OfflineJobRecord } from '../db/indexedDb';
import { callRpc, isNetworkError } from './supabaseClient';

/**
 * Cross-tab safe offline FIFO sync engine.
 * Uses Web Locks API (`navigator.locks`) when available so two open browser tabs
 * or PWA + Chrome windows NEVER race on the same IndexedDB offline queue.
 */
async function withCrossTabLock<T>(name: string, fn: () => Promise<T>): Promise<T | undefined> {
  const navLocks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (navLocks?.request) {
    return navLocks.request(name, { ifAvailable: true }, async (lock) => {
      if (!lock) return undefined;
      return fn();
    });
  }
  const res = await appLocks.run(name, fn);
  return res.value;
}

export async function enqueueOfflineDocument(job: Omit<OfflineJobRecord, 'lastError' | 'isDuplicate' | 'permanentError'>) {
  await db.offlineQueue.put({
    ...job,
    lastError: '',
    isDuplicate: false,
    permanentError: false,
  });
}

export async function syncOfflineQueue(
  token: string,
  userId: string,
  onlyJobId?: string,
  overridePin?: string
): Promise<{ synced: number; remaining: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const remaining = await db.offlineQueue.where('userId').equals(userId).count();
    return { synced: 0, remaining };
  }

  const out = await withCrossTabLock(`korastock_sync_${userId}`, async () => {
    const allJobs = await db.offlineQueue.where('userId').equals(userId).sortBy('createdAt');
    const jobs = onlyJobId ? allJobs.filter((j) => j.id === onlyJobId) : allJobs;
    let synced = 0;
    const blockedWarehouses = new Set<string>();

    for (const job of jobs) {
      if (!onlyJobId && blockedWarehouses.has(job.warehouseId)) continue;
      try {
        const rpcArgs: Record<string, unknown> = {
          ...job.params,
          p_token: token,
          p_idempotency_key: job.idempotencyKey,
          p_occurred_at: (job.params.p_occurred_at as string) || new Date(job.createdAt).toISOString(),
        };
        if (onlyJobId && overridePin) {
          rpcArgs.p_admin_override_pin = overridePin;
        }
        const res = await callRpc<{ success?: boolean; duplicate_blocked?: boolean; error?: string }>(
          'rpc_post_document',
          rpcArgs
        );
        if (res.success) {
          await db.offlineQueue.delete(job.id);
          synced++;
        } else {
          blockedWarehouses.add(job.warehouseId);
          await db.offlineQueue.update(job.id, {
            lastError: res.error || 'SYNC_FAILED',
            isDuplicate: Boolean(res.duplicate_blocked),
            permanentError: true,
          });
        }
      } catch (e) {
        blockedWarehouses.add(job.warehouseId);
        const net = isNetworkError(e);
        await db.offlineQueue.update(job.id, {
          lastError: net ? 'OFFLINE' : String((e as Error)?.message || 'ERROR'),
          permanentError: !net,
        });
      }
    }

    const remaining = await db.offlineQueue.where('userId').equals(userId).count();
    return { synced, remaining };
  });

  return out ?? { synced: 0, remaining: await db.offlineQueue.where('userId').equals(userId).count() };
}
