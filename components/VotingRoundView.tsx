import { DURCHGEFALLEN_TITLE, isDurchgefallenRound } from '@/lib/durchgefallenBrand';
import { personalGraphicRoundDate } from '@/lib/personalVotingGraphic';
import Link from 'next/link';
import Header from '@/components/Header';
import SpotifySidebar from '@/components/SpotifySidebar';
import PublicVotingForm from '@/components/PublicVotingForm';
import { getRoundResults, getSongs, type Round } from '@/lib/releaseVoting';
import { formatDateTimeDE } from '@/lib/dateTime';

type VotingRoundViewProps = {
  round: Round;
  variant?: 'public' | 'dj';
};

export default async function VotingRoundView({ round, variant = 'public' }: VotingRoundViewProps) {
  const isDj = variant === 'dj';
  const special = !isDj && isDurchgefallenRound(round.slug);
  const annual2026 = special && round.slug === 'knallhart-durchgefallen-2026';
  const titleLabel = isDj ? 'DJ-Voting' : 'Publikums-Voting';
  const resultLabel = isDj ? 'Endstand DJ-Voting' : 'Endstand User-Voting';
  const backHref = isDj ? '/dj-voting' : '/release-voting';
  const backLabel = isDj ? 'Zum aktuellen DJ-Voting' : 'Zur aktuellen Abstimmung';

  const now = Date.now();
  const isLive =
    round.status === 'live' &&
    (!round.starts_at || Date.parse(round.starts_at) <= now) &&
    (!round.ends_at || Date.parse(round.ends_at) >= now);

  const shouldShowResults = !isLive && round.is_public_results;
  const songs = shouldShowResults ? [] : await getSongs(round.id);
  const results = shouldShowResults ? await getRoundResults(round.id, isDj ? 'dj' : 'audience') : null;
  const publicSongs = shouldShowResults ? results!.songs : songs;
  const board = shouldShowResults ? results!.leaderboard : [];
  const zonk = shouldShowResults ? results!.zonk.filter((entry) => entry.count > 0) : [];

  return (
    <main className={special ? "voting-page durchgefallen-page" : "voting-page"}>
      <SpotifySidebar playlistId={round.spotify_playlist_id} special={special} />
      <section className="voting-main">
        <Header />
        {special ? (
          <section className={`durchgefallen-hero${annual2026 ? ' durchgefallen-2026-hero' : ''}`} aria-labelledby="durchgefallen-heading">
            <div className="durchgefallen-copy">
              <p className="durchgefallen-badge">{annual2026 && shouldShowResults ? 'Finale Auswertung' : 'Sondervoting'}</p>
              <h1 id="durchgefallen-heading">{DURCHGEFALLEN_TITLE}{annual2026 && <span className="durchgefallen-2026-result">{isLive ? 'Wähle die Songs mit dem größten Trash-Faktor 2026' : 'Die besten Trash-Songs 2026'}</span>}</h1>
              <p>{annual2026 && shouldShowResults ? 'Das Ergebnis des Sondervotings von Knallhart serviert.' : annual2026 && !isLive ? 'Die Abstimmung ist geschlossen. Das Ergebnis ist noch nicht freigegeben.' : annual2026 ? 'Wähle die zwölf Malle-Songs, die für dich dieses Jahr am schlechtesten waren. Wer ist bei dir knallhart durchgefallen?' : <>Wähle deine {round.places_count} Favoriten aus den durchgefallenen Songs und bestätige deine Stimme per E-Mail.</>}</p>
            </div>
            <svg className="durchgefallen-stamp" viewBox="0 0 160 160" aria-hidden="true" focusable="false">
              <circle cx="80" cy="80" r="68" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="5 6" />
              <circle cx="80" cy="80" r="52" fill="none" stroke="currentColor" strokeWidth="3" />
              <path d="M56 56l48 48m0-48-48 48" fill="none" stroke="currentColor" strokeWidth="15" strokeLinecap="round" />
            </svg>
          </section>
        ) : (
          <>
            <h1>Knallhart serviert<br /><span>{titleLabel}</span></h1>
            <p>Wähle deine 12 Favoriten und bestätige deine Stimme per E-Mail.</p>
          </>
        )}

        <div className="status-grid">
          <div className="status-card">
            <small>Voting-Status</small>
            <b>{isLive ? 'Noch keine Auswahl' : 'Beendet'}</b>
          </div>
          <div className="status-card">
            <small>Abstimmungszeitraum</small>
            <b>{formatDateTimeDE(round.starts_at)} – {formatDateTimeDE(round.ends_at)}</b>
          </div>
        </div>

        {special && (
          <section aria-labelledby="durchgefallen-playlist-heading" style={{ margin: '0 0 24px' }}>
            <h2 id="durchgefallen-playlist-heading" style={{ margin: '0 0 8px' }}>
              Spotify-Playlist: Knallhart durchgefallen
            </h2>
            <p style={{ margin: '0 0 12px' }}>
              Hör dir die Songs fürs Sondervoting an.
            </p>
            <iframe
              title="Spotify-Playlist: Knallhart durchgefallen"
              src="https://open.spotify.com/embed/playlist/2cpO8rhHBRWP2SEsLegNQC"
              width="100%"
              height="352"
              style={{ display: 'block', border: 0, borderRadius: 12, marginBottom: 8 }}
              loading="lazy"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
            />
            <a className="btn dark" href="https://open.spotify.com/playlist/2cpO8rhHBRWP2SEsLegNQC" target="_blank" rel="noopener noreferrer">
              Playlist in Spotify öffnen
            </a>
          </section>
        )}

        {isLive ? (
          <PublicVotingForm roundId={round.id} roundTitle={round.title} roundDate={personalGraphicRoundDate(round)} special={special} placesCount={round.places_count} songs={publicSongs} votingChannel={isDj ? 'dj' : 'audience'} />
        ) : shouldShowResults ? (
          <section className="card">
            <h2>{resultLabel}</h2>
            <p>Gezählt werden nur per E-Mail bestätigte Stimmen.</p>
            <table>
              <thead>
                <tr><th>#</th><th>Song</th><th>Gesamt</th><th>Ø Publikum</th><th>Gewählt</th></tr>
              </thead>
              <tbody>
                {board.map((row, index) => (
                  <tr key={row.song.id}>
                    <td>{index + 1}</td>
                    <td><b>{row.song.title}</b><br /><small>{row.song.artist}</small></td>
                    <td>{row.total}</td>
                    <td>Ø {row.avg.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td>
                    <td>{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="zonk-results">
              <h3>Knallhart durchgefallen</h3>
              {zonk.length ? (
                <ol>{zonk.map((entry) => <li key={entry.song.id}>{entry.song.title} — {entry.song.artist}: {entry.count}</li>)}</ol>
              ) : (
                <p>Noch keine bestätigten Stimmen für „Knallhart durchgefallen“ vorhanden.</p>
              )}
            </div>
            <Link className="btn" href={backHref}>{backLabel}</Link>
          </section>
        ) : (
          <section className="card">
            <h2>Abstimmung beendet</h2>
            <p>Das Ergebnis wurde noch nicht öffentlich freigegeben.</p>
            <p>Private oder interne Abstimmungen bleiben damit auch nach Ende vor öffentlicher Einsicht geschützt.</p>
            <Link className="btn" href={backHref}>{backLabel}</Link>
          </section>
        )}
        <footer className="legal-footer"><Link href="/datenschutz">Datenschutz</Link><Link href="/impressum">Impressum</Link></footer>
      </section>
    </main>
  );
}
