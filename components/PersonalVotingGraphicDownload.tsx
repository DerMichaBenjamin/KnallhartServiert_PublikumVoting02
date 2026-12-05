'use client';

import { useState } from 'react';
import { downloadPersonalGraphic } from '@/lib/personalVotingGraphic';

export default function PersonalVotingGraphicDownload({ songs, name, roundDate }: {
  songs: { title: string; artist: string }[];
  name: string;
  roundDate: string;
}) {
  const [loading, setLoading] = useState<5 | 12 | null>(null);
  const [error, setError] = useState('');
  async function download(count: 5 | 12) {
    if (loading) return;
    setLoading(count);
    setError('');
    try {
      await downloadPersonalGraphic(songs, name, roundDate, count, 'public');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PNG-Export fehlgeschlagen.');
    } finally {
      setLoading(null);
    }
  }
  return (
    <section>
      <p>Teile deine persönlichen Favoriten: Lade deine Top 5 oder Top 12 als Instagram-Grafik herunter.</p>
      <div className="personal-graphic-downloads" style={{ display: 'grid', gap: 8 }} role="group" aria-label="Persönliche Grafik herunterladen">
        {([12, 5] as const).map(count => <button key={count} type="button" className="submit" disabled={loading === count} aria-disabled={loading !== null} aria-busy={loading === count} onClick={() => download(count)}>
          {loading === count ? 'PNG wird erstellt…' : `Meine Top ${count} herunterladen`}
        </button>)}
      </div>
      {error && <div role="alert" className="notice error">{error}</div>}
    </section>
  );
}
