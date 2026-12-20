'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { LeaderboardRow, Round, Song } from '@/lib/releaseVotingShared';
import type { AdminJuryRoundData } from '@/lib/juryVoting';
import { buildCombinedResults } from '@/lib/combinedVotingResults';
import { renderReleaseCheckGraphic } from '@/lib/releaseCheckGraphicRenderer';
import { personalGraphicRoundDate } from '@/lib/personalVotingGraphic';
import { normalizeArtistKey, splitReleaseArtistNames } from '@/lib/artistNames';

const OUTPUT_WIDTH = 1080;
const OUTPUT_HEIGHT = 1920;

type GraphicMode = 'top5' | 'top12';

type Props = {
  round: Round;
  songs: Song[];
  publicLeaderboard: LeaderboardRow[];
  publicVerifiedVotes: number;
  juryData: AdminJuryRoundData;
  variant?: 'full' | 'compact';
};

type GraphicRow = {
  rank: number;
  title: string;
  artist: string;
  total: number;
  audiencePoints: number;
};

type InstagramHandleDirectory = Record<string, string>;

function formatRoundDate(round: Round) {
  const raw = round.starts_at || round.created_at;
  const date = raw ? new Date(raw) : new Date();
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('de-DE', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Europe/Berlin',
  }).format(date);
}

function safeFileName(value: string) {
  return value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function normalizeInstagramToken(token: string) {
  let value = token.trim();
  if (!value) return '';

  value = value
    .replace(/^https?:\/\/(?:www\.)?instagram\.com\//i, '')
    .replace(/^instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '')
    .trim();

  if (!/^[A-Za-z0-9._]{1,30}$/.test(value)) return '';
  return `@${value}`;
}

function parseInstagramHandles(value: string) {
  const seen = new Set<string>();
  return value
    .split(/[\s,;]+/)
    .map(normalizeInstagramToken)
    .filter((handle) => {
      if (!handle) return false;
      const key = handle.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function splitArtistCandidates(label: string) {
  const parts = splitReleaseArtistNames(label);
  return Array.from(new Set([label.trim(), ...parts].filter(Boolean)));
}

export default function Top5GraphicGenerator({ round, songs, publicLeaderboard, publicVerifiedVotes, juryData, variant = 'full' }: Props) {
  const annual2026 = round.slug === 'knallhart-durchgefallen-2026';
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewObjectUrlRef = useRef('');
  const handlesLoadedRef = useRef(false);
  const [shouldRender, setShouldRender] = useState(false);
  const [templateReady, setTemplateReady] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [graphicMode, setGraphicMode] = useState<GraphicMode>('top5');
  const [artistInstagramHandles, setArtistInstagramHandles] = useState<InstagramHandleDirectory>({});
  const [handlesDirty, setHandlesDirty] = useState(false);
  const [handlesBusy, setHandlesBusy] = useState(false);

  const combinedResults = useMemo(
    () => buildCombinedResults(songs, publicLeaderboard, publicVerifiedVotes, juryData),
    [songs, publicLeaderboard, publicVerifiedVotes, juryData]
  );
  const { submittedJurors, overallRows } = combinedResults;

  const graphicRows = useMemo<GraphicRow[]>(() => {
    if (graphicMode === 'top12') {
      return overallRows
        .filter((row) => row.rank !== null)
        .slice(0, 12)
        .map((row) => ({
          rank: row.rank as number,
          title: row.song.title,
          artist: row.song.artist,
          total: row.total,
          audiencePoints: row.audiencePoints,
        }));
    }

    return overallRows
      .filter((row) => row.rank !== null && row.rank <= 5 && row.total > 0)
      .map((row) => ({
        rank: row.rank as number,
        title: row.song.title,
        artist: row.song.artist,
        total: row.total,
        audiencePoints: row.audiencePoints,
      }));
  }, [graphicMode, overallRows]);

  const dateLabel = useMemo(() => formatRoundDate(round), [round]);
  const shortDateLabel = useMemo(() => personalGraphicRoundDate(round), [round]);
  const countedSources = submittedJurors.length + (publicVerifiedVotes > 0 ? 1 : 0);
  const rowLimit = graphicMode === 'top12' ? 12 : 5;
  const modeLabel = graphicMode === 'top12' ? 'Top 12' : 'Top 5';
  const fileName = useMemo(() => {
    const base = safeFileName(round.slug || round.title || 'release-check');
    return `knallhart-serviert-${graphicMode}-${base || 'release-check'}.png`;
  }, [graphicMode, round.slug, round.title]);

  const votingIncomplete = useMemo(() => {
    const now = Date.now();
    const publicStillOpen = round.status !== 'ended' && (!round.ends_at || Date.parse(round.ends_at) > now);
    const juryDeadline = round.jury_voting_ends_at || round.ends_at || null;
    const juryStillOpen = !round.jury_voting_closed && (!juryDeadline || Date.parse(juryDeadline) > now);
    return publicStillOpen || juryStillOpen;
  }, [round]);

  const relevantArtistLabels = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const row of graphicRows) {
      const label = row.artist.trim();
      const key = normalizeArtistKey(label);
      if (!label || seen.has(key)) continue;
      seen.add(key);
      out.push(label);
    }
    return out;
  }, [graphicRows]);

  const socialTags = useMemo(() => {
    const handles: string[] = [];
    const seen = new Set<string>();

    for (const row of graphicRows) {
      const candidates = splitArtistCandidates(row.artist);
      let foundDirect = false;

      const directValue = artistInstagramHandles[normalizeArtistKey(row.artist)] || '';
      const directHandles = parseInstagramHandles(directValue);
      if (directHandles.length) {
        foundDirect = true;
        for (const handle of directHandles) {
          const key = handle.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            handles.push(handle);
          }
        }
      }

      if (foundDirect) continue;

      for (const candidate of candidates.slice(1)) {
        const value = artistInstagramHandles[normalizeArtistKey(candidate)] || '';
        for (const handle of parseInstagramHandles(value)) {
          const key = handle.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          handles.push(handle);
        }
      }
    }

    return handles;
  }, [artistInstagramHandles, graphicRows]);

  const socialMediaText = useMemo(() => {
    if (!graphicRows.length) return '';

    const hashtag = graphicMode === 'top12' ? '#top12' : '#top5';
    const lines = [
      'Knallhart serviert Release Check der Woche.',
      `Neue Songs vom Freitag, dem ${shortDateLabel}.`,
      '',
      `Unsere ${modeLabel} der Woche sind:`,
      '',
      ...graphicRows.map((row) => `${row.rank}. ${row.title} — ${row.artist}`),
      '',
      `#knallhartserviert ${hashtag} #releasecheck #neuemusik #partyschlager`,
    ];

    if (socialTags.length) {
      lines.push('', 'Tags:', socialTags.join(' '));
    }

    return lines.join('\n');
  }, [graphicMode, graphicRows, modeLabel, shortDateLabel, socialTags]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || shouldRender) return;
    if (!('IntersectionObserver' in window)) {
      setShouldRender(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      setShouldRender(true);
      observer.disconnect();
    }, { rootMargin: '600px 0px' });
    observer.observe(section);
    return () => observer.disconnect();
  }, [shouldRender]);


  useEffect(() => {
    if (!shouldRender || handlesLoadedRef.current) return;
    handlesLoadedRef.current = true;
    void fetch('/api/admin/settings?key=artist-instagram-handles')
      .then((response) => response.json())
      .then((data) => {
        if (!data?.ok || !data.handles || typeof data.handles !== 'object') return;
        setArtistInstagramHandles(data.handles as InstagramHandleDirectory);
      })
      .catch(() => undefined);
  }, [shouldRender]);

  useEffect(() => {
    const canvas=canvasRef.current;
    if(!shouldRender||!canvas)return;
    let cancelled=false;
    setTemplateReady(false);
    const scratch=document.createElement('canvas');
    void renderReleaseCheckGraphic(scratch,{kind:'overall',count:graphicMode==='top5'?5:12,rows:graphicRows,date:shortDateLabel, annual2026: annual2026 ? (votingIncomplete ? 'provisional' : 'final') : undefined}).then(()=>{
      if(cancelled)return;
      canvas.width=OUTPUT_WIDTH;canvas.height=OUTPUT_HEIGHT;
      const ctx=canvas.getContext('2d');
      if(!ctx)throw new Error('Canvas nicht verfügbar.');
      ctx.drawImage(scratch,0,0);
      setTemplateReady(true);
      canvas.toBlob(blob=>{
        if(cancelled||!blob)return;
        if(previewObjectUrlRef.current)URL.revokeObjectURL(previewObjectUrlRef.current);
        const url=URL.createObjectURL(blob);previewObjectUrlRef.current=url;setPreviewUrl(url);
      },'image/png');
    }).catch(error=>{if(!cancelled)setNotice({type:'error',text:error instanceof Error?error.message:'Grafik konnte nicht erstellt werden.'});});
    return ()=>{cancelled=true;};
  },[annual2026,graphicMode,graphicRows,shortDateLabel,shouldRender,votingIncomplete]);

  useEffect(() => () => {
    if (previewObjectUrlRef.current) URL.revokeObjectURL(previewObjectUrlRef.current);
  }, []);

  function updateArtistHandle(label: string, value: string) {
    const key = normalizeArtistKey(label);
    setArtistInstagramHandles((current) => ({ ...current, [key]: value }));
    setHandlesDirty(true);
  }

  async function saveArtistHandles() {
    setHandlesBusy(true);
    setNotice(null);
    try {
      const normalized: InstagramHandleDirectory = {};
      for (const [key, value] of Object.entries(artistInstagramHandles)) {
        const handles = parseInstagramHandles(value);
        if (handles.length) normalized[normalizeArtistKey(key)] = handles.join(' ');
      }

      const response = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ artistInstagramHandles: normalized }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.error || 'Instagram-Tags konnten nicht gespeichert werden.');

      setArtistInstagramHandles(normalized);
      setHandlesDirty(false);
      setNotice({ type: 'ok', text: 'Instagram-Tags gespeichert. Sie werden ab jetzt automatisch im Social-Media-Text ergänzt.' });
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Instagram-Tags konnten nicht gespeichert werden.' });
    } finally {
      setHandlesBusy(false);
    }
  }

  async function copySocialMediaText() {
    if (!socialMediaText) return;
    await navigator.clipboard?.writeText(socialMediaText);
    setNotice({ type: 'ok', text: 'Social-Media-Text kopiert.' });
  }

  function downloadGraphic() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (votingIncomplete) {
      const ok = window.confirm(`Achtung: Das Voting ist noch nicht abgeschlossen. Die ${modeLabel}-Grafik basiert auf einem Zwischenstand. Wirklich jetzt als PNG erstellen?`);
      if (!ok) return;
    }

    setDownloadBusy(true);
    canvas.toBlob((blob) => {
      try {
        if (!blob) {
          const fallbackUrl = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = fallbackUrl;
          link.download = fileName;
          link.click();
          return;
        }

        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = fileName;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      } finally {
        setDownloadBusy(false);
      }
    }, 'image/png');
  }

  return (
    <section ref={sectionRef} id="top5" className={`admin-card top5-graphic-card ${variant === 'compact' ? 'top5-compact' : ''}`}>
      <div className="top5-graphic-header">
        <div>
          <h2>{annual2026 ? 'Knallhart durchgefallen 2026 · Ergebnisgrafik' : 'Release-Check-Grafik'}</h2>
          <p className="admin-help-text">
            Wähle <b>Top 5</b> oder <b>Top 12</b>. Beide Grafiken werden automatisch aus der <b>Gesamtwertung Jury + Publikum</b> erzeugt.
          </p>
        </div>
        <div className="top5-graphic-badges">
          <span className="status-badge">Stand: {dateLabel}</span>
          <span className="status-badge">Quellen: {countedSources}</span>
          <span className="status-badge">Einträge: {graphicRows.length}/{rowLimit}</span>
        </div>
      </div>

      <div className="top5-mode-switch" role="group" aria-label="Grafik auswählen">
        <button type="button" className={graphicMode === 'top5' ? 'active' : ''} onClick={() => setGraphicMode('top5')}>Top 5</button>
        <button type="button" className={graphicMode === 'top12' ? 'active' : ''} onClick={() => setGraphicMode('top12')}>Top 12</button>
      </div>

      {notice && <div className={`notice ${notice.type === 'ok' ? 'success' : 'error'}`}>{notice.text}</div>}
      {votingIncomplete && (
        <div className="notice top5-warning-notice">
          Achtung: Das Voting ist noch nicht abgeschlossen. Die Vorschau und der PNG-Export zeigen deshalb nur einen Zwischenstand.
        </div>
      )}

            <div className="top5-graphic-layout">
        <div className="top5-graphic-preview-wrap">
          <canvas ref={canvasRef} className="top5-graphic-canvas" width={OUTPUT_WIDTH} height={OUTPUT_HEIGHT} />
          {!templateReady && <div className="notice">{shouldRender ? 'Vorlage wird geladen…' : 'Vorschau wird vorbereitet…'}</div>}
        </div>

        <div className="top5-graphic-sidepanel">
          {graphicRows.length ? (
            <>
              <div className="top5-graphic-actions">
                <button type="button" onClick={downloadGraphic} disabled={downloadBusy || !templateReady}>
                  {downloadBusy ? 'Erstelle PNG…' : `${modeLabel}-PNG herunterladen`}
                </button>
                {previewUrl && <a href={previewUrl} target="_blank" rel="noreferrer">Vorschau ansehen</a>}
              </div>

              {variant === 'full' && <div className="top5-graphic-meta">
                <p><b>Dateiname:</b> {fileName}</p>
                <p><b>Format:</b> 1080 × 1920 Pixel (9:16)</p>
              </div>}

              {variant === 'full' && <div className="top5-graphic-ranking-list">
                <h3>Inhalt der {modeLabel}-Grafik</h3>
                <ol>
                  {graphicRows.map((row, index) => (
                    <li key={`${index}-${row.rank}-${row.title}-${row.artist}`}>
                      <b>Platz {row.rank}</b><br />
                      {row.title} — {row.artist}<br />
                      <small>{row.total} Gesamtpunkte · Publikum: {row.audiencePoints}</small>
                    </li>
                  ))}
                </ol>
              </div>}

              {variant === 'full' && <div className="top5-graphic-copy-card top5-instagram-card">
                <div className="top5-copy-header">
                  <div>
                    <h3>Instagram-Tags</h3>
                    <p className="admin-help-text">Einmal speichern, danach werden vorhandene Tags automatisch unter den Hashtags ergänzt. Bei Duos/Features kannst du mehrere @Handles in ein Feld schreiben.</p>
                  </div>
                  <div className="top5-instagram-actions">
                    <a href="/admin/artists">Künstlerverzeichnis verwalten</a>
                    <button type="button" onClick={saveArtistHandles} disabled={handlesBusy || !handlesDirty}>
                      {handlesBusy ? 'Speichere…' : 'Tags speichern'}
                    </button>
                  </div>
                </div>
                <div className="top5-instagram-grid">
                  {relevantArtistLabels.map((label) => (
                    <label key={normalizeArtistKey(label)}>
                      <span>{label}</span>
                      <input
                        type="text"
                        placeholder="@instagramhandle"
                        value={artistInstagramHandles[normalizeArtistKey(label)] || ''}
                        onChange={(event) => updateArtistHandle(label, event.target.value)}
                      />
                    </label>
                  ))}
                </div>
              </div>}

              <div className="top5-graphic-copy-card">
                <div className="top5-copy-header">
                  <div>
                    <h3>Social-Media-Text – {modeLabel}</h3>
                    <p className="admin-help-text">{socialTags.length ? `${socialTags.length} Instagram-Tags werden unter den Hashtags ergänzt.` : 'Für die aktuellen Songs wurden noch keine passenden Instagram-Tags gefunden.'}</p>
                  </div>
                  <button type="button" onClick={copySocialMediaText}>Text kopieren</button>
                </div>
                <textarea value={socialMediaText} readOnly rows={graphicMode === 'top12' ? 22 : 14} />
              </div>
            </>
          ) : (
            <div className="notice">
              Es liegt noch keine ausreichende Gesamtwertung vor. Die Grafik wird automatisch verfügbar, sobald mindestens eine gewertete Publikums- oder Jury-Stimme vorhanden ist.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
