import type { Song } from '@/lib/releaseVotingShared';
import { renderReleaseCheckGraphic, type GraphicKind } from '@/lib/releaseCheckGraphicRenderer';

export async function downloadPersonalGraphic(graphicRows: Pick<Song, 'title' | 'artist'>[], name: string, roundDate: string, count: 5 | 12 = 12, kind: Exclude<GraphicKind, 'overall'> = 'public', special = false) {
  if (graphicRows.length < count) throw new Error('Nicht genügend gespeicherte Songs.');
  const canvas = document.createElement('canvas');
  await renderReleaseCheckGraphic(canvas, { kind, count, special, date: roundDate, name, rows: graphicRows.slice(0,count).map((song,i)=>({...song,rank:i+1})) });
  const blob = await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG-Export fehlgeschlagen.')),'image/png'));
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url;
  a.download=(special ? 'knallhart-durchgefallen-' : 'knallhart-serviert-')+kind+'-top'+count+'-'+(name.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'voting')+'.png';
  document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60000);
}

export function personalGraphicRoundDate(round: { title: string; starts_at: string | null; created_at: string }): string {
  const match = round.title.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})\b/);
  if (match) return match[1].padStart(2, '0') + '.' + match[2].padStart(2, '0') + '.' + (match[3].length === 2 ? '20' + match[3] : match[3]);
  const date = new Date(round.starts_at || round.created_at);
  return new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}
