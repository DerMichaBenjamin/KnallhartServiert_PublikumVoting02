import type { Song } from '@/lib/releaseVotingShared';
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


export async function downloadPersonalGraphic(graphicRows: Pick<Song, 'title' | 'artist'>[], jurorName: string, roundDate: string, count: 5 | 12 = 12) {
  if (graphicRows.length < count) throw new Error('Nicht genügend gespeicherte Songs.');
  graphicRows = graphicRows.slice(0, count);
  const image = new Image();
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('Top-12-Vorlage konnte nicht geladen werden.')); image.src = count === 5 ? '/release-check-top5-template-clean.png' : TOP12_TEMPLATE_SRC; });
  const canvas = document.createElement('canvas'); canvas.width = OUTPUT_WIDTH; canvas.height = OUTPUT_HEIGHT;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Grafik konnte nicht erstellt werden.');
  ctx.drawImage(image, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
  // Replace the original collective headline, preserving the logo and ranking fields.
  ctx.fillStyle = '#090909';
  ctx.fillRect(0, count === 5 ? 730 : 318, OUTPUT_WIDTH, count === 5 ? 145 : 100);
  ctx.textAlign = 'center';
  const heading = 'Meine Release Check Top ' + graphicRows.length + ' vom ' + roundDate;
  const headingFit = fitWrappedText(ctx, heading, 1000, 1, 38, 22, 'Arial Black, Arial, sans-serif');
  drawTextLine(ctx, heading, 540, count === 5 ? 765 : 343, '#ffcf0d', headingFit.fontSize, 'Arial Black, Arial, sans-serif', 900, 'middle');
  const name = jurorName.trim();
  const nameFit = fitWrappedText(ctx, name, 990, 1, 42, 18, 'Arial Black, Arial, sans-serif');
  drawTextLine(ctx, name, 540, count === 5 ? 825 : 390, '#ffffff', nameFit.fontSize, 'Arial Black, Arial, sans-serif', 900, 'middle');
  const rows = graphicRows.map((song, index) => ({rank: index + 1, title: song.title, artist: song.artist}));
  if (count === 5) {
    const rowHeight = (1845 - 875 - 24 * 4) / 5;
    rows.forEach((row, index) => {
      const y = 875 + index * (rowHeight + 24);
      const width = 654;
      const title = fitWrappedText(ctx, row.title.toUpperCase(), width, 2, 48, 18, 'Arial Black, Arial, sans-serif');
      const artist = fitWrappedText(ctx, row.artist.toUpperCase(), width, 2, 30, 14, 'Arial Black, Arial, sans-serif');
      const gap = 6;
      const height = title.lines.length * title.lineHeight + artist.lines.length * artist.lineHeight + gap;
      const top = y + rowHeight / 2 - height / 2 + rowHeight * 0.055;
      ctx.textAlign = 'center';
      title.lines.forEach((line, i) => drawTextLine(ctx, line, 588, top + (i + 0.5) * title.lineHeight, '#f5f5f5', title.fontSize, 'Arial Black, Arial, sans-serif', 900, 'middle'));
      artist.lines.forEach((line, i) => drawTextLine(ctx, line, 588, top + title.lines.length * title.lineHeight + gap + (i + 0.5) * artist.lineHeight, '#ffffff', artist.fontSize, 'Arial Black, Arial, sans-serif', 900, 'middle'));
    });
  } else {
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


  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG-Export fehlgeschlagen.')), 'image/png'));
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'knallhart-serviert-top' + count + '-' + (name.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0,80) || 'voting') + '.png'; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}


export function personalGraphicRoundDate(round: { title: string; starts_at: string | null; created_at: string }): string {
  const match = round.title.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})\b/);
  if (match) return match[1].padStart(2, '0') + '.' + match[2].padStart(2, '0') + '.' + (match[3].length === 2 ? '20' + match[3] : match[3]);
  const date = new Date(round.starts_at || round.created_at);
  return new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}
