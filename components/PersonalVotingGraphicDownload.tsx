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
  async function download() {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      await downloadPersonalGraphic(songs, name, roundDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PNG-Export fehlgeschlagen.');
    } finally {
      setLoading(false);
    }
  }
  return (
    <section>
      <p>Teile deine persönlichen Favoriten: Lade deine Top 12 als Instagram-Grafik herunter.</p>
      <button type="button" className="submit" disabled={loading} onClick={download}>
        {loading ? 'PNG wird erstellt…' : 'Meine Top 12 als Grafik herunterladen'}
      </button>
      {error && <div role="alert" className="notice error">{error}</div>}
    </section>
  );
}
