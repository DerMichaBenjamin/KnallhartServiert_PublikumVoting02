'use client';

import { KeyboardEvent, useEffect, useMemo, useState } from 'react';
import { combineSongLine, JURY_PLACES_COUNT, type Song } from '@/lib/releaseVotingShared';

import { wrapCanvasText } from '@/lib/canvasText';

const TOP12_TEMPLATE_SRC = '/release-check-top12-template.png';
const OUTPUT_WIDTH = 1080;
const OUTPUT_HEIGHT = 1920;
const TOP12_SOURCE_WIDTH = 941;
const TOP12_SOURCE_HEIGHT = 1672;
const TOP12_ROW_CENTERS = [
  422.05, 521.63, 619.77, 717.68, 815.07, 911.69,
  1008.5, 1105.35, 1201.86, 1298.41, 1396.01, 1495.11,
];
const TOP12_CIRCLE_CENTER_X = 145;
const TOP12_RANK_Y_OFFSET = 22;
const TOP12_SINGLE_DIGIT_X_OFFSET = 8;
const TOP12_DOUBLE_DIGIT_X_OFFSET = 2;

type WrappedTextResult = {
  fontSize: number;
  lines: string[];
  lineHeight: number;
};

function fitWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  maxFontSize: number,
  minFontSize: number,
  fontFamily: string,
  fontWeight = 900,
): WrappedTextResult {
  for (let size = maxFontSize; size >= minFontSize; size -= 1) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    const lines = wrapCanvasText(ctx, text, maxWidth);
    const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
    if (lines.length <= maxLines && widest <= maxWidth) {
      return {
        fontSize: size,
        lines,
        lineHeight: size * 1.02,
      };
    }
  }

  let size = minFontSize;
  while (size > 0.5) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    const lines = wrapCanvasText(ctx, text, maxWidth);
    if (lines.length <= maxLines) return { fontSize: size, lines, lineHeight: size * 1.02 };
    size *= 0.9;
  }
  ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  return { fontSize: size, lines: wrapCanvasText(ctx, text, maxWidth), lineHeight: size * 1.02 };
}

function drawTextLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  fontSize: number,
  fontFamily: string,
  fontWeight = 900,
  textBaseline: CanvasTextBaseline = 'alphabetic',
) {
  ctx.save();
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
  ctx.lineWidth = Math.max(2, fontSize * 0.08);
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = Math.max(8, fontSize * 0.2);
  ctx.textBaseline = textBaseline;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.restore();
}


async function downloadPersonalGraphic(graphicRows: Song[], jurorName: string) {
  const image = new Image();
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('Top-12-Vorlage konnte nicht geladen werden.')); image.src = TOP12_TEMPLATE_SRC; });
  const canvas = document.createElement('canvas'); canvas.width = OUTPUT_WIDTH; canvas.height = OUTPUT_HEIGHT;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Grafik konnte nicht erstellt werden.');
  ctx.drawImage(image, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
  const rows = graphicRows.map((song, index) => ({rank: index + 1, title: song.title, artist: song.artist}));
      const scaleX = OUTPUT_WIDTH / TOP12_SOURCE_WIDTH;
      const scaleY = OUTPUT_HEIGHT / TOP12_SOURCE_HEIGHT;
      const circleCenterX = TOP12_CIRCLE_CENTER_X * scaleX;
      const textX = ((194 + 820) / 2) * scaleX;
      const textMaxWidth = (820 - 194 - 48) * scaleX;
      const availableTextHeight = 76 * scaleY;

      rows.slice(0, 12).forEach((row, index) => {
        const centerY = TOP12_ROW_CENTERS[index] * scaleY;
        const rankFont = row.rank >= 10 ? 37 : 48;

        ctx.save();
        ctx.textAlign = 'center';
        drawTextLine(
          ctx,
          String(row.rank),
          circleCenterX + (row.rank >= 10 ? TOP12_DOUBLE_DIGIT_X_OFFSET * scaleX : TOP12_SINGLE_DIGIT_X_OFFSET * scaleX),
          centerY + TOP12_RANK_Y_OFFSET * scaleY,
          '#111111',
          rankFont,
          'Arial Black, Arial, sans-serif',
          900,
          'middle',
        );
        ctx.restore();

        const titleText = row.title.toUpperCase();
        const artistText = row.artist.toUpperCase();
        let titleWrap = fitWrappedText(ctx, titleText, textMaxWidth, 2, 30, 16, 'Arial Black, Arial, sans-serif');
        let artistWrap = fitWrappedText(ctx, artistText, textMaxWidth, 2, 21, 13, 'Arial Black, Arial, sans-serif');
        const textGap = 4;
        let totalTextHeight = titleWrap.lines.length * titleWrap.lineHeight + artistWrap.lines.length * artistWrap.lineHeight + textGap;

        while (totalTextHeight > availableTextHeight && (titleWrap.fontSize > 16 || artistWrap.fontSize > 13)) {
          titleWrap = fitWrappedText(ctx, titleText, textMaxWidth, 2, titleWrap.fontSize - 1, 16, 'Arial Black, Arial, sans-serif');
          artistWrap = fitWrappedText(ctx, artistText, textMaxWidth, 2, artistWrap.fontSize - 1, 13, 'Arial Black, Arial, sans-serif');
          totalTextHeight = titleWrap.lines.length * titleWrap.lineHeight + artistWrap.lines.length * artistWrap.lineHeight + textGap;
        }

        const textBlockTop = centerY - totalTextHeight / 2;
        ctx.save();
        ctx.textAlign = 'center';
        titleWrap.lines.forEach((line, titleIndex) => {
          drawTextLine(
            ctx,
            line,
            textX,
            textBlockTop + titleWrap.lineHeight * (titleIndex + 0.5),
            '#f5f5f5',
            titleWrap.fontSize,
            'Arial Black, Arial, sans-serif',
            900,
            'middle',
          );
        });
        const artistStartY = textBlockTop + titleWrap.lines.length * titleWrap.lineHeight + textGap;
        artistWrap.lines.forEach((line, artistIndex) => {
          drawTextLine(
            ctx,
            line,
            textX,
            artistStartY + artistWrap.lineHeight * (artistIndex + 0.5),
            '#ffffff',
            artistWrap.fontSize,
            'Arial Black, Arial, sans-serif',
            900,
            'middle',
          );
        });
        ctx.restore();
      });


  // Dedicated footer, below the last ranking field; clearly marks personal rather than overall results.
  ctx.fillStyle = '#090909'; ctx.fillRect(0, 1790, 1080, 130);
  ctx.fillStyle = '#ffcf0d'; ctx.fillRect(0, 1790, 1080, 4);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 24px Arial, sans-serif'; ctx.fillText('PERSÖNLICHES JURY-VOTING', 540, 1820);
  const name = jurorName.trim(); const fit = fitWrappedText(ctx, name, 950, 2, 44, 18, 'Arial Black, Arial, sans-serif');
  fit.lines.forEach((line, i) => drawTextLine(ctx, line, 540, 1870 + (i - (fit.lines.length - 1) / 2) * fit.lineHeight, '#ffffff', fit.fontSize, 'Arial Black, Arial, sans-serif', 900, 'middle'));
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG-Export fehlgeschlagen.')), 'image/png'));
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'knallhart-serviert-jury-top12-' + (name.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0,80) || 'voting') + '.png'; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

type InitialItem = { song_id: string; points: number };

function shuffleSongs(list: Song[]) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildInitialRanking(songs: Song[], items: InitialItem[]) {
  const songById = new Map(songs.map((song) => [song.id, song]));
  const byPoints = new Map(items.map((item) => [Number(item.points), songById.get(item.song_id) || null]));
  return Array.from({ length: JURY_PLACES_COUNT }, (_, index) => byPoints.get(JURY_PLACES_COUNT - index) || null);
}

export default function JuryVotingForm({
  accessToken,
  songs,
  initialItems,
  initialZonkSongId,
  jurorName,
  canEdit,
}: {
  accessToken: string;
  songs: Song[];
  initialItems: InitialItem[];
  initialZonkSongId: string | null;
  jurorName: string;
  canEdit: boolean;
}) {
  const [query, setQuery] = useState('');
  const [ranking, setRanking] = useState<(Song | null)[]>(() => buildInitialRanking(songs, initialItems));
  const [zonkSongId, setZonkSongId] = useState(initialZonkSongId || '');
  const [displaySongs, setDisplaySongs] = useState<Song[]>(songs);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [savedRanking, setSavedRanking] = useState<(Song | null)[]>(() => buildInitialRanking(songs, initialItems));
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const canDownload = savedRanking.every(Boolean) && savedRanking.length === JURY_PLACES_COUNT;
  async function exportGraphic() {
    if (!canDownload || exporting) return;
    setExporting(true); setExportError('');
    try { await downloadPersonalGraphic(savedRanking.filter((song): song is Song => song !== null), jurorName); }
    catch (error) { setExportError(error instanceof Error ? error.message : 'PNG-Export fehlgeschlagen.'); }
    finally { setExporting(false); }
  }

  useEffect(() => {
    setDisplaySongs(shuffleSongs(songs));
  }, [songs]);

  const rankedIds = ranking.filter(Boolean).map((song) => song!.id);
  const firstFree = ranking.findIndex((song) => !song);
  const available = useMemo(
    () => displaySongs.filter((song) => !rankedIds.includes(song.id) && combineSongLine(song).toLowerCase().includes(query.toLowerCase())),
    [displaySongs, rankedIds.join(','), query]
  );

  function add(song: Song) {
    if (!canEdit || firstFree < 0) return;
    setRanking((current) => {
      const next = [...current];
      next[firstFree] = song;
      return next;
    });
  }

  function remove(index: number) {
    if (!canEdit) return;
    setRanking((current) => {
      const next = [...current];
      next[index] = null;
      return next;
    });
  }

  function move(index: number, delta: number) {
    if (!canEdit) return;
    const target = index + delta;
    if (target < 0 || target >= ranking.length) return;
    setRanking((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function handleSongRowKeyDown(event: KeyboardEvent<HTMLDivElement>, song: Song) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      add(song);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (!canEdit) return;
    if (rankedIds.length !== JURY_PLACES_COUNT) {
      setMessage({ type: 'error', text: `Bitte belege alle ${JURY_PLACES_COUNT} Plätze.` });
      return;
    }

    setLoading(true);
    try {
      const payload = ranking.map((song, index) => ({ songId: song!.id, points: JURY_PLACES_COUNT - index }));
      const response = await fetch('/api/jury-voting/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken, ranking: payload, zonkSongId: zonkSongId || null }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.error || 'Ungültige Server-Antwort.');
      setSavedRanking([...ranking]);
      setMessage({ type: 'success', text: 'Dein Jury-Voting wurde gespeichert. Du kannst es bis zum Ende der Frist jederzeit erneut bearbeiten.' });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Fehler beim Speichern.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="vote-form" onSubmit={submit}>
      {message && <div className={`notice ${message.type}`}>{message.text}</div>}
      <section className="card jury-intro-card">
        <small>Persönliches Jury-Voting</small>
        <h2>{jurorName}</h2>
        <button className="submit" type="button" onClick={exportGraphic} disabled={!canDownload || exporting}>{exporting ? 'PNG wird erstellt…' : 'Meine Top 12 als Grafik herunterladen'}</button>
        <p><small>{canDownload ? 'Die Grafik zeigt dein zuletzt gespeichertes Jury-Voting.' : 'Speichere zuerst dein vollständiges Jury-Voting.'}</small></p>
        {exportError && <div role="alert" className="notice error">{exportError}</div>}
        <p>Ordne exakt 12 Songs. Platz 1 erhält 12 Punkte, Platz 12 erhält 1 Punkt.</p>
        {canEdit ? (
          <div className="notice jury-helper-notice">Song per Klick auf den Titel oder auf <b>Wählen</b> in deine Top 12 übernehmen. Danach mit den Pfeilen sortieren. Bereits gespeicherte Wertungen können bis zum Fristende jederzeit wieder geändert und neu gespeichert werden.</div>
        ) : (
          <div className="notice">Dieses Jury-Voting ist aktuell nicht bearbeitbar. Die zuletzt gespeicherte Reihenfolge bleibt aber sichtbar.</div>
        )}
      </section>

      <div className="vote-workspace">
        <section className="card">
          <h2>Songs</h2>
          <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Suche nach Song oder Artist..." disabled={!canEdit} />
          <div className="song-list-scroll">
            {available.map((song) => (
              <div
                className={`song-row jury-song-row ${canEdit ? 'is-clickable' : 'is-disabled'}`}
                key={song.id}
                onClick={() => add(song)}
                onKeyDown={(event) => handleSongRowKeyDown(event, song)}
                role={canEdit ? 'button' : undefined}
                tabIndex={canEdit ? 0 : -1}
              >
                <div className="jury-song-text">
                  <strong className="jury-song-title">{song.title}</strong>
                  <span className="jury-song-artist">{song.artist}</span>
                </div>
                <button type="button" className="song-action-btn" onClick={(event) => { event.stopPropagation(); add(song); }} disabled={!canEdit}>Wählen</button>
              </div>
            ))}
          </div>
          <small>{available.length} Songs verfügbar</small>
        </section>

        <section className="card">
          <h2>Deine Top 12 <span>{rankedIds.length}/{JURY_PLACES_COUNT}</span></h2>
          <div className="rank-list-scroll">
            {ranking.map((song, index) => (
              <div className="rank-row jury-rank-row" key={index}>
                <b>{index + 1}</b>
                {song ? <span className="jury-ranked-song">
                  <strong className="jury-song-title">{song.title}</strong>
                  <span className="jury-song-artist">{song.artist}</span>
                  <small className="jury-song-points">{JURY_PLACES_COUNT - index} P.</small>
                </span> : <em>Noch kein Song gewählt</em>}
                <div>
                  {song && canEdit && (
                    <>
                      <button type="button" onClick={() => move(index, -1)}>↑</button>
                      <button type="button" onClick={() => move(index, 1)}>↓</button>
                      <button type="button" onClick={() => remove(index)}>×</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card zonk jury-zonk-card">
        <h3>Knallhart durchgefallen <small>(optional)</small></h3>
        <p>Wähle hier zusätzlich den schlechtesten Song der Woche. Diese Auswahl ist unabhängig von deiner Top-12-Punktewertung.</p>
        <select value={zonkSongId} onChange={(event) => setZonkSongId(event.target.value)} disabled={!canEdit}>
          <option value="">Keine Auswahl</option>
          {displaySongs.map((song) => <option key={song.id} value={song.id}>{combineSongLine(song)}</option>)}
        </select>
        {displaySongs.find(song => song.id === zonkSongId) && <p className="full-song-selection">{combineSongLine(displaySongs.find(song => song.id === zonkSongId)!)}</p>}
      </section>

      {canEdit ? (
        <button className="submit" disabled={loading || rankedIds.length !== JURY_PLACES_COUNT}>
          {loading ? 'Speichert…' : initialItems.length ? 'Jury-Voting aktualisieren' : 'Jury-Voting speichern'}
        </button>
      ) : (
        <div className="notice">Das Voting ist geschlossen. Deine zuletzt gespeicherte Rangliste bleibt oben sichtbar.</div>
      )}
    </form>
  );
}
