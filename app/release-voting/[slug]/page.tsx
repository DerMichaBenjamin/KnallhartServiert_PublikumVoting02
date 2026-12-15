import type { Metadata } from 'next';
import { DURCHGEFALLEN_TITLE, isDurchgefallenRound } from '@/lib/durchgefallenBrand';
import Header from '@/components/Header';
import VotingRoundView from '@/components/VotingRoundView';
import { getRoundBySlug } from '@/lib/releaseVoting';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isDurchgefallenRound(slug)) return {};
  const title = DURCHGEFALLEN_TITLE + ' | Sondervoting';
  const description = 'Das Sondervoting von Knallhart serviert. Wähle deine Favoriten aus den durchgefallenen Songs.';
  return { title, description, openGraph: { title, description } };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const round = await getRoundBySlug(slug);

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
