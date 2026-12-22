import type { Metadata } from 'next';
import { cache } from 'react';
import { keepOutOfSearch, publicPageSeo } from '@/lib/publicSeo';
import { DURCHGEFALLEN_TITLE, isDurchgefallenRound } from '@/lib/durchgefallenBrand';
import Header from '@/components/Header';
import VotingRoundView from '@/components/VotingRoundView';
import { getRoundBySlug } from '@/lib/releaseVoting';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

const getVotingRound = cache(getRoundBySlug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const round = await getVotingRound(slug);
  if (!round?.is_current) return keepOutOfSearch;
  const path = '/release-voting/' + encodeURIComponent(round.slug);
  if (isDurchgefallenRound(round.slug)) {
    const year = round.slug.match(/-(\d{4})$/)?.[1];
    return publicPageSeo(
      path,
      DURCHGEFALLEN_TITLE + (year ? ' ' + year : '') + ' – Sondervoting | Knallhart serviert',
      'Welche Malle-Songs sind bei dir knallhart durchgefallen? Hör die Spotify-Playlist und wähle deine persönlichen Flops im Sondervoting.',
    );
  }
  return publicPageSeo(
    path,
    round.title + ' – Publikums-Voting | Knallhart serviert',
    'Hör die Malle-Songs im Release-Check „' + round.title + '“ und stimme im Knallhart-serviert-Publikumsvoting ab.',
  );
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const round = await getVotingRound(slug);

  if (!round) {
    return (
      <main className="public-shell">
        <Header />
        <h1>Abstimmung nicht gefunden</h1>
      </main>
    );
  }

  return <VotingRoundView round={round} variant="public" />;
}
