import { wrapCanvasText } from '@/lib/canvasText';
export type GraphicKind = 'overall' | 'jury' | 'public';
export type GraphicRow = { rank: number; title: string; artist: string };
export const GRAPHIC_BACKGROUND = '/release-check-mallorca-background.png';
export function loadGraphicImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve,reject) => { const image = new Image(); image.onload=()=>resolve(image); image.onerror=()=>reject(new Error('Grafikdatei konnte nicht geladen werden: '+src)); image.src=src; });
}
function rounded(c: CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number) {
  r=Math.min(r,h/2,w/2); c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
}
function gradient(c:CanvasRenderingContext2D,y:number,h:number,colors:string[]) {
 const g=c.createLinearGradient(0,y,0,y+h); colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v)); return g;
}
function text(c:CanvasRenderingContext2D,s:string,x:number,y:number,w:number,size:number,color:string,weight=800,italic=false,align:CanvasTextAlign='center',family='Arial, sans-serif') {
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
 do { c.font=(italic?'italic ':'')+weight+' '+size+'px '+family; if(c.measureText(s).width<=w)break; size--; } while(size>8);
 c.fillText(s,x,y,w);
}
function crown(c:CanvasRenderingContext2D,x:number,y:number,s:number) {
 c.save();c.translate(x,y);c.scale(s,s);c.fillStyle='#17120b';c.beginPath();c.moveTo(-20,-8);c.lineTo(-11,3);c.lineTo(0,-14);c.lineTo(11,3);c.lineTo(20,-8);c.lineTo(15,13);c.lineTo(-15,13);c.closePath();c.fill();c.fillRect(-15,16,30,4);c.restore();
}
export async function renderReleaseCheckGraphic(canvas:HTMLCanvasElement, options:{kind:GraphicKind;count:5|12;rows:GraphicRow[];date:string;name?:string;background?:HTMLImageElement;special?:boolean;annual2026?:'provisional'|'final'}) {
 const [bg,logo]=await Promise.all([options.annual2026?loadGraphicImage('/knallhart-durchgefallen-2026-background.svg'):options.special?Promise.resolve(null):options.background?Promise.resolve(options.background):loadGraphicImage(GRAPHIC_BACKGROUND),loadGraphicImage('/khs-logo.png')]);
 if(document.fonts)await document.fonts.ready;
 canvas.width=1080;canvas.height=1920;
 const c=canvas.getContext('2d');if(!c)throw new Error('Canvas nicht verfügbar.');
 if (bg) {
  const scale=Math.max(1080/bg.width,1920/bg.height);
  c.drawImage(bg,(1080-bg.width*scale)/2,(1920-bg.height*scale)/2,bg.width*scale,bg.height*scale);
  if (!options.annual2026) {
  const veil=c.createLinearGradient(0,0,0,850);veil.addColorStop(0,'rgba(255,244,218,.08)');veil.addColorStop(.45,'rgba(255,244,218,.76)');veil.addColorStop(1,'rgba(255,244,218,0)');c.fillStyle=veil;c.fillRect(0,0,1080,850);
  }
 } else {
  c.fillStyle=gradient(c,0,1920,['#231119','#481827','#211019']); c.fillRect(0,0,1080,1920);
  c.fillStyle='#ff777e'; c.fillRect(53,329,974,8);
  c.fillStyle='#ffe9cb'; c.fillRect(82,1850,916,4);
 }
 const lw= Math.min(650,350*logo.width/logo.height),lh=lw*logo.height/logo.width;c.drawImage(logo,(1080-lw)/2,12,lw,lh);
 const heading=options.annual2026 ? (options.annual2026 === 'provisional' ? 'ZWISCHENSTAND · TOP ' : 'DIE SIEGER · TOP ') + options.count : options.special?'SONDERVOTING · MEINE TOP '+options.count:options.kind==='overall'?'UNSERE TOP '+options.count+' DES':'MEINE TOP '+options.count+' DES';
 // Cream and gold headline panel, matching the selected reference.
 c.save();
 rounded(c,53,357,974,170,43);
 c.fillStyle=gradient(c,357,170,options.annual2026 ? ['#e4ff91','#c9fc9a','#9bffd2'] : ['#fff5dc','#f5e8cb','#f1e2c3']);c.fill();
 c.strokeStyle=gradient(c,357,170,options.annual2026 ? ['#d8ff66','#67bd9c','#caff9f'] : ['#e2b64f','#ae761b','#e6bd64']);c.lineWidth=5;c.stroke();
 rounded(c,59,363,962,158,37);c.strokeStyle='#fff4d2';c.lineWidth=2;c.stroke();
 c.font='800 37px Arial, sans-serif';c.textAlign='left';c.textBaseline='middle';c.fillStyle='#17130e';
 const tracking=6;const letters=Array.from(heading);const headingWidth=letters.reduce((sum,ch)=>sum+c.measureText(ch).width,0)+tracking*(letters.length-1);
 let hx=540-headingWidth/2;
 for(const ch of letters){c.fillText(ch,hx,390);hx+=c.measureText(ch).width+tracking;}
 c.fillStyle='#b88a35';const leftEnd=540-headingWidth/2-35;const rightStart=540+headingWidth/2+35;
 c.fillRect(135,393,Math.max(0,leftEnd-135),2);c.fillRect(rightStart,393,Math.max(0,945-rightStart),2);
 text(c,options.annual2026||options.special?'KNALLHART DURCHGEFALLEN':'RELEASE CHECK',540,options.annual2026?443:463,896,options.annual2026?68:94,options.special?'#701b38':'#17130e',900,true,'center','Arial Black, Arial, sans-serif');
 if(options.annual2026)text(c,'Die besten Trash-Songs 2026',540,493,850,40,'#263b27',800,true,'center');
 c.restore();
 c.save();c.shadowColor='rgba(55,30,0,.24)';c.shadowBlur=6;c.shadowOffsetY=4;c.beginPath();c.moveTo(190,523);c.lineTo(895,523);c.quadraticCurveTo(909,523,903,538);c.lineTo(883,577);c.quadraticCurveTo(880,587,865,587);c.lineTo(175,587);c.quadraticCurveTo(163,587,168,573);c.lineTo(185,533);c.closePath();c.fillStyle=gradient(c,523,64,['#ffe98b','#ffd34d','#e9ae25']);c.fill();c.restore();
 c.save();c.strokeStyle='#21180b';c.lineWidth=3;rounded(c,220,540,32,28,3);c.stroke();c.beginPath();c.moveTo(220,548);c.lineTo(252,548);c.moveTo(228,535);c.lineTo(228,544);c.moveTo(244,535);c.lineTo(244,544);c.stroke();for(let i=0;i<3;i++)for(let j=0;j<2;j++)c.fillRect(226+i*8,552+j*7,4,4);c.restore();
 text(c,(options.annual2026 ? (options.annual2026 === 'provisional' ? 'STAND · ' : 'JAHRESWERTUNG · ') : options.special?'SONDERVOTING VOM ':'RELEASE CHECK VOM ')+options.date,567,555,595,34,'#18130b',900);
 let top=620;
 if(options.kind!=='overall'){
  rounded(c,110,610,860,126,26);c.fillStyle='#211c15';c.fill();c.lineWidth=3;c.strokeStyle='#e3b94e';c.stroke();
  text(c,options.kind==='jury'?'JURYVOTING VON':'PUBLIKUMSVOTING VON',540,643,800,29,'#f5cb55',800);
  text(c,options.name||'',540,697,800,51,'#ffffff',900,true);top=765;
 }
 const rows=options.rows; if(!rows.length)return;
 const gap=rows.length<=5?24:9; const bottom=rows.length<=5?1740:1810;
 const h=Math.min(rows.length<=5?168:112,(bottom-top-gap*(rows.length-1))/rows.length);
 const start=top+Math.max(0,(bottom-top-(rows.length*h+(rows.length-1)*gap))/2);
 rows.forEach((row,i)=>{
  const y=start+i*(h+gap),winner=row.rank===1,x=82,w=916,rankW=150;
  c.save();c.shadowColor='rgba(0,0,0,.24)';c.shadowBlur=9;c.shadowOffsetY=4;
  rounded(c,x,y,w,h,h/2);c.fillStyle=gradient(c,y,h,winner?['#4a3920','#17130d','#21190f']:['#fffaf0','#f5e9d3','#e9d8b8']);c.fill();c.restore();
  c.save();rounded(c,x,y,w,h,Math.min(35,h/2));c.clip();c.beginPath();c.moveTo(x,y);c.lineTo(x+rankW+18,y);c.lineTo(x+rankW-18,y+h);c.lineTo(x,y+h);c.closePath();c.fillStyle=gradient(c,y,h,['#fff2a1','#f5cb4e','#d99c18','#f9dc78','#fff0ad']);c.fill();c.restore();
  rounded(c,x,y,w,h,Math.min(35,h/2));c.strokeStyle=gradient(c,y,h,winner?['#fff6b8','#dca82c','#fff0a2']:['#fffdf2','#d5aa57','#fff2d5']);c.lineWidth=winner?4:3;c.stroke();
  const rankSize=Math.min(h*.73,96);
  if(winner&&h>=70){crown(c,x+rankW/2-3,y+h*.17,Math.min(h/110,1.15));}
  // Bold italic serif numerals with a subtle outline for consistent visual weight.
  c.save();
  const rankLabel=String(row.rank),rankX=x+rankW/2-5,rankY=y+h*(winner?.68:.52);
  let numeralSize=rankSize;
  c.textAlign='center';c.textBaseline='middle';
  do {c.font='italic 900 '+numeralSize+'px Georgia, Times New Roman, serif';if(c.measureText(rankLabel).width<=rankW-24)break;numeralSize--;}while(numeralSize>8);
  c.fillStyle='#18130e';c.strokeStyle='#18130e';c.lineJoin='round';c.lineWidth=Math.max(1.2,numeralSize*.025);
  c.strokeText(rankLabel,rankX,rankY);c.fillText(rankLabel,rankX,rankY);
  c.restore();
  const tx=x+rankW+34,tw=w-rankW-52;
  let ts=Math.min(52,h*.39),as=Math.min(32,h*.27),tl:string[]=[],al:string[]=[];
  // Preserve every character. Prefer reducing artist text before the title.
  const minPreferredArtistSize=Math.min(as,18), minPreferredTitleSize=Math.min(ts,24);
  for(;;){
   c.font='900 '+ts+'px Arial, sans-serif';tl=wrapCanvasText(c,row.title.toUpperCase(),tw);
   c.font='600 '+as+'px Arial, sans-serif';al=wrapCanvasText(c,row.artist.toUpperCase(),tw);
   if(tl.length*ts*1.03+al.length*as*1.03+4<=h-12)break;
   if(as>minPreferredArtistSize){as=Math.max(minPreferredArtistSize,as*.94);}
   else if(ts>minPreferredTitleSize){ts=Math.max(minPreferredTitleSize,ts*.94);}
   else {ts*=.94;as*=.94;}
  }
  const total=tl.length*ts*1.03+al.length*as*1.03+4;let ty=y+(h-total)/2;
  for(const line of tl){text(c,line,tx,ty+ts*.515,tw,ts,winner?'#fffaf0':'#18130e',900,false,'left');ty+=ts*1.03;}
  ty+=4;
  for(const line of al){text(c,line,tx,ty+as*.515,tw,as,winner?'#f4cb59':'#493723',600,false,'left');ty+=as*1.03;}
 });
}
