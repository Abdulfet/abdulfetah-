import Dexie, { type Table } from 'dexie';
import type { WeightDraft } from '@korastock/shared';

export interface WarehouseCacheRecord {
  warehouseId: string;
  payload: Record<string, unknown>;
  updatedAt: number;
}

export interface SheetCacheRecord {
  key: string; // `${warehouseId}:${tab}`
  rows: Record<string, unknown>[];
  updatedAt: number;
}

export interface OfflineJobRecord {
  id: string;
  userId: string;
  warehouseId: string;
  idempotencyKey: string;
  params: Record<string, unknown>;
  createdAt: number;
  lastError: string;
  isDuplicate: boolean;
  permanentError: boolean;
}

export interface WeightDraftRecord {
  key: string; // `${userId}:${warehouseId}`
  draft: WeightDraft;
  updatedAt: number;
}

export interface VoiceClipRecord {
  key: string; // `${gender}:${word}`
  audio: ArrayBuffer;
}

class KoraStockDB extends Dexie {
  whCaches!: Table<WarehouseCacheRecord, string>;
  sheetCaches!: Table<SheetCacheRecord, string>;
  offlineQueue!: Table<OfflineJobRecord, string>;
  weightDrafts!: Table<WeightDraftRecord, string>;
  voiceClips!: Table<VoiceClipRecord, string>;

  constructor() {
    super('korastock_erp_v24');
    this.version(1).stores({
      whCaches: 'warehouseId, updatedAt',
      sheetCaches: 'key, updatedAt',
      offlineQueue: 'id, userId, warehouseId, createdAt',
      weightDrafts: 'key, updatedAt',
      voiceClips: 'key',
    });
  }
}

export const db = new KoraStockDB();
