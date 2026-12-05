import Link from 'next/link';
import Header from '@/components/Header';
import { verifyVoteToken, getVerifiedPersonalGraphic } from '@/lib/emailVerification';
import PersonalVotingGraphicDownload from '@/components/PersonalVotingGraphicDownload';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';
export const metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' as const };

type VerifySearchParams = Promise<{ token?: string }>;

export default async function Verify({ searchParams }: { searchParams: VerifySearchParams }) {
  const params = await searchParams;
  const token = params.token || '';
  const result = token
    ? await verifyVoteToken(token)
    : { ok: false as const, message: 'Der Bestätigungslink ist unvollständig.' };

  const graphic = result.ok ? await getVerifiedPersonalGraphic(token) : null;

  return (
    <main className="public-shell">
      <Header />
      <section className="card verify">
        <img src="/khs-logo.png" alt="Knallhart serviert" />
        <div>
          <p className="pill">Knallhart serviert Publikums-Voting</p>
          <h1>{result.ok ? 'Voting bestätigt' : 'Bestätigung fehlgeschlagen'}</h1>
          <p>{result.message}</p>
          {graphic && <PersonalVotingGraphicDownload {...graphic} />}
          {!result.ok && (
            <p className="muted">
              Falls du den Link aus einer älteren Mail geöffnet hast, stimme bitte noch einmal neu ab. Alte Links können nach Deploys oder abgelaufener Frist ungültig sein.
            </p>
          )}
          <Link className="btn primary" href="/release-voting">
            Zur Voting-Seite
          </Link>
        </div>
      </section>
    </main>
  );
}
