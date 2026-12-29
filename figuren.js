/*
  ZWECK    : Zeichnet die vier Karikaturen als SVG, je 4 Posen: warten, trinken, jubeln, verschluckt.
  ANNAHMEN : Vorlage ist nur das Barfoto. Haut-, Haar- und Augenfarben sind geschaetzt (Gesichter dort grau).
  UMFANG   : figurNeu(i, pose, fuell) liefert ein <svg>. i = 0 Grüezi (Profil), 1 Aari (Mütze), 2 Paias (Skibrille), 3 Joni (Cap).
  EINHEITEN: SVG-Einheiten, Zeichenflaeche 320 x 420. fuell = Fuellstand des Bechers 0..1.
  LICHT    : tuerkis von links, orange von rechts, wie an der Bar.
*/
/* ===== EINSTELLUNGEN ===== */
const TK='#19d3b0', OR='#ff9a3c', INK='#1a1412';          // Lichtfarben links/rechts, Konturfarbe
const NAMEN=['Grüezi','Aari','Paias','Joni'];               // von links nach rechts im Foto, Namen von Tom
const POSEN=['warten','trinken','jubeln','verschluckt'];
const HAUT=['#e9b48f','#eab692','#dfa67f','#d9a07a'];      // geschaetzte Hauttoene
const STOFF=['#26272c','#f3f0ea','#ece8e0','#2f2c2d'];     // Jacke, Hoodie, Hoodie, Jacke
let lauf=0;                                                 // Zaehler fuer eindeutige clipPath-Namen

/* ===== BAUSTEINE ===== */
const p=(d,f,s=0,x='')=>`<path d="${d}" fill="${f}"${s?` stroke="${INK}" stroke-width="${s}" stroke-linejoin="round" stroke-linecap="round"`:''} ${x}/>`;
const l=(d,s=5,c=INK,x='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
// Form mit Schatten und farbigem Randlicht; innen = Zeichnung, die an der Form abgeschnitten wird
function form(d,f,{innen='',links=.75,rechts=.85,b=14}={}){
  const k='f'+(lauf++);
  return `<clipPath id="${k}"><path d="${d}"/></clipPath>${p(d,f,7)}<g clip-path="url(#${k})">${innen}
   ${l(d,b,'url(#licht)',`opacity="${(links+rechts)/2}"`)}</g>${l(d,5)}`;
}
// Becher: Rand bei y=-66, Boden bei y=40; w = Drehung in Grad, Bier bleibt waagrecht
function becher(x,y,w,fuell){
  const k='b'+(lauf++), d='M-31-66H31L20 40H-20Z', o=40-98*fuell;           // o = Hoehe des Bierspiegels
  return `<g transform="translate(${x} ${y}) rotate(${w})"><clipPath id="${k}"><path d="${d}"/></clipPath><path d="${d}" fill="#fff" opacity=".35"/>
   <g clip-path="url(#${k})"><g transform="rotate(${-w})"><rect x="-90" y="${o}" width="180" height="150" fill="url(#bier)"/><rect x="-90" y="${o-7}" width="180" height="13" fill="#fffaf0"/>
   ${[[-9,18],[7,8],[2,28],[12,26],[-4,4]].map(([a,b])=>b>o+8?`<circle cx="${a}" cy="${b}" r="2.4" fill="#fff" opacity=".8"/>`:'').join('')}</g>
   <path d="M-23-66l9 106" stroke="#fff" stroke-width="7" opacity=".7"/><path d="M26-66l-9 106" stroke="${OR}" stroke-width="5" opacity=".8"/></g>
   ${l(d,4)}<ellipse cy="-66" rx="31" ry="5" fill="none" stroke="#fff" stroke-width="3"/></g>`;
}
const arm=(d,f)=>l(d,58)+l(d,48,f)+l(d,8,'#000','opacity=".13" transform="translate(9 9)"');   // Aermel mit Kontur
// Hand: offen am Becher (4 Finger) oder Faust
const hand=(x,y,w,f)=>`<g transform="translate(${x} ${y}) rotate(${w})">${p('M-24-20Q-30 22 0 26Q30 22 26-20Q0-30-24-20Z',f,5)}${l('M-18-8H16M-19 4H17M-16 15H13',4,'#7a4a33')}</g>`;
const tropfen=a=>a.map(([x,y,r,c])=>`<path d="M${x} ${y-r*1.5}q${r*1.3} ${r*1.6} 0 ${r*2.4}q${-r*1.3} ${-r*.8} 0 ${-r*2.4}z" fill="${c||'#ffc22e'}" stroke="${INK}" stroke-width="2.5"/>`).join('');

/* ===== AUGEN UND MUND (Frontalgesichter) ===== */
function augen(x1,x2,y,pose,g){ // g = Grundform je Person: 'schlitz', 'mild', 'rund'
  return [x1,x2].map((x,i)=>{ const r=i?1:-1;
   if(pose==='trinken')return l(`M${x-14} ${y}q14 9 28 0`,5);                                    // zu
   if(pose==='verschluckt')return `<circle cx="${x}" cy="${y}" r="17" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="${x-r*4}" cy="${y+2}" r="5" fill="${INK}"/>`; // aufgerissen
   if(pose==='jubeln')return l(`M${x-15} ${y+5}q15-20 30 0`,6);                                   // Lachbogen
   const h={schlitz:7,mild:10,rund:12}[g];
   return `<path d="M${x-16} ${y+2}Q${x} ${y-h*1.6} ${x+16} ${y+2}Q${x} ${y+h*.9} ${x-16} ${y+2}Z" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="${x+2}" cy="${y-1}" r="${h*.62}" fill="#3a2a20"/><circle cx="${x+4}" cy="${y-3}" r="2" fill="#fff"/>`;
  }).join('');
}
function mund(x,y,b,pose,gross){ // b = halbe Breite, gross = Zahnhoehe beim Laecheln
  if(pose==='trinken')return `<ellipse cx="${x}" cy="${y+4}" rx="13" ry="10" fill="#5a1a1a" stroke="${INK}" stroke-width="4"/>`;
  if(pose==='verschluckt')return `<path d="M${x-15} ${y+6}q7-14 15-5q8-9 15 5q-7 12-15 6q-8 6-15-6z" fill="#8e2f2f" stroke="${INK}" stroke-width="4"/>`;
  const t=pose==='jubeln'?gross+30:gross, k='m'+(lauf++), d=`M${x-b} ${y-6}Q${x} ${y+6} ${x+b} ${y-8}Q${x+b*.7} ${y+t} ${x} ${y+t+4}Q${x-b*.7} ${y+t} ${x-b} ${y-6}Z`;
  return `<clipPath id="${k}"><path d="${d}"/></clipPath>${p(d,'#5a1a1a',0)}<g clip-path="url(#${k})"><path d="M${x-b} ${y-14}h${2*b}v${pose==='jubeln'?30:gross+6}q${-b} 9 ${-2*b} 0z" fill="#fff"/>
   ${pose==='jubeln'?`<ellipse cx="${x}" cy="${y+t+4}" rx="${b*.55}" ry="13" fill="#e0605e"/>`:''}${[-.6,-.36,-.12,.12,.36,.6].map(q=>`<path d="M${x+q*b} ${y-10}v${pose==='jubeln'?26:gross+4}" stroke="#c9c2b8" stroke-width="2"/>`).join('')}</g>${l(d,5)}`;
}
const backen=(a,b,y,pose)=>[a,b].map(x=>`<ellipse cx="${x}" cy="${y}" rx="${pose==='verschluckt'?24:17}" ry="${pose==='verschluckt'?20:11}" fill="#e2372f" opacity="${pose==='verschluckt'?.6:.32}"/>`).join('');

/* ===== KOEPFE ===== */
const KOPF=[
 // 0 Wegschauer: Profil nach links, Tolle nach hinten, Seiten kurz rasiert, kleines Ohr, gerade Nase
 pose=>{ const zu=pose==='trinken'||pose==='jubeln';
  const kiefer={warten:'L74 198Q86 203 82 211L78 217Q86 222 84 232Q86 250 112 250',trinken:'L76 198L88 206L78 214Q84 222 86 234Q90 250 114 250',jubeln:'L72 194L110 206L80 232Q84 238 86 246Q94 262 122 254',verschluckt:'Q60 200 62 208L56 213Q62 224 74 236Q88 252 114 250'}[pose];
  const d=`M96 92Q78 116 82 142L78 152Q64 172 50 183Q54 192 73 190${kiefer}Q150 250 176 222Q226 196 222 130Q214 78 160 72Q116 70 96 92Z`;
  return form(d,HAUT[0],{innen:p('M130 250Q190 230 214 170L240 260Z','#8a4b33',0,'opacity=".28"')+backen(112,112,204,pose)+p('M90 238Q130 236 158 190L168 236L120 262Z','#6b4a38',0,'opacity=".25"')})
   +form('M160 172Q150 134 164 108L118 104Q190 60 224 120Q240 176 212 222Q196 236 186 226Q196 190 184 172Q176 160 160 172Z','#7a6654',{rechts:1})                 // rasierte Seite
   +form('M92 112Q70 74 104 58Q92 44 120 44Q196 22 230 76Q246 104 238 142Q220 106 176 102Q132 98 112 118Q100 124 92 112Z','#5a3d28',{innen:l('M104 98Q140 66 214 90M108 80Q150 50 212 70M132 104Q176 86 226 112',4,'#8a6242')}) // Tolle
   +p('M156 178Q152 152 172 154Q192 158 184 182Q176 204 162 200Q154 192 156 178Z',HAUT[0],5)+l('M166 168q12-4 9 12q-3 9-8 10',4,'#8a4b33')
   +l(pose==='verschluckt'?'M84 118q14-10 28 0':'M84 138q14-12 32-4',8,'#4a3322')
   +(zu?l('M90 158q10-9 20 0',6):pose==='verschluckt'?`<circle cx="98" cy="152" r="15" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="91" cy="154" r="5" fill="${INK}"/>`:`<path d="M86 158Q96 144 112 156Q98 166 86 158Z" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="94" cy="156" r="5" fill="#3a2a20"/>`)
   +l('M66 188q8-6 12 0',4,'#8a4b33')
   +(pose==='warten'?l('M80 211Q98 214 110 200',5)+l('M112 194q6 6 2 14',4,'#8a4b33'):pose==='jubeln'?p('M80 200L112 207L86 230Q104 226 122 200Q104 206 80 200Z','#5a1a1a',4)+p('M78 199L114 204L108 212L82 208Z','#fff',3):'');
 },
 // 1 Muetze: langes schmales Gesicht, lange Nase, Schlitzaugen, tiefe Lachfalten, breites Grinsen, glatt rasiert
 pose=>{ const d=pose==='jubeln'?'M98 116Q94 188 110 226Q128 274 160 276Q192 274 210 226Q226 188 222 116Z':pose==='verschluckt'?'M98 116Q84 180 92 214Q112 262 160 264Q208 262 228 214Q236 180 222 116Z':'M98 116Q94 184 110 218Q130 264 160 266Q190 264 210 218Q226 184 222 116Z';
  return p('M100 152Q78 142 82 170Q86 196 104 192Z',HAUT[1],5)+p('M220 152Q242 142 238 170Q234 196 216 192Z',HAUT[1],5)
   +form(d,HAUT[1],{innen:p('M178 100Q206 190 162 280H240V100Z','#8a4b33',0,'opacity=".22"')+backen(120,200,196,pose)})
   +(pose!=='verschluckt'?l('M130 190Q110 204 112 226M190 190Q210 204 208 226',5,'#9c5b3f')+l('M96 160l-9-5M96 168l-10 2M224 160l9-5M224 168l10 2',3,'#9c5b3f'):'')
   +augen(130,190,158,pose,'schlitz')+l(pose==='verschluckt'?'M112 130q16-12 34-4M174 126q18-8 34 4':'M110 142q18-10 38-1M172 141q20-9 38 1',7,'#6b4a33')
   +p('M152 150Q148 178 142 190Q140 206 160 206Q180 206 178 190Q172 178 168 150',HAUT[1],0)+l('M153 156Q149 180 142 190Q140 206 160 206Q180 206 178 190',5)
   +mund(160,218,pose==='jubeln'?42:46,pose,17)+(pose==='warten'?l('M150 254q10 5 20 0',4,'#9c5b3f'):'')
   +form('M90 132Q78 34 150 20Q226 10 236 84Q238 112 230 134Q160 108 90 132Z','#23282a',{innen:l('M120 40Q108 80 112 124M146 28Q138 70 142 120M176 26Q176 70 174 118M204 38Q210 80 204 124',3,'#3d4648')})
   +form('M86 134Q82 108 88 98Q160 72 232 98Q240 112 234 136Q160 108 86 134Z','#30383a')+l('M104 110l8-10 4 12 8-12 5 10 10-9M106 120l34-9',4,'#fff');
 },
 // 2 Skibrille: runderes Gesicht, kleine freundliche Augen, breite Nase, Kinnbart mit Schnauz, schraeges Laecheln
 pose=>{ const d=pose==='verschluckt'?'M94 124Q80 190 98 224Q120 262 160 262Q200 262 222 224Q240 190 226 124Z':'M94 124Q88 190 106 226Q126 262 160 262Q194 262 214 226Q232 190 226 124Z';
  return p('M98 164Q76 154 80 180Q84 204 102 200Z',HAUT[2],5)+p('M222 164Q244 154 240 180Q236 204 218 200Z',HAUT[2],5)
   +form(d,HAUT[2],{innen:p('M184 100Q208 190 170 280H250V100Z','#7a3f2a',0,'opacity=".24"')+p('M88 190Q110 206 118 262H80ZM232 190Q210 206 202 262H240Z','#4a372e',0,'opacity=".35"')+backen(116,204,194,pose)})
   +p('M116 214Q122 192 160 192Q198 192 204 214Q208 240 196 258Q180 276 160 276Q140 276 124 258Q112 240 116 214Z','#3b2a22',5)                                     // Bart rundum
   +p('M132 214Q160 200 188 214Q194 236 180 246Q160 254 140 246Q126 236 132 214Z',HAUT[2],0)+l('M146 262v8M160 264v9M174 262v8M126 224v14M194 224v14',3,'#6b5044')
   +augen(132,188,160,pose,'mild')+l(pose==='verschluckt'?'M112 134q18-10 36-2M172 132q18-8 36 2':'M112 144q18-8 38 0M170 144q20-8 38 0',9,'#3b2a22')
   +p('M150 156Q138 182 138 190Q142 202 160 202Q178 202 182 190Q182 182 170 156',HAUT[2],0)+l('M150 162Q136 184 138 191Q142 202 160 202Q178 202 182 191Q184 184 172 170',5)
   +mund(162,222,pose==='jubeln'?31:29,pose,12)
   +form('M88 138Q84 104 96 82Q160 48 224 82Q236 104 232 138Q160 108 88 138Z','#fbf8f2',{innen:l('M96 122Q160 94 224 122',4,'#d8d2c6')})                                  // Stirnband
   +form('M78 88Q82 70 104 66L216 66Q238 70 242 88L240 104Q160 78 80 104Z','#2a2626')                                                                                      // Brillenband
   +form('M98 74Q96 28 130 22Q160 16 190 22Q224 28 222 74Q220 92 192 90Q174 88 160 78Q146 88 128 90Q100 92 98 74Z','#141214',{links:.4,rechts:.4})                      // Rahmen
   +p('M108 72Q108 36 134 32Q160 26 186 32Q212 36 212 72Q208 82 190 80Q174 78 160 66Q146 78 130 80Q112 82 108 72Z','url(#glas)',3)+l('M120 62Q122 44 142 40',8,'#fff','opacity=".85"')+l('M196 70q8-6 8-18',5,'#fff','opacity=".6"');
 },
 // 3 Cap: hohe Stirn, schraeges Cap, kraeftige Brauen, eine hochgezogen, Riesenzaehne, Vollbart mit grauem Kinn
 pose=>{ const j=pose==='jubeln'?14:0;
  return p('M98 170Q74 160 78 188Q82 214 102 208Z',HAUT[3],5)+p('M222 170Q248 160 244 190Q238 218 218 210Z',HAUT[3],5)+`<circle cx="238" cy="207" r="4" fill="${INK}"/>`
   +form('M96 100Q90 180 108 226Q128 262 160 262Q192 262 212 226Q230 180 224 100Q196 66 160 66Q120 66 96 100Z',HAUT[3],{innen:p('M184 70Q208 170 170 280H250V70Z','#7a3f2a',0,'opacity=".24"')+backen(116,204,192,pose)+`<ellipse cx="136" cy="112" rx="26" ry="12" fill="#fff" opacity=".45" transform="rotate(-14 136 112)"/>`})
   +form(`M94 172Q98 206 116 200Q136 188 160 196Q184 188 204 200Q222 206 226 172Q240 236 222 ${268+j}Q212 ${300+j} 192 ${298+j}Q180 ${322+j} 160 ${318+j}Q138 ${322+j} 128 ${298+j}Q106 ${300+j} 98 ${268+j}Q80 236 94 172Z`,'#33251f',{innen:
      `<path d="M116 ${262+j}Q160 ${244+j} 204 ${262+j}L200 340H120Z" fill="#b9b0a6"/>`+l(`M128 ${262+j}q-4 20 4 36M146 ${258+j}q-3 26 2 52M160 ${258+j}v58M176 ${258+j}q3 26-4 52M194 ${262+j}q4 20-4 34`,4,'#7d736a')+l('M104 214q0 24 6 40M216 214q0 24-6 40',4,'#5b463b')})
   +l('M122 204Q140 192 158 202M162 202Q182 192 200 204',11,'#241a16')                                                                                                       // Schnauz
   +augen(130,190,156,pose,'rund')+l(pose==='verschluckt'?'M108 126q18-16 40-6M172 120q22-10 40 6':'M108 140q18-14 42-2M170 128q24-14 42 6',10,'#241a16')
   +p('M150 150Q138 178 136 186Q138 200 160 200Q182 200 184 186Q182 178 170 150',HAUT[3],0)+l('M151 160Q136 180 136 187Q139 200 160 200Q181 200 184 187Q183 180 172 164',5)
   +mund(160,220,pose==='jubeln'?44:46,pose,24)
   +`<g transform="rotate(8 160 80)">`+form('M88 96Q80 10 160 6Q240 10 236 98Q160 58 88 96Z','#2b2726',{innen:l('M160 6Q150 36 152 70M118 18Q104 50 106 84M204 18Q218 50 216 86',3,'#4a4341')})
   +form('M52 92Q46 78 62 66Q140 28 226 72Q240 82 236 98Q150 58 76 98Q58 104 52 92Z','#171313',{innen:l('M70 84Q140 46 224 84',3,'#4a4341')})+`<circle cx="160" cy="7" r="6" fill="${INK}"/></g>`;
 }];

/* ===== KOERPER ===== */
function koerper(i){
 const d='M52 430Q46 320 96 292Q126 278 160 278Q194 278 224 292Q274 320 268 430Z';
 const innen=[
  p('M52 300L96 286L84 430H60Z','#fff')+l('M160 290V430',5,'#0d0d10')+p('M112 276Q160 330 208 276L220 300Q160 352 100 300Z','#121216'),
  p('M210 290L280 320V430H222Q240 350 210 290Z','#8fd6cf',0,'opacity=".7"')+p('M98 286Q160 350 222 286L234 312Q160 384 86 312Z','#d9d4ca',5)+l('M136 338v54M184 338v54',6,'#fff')+l('M136 392v6M184 392v6',8,'#8b857b')+l('M120 418h80',5,'#cfc9be'),
  p('M40 300L100 284Q132 350 120 430H40Z','#17b894')+l('M102 288Q134 350 122 430',5)+p('M106 282Q160 336 214 282L228 306Q160 366 92 306Z','#d6d0c5',5)+p('M126 282Q160 312 194 282L188 300Q160 320 132 300Z','#1d1b1b'),
  l('M160 330V430',5,'#0f0d0d')+p('M104 288L160 340L216 288L236 312L160 392L84 312Z','#1d1a1b',5)+p('M200 384h34v26h-34z','#c22',3)+p('M213 388h8v18h-8zM206 393h22v8h-22z','#fff')][i];
 return form(d,STOFF[i],{innen,b:18});
}

/* ===== POSEN ZUSAMMENSETZEN ===== */
function figurNeu(i,pose='warten',fuell=.85){
 const S=STOFF[i],H=HAUT[i],prof=i===0; let hinten='',vorn='',dreh=0,dy=0;
 if(pose==='warten')vorn=arm('M250 330Q286 400 214 392',S)+becher(196,360,-4,fuell)+hand(199,384,0,H);
 if(pose==='trinken'){ dreh=prof?10:-5;                                                        // Kopf in den Nacken
  vorn=prof?arm('M76 334Q14 356 34 262',S)+becher(44,232,58,.5)+hand(32,240,58,H):arm('M250 330Q312 330 240 274',S)+becher(212,254,-58,.5)+hand(224,262,-58,H); }
 if(pose==='jubeln'){ dy=8; hinten=arm('M86 330Q22 300 38 196',S)+hand(38,170,0,H)+arm('M236 330Q300 300 282 206',S);
  vorn=becher(278,140,8,.85)+hand(277,166,8,H)+tropfen([[262,56,6],[300,50,5],[284,30,7],[246,80,4,'#fff']])+l('M14 128l-8-14M38 118v-18M62 128l10-14',6,'#ffd23e'); }
 if(pose==='verschluckt'){ dreh=prof?-6:4;
  vorn=arm('M80 330Q50 410 138 366',S)+hand(146,360,80,H)+arm('M250 330Q300 396 264 350',S)+becher(262,316,32,.6)+hand(262,330,32,H)+tropfen([[300,300,6],[306,328,5]])
   +tropfen(prof?[[34,206,8],[14,224,7],[38,234,6],[18,192,5,'#fff'],[8,248,5]]:[[130,268,7],[108,284,6],[162,284,7],[190,272,6],[146,304,5,'#fff'],[92,262,5]])
   +l('M58 60l-14-12M44 88l-18-4M262 60l14-12M276 88l18-4',6,'#ff4a3d'); }
 const hals=form('M126 220H196V292Q160 316 126 292Z',H,{innen:p('M120 240Q160 290 200 240V270Q160 306 120 270Z','#7a3f2a',0,'opacity=".4"')});
 return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="840" viewBox="0 0 320 420"><defs><linearGradient id="licht" gradientUnits="userSpaceOnUse" x1="70" y1="0" x2="250" y2="0"><stop offset="0" stop-color="${TK}"/><stop offset=".4" stop-color="${TK}" stop-opacity="0"/><stop offset=".6" stop-color="${OR}" stop-opacity="0"/><stop offset="1" stop-color="${OR}"/></linearGradient>
  <linearGradient id="bier" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd24a"/><stop offset="1" stop-color="#e88a0c"/></linearGradient>
  <linearGradient id="glas" x1="0" x2="1"><stop offset="0" stop-color="#19d3b0"/><stop offset=".45" stop-color="#4a2a6b"/><stop offset="1" stop-color="#ff8a2a"/></linearGradient></defs>
  ${hinten}${hals}${koerper(i)}<g transform="translate(0 ${dy}) rotate(${dreh} 160 260)">${KOPF[i](pose)}</g>${vorn}</svg>`;
}
