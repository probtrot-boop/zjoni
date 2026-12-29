/*
  ZWECK    : Ablauf, Aufgaben, Gegner, Zeichnung und Schluss des Spiels.
  ANNAHMEN : 1 Stange = 3 dl = 12 Schlucke. Takt des Songs ist konstant.
  UMFANG   : braucht figuren.js (Figuren) und die Audio-Funktionen aus index.html (ctx, song, spiele, stelle ...).
  EINHEITEN: Spielposition b in Schlaegen ab Spielstart, P = Sekunden pro Schlag, Bildmasse in CSS-Pixeln.
*/
/* ===== EINSTELLUNGEN ===== */
const SCHLUCKE=12, DL=3;                                    // Schlucke pro Stange, Dezliter pro Stange
const FENSTER=[[.09,.18],[.07,.14],[.055,.115]];            // [perfekt, gut] in +/- Sekunden je Stufe
const GEGNER=[.36,.52,.68];                                 // Trinkchance der Gegner pro Schlag je Stufe
const KIPP=[1.8,2.5,3.2];                                   // wie stark das Glas beim Balancieren kippt, je Stufe
const ANSAGE=4, TEIL=20, FINALE=28;                         // Schlaege: Ansage, ganze Aufgabe inkl. Ansage, Finale inkl. Ansage
const SICHT=4;                                              // so viele Schlaege im Voraus sieht man die Noten
const REFRAIN=[[52.8,66],[105.3,118.4],[157.7,171]];        // Refrains in Laftinomeh (Sekunden), aus der Tonanalyse geschaetzt
const AUFGABEN={
 halten:['Halten','Drück und bleib drauf, solange der Balken läuft.'],
 wischen:['Anstossen','Wisch in Pfeilrichtung.'],
 doppel:['Doppeltipp','Zwei Kreise zusammen: zweimal schnell tippen.'],
 pausen:['Pause aushalten','Kreise tippen. Bei Rot: Finger weg!'],
 balance:['Balancieren','Drück links oder rechts, bis das Glas gerade steht.'],
 finale:['Finale','Alles gemischt. Am Schluss halten und exen!']};
// Stoeraktion je Figur: Text, Knopf zum Kontern, noetige Tipps, Text bei Erfolg
const STOER=[
 {t:'steht dir vor der Nase',k:'Wegschieben',n:2,ok:'Weggeschoben!'},
 {t:'rempelt dein Glas an',k:'Glas festhalten',n:1,ok:'Gehalten!'},
 {t:'beschlägt dir die Sicht',k:'Abwischen',n:3,ok:'Klare Sicht!'},
 {t:'rülpst dich an',k:'Zurückrülpsen',n:2,ok:'Böööörps!'}];
// Trinkverhalten: p = Grundchance, x = Spielanteil 0..1, n = Schlagnummer
const MACKE=[(p,x,n)=>n%24>17?.08:p+.12,p=>p,(p,x)=>p+.18-.36*x,(p,x)=>p-.14+.32*x];
const TITEL=[ // je Figur: Sieg, Mittelfeld, Letzter
 ['Hat nie hingeschaut und trotzdem gewonnen','Trinkt mit dem Rücken zum Geschehen','Hat das Bier nicht gefunden'],
 ['Das Uhrwerk im Kapuzenpulli','Grinst sich solide durch','Zu viel gelächelt, zu wenig geschluckt'],
 ['Abfahrtsweltmeister am Tresen','Sichtweite unter zwei Stangen','Die Bergrettung ist unterwegs'],
 ['Bart voll Schaum, Krone auf','Das halbe Bier hängt im Bart','Verliert mit den schönsten Zähnen']];

/* ===== BILDER VORBEREITEN: jede Figur und Pose einmal als Bild, danach nur noch kopieren ===== */
const uri=(i,q)=>'data:image/svg+xml,'+encodeURIComponent(figurNeu(i,q));
const BILD=NAMEN.map((_,i)=>Object.fromEntries(POSEN.map(q=>{ const m=new Image(); m.src=uri(i,q); return [q,m]; })));
const leinwand=(w,h)=>{ const c=document.createElement('canvas'); c.width=Math.max(1,w); c.height=Math.max(1,h); return c; };
const schein=f=>{ const c=leinwand(128,128),g=c.getContext('2d'),v=g.createRadialGradient(64,64,0,64,64,64); v.addColorStop(0,f+'cc'); v.addColorStop(.4,f+'44'); v.addColorStop(1,f+'00'); g.fillStyle=v; g.fillRect(0,0,128,128); return c; };
const LICHT={t:schein('#19d3b0'),o:schein('#ff8a2a'),r:schein('#ff2f45'),w:schein('#ffffff')}; // Lichtkegel als fertige Bilder
const ruhig=matchMedia('(prefers-reduced-motion:reduce)').matches;                               // Fallback: weniger Bewegung

/* ===== BUEHNE ===== */
const cv=$('buehne'), g=cv.getContext('2d');
let W=0,H=0,D=1,bg=null,sprites={},M={};                    // Breite, Hoehe, Pixeldichte, Hintergrund, Figurenbilder, Masse
function rechteck(c,x,y,w,h,r){ c.beginPath(); c.roundRect(x,y,w,h,r); }
function masse(){
 W=cv.clientWidth; H=cv.clientHeight; if(!W||!H)return; D=Math.min(2,devicePixelRatio||1);      // Dichte auf 2 begrenzt, sonst ruckelt es
 cv.width=W*D; cv.height=H*D;
 const th=H*.40, fh=Math.min(H*.335,W/3*1.42);
 M={theke:th,nass:H*.075,fh,fw:fh*320/420,bahnY:th+H*.075+14,bahnH:Math.max(76,H*.125),ziel:Math.min(76,W*.18)};
 M.unten=M.bahnY+M.bahnH+12; M.ih=H-M.unten; M.schritt=(W-M.ziel)/SICHT; M.glasH=Math.min(M.ih*.74,W*.52);
 sprites={}; NAMEN.forEach((_,i)=>POSEN.forEach(q=>{                                             // Figuren in Zielgroesse vorzeichnen
  const h=i===S.ich?Math.min(M.ih*1.02,W*.72):fh, c=leinwand(h*320/420*D,h*D); c.getContext('2d').drawImage(BILD[i][q],0,0,c.width,c.height); sprites[i+q]={c,w:h*320/420,h}; }));
 hintergrund();
}
function hintergrund(){ // steht still, wird nur bei Groessenaenderung gezeichnet
 bg=leinwand(W*D,H*D); const c=bg.getContext('2d'); c.scale(D,D); const th=M.theke;
 let v=c.createLinearGradient(0,0,0,th); v.addColorStop(0,'#6b2a10'); v.addColorStop(1,'#a84a16'); c.fillStyle=v; c.fillRect(0,0,W,th);
 for(let x=0,k=0;x<W;x+=W/9,k++){ c.fillStyle=k%2?'#00000018':'#ffb06714'; c.fillRect(x,0,W/9,th); c.fillStyle='#3a1406'; c.fillRect(x,0,2,th);           // Bretter
  c.strokeStyle='#3a140633'; c.lineWidth=1.5; for(let j=0;j<3;j++){ c.beginPath(); const a=x+W/36*(j+1); c.moveTo(a,0); c.bezierCurveTo(a+7,th*.3,a-7,th*.6,a+3,th); c.stroke(); } }
 // Boxe rechts mit gelochten Lichtbogen und runder Scheibe wie im Foto
 const bx=W*.83,by=th*.56,br=Math.min(W*.2,th*.34); c.fillStyle='#17120f'; rechteck(c,bx-br*1.05,by-br*1.5,br*2.1,br*2.8,8); c.fill();
 for(let r=br*.62;r<br*1.45;r+=7)for(let a=Math.PI*1.02;a<Math.PI*1.98;a+=7/r){ c.fillStyle=(r/br*3|0)%2?'#e9e4dc':'#6d655c'; c.beginPath(); const px=bx+Math.cos(a)*r,py=by+Math.sin(a)*r; if(Math.abs(px-bx)<br){ c.arc(px,py,1.9,0,7); c.fill(); } }
 c.fillStyle='#fff1dd'; c.beginPath(); c.arc(bx,by+br*.35,br*.5,0,7); c.fill(); c.fillStyle='#f07a22'; c.beginPath(); c.arc(bx,by+br*.35,br*.4,0,7); c.fill();
 // Regal links mit Flaschen
 for(const y of [th*.36,th*.72]){ c.fillStyle='#f0b27a'; c.fillRect(0,y,W*.3,7); c.fillStyle='#0006'; c.fillRect(0,y+7,W*.3,4);
  ['#0f7a5c','#e9e4dc','#19a57c','#d9691c','#0c5c48'].forEach((f,i)=>{ const x=W*.015+i*W*.055,w=W*.04,h=th*(.15+.03*(i%3)); c.fillStyle=f; rechteck(c,x,y-h*.7,w,h*.7,4); c.fill(); c.fillRect(x+w*.32,y-h,w*.36,h*.4); c.fillStyle='#ffffff88'; c.fillRect(x+w*.15,y-h*.6,w*.14,h*.45); c.fillStyle='#fff6ea'; c.fillRect(x,y-h*.42,w,h*.2); }); }
 // rote Girlande in zwei Lagen
 for(const [y,f,s] of [[0,'#8e1020',20],[-7,'#d3182f',0]])for(let x=-s;x<W+20;x+=40){ c.fillStyle=f; c.beginPath(); c.moveTo(x,y); c.lineTo(x+40,y); c.lineTo(x+36,y+30); c.quadraticCurveTo(x+20,y+44,x+4,y+30); c.fill(); c.strokeStyle='#ffffff30'; c.lineWidth=2; c.beginPath(); c.moveTo(x+14,y); c.lineTo(x+13,y+33); c.stroke(); }
 // Theke: nasse Oberseite und Holzfront
 v=c.createLinearGradient(0,th,0,th+M.nass); v.addColorStop(0,'#d9772c'); v.addColorStop(1,'#7c3210'); c.fillStyle=v; c.fillRect(0,th,W,M.nass); c.fillStyle='#ffd9a8'; c.fillRect(0,th,W,2);
 v=c.createLinearGradient(0,th+M.nass,0,H); v.addColorStop(0,'#57200c'); v.addColorStop(1,'#2a0f08'); c.fillStyle=v; c.fillRect(0,th+M.nass,W,H);
 for(let x=0;x<W;x+=W/6){ c.fillStyle='#0003'; c.fillRect(x,th+M.nass,3,H); }
}
const NASS=Array.from({length:34},(_,i)=>({x:(i*.618)%1,y:(i*.377)%1,r:1.5+(i*7%5)*.7}));        // feste Wassertropfen auf der Theke
const BLASEN=Array.from({length:22},(_,i)=>({x:(i*.618)%1,v:.25+(i*.37)%1*.5,o:(i*.77)%1,r:1.2+(i%4)*.7})); // Blasen im grossen Glas
let teile=[];                                                                                    // fliegende Tropfen und Schaumflocken
const spritz=(x,y,n,f)=>{ for(let i=0;i<n&&teile.length<70;i++)teile.push({x,y,vx:(Math.random()-.5)*260,vy:-90-Math.random()*240,r:2+Math.random()*4,f:f||(i%3?'#ffc22e':'#fff6ea'),l:.9}); };
const licht=(b,x,y,r,a)=>{ g.globalAlpha=Math.max(0,Math.min(1,a)); g.drawImage(b,x-r,y-r,2*r,2*r); };

/* ===== RUNDE AUFBAUEN ===== */
let R=null, raf=0, urteilUhr=0;
const misch=a=>{ a=[...a]; for(let i=a.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a; };
// Noten einer Aufgabe. d = Dichte 0 ruhig, 1 mittel, 2 schnell. Gewicht w bestimmt den Anteil an der Aufgabe
function noten(typ,d,von,bis){
 const n=[], tap=b=>n.push({a:'tipp',b,w:1}), dop=b=>{ n.push({a:'tipp',b,w:.8,paar:1}); n.push({a:'tipp',b:b+.5,w:.8,paar:2}); }, halt=(b,l)=>n.push({a:'halt',b,l,w:1+l*.4}),
  wisch=b=>n.push({a:'wisch',b,r:'lor'[Math.random()*3|0],w:1.2}), stopp=(b,l)=>n.push({a:'stopp',b,l,w:1});
 if(typ==='finale'){ for(let b=von;b<bis-4;b+=4){ const k=(b-von)/4%3; if(k===0){ tap(b); d?dop(b+1):tap(b+1); tap(b+2); if(d>1)tap(b+3); } if(k===1){ wisch(b); wisch(b+2); if(d>1)tap(b+3); } if(k===2){ dop(b); stopp(b+2,1); if(d)tap(b+3); } } halt(bis-4,3); return n; }
 for(let b=von;b<bis;b+=4){
  if(typ==='halten'){ if(d>1){ halt(b,1); halt(b+2,1); } else { halt(b,2); if(d)tap(b+3); } }
  if(typ==='wischen'){ wisch(b); wisch(b+2); if(d)wisch(b+(d>1?1:3)); }
  if(typ==='doppel'){ dop(b); d?dop(b+2):tap(b+2); if(d>1){ tap(b+1); tap(b+3); } }
  if(typ==='pausen'){ tap(b); if(!d){ tap(b+1); stopp(b+2,2); } else if(Math.random()<.5){ tap(b+1); tap(b+2); stopp(b+3,1); } else { stopp(b+1,2); tap(b+3); } }
 }
 return n;
}
const heftig=(t,k)=>{ // Tempo der Aufgabe: beim mitgelieferten Song nach Refrain, sonst nach Reihenfolge (sichtbar in der Ansage)
 if(!song.fest)return k<2?0:1; if(REFRAIN.some(([a,z])=>t>=a-2&&t<z))return 2; return REFRAIN.some(([a])=>t<a&&t>a-21)?1:0; };
function los(uebung=false){
 probeAus(); audio(); if(!song)song=eigenerBeat();                                                // Fallback: eingebauter Beat
 const P=60/song.bpm, a=song.eigen?0:ab(), n0=Math.ceil((a-song.phase)/P)+8, T0=song.phase+n0*P;   // 8 Schlaege Vorlauf
 const typen=uebung?['halten','wischen','doppel','pausen','balance']:[...misch(['halten','wischen','balance']),...misch(['pausen','doppel']),'finale'];
 const gegner=[0,1,2,3].filter(i=>i!==S.ich), stoerer=misch(gegner); let b=0;
 const segs=typen.map((typ,k)=>{
  const len=uebung?12:typ==='finale'?FINALE:TEIL, von=b+ANSAGE, bis=b+len, h=uebung?0:typ==='finale'?2:heftig(T0+b*P,k), d=Math.max(0,Math.min(2,h+(uebung?0:S.stufe-1)));
  const st=!uebung&&k>=1&&k<=3?{i:stoerer[k-1],von:von+8,bis:von+12,tipps:0,stand:'offen'}:null;     // Aufgaben 2 bis 4 werden gestoert
  let n=typ==='balance'?[]:noten(typ,d,von,bis); if(st)n=n.filter(x=>x.b+(x.l||.5)<=st.von||x.b>=st.bis); // waehrend der Stoerung keine Noten
  const topf=(bis-von)-(st?4:0), sum=n.reduce((s,x)=>s+x.w,0); n.forEach(x=>x.wert=topf*x.w/sum);       // Aufgabe ist pro Schlag gleich viel wert
  b+=len; return {typ,k,start:bis-len,von,bis,d,st,noten:n,punkte:0,topf}; });
 R={uebung,P,T0,segs,ende:b,seg:null,letzter:-1,sp:[0,1,2,3].map(i=>({i,s:0,pose:'warten',bis:0,sperre:0})),combo:0,maxCombo:0,abw:[],treffer:0,anzahl:0,
    halt:null,wisch:null,druck:0,kipp:{a:.1,v:0},wackel:0,vor:performance.now()};
 $('start').hidden=true; $('ende').hidden=true; $('spiel').hidden=false; window.scrollTo(0,0); $('ichName').textContent=uebung?'Übungsrunde':S.namen[S.ich]; $('karte').hidden=true; $('konter').hidden=true;
 teile=[]; masse(); stand(); spiele(a); cancelAnimationFrame(raf); raf=requestAnimationFrame(bild);
}
const jetzt=()=>stelle()-S.kalib, schlag=()=>(jetzt()-R.T0)/R.P;                                    // hoerbare Zeit -> Spielposition in Schlaegen
const voll=s=>Math.floor(s/SCHLUCKE);
function stand(){ const s=R.sp[S.ich].s; $('ichStand').textContent=R.uebung?'zählt nicht':`${voll(s)} ${voll(s)===1?'Stange':'Stangen'}`; $('combo').textContent=R.combo>=10?`${R.combo} in Folge\n+25 %`:R.combo>1?`${R.combo} in Folge`:''; }
function urteil(t,gut=true){ const u=$('urteil'); u.textContent=t; u.style.background=gut?'#fff6ea':'#1a1412'; u.style.color=gut?'#1a1412':'#fff6ea'; u.hidden=false; clearTimeout(urteilUhr); urteilUhr=setTimeout(()=>u.hidden=true,650); }
const pose=(i,q,ms)=>{ R.sp[i].pose=q; R.sp[i].bis=performance.now()+ms; };

/* ===== TOENE UND VIBRATION ===== */
function ton(art){
 if(!S.ton||!ctx)return; const t=ctx.currentTime, k=(f,f2,l,v,w='sine',ab=0)=>{ const o=ctx.createOscillator(),q=ctx.createGain(); o.type=w; o.frequency.setValueAtTime(f,t+ab); o.frequency.exponentialRampToValueAtTime(f2,t+ab+l); q.gain.setValueAtTime(v,t+ab); q.gain.exponentialRampToValueAtTime(.001,t+ab+l); o.connect(q).connect(ctx.destination); o.start(t+ab); o.stop(t+ab+l+.02); };
 if(art==='schluck'){ k(190,420,.09,.35); k(300,160,.08,.2,'sine',.07); }                              // Glucksen
 if(art==='kling'){ k(2300,2250,.5,.18); k(3470,3400,.4,.12); }                                         // Glaeser
 if(art==='fehl')k(170,70,.18,.3,'sawtooth');
 if(art==='ansage'){ k(780,1180,.12,.16,'triangle'); k(1180,1560,.16,.16,'triangle',.12); }             // Pfiff
 if(art==='stoer'){ k(420,210,.22,.22,'square'); }
 if(art==='sieg')[523,659,784,1047].forEach((f,i)=>k(f,f,.3,.2,'triangle',i*.13));
 if(art==='ruelps')for(let i=0;i<17;i++)k(105-i*2+Math.random()*25,70,.05,.4,'sawtooth',i*.045);
}
const vib=m=>{ if(S.vib&&navigator.vibrate)try{ navigator.vibrate(m); }catch(e){} };                    // Fallback: Geraet ohne Vibration macht nichts

/* ===== WERTEN ===== */
const glasPos=()=>({x:W-M.glasH*.34-14,y:H-M.glasH*.5-14});
function gut(wert,d,perf,art){ // Treffer: wert in Schlucken, d = Abweichung in Sekunden
 const me=R.sp[S.ich], alt=voll(me.s); R.combo++; R.maxCombo=Math.max(R.maxCombo,R.combo); R.treffer++; if(d!==null)R.abw.push(d);
 const plus=wert*(perf?1:.6)*(R.combo>=10?1.25:1); me.s+=plus; R.seg.punkte+=wert*(perf?1:.6);          // perfekt 100 %, gut 60 %, ab 10 in Folge +25 %
 const ex=voll(me.s)>alt; pose(S.ich,ex?'jubeln':'trinken',ex?700:220); const p=glasPos(); if(ex||art==='wisch')spritz(p.x,p.y-M.glasH*.4,ex?22:9);
 ton(art==='wisch'?'kling':'schluck'); vib(ex?[30,40,30]:12); urteil(ex?'Ausgetrunken!':perf?'Perfekt!':'Gut'); stand(); }
function schlecht(t,minus=.5){ const me=R.sp[S.ich]; R.combo=0; me.s=Math.max(0,me.s-minus); pose(S.ich,'verschluckt',420); const p=glasPos(); spritz(p.x,p.y-M.glasH*.4,6); ton('fehl'); vib(60); urteil(t,false); stand(); }
const fenster=()=>R.uebung?FENSTER[0]:FENSTER[S.stufe];

/* ===== EINGABEN ===== */
function runter(x,y){
 if(!R||ctx.state!=='running'||!R.seg)return; const b=schlag(), [pe,gu]=fenster(); R.druck=x<W/2?-1:1;
 const st=R.seg.st; if(R.seg.typ==='balance'||(st&&b>=st.von-.6&&b<st.bis))return;                      // Balance und Stoerung haben eigene Eingaben
 let best=null,ab=9; for(const n of R.seg.noten)if(!n.fertig&&n.a!=='stopp'){ const d=Math.abs(b-n.b)*R.P; if(d<ab){ab=d;best=n;} } // naechste offene Note
 if(best&&ab<=gu){ const d=(b-best.b)*R.P, perf=ab<=pe;
  if(best.a==='tipp'){ best.fertig=1; return gut(best.wert,d,perf); }
  if(best.a==='halt'){ best.fertig=2; R.halt={n:best,d,perf}; pose(S.ich,'trinken',best.l*R.P*1000+200); ton('schluck'); return; }
  best.fertig=2; R.wisch={n:best,d,perf,x,y}; return; }
 const s=R.seg.noten.find(n=>n.a==='stopp'&&!n.fertig&&b>n.b-.3&&b<n.b+n.l-1+.3); if(s){ s.fertig=1; return schlecht('Finger weg!',1); }
 if(b>=R.seg.von-.5&&best&&ab<R.P*.8)schlecht(b<best.b?'Zu früh!':'Zu spät!');                          // nur bestrafen, wenn eine Note in der Naehe ist
}
function wischt(x,y){ const w=R&&R.wisch; if(!w)return; const dx=x-w.x,dy=y-w.y; if(Math.hypot(dx,dy)<26)return; // ab 26 Pixel gilt es als Wischen
 richtung(Math.abs(dy)>Math.abs(dx)?(dy<0?'o':'u'):dx<0?'l':'r'); }
function richtung(r){ const w=R.wisch; R.wisch=null; if(!w)return; w.n.fertig=1; if(r!==w.n.r)return schlecht('Falsche Richtung!');
 const ziel=[0,1,2,3].filter(i=>i!==S.ich)['lor'.indexOf(r)]; pose(ziel,'jubeln',450); const o=ort(ziel); spritz(o.x,o.y-M.fh*.6,6); gut(w.n.wert,w.d,w.perf,'wisch'); } // Pfeil zeigt auf den Gegner, der mit anstoesst
function hoch(){ if(!R)return; R.druck=0; if(R.wisch){ R.wisch.n.fertig=1; R.wisch=null; schlecht('Wischen!'); }
 const h=R.halt; if(h){ R.halt=null; h.n.fertig=1; const rest=(h.n.b+h.n.l-schlag())*R.P; rest>fenster()[1]*1.3?schlecht('Zu früh los!'):gut(h.n.wert,h.d,h.perf); } }
function konter(){ // Knopf waehrend einer Stoerung
 const st=R&&R.seg&&R.seg.st; if(!st||st.stand!=='offen'||ctx.state!=='running')return; const q=STOER[st.i]; st.tipps++; vib(20);
 if(st.tipps<q.n){ ton('schluck'); $('konter').querySelector('b').textContent=`${q.n-st.tipps}× ${q.k}`; return; }
 st.stand='ok'; R.sp[st.i].sperre=8; pose(st.i,'verschluckt',8*R.P*1000); $('konter').hidden=true;       // Gegner setzt 8 Schlaege aus
 gut(2,null,true); if(st.i===3)ton('ruelps'); urteil(q.ok); }
const pos=e=>{ const r=cv.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
let finger=null;
cv.addEventListener('pointerdown',e=>{ e.preventDefault(); if(finger!==null)hoch(); finger=e.pointerId; try{cv.setPointerCapture(finger);}catch(x){} runter(...pos(e)); });
cv.addEventListener('pointermove',e=>{ if(e.pointerId!==finger||!R)return; const [x,y]=pos(e); if(R.druck)R.druck=x<W/2?-1:1; wischt(x,y); });
for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,e=>{ if(e.pointerId===finger){ finger=null; hoch(); } });
cv.addEventListener('contextmenu',e=>e.preventDefault());                                                // langes Druecken soll kein Menue oeffnen
$('konter').addEventListener('pointerdown',e=>{ e.preventDefault(); konter(); });
const PFEIL={ArrowLeft:'l',ArrowUp:'o',ArrowRight:'r'};
document.addEventListener('keydown',e=>{ if(!R||e.repeat||$('spiel').hidden||!$('pausiert').hidden)return; const p=PFEIL[e.key];
 if(p){ e.preventDefault(); if(R.seg&&R.seg.typ==='balance')R.druck=p==='l'?-1:p==='r'?1:0; else { runter(0,0); if(R.wisch)richtung(p); } }
 if(e.key===' '){ e.preventDefault(); if(document.activeElement)document.activeElement.blur(); $('konter').hidden?runter(0,0):konter(); } });
document.addEventListener('keyup',e=>{ if(R&&(e.key===' '||PFEIL[e.key]))hoch(); });

/* ===== ABLAUF PRO BILD ===== */
function ansage(s){ const [t,u]=AUFGABEN[s.typ], k=$('karte'); k.querySelector('b').textContent=t; k.querySelector('span').textContent=u; k.hidden=false; ton('ansage'); }
function proSchlag(n){ // n = ganzer Schlag seit Spielstart
 const x=n/R.ende; if(!R.uebung)for(const p of R.sp){ if(p.i===S.ich)continue; if(p.sperre>0){p.sperre--;continue;} if(Math.random()<MACKE[p.i](GEGNER[S.stufe],x,n)){ const v=voll(p.s); p.s++; if(performance.now()>p.bis)pose(p.i,voll(p.s)>v?'jubeln':'trinken',voll(p.s)>v?600:210); } }
 const s=R.seg; if(!s||s.typ!=='balance'||n<s.von)return; if(s.st&&n>=s.st.von&&n<s.st.bis)return;
 const a=Math.abs(R.kipp.a), w=s.topf/((s.bis-s.von)-(s.st?4:0)); R.anzahl++;                              // Balancieren zaehlt auf jedem Schlag
 if(a<.38)gut(w,null,true); else if(a<.72)gut(w,null,false); else schlecht('Verschüttet!',.7);
 R.kipp.v+=(Math.random()<.5?-1:1)*(.35+.2*s.d);                                                             // Stoss im Takt
}
function rechne(b,dt){
 while(R.letzter<Math.floor(b)&&R.letzter<R.ende-1){ R.letzter++; if(R.letzter>=0)proSchlag(R.letzter); }
 const s=R.segs.find(q=>b<q.bis+(q.typ==='finale'?1:0))||R.segs.at(-1);
 if(b>=-.2&&s!==R.seg){ if(R.seg)offen(R.seg,1e9); R.halt=R.wisch=null; R.seg=s; R.kipp={a:.12,v:0}; ansage(s); }       // neue Aufgabe
 if(!R.seg)return; offen(s,b);
 $('karte').querySelector('i').textContent=b<s.von-.3?Math.max(1,Math.ceil(s.von-b)):'Los!'; if(b>=s.von+.6)$('karte').hidden=true;
 const h=R.halt; if(h&&b>=h.n.b+h.n.l){ R.halt=null; h.n.fertig=1; gut(h.n.wert,h.d,h.perf); }               // bis zum Ende gehalten
 const st=s.st; if(st){ const q=STOER[st.i];
  if(st.stand==='offen'&&!st.an&&b>=st.von-.5){ st.an=1; const k=$('konter'); k.querySelector('span').textContent=`${S.namen[st.i]} ${q.t}!`; k.querySelector('b').textContent=q.n>1?`${q.n}× ${q.k}`:q.k; k.hidden=false; ton(st.i===3?'ruelps':'stoer'); pose(st.i,'jubeln',4*R.P*1000); R.wackel=st.i===3||st.i===1?1:0; }
  if(st.stand==='offen'&&b>=st.bis-.4){ st.stand='weg'; $('konter').hidden=true; schlecht(st.i===1?'Umgekippt!':'Nicht gekontert!',2); } }
 if(s.typ==='balance'&&b>=s.von&&!(st&&b>=st.von-.5&&b<st.bis)){ const k=R.kipp, c=KIPP[R.uebung?0:S.stufe]; k.v+=(k.a*c+R.druck*4.2-k.v*1.6)*dt; k.a+=k.v*dt; if(Math.abs(k.a)>1){k.a=Math.sign(k.a);k.v=0;} } // umgekehrtes Pendel
 R.wackel=Math.max(0,R.wackel-dt*.6);
}
function offen(s,b){ const gu=fenster()[1]/R.P; for(const n of s.noten){ if(n.fertig)continue; // verpasste Noten schliessen, ausgehaltene Pausen belohnen
  if(n.a==='stopp'){ if(b>n.b+n.l-1+.3){ n.fertig=1; R.anzahl++; gut(n.wert,null,true); urteil('Ausgehalten!'); } }
  else if(b>n.b+gu){ n.fertig=3; if(R.combo){ R.combo=0; stand(); } urteil('Verpasst',false); } } }
function bild(){
 if(!R)return; const nun=performance.now(), dt=Math.min(.05,(nun-R.vor)/1000); R.vor=nun; const b=schlag();
 rechne(b,dt); $('zeit').textContent=Math.max(0,Math.min(Math.round(R.ende*R.P),Math.ceil((R.ende-b)*R.P)));
 zeichne(b,dt,nun); if(b>=R.ende+.6)return schluss(); raf=requestAnimationFrame(bild); }

/* ===== ZEICHNEN ===== */
const ort=i=>{ const k=[0,1,2,3].filter(j=>j!==S.ich).indexOf(i); return {x:W*(k+.5)/3,y:M.theke+4}; };
function zeichne(b,dt,nun){
 const fr=((b%1)+1)%1, puls=ruhig?.4:Math.exp(-3.2*fr), gz=Math.floor(b), seg=R.seg, wild=seg&&seg.d>1?1.35:1;            // Licht: hell auf dem Schlag, dann abklingend
 g.setTransform(D,0,0,D,0,0); g.globalAlpha=1; if(R.wackel&&!ruhig)g.translate(Math.sin(nun/23)*7*R.wackel,Math.cos(nun/31)*5*R.wackel);
 g.drawImage(bg,0,0,W,H);
 g.globalCompositeOperation='lighter';                                                                                     // Licht addieren
 licht(LICHT.t,W*.1,M.theke*.3,W*.5,.45+.5*puls*wild); licht(LICHT.o,W*.83,M.theke*.68,W*.42,.3+.6*puls*wild); licht(LICHT.r,W*.5,10,W*.5,.35+.35*(gz%2?puls:0));
 for(let i=0;i<11;i++)licht(LICHT[(i+gz)%3===0?'w':i%2?'o':'r'],W*(i+.5)/11,38,15,.35+.6*((i+gz)%2?puls:.2));              // Laempchen an der Girlande
 g.globalCompositeOperation='source-over'; g.globalAlpha=1;
 /* Gegner und ihr Spiegelbild auf der nassen Theke */
 const wer=[0,1,2,3].filter(i=>i!==S.ich);
 for(const i of wer){ const p=R.sp[i],o=ort(i); if(nun>p.bis)p.pose='warten'; const s=sprites[i+p.pose], hub=ruhig?0:4*puls*((i+gz)%2?1:-.3), x=o.x-s.w/2;
  g.drawImage(s.c,x,o.y-s.h+hub+3,s.w,s.h);
  if(i===2){ g.save(); g.beginPath(); g.ellipse(o.x,o.y-s.h*.868+hub+3,s.w*.15,s.h*.055,0,0,7); g.clip(); g.globalCompositeOperation='lighter'; licht(LICHT[gz%2?'t':'o'],o.x+s.w*(.22*Math.sin(b*Math.PI/2)),o.y-s.h*.87+hub,s.w*.16,.5+.5*puls); g.restore(); g.globalAlpha=1; } // Barlicht wandert ueber die Skibrille
  g.save(); g.beginPath(); g.rect(0,M.theke+3,W,M.nass-3); g.clip(); g.translate(0,2*o.y); g.scale(1,-1); g.globalAlpha=.34; g.drawImage(s.c,x+Math.sin(nun/420+i)*1.5,o.y-s.h*.6-hub,s.w,s.h*.6); g.restore(); g.globalAlpha=1; }
 g.save(); g.beginPath(); g.rect(0,M.theke+2,W,M.nass-2); g.clip(); g.globalCompositeOperation='lighter';
 licht(LICHT.t,W*.14,M.theke+M.nass*.5,W*.2,.5+.5*puls); licht(LICHT.o,W*.84,M.theke+M.nass*.5,W*.2,.4+.6*puls); g.restore(); g.globalAlpha=1;
 for(const n of NASS){ const x=n.x*W,y=M.theke+6+n.y*(M.nass-12); g.fillStyle='#2a0f0866'; g.beginPath(); g.ellipse(x,y+1.5,n.r*2.1,n.r,0,0,7); g.fill(); g.fillStyle=n.x<.5?'#9ff5e2':'#ffd9a8'; g.globalAlpha=.5+.5*puls; g.beginPath(); g.ellipse(x-n.r*.5,y,n.r*.9,n.r*.5,0,0,7); g.fill(); g.globalAlpha=1; }
 for(const i of wer){ const o=ort(i),s=S.namen[i]; schild(o.x,M.theke+M.nass-15,`${s}  ${voll(R.sp[i].s)}`,W/3-12); }
 bahn(b,puls); vorne(b,puls,nun);
 /* fliegende Tropfen */
 teile=teile.filter(t=>(t.l-=dt)>0); for(const t of teile){ t.vy+=760*dt; t.x+=t.vx*dt; t.y+=t.vy*dt; g.fillStyle=t.f; g.globalAlpha=Math.min(1,t.l*2); g.beginPath(); g.arc(t.x,t.y,t.r,0,7); g.fill(); } g.globalAlpha=1;
 stoerbild(b,nun);
 if(b<0&&b>-4){ g.font='90px Chango,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.lineWidth=12; g.lineJoin='round'; g.strokeStyle=INK; g.fillStyle='#fff6ea'; const t=String(Math.ceil(-b)); g.strokeText(t,W/2,M.bahnY+M.bahnH/2); g.fillText(t,W/2,M.bahnY+M.bahnH/2); }
}
function schild(x,y,t,max){ g.font='800 14px Rubik,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; const w=Math.min(max,g.measureText(t).width+18); g.fillStyle='#1a1412'; rechteck(g,x-w/2,y-12,w,24,12); g.fill(); g.fillStyle='#fff6ea'; g.fillText(t,x,y+1,w-12); }
/* Notenbahn: Noten laufen von rechts in den Zielkreis links */
function bahn(b,puls){
 const y=M.bahnY,h=M.bahnH,m=y+h/2,s=R.seg,r=h*.27; g.fillStyle='#1a1412'; rechteck(g,8,y,W-16,h,18); g.fill(); g.strokeStyle='#d9772c'; g.lineWidth=3; g.stroke();
 if(s&&s.typ==='balance'){ const mx=W/2,br=W/2-34; g.fillStyle='#5a3020'; rechteck(g,mx-br,m-13,2*br,26,13); g.fill(); g.fillStyle='#ffc22e'; g.fillRect(mx-br*.72,m-13,br*1.44,26); g.fillStyle='#19d3b0'; g.fillRect(mx-br*.38,m-13,br*.76,26); // tuerkis = gerade
  const x=mx+R.kipp.a*br; g.fillStyle='#fff'; g.strokeStyle=INK; g.lineWidth=5; g.beginPath(); g.arc(x,m,r*.9,0,7); g.fill(); g.stroke(); return; }
 g.save(); g.beginPath(); g.rect(11,y+2,W-22,h-4); g.clip();
 const X=q=>M.ziel+(q-b)*M.schritt;
 for(let q=Math.max(0,Math.ceil(b));q<b+SICHT;q++){ g.fillStyle='#ffffff1c'; g.fillRect(X(q)-1,y,2,h); }                      // Taktstriche
 g.strokeStyle='#fff6ea'; g.lineWidth=5+3*puls; g.beginPath(); g.arc(M.ziel,m,r+7,0,7); g.stroke();                           // Zielkreis
 const alle=R.segs.flatMap(q=>Math.abs(q.von-b)<40?q.noten:[]);
 for(const n of alle){ if(n.fertig===1)continue; const x=X(n.b); if(x>W+60||X(n.b+(n.l||0))<-60)continue; g.globalAlpha=n.fertig===3?.25:1; g.lineWidth=4; g.strokeStyle=INK;
  if(n.a==='halt'){ const x0=n.fertig===2?M.ziel:x,x1=X(n.b+n.l); g.fillStyle=n.fertig===2?'#ffd24a':'#ef9a1a'; rechteck(g,x0-r,m-r,Math.max(2*r,x1-x0+2*r),2*r,r); g.fill(); g.fillStyle='#fff6ea'; g.beginPath(); g.arc(x0,m,r*.75,0,7); g.fill(); }
  else if(n.a==='stopp'){ const x0=X(n.b-.3),x1=X(n.b+n.l-1+.3); g.fillStyle='#e0142d'; rechteck(g,x0,y+8,x1-x0,h-16,8); g.fill(); g.fillStyle='#fff'; g.font=`800 ${Math.min(17,(x1-x0)/3.2)}px Rubik,sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('Stopp',(x0+x1)/2,m); }
  else if(n.a==='wisch'){ g.save(); g.translate(x,m); g.rotate({l:Math.PI,o:-Math.PI/2,r:0}[n.r]); g.fillStyle='#19d3b0'; g.beginPath(); g.arc(0,0,r*1.12,0,7); g.fill(); g.strokeStyle='#0c1a17'; g.lineWidth=6; g.lineCap='round'; g.lineJoin='round'; g.beginPath(); g.moveTo(-r*.55,0); g.lineTo(r*.55,0); g.moveTo(r*.1,-r*.48); g.lineTo(r*.58,0); g.lineTo(r*.1,r*.48); g.stroke(); g.restore(); }
  else { if(n.paar===1){ g.strokeStyle='#ffc22e'; g.lineWidth=10; g.beginPath(); g.moveTo(x,m); g.lineTo(X(n.b+.5),m); g.stroke(); } g.fillStyle='#ffc22e'; g.beginPath(); g.arc(x,m,n.paar?r*.72:r*.95,0,7); g.fill(); g.fillStyle='#fffaf0'; g.beginPath(); g.arc(x-r*.2,m-r*.25,r*.25,0,7); g.fill(); }
  g.globalAlpha=1; }
 g.restore();
}
/* Spieler links, grosses Glas rechts */
function vorne(b,puls,nun){
 const me=R.sp[S.ich]; if(nun>me.bis)me.pose=R.halt?'trinken':'warten'; const s=sprites[S.ich+me.pose];
 g.globalCompositeOperation='lighter'; licht(LICHT.t,0,H*.85,W*.4,.25+.3*puls); licht(LICHT.o,W,H*.85,W*.45,.25+.35*puls); g.globalCompositeOperation='source-over'; g.globalAlpha=1;
 g.drawImage(s.c,-s.w*.03,H-s.h+4-(ruhig?0:4*puls),s.w,s.h);
 const {x,y}=glasPos(),h=M.glasH,o=h*.32,u=h*.22, s0=me.s%SCHLUCKE/SCHLUCKE, fuell=1-s0, w=R.seg&&R.seg.typ==='balance'?R.kipp.a*.62:0;   // Fuellstand der aktuellen Stange, Neigung in Radiant
 g.save(); g.translate(x,y+h/2); g.rotate(w); g.translate(0,-h/2);
 const form=()=>{ g.beginPath(); g.moveTo(-o,-h/2); g.lineTo(o,-h/2); g.lineTo(u,h/2-4); g.quadraticCurveTo(0,h/2+4,-u,h/2-4); g.closePath(); };
 g.fillStyle='#ffffff22'; form(); g.fill(); g.save(); form(); g.clip();
 const sp=h*.44-h*.84*fuell; g.save(); g.translate(0,sp); g.rotate(-w);                                                               // Bier bleibt waagrecht
 const v=g.createLinearGradient(0,0,0,h); v.addColorStop(0,'#ffd75a'); v.addColorStop(1,'#d9780a'); g.fillStyle=v; g.fillRect(-h,0,2*h,h*1.5);
 g.fillStyle='#ffffffb0'; for(const q of BLASEN){ const t=(nun/1000*q.v+q.o)%1, yy=h*.9*(1-t); g.beginPath(); g.arc((q.x-.5)*u*2.1+Math.sin(nun/200+q.o*9)*2,yy,q.r,0,7); g.fill(); }   // Blasen steigen
 g.fillStyle='#fffaf0'; g.fillRect(-h,-h*.06,2*h,h*.1); for(let i=-5;i<6;i++){ g.beginPath(); g.arc(i*o*.24,-h*.055+Math.sin(nun/260+i*2)*2,h*.045,0,7); g.fill(); } g.restore();            // Schaumkrone
 g.globalCompositeOperation='lighter'; licht(LICHT.t,-o,-h*.1,h*.34,.35+.55*puls); licht(LICHT.o,o,h*.05,h*.34,.35+.55*puls); g.globalCompositeOperation='source-over'; g.globalAlpha=.65; // Barlicht im Glas
 g.fillStyle='#fff'; g.beginPath(); g.moveTo(-o*.78,-h*.45); g.lineTo(-o*.56,-h*.45); g.lineTo(-u*.6,h*.38); g.lineTo(-u*.78,h*.38); g.fill(); g.globalAlpha=1;                                       // Glanzstreifen
 g.restore(); g.strokeStyle='#fff'; g.lineWidth=5; g.lineJoin='round'; form(); g.stroke(); g.lineWidth=3; g.beginPath(); g.ellipse(0,-h/2,o,h*.035,0,0,7); g.stroke();
 for(let i=0;i<7;i++){ const t=(nun/9000+i*.37)%1, dx=((i*.618)%1-.5)*1.3*u, yy=-h*.2+t*h*.62; g.fillStyle='#ffffffaa'; g.beginPath(); g.ellipse(dx,yy,2.2,3.6,0,0,7); g.fill(); }                      // Kondenswasser laeuft herunter
 g.restore();
}
/* Stoerungen: waehrend der Aktion und, wenn nicht gekontert, bis zum Ende der Aufgabe */
function stoerbild(b,nun){
 const s=R.seg,st=s&&s.st; if(!st||!st.an||st.stand==='ok'||b>s.bis)return; const y=M.bahnY,h=M.bahnH;
 if(st.i===0){ const q=sprites['0warten'],k=h*2.3; g.save(); g.beginPath(); g.rect(0,y-h,W,2*h-3); g.clip(); g.drawImage(q.c,W*.42,y-h*.55,k*q.w/q.h,k); g.restore(); }                                           // steht vor der Bahn
 if(st.i===2){ const a=1-st.tipps*.3; g.fillStyle=`rgba(225,240,240,${.82*a})`; rechteck(g,W*.24,y,W*.76-8,h,18); g.fill(); g.fillStyle='#ffffffcc'; for(const n of NASS){ g.beginPath(); g.arc(W*.26+n.x*W*.7,y+8+n.y*(h-16),n.r*a,0,7); g.fill(); } } // Beschlag
 if((st.i===1||st.i===3)&&st.stand==='weg')R.wackel=Math.max(R.wackel,.55);                                                            // Bild wackelt weiter
}

/* ===== PAUSE, SCHLUSS ===== */
const halt=()=>{ if(!R||!ctx)return; cancelAnimationFrame(raf); hoch(); ctx.suspend(); $('pausiert').hidden=false; $('weiter').focus(); };  // Audiouhr steht, damit auch das Spiel
const heim=()=>{ R=null; cancelAnimationFrame(raf); if(ctx){ stopp(); ctx.resume(); } for(const x of ['spiel','ende','pausiert'])$(x).hidden=true; $('start').hidden=false; bar(); };
let mittel=0;
function schluss(){
 const r=R; stopp(); R=null; $('spiel').hidden=true; $('ende').hidden=false; const E=$('rangliste');
 mittel=r.abw.length>=12?r.abw.reduce((a,c)=>a+c,0)/r.abw.length:0; const viel=Math.abs(mittel)>.025; $('korr').hidden=!viel;             // Korrektur erst ab 25 ms und 12 Treffern
 $('versatz').textContent=viel?`Du bist im Schnitt ${Math.round(Math.abs(mittel)*1000)} ms zu ${mittel>0?'spät':'früh'}. Oft liegt das an Bluetooth-Boxen.`:'';
 const quote=r.segs.map(s=>({t:AUFGABEN[s.typ][0],q:Math.min(1,s.punkte/s.topf)}));
 $('quoten').innerHTML=quote.map(q=>`<div><span>${q.t}</span><i><u style="width:${Math.round(q.q*100)}%"></u></i><span>${Math.round(q.q*100)} %</span></div>`).join('');
 if(r.uebung){ $('endTitel').textContent='Übung geschafft'; $('endText').textContent='So gut hast du jede Aufgabe getroffen. Jetzt gilt es ernst.'; E.innerHTML=''; $('nochmal').textContent='Echtes Spiel starten'; return; }
 $('nochmal').textContent='Noch eine Runde'; ton('sieg'); vib([60,60,60,60,200]);
 const reihe=[...r.sp].sort((a,c)=>c.s-a.s), platz=reihe.findIndex(p=>p.i===S.ich), mein=r.sp[S.ich].s/SCHLUCKE, max=Math.max(1,reihe[0].s);
 $('endTitel').textContent=['Du trinkst heute gratis','Knapp daneben gekippt','Du holst die nächste Runde','Bitte ein Glas Milch'][platz];
 const neu=mein>=1&&mein>(S.rekorde[S.stufe]||0); if(neu){ S.rekorde[S.stufe]=mein; merke(); }                                                       // Rekord je Stufe
 $('endText').textContent=`${mein.toFixed(1)} Stangen, also ${Math.round(mein*DL)} dl. Längste Serie: ${r.maxCombo}.${neu?' Neuer Rekord!':''}`;
 E.innerHTML=reihe.map((p,k)=>`<div class="rang"><img alt="" src="${uri(p.i,k===0?'jubeln':k===3?'verschluckt':k===1?'trinken':'warten')}"><div><b>${k+1}. ${esc(S.namen[p.i])}${p.i===S.ich?' (du)':''}</b><span>${TITEL[p.i][k===0?0:k===3?2:1]}</span><i style="width:${70*p.s/max}%"></i><em>${(p.s/SCHLUCKE).toFixed(1)}</em></div></div>`).join('');
}
$('korr').onclick=()=>{ S.kalib=Math.max(-.4,Math.min(.4,S.kalib+mittel)); merke(); $('korr').hidden=true; $('versatz').textContent='Übernommen für die nächste Runde.'; };
$('pause').onclick=halt; $('weiter').onclick=async()=>{ await ctx.resume(); $('pausiert').hidden=true; R.vor=performance.now(); raf=requestAnimationFrame(bild); };
$('abbruch').onclick=heim; $('zurueck').onclick=heim; $('los').onclick=()=>los(false); $('ueben').onclick=()=>los(true); $('nochmal').onclick=()=>los(false);
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(R)halt(); else if(probeLauf||!$('pad').hidden)probeAus(); } });
addEventListener('resize',()=>{ if(R)masse(); });
ladeFest(); // mitgelieferten Song sofort im Hintergrund holen
