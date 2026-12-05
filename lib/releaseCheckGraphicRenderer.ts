import { wrapCanvasText } from '@/lib/canvasText';
export type GraphicKind = 'overall' | 'jury' | 'public';
export type GraphicRow = { rank: number; title: string; artist: string };
export const GRAPHIC_BACKGROUND = '/release-check-mallorca-background.png.png';
export function loadGraphicImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve,reject) => { const image = new Image(); image.onload=()=>resolve(image); image.onerror=()=>reject(new Error('Grafikdatei konnte nicht geladen werden: '+src)); image.src=src; });
}
function rounded(c: CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number) {
  r=Math.min(r,h/2,w/2); c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
}
function gradient(c:CanvasRenderingContext2D,y:number,h:number,colors:string[]) {
 const g=c.createLinearGradient(0,y,0,y+h); colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v)); return g;
}
function text(c:CanvasRenderingContext2D,s:string,x:number,y:number,w:number,size:number,color:string,weight=800,italic=false,align:CanvasTextAlign='center') {
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
 do { c.font=(italic?'italic ':'')+weight+' '+size+'px Arial, sans-serif'; if(c.measureText(s).width<=w)break; size--; } while(size>8);
 c.fillText(s,x,y,w);
}
function crown(c:CanvasRenderingContext2D,x:number,y:number,s:number) {
 c.save();c.translate(x,y);c.scale(s,s);c.fillStyle='#17120b';c.beginPath();c.moveTo(-20,-8);c.lineTo(-11,3);c.lineTo(0,-14);c.lineTo(11,3);c.lineTo(20,-8);c.lineTo(15,13);c.lineTo(-15,13);c.closePath();c.fill();c.fillRect(-15,16,30,4);c.restore();
}
export async function renderReleaseCheckGraphic(canvas:HTMLCanvasElement, options:{kind:GraphicKind;count:5|12;rows:GraphicRow[];date:string;name?:string;background?:HTMLImageElement}) {
 const [bg,logo]=await Promise.all([options.background?Promise.resolve(options.background):loadGraphicImage(GRAPHIC_BACKGROUND),loadGraphicImage('/khs-logo.png')]);
 if(document.fonts)await document.fonts.ready;
 canvas.width=1080;canvas.height=1920;
 const c=canvas.getContext('2d');if(!c)throw new Error('Canvas nicht verfügbar.');
 const scale=Math.max(1080/bg.width,1920/bg.height);
 c.drawImage(bg,(1080-bg.width*scale)/2,(1920-bg.height*scale)/2,bg.width*scale,bg.height*scale);
 const veil=c.createLinearGradient(0,0,0,850);veil.addColorStop(0,'rgba(255,244,218,.08)');veil.addColorStop(.45,'rgba(255,244,218,.76)');veil.addColorStop(1,'rgba(255,244,218,0)');c.fillStyle=veil;c.fillRect(0,0,1080,850);
 const lw= Math.min(590,330*logo.width/logo.height),lh=lw*logo.height/logo.width;c.drawImage(logo,(1080-lw)/2,26,lw,lh);
 const heading=options.kind==='overall'?'UNSERE TOP '+options.count+' DES':'MEINE TOP '+options.count+' DES';
 text(c,heading,540,382,930,50,'#17130e');
 text(c,'RELEASE CHECK',540,463,980,94,'#17130e',900,true);
 rounded(c,185,523,710,64,22);c.fillStyle=gradient(c,523,64,['#fff0a0','#edb82d']);c.fill();text(c,'RELEASE CHECK VOM '+options.date,540,555,660,34,'#18130b',900);
 let top=620;
 if(options.kind!=='overall'){
  rounded(c,110,610,860,126,26);c.fillStyle='#211c15';c.fill();c.lineWidth=3;c.strokeStyle='#e3b94e';c.stroke();
  text(c,options.kind==='jury'?'JURYVOTING VON':'PUBLIKUMSVOTING VON',540,643,800,29,'#f5cb55',800);
  text(c,options.name||'',540,697,800,51,'#ffffff',900,true);top=765;
 }
 const rows=options.rows; if(!rows.length)return;
 const gap=rows.length<=5?24:9; const bottom=1810;
 const h=Math.min(rows.length<=5?204:112,(bottom-top-gap*(rows.length-1))/rows.length);
 const start=top+Math.max(0,(bottom-top-(rows.length*h+(rows.length-1)*gap))/2);
 rows.forEach((row,i)=>{
  const y=start+i*(h+gap),winner=row.rank===1,x=82,w=916,rankW=150;
  c.save();c.shadowColor='rgba(0,0,0,.24)';c.shadowBlur=9;c.shadowOffsetY=4;
  rounded(c,x,y,w,h,Math.min(35,h/2));c.fillStyle=gradient(c,y,h,winner?['#33291a','#15120e']:['#fff8e9','#eadcc4']);c.fill();c.restore();
  c.save();rounded(c,x,y,w,h,Math.min(35,h/2));c.clip();c.beginPath();c.moveTo(x,y);c.lineTo(x+rankW+18,y);c.lineTo(x+rankW-18,y+h);c.lineTo(x,y+h);c.closePath();c.fillStyle=gradient(c,y,h,['#fff1a7','#eab42c','#f9dc80']);c.fill();c.restore();
  rounded(c,x,y,w,h,Math.min(35,h/2));c.strokeStyle=winner?'#e4b93b':'#fff4d8';c.lineWidth=2.5;c.stroke();
  const rankSize=Math.min(h*.57,82);
  if(winner&&h>=70){crown(c,x+rankW/2-3,y+h*.19,Math.min(h/115,1));}
  text(c,String(row.rank),x+rankW/2-5,y+h*(winner?.64:.52),rankW-20,rankSize,'#18130e',900,true);
  const tx=x+rankW+28,tw=w-rankW-52;
  let ts=Math.min(48,h*.39),as=Math.min(31,h*.27),tl:string[]=[],al:string[]=[];
  for(let n=0;n<100;n++){
   c.font='900 '+ts+'px Arial, sans-serif';tl=wrapCanvasText(c,row.title.toUpperCase(),tw);
   c.font='600 '+as+'px Arial, sans-serif';al=wrapCanvasText(c,row.artist.toUpperCase(),tw);
   if(tl.length*ts*1.03+al.length*as*1.03+4<=h-12)break;
   ts*=.94;as*=.94;
  }
  const total=tl.length*ts*1.03+al.length*as*1.03+4;let ty=y+(h-total)/2;
  for(const line of tl){text(c,line,tx,ty+ts*.515,tw,ts,winner?'#fffaf0':'#18130e',900,false,'left');ty+=ts*1.03;}
  ty+=4;
  for(const line of al){text(c,line,tx,ty+as*.515,tw,as,winner?'#f4cb59':'#493723',600,false,'left');ty+=as*1.03;}
 });
}
