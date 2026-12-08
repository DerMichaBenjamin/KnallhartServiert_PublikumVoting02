'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReleaseWeekStatistics } from '@/lib/releaseStatisticsCore';

type BatchResponse = {
  ok: boolean;
  weeks?: ReleaseWeekStatistics[];
  total?: number;
  nextOffset?: number | null;
  warnings?: string[];
  error?: string;
};
type Snapshot = { weeks: ReleaseWeekStatistics[]; total: number; warnings: string[]; updatedAt: string };
const CACHE_KEY = 'ks-admin-statistics-history-v1';
let memorySnapshot: Snapshot | null = null;

export function useHistoricalWeeks() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [processed, setProcessed] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cached = memorySnapshot;
    try {
      const raw = localStorage.getItem(CACHE_KEY) || sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Snapshot;
        if (Array.isArray(parsed.weeks) && Array.isArray(parsed.warnings) && typeof parsed.total === 'number' && typeof parsed.updatedAt === 'string') { if (!cached || parsed.updatedAt >= cached.updatedAt) cached = parsed; }
      }
    } catch { /* Storage may be unavailable. */ }
    if (cached) {
      memorySnapshot = cached;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(cached)); } catch { /* Storage may be unavailable. */ }
      setSnapshot(cached);
      setTotal(cached.total);
      setProcessed(cached.total);
    }
    return () => { controllerRef.current?.abort(); controllerRef.current = null; };
  }, []);

  async function retry() {
    if (controllerRef.current) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setError('');
    setProcessed(0);
    setTotal(0);
    setLoading(true);
    const byId = new Map<string, ReleaseWeekStatistics>();
    const warnings: string[] = [];
    let batchTotal = 0;
    let offset: number | null = 0;
    try {
      while (offset !== null && !controller.signal.aborted) {
        const response = await fetch(`/api/admin/statistics/history?offset=${offset}&limit=2`, { signal: controller.signal, cache: 'no-store' });
        const payload = await response.json() as BatchResponse;
        if (!response.ok || !payload.ok) throw new Error(payload.error || 'Historische Daten konnten nicht geladen werden.');
        (payload.weeks || []).forEach((week) => byId.set(week.round.id, week));
        warnings.push(...(payload.warnings || []));
        batchTotal = payload.total || 0;
        setTotal(batchTotal);
        const next: number | null = typeof payload.nextOffset === 'number' ? payload.nextOffset : null;
        if (next !== null && next <= offset) throw new Error('Ungültiger Fortschritt beim Laden der Historie.');
        setProcessed(next ?? batchTotal);
        offset = next;
      }
      if (!controller.signal.aborted) {
        const updated: Snapshot = { weeks: [...byId.values()], total: batchTotal, warnings, updatedAt: new Date().toISOString() };
        memorySnapshot = updated;
        setSnapshot(updated);
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(updated)); } catch { /* Keep in-memory snapshot. */ }
      }
    } catch (loadError) {
      if (!controller.signal.aborted) {
        setError(loadError instanceof Error ? loadError.message : 'Historische Daten konnten nicht geladen werden.');
        setTotal(snapshot?.total || 0);
        setProcessed(snapshot?.total || 0);
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
  }

  return { weeks: snapshot?.weeks || [], total, processed: Math.min(processed, total || processed), warnings: snapshot?.warnings || [], error, loading, updatedAt: snapshot?.updatedAt || null, retry };
}
