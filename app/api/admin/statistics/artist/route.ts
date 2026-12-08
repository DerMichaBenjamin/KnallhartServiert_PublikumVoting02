import { NextRequest, NextResponse } from 'next/server';
import { ensureAdminRequest } from '@/lib/adminAuth';
import { getSupabaseAdminClient } from '@/lib/supabaseAdmin';
import { getAdminRoundDetailData } from '@/lib/releaseVoting';
import { getAdminJuryRoundData } from '@/lib/juryVoting';
import { artistCreditsForStatistics, normalizeArtist, buildArtistHistories, buildReleaseWeekStatistics, type ReleaseWeekStatistics } from '@/lib/releaseStatisticsCore';
import { keepForReleaseStatistics } from '@/lib/statisticsRoundFilter';
import type { Song } from '@/lib/releaseVotingShared';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const auth = ensureAdminRequest(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: 401 });
  const reply = (data: object) => NextResponse.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
  try {
    const sb = getSupabaseAdminClient();
    if (!sb) throw new Error('Supabase ist nicht konfiguriert.');
    const key = normalizeArtist((request.nextUrl.searchParams.get('key') || '').slice(0, 200));
    const query = normalizeArtist((request.nextUrl.searchParams.get('q') || '').slice(0, 200));
    if (!key && query.length < 2) return reply({ suggestions: [] });
    // Only the small song catalogue is read, never historical vote items for search.
    const songs: Pick<Song, 'id' | 'round_id' | 'title' | 'artist'>[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.from('release_voting_songs').select('id,round_id,title,artist').eq('is_active', true).order('id').range(offset, offset + 999);
      if (error) throw new Error(error.message);
      songs.push(...(data || []));
      if ((data || []).length < 1000) break;
    }
    const rounds = new Map<string, { id: string; title: string; slug: string }>();
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.from('release_voting_rounds').select('id,title,slug').order('id').range(offset, offset + 999);
      if (error) throw new Error(error.message);
      for (const round of data || []) if (keepForReleaseStatistics(round) && !/dj/i.test(round.title + round.slug)) rounds.set(round.id, round);
      if ((data || []).length < 1000) break;
    }
    const suggestions = new Map<string, { key: string; name: string; participations: number }>();
    const roundIds = new Set<string>();
    for (const song of songs) {
      if (!rounds.has(song.round_id)) continue;
      for (const name of artistCreditsForStatistics(song)) {
        const artistKey = normalizeArtist(name);
        if (key) { if (artistKey === key) roundIds.add(song.round_id); }
        else if (artistKey.includes(query)) {
          const entry = suggestions.get(artistKey) || { key: artistKey, name, participations: 0 };
          entry.participations++;
          suggestions.set(artistKey, entry);
        }
      }
    }
    if (!key) return reply({ suggestions: [...suggestions.values()].sort((a,b) => a.name.localeCompare(b.name, 'de')).slice(0, 12) });
    const weeks: ReleaseWeekStatistics[] = [];
    const ids = [...roundIds];
    for (let i = 0; i < ids.length; i += 3) {
      const batch = await Promise.all(ids.slice(i,i+3).map(async id => {
        const [detail, jury] = await Promise.all([getAdminRoundDetailData(id), getAdminJuryRoundData(id)]);
        if (!detail) throw new Error('Rundendaten fehlen.');
        return buildReleaseWeekStatistics(detail.round, detail.songs, detail.summary, jury);
      }));
      weeks.push(...batch);
    }
    const artist = buildArtistHistories(weeks.filter(week => week.hasActivity)).find(item => item.key === key) || null;
    return reply({ artist });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Künstlerabfrage fehlgeschlagen.' }, { status: 500 });
  }
}
