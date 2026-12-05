'use client';

import { useState } from 'react';
import { downloadPersonalGraphic } from '@/lib/personalVotingGraphic';

export default function PersonalVotingGraphicDownload({ songs, name, roundDate }: {
  songs: { title: string; artist: string }[];
  name: string;
  roundDate: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function download(count: 5 | 12) {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      await downloadPersonalGraphic(songs, name, roundDate, count, 'public');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PNG-Export fehlgeschlagen.');
    } finally {
      setLoading(false);
    }
  }
  return (
    <section>
      <p>Teile deine persönlichen Favoriten: Lade deine Top 5 oder Top 12 als Instagram-Grafik herunter.</p>
      <div className="top5-mode-switch" role="group" aria-label="Persönliche Grafik herunterladen">
        {([5, 12] as const).map(count => <button key={count} type="button" className="submit" disabled={loading} onClick={() => download(count)}>
          {loading ? 'PNG wird erstellt…' : `Meine Top ${count} herunterladen`}
        </button>)}
      </div>
      {error && <div role="alert" className="notice error">{error}</div>}
    </section>
  );
}
