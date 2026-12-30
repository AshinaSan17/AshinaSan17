'use strict';
/* A movable day. Appointments raise hills on the ruler; the light belongs to the hour of the walk. */
(() => {
  const root = document.querySelector('.horizon');
  if (!root) return;
  const get = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const FIRST = 7*60, LAST = 23*60, STEP = 15, RISE = 7.1, SET = 18.4;
  const fixed = [
    {name:'Lecture', start:9.5*60, length:90, height:.62, edge:'solid'},
    {name:'Lunch', start:12.25*60, length:45, height:.3, edge:'rest'},
    {name:'Dinner', start:19.5*60, length:75, height:.5, edge:'dots'}
  ];
  let walk = {start:15.5*60, length:90};
  let shown = {...walk};
  let drag = null, frame = 0, last = 0, lean = 0, leanTo = 0, W = 0, H = 0;
  const history = [];

  // Colour of the sky from the zenith to the horizon, then the far and near ridge.
  const looks = {
    obsidian:{day:['#101315','#1b2226','#4a5a63','#4b5961','#15181a'], ink:'#e5e5e5', floor:'#101010', sun:'#f1ebdf'},
    titanium:{day:['#222322','#302f2b','#7a6d59','#6f665a','#292826'], ink:'#d5d4ce', floor:'#222322', sun:'#ecdcc0'},
    porcelain:{day:['#dfe4e1','#ebe8e0','#f8f3e8','#cfd4ce','#a3b0a9'], ink:'#272a29', floor:'#f3f0ea', sun:'#fffaf0'}
  };
  const dark = {gold:['#1d2238','#8a4a3f','#f0a04c','#7d4a3e','#1a1514'], dusk:['#141a30','#4a3a5c','#c96a50','#4a3549','#14121a'], night:['#0b0f1c','#141c30','#2a3a58','#2a354d','#0f131d']};
  const pale = {gold:['#8fa6bb','#efb189','#ffd592','#d59b7c','#7a6a66'], dusk:['#5c668c','#b98a98','#f2b08c','#94809a','#56546c'], night:['#34415a','#566681','#8b9bb3','#77879f','#3b475c']};

  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const smooth = (a,b,v) => { v = clamp((v-a)/(b-a),0,1); return v*v*(3-2*v); };
  const rgb = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16));
  const blend = (a,b,t) => { const p=typeof a==='string'?rgb(a):a, q=typeof b==='string'?rgb(b):b; return p.map((v,i) => v+(q[i]-v)*t); };
  const css = c => typeof c==='string' ? c : 'rgb('+c.map(Math.round).join(' ')+')';
  const noise = (i,k) => { const v=Math.sin(i*k+k)*43758.5453; return v-Math.floor(v); };
  function rough(x,seed,amp) {
    let y=0, a=amp, f=1/210;
    for (let o=0;o<6;o++) { y += a*(1-Math.abs(Math.sin(x*f+seed*(o+1.7)+.7*Math.sin(x*f*.6+seed)))); a*=.46; f*=2.07; }
    return y;
  }
  const hill = (x,c,h,w) => { const t=Math.abs(x-c)/w; return t<1 ? h*Math.pow(1-t,1.35) : 0; };
  const clock = m => String(Math.floor(m/60)).padStart(2,'0')+':'+String(Math.round(m%60)).padStart(2,'0');
  const make = (tag,attrs={},parent) => { const el=document.createElementNS(NS,tag); set(el,attrs); if (parent) parent.append(el); return el; };
  const set = (el,attrs) => { for (const k in attrs) el.setAttribute(k,attrs[k]); return el; };
  const line = pts => 'M'+pts.map(p => p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L');

  root.replaceChildren();
  const svg = make('svg',{class:'scene','aria-hidden':'true',focusable:'false'},root);
  const defs = make('defs',{},svg);
  const sky = make('linearGradient',{id:'sky',x2:0,y2:1},defs);
  const stops = [0,.44,1].map(o => make('stop',{offset:o},sky));
  const glow = make('radialGradient',{id:'glow',gradientUnits:'userSpaceOnUse'},defs);
  const glowStops = [[0,.62],[.16,.36],[.5,.1],[1,0]].map(([o,a]) => make('stop',{offset:o,'stop-opacity':a},glow));
  const beam = make('radialGradient',{id:'beam',gradientUnits:'userSpaceOnUse'},defs);
  const beamStops = [[.12,.55],[.5,.16],[1,0]].map(([o,a]) => make('stop',{offset:o,'stop-opacity':a},beam));
  const disc = make('linearGradient',{id:'disc',x2:0,y2:1},defs);
  const discStops = [0,1].map(o => make('stop',{offset:o},disc));
  const foot = make('linearGradient',{id:'foot',x2:0,y2:1},defs);
  const footStops = [[0,0],[1,1]].map(([o,a]) => make('stop',{offset:o,'stop-opacity':a},foot));
  const air = make('rect',{fill:'url(#sky)'},svg);
  const stars = make('g',{fill:'#dfe6f0'},svg);
  const halo = make('rect',{fill:'url(#glow)'},svg);
  const drift = make('path',{fill:'none','stroke-width':.8},svg);
  const rays = make('g',{class:'rays'},svg);
  const rayPath = make('path',{fill:'url(#beam)'},rays);
  const ring = make('path',{fill:'none','stroke-width':1},svg);
  const orb = make('g',{},svg);
  const sun = make('circle',{fill:'url(#disc)'},orb);
  const moon = make('g',{},orb), moonBack = make('circle',{},moon), moonLit = make('path',{},moon);
  const ridges = [4,3,2,1,0].map(far => {
    const g = make('g',{},svg), id='r'+far;
    const fill = make('linearGradient',{id:'f'+far,gradientUnits:'userSpaceOnUse',x1:0,x2:0},defs);
    return {far,g,stops:[0,1].map(o => make('stop',{offset:o},fill)),fill,body:make('path',{fill:'url(#f'+far+')'},g),
      clip:make('path',{},make('clipPath',{id},defs)), lines:make('path',{fill:'none','stroke-width':.8,'clip-path':'url(#'+id+')'},g), crest:make('path',{fill:'none'},g)};
  });
  const base = make('rect',{},svg), fade = make('rect',{fill:'url(#foot)'},svg);
  const needle = make('path',{class:'needle'},svg), bead = make('circle',{class:'bead',r:3.4},svg);
  const ruler = make('path',{class:'ruler'},svg), labels = make('g',{class:'hours'},svg);
  const blocks = make('g',{},svg);
  const card = (name,edge,own) => {
    const g = make('g',{class:own?'block walk':'block'},blocks);
    return {g,rect:make('rect',{rx:5},g),mark:make('path',{class:'edge '+edge},g),more:own?make('path',{class:'grip'},g):null,text:(() => { const t=make('text',{},g); t.textContent=name; return t; })()};
  };
  const cards = fixed.map(f => card(f.name,f.edge,false)), own = card('Photo walk','own',true);
  const grip = make('path',{class:'reach'},svg);

  for (let i=0;i<46;i++) make('circle',{r:(.5+noise(i,4.1)*.9).toFixed(2)},stars);

  // One slider for keys, screen readers and switch control. The hill and the buttons do the same thing.
  const slider = document.createElement('div');
  slider.className = 'slide'; slider.tabIndex = 0;
  set(slider,{role:'slider','aria-label':'Start of the photo walk','aria-valuemin':FIRST,'aria-valuemax':LAST});
  root.append(slider);

  let ax=0, ground=0, left=0, right=0, hour=0, tall=0, small=false;
  const at = m => left+(right-left)*(m-FIRST)/(LAST-FIRST);
  const items = () => [...fixed.map((f,i) => ({...f,i})),{...shown,height:.6+.2*(shown.length-60)/120,own:true}];

  function size() {
    const box = root.getBoundingClientRect(); if (!box.width) return;
    W = box.width; H = box.height; small = W<640;
    set(svg,{viewBox:`0 0 ${W} ${H}`});
    left = small?22:64; right = W-left; ax = H-(small?58:64); ground = ax-(small?52:58); tall = Math.min(ground*.44,small?150:205);
    hour = (right-left)/((LAST-FIRST)/60);
    set(air,{width:W,height:H}); set(halo,{width:W,height:H});
    set(base,{y:ground,width:W,height:H-ground}); set(fade,{y:ground-64,width:W,height:65});
    let ticks=`M${left} ${ax}H${right}`; labels.replaceChildren();
    for (let m=FIRST;m<=LAST;m+=15) {
      if (small && m%30) continue;
      const h=m/60, major=h%4===0; ticks += `M${at(m).toFixed(1)} ${ax}v${major?11:m%60?3.5:7}`;
      if (h%4===0) { const t=make('text',{x:at(m).toFixed(1),y:ax+30},labels); t.textContent=String(h).padStart(2,'0'); }
    }
    ruler.setAttribute('d',ticks);
    [...stars.children].forEach((s,i) => set(s,{cx:(noise(i,12.9)*W).toFixed(1),cy:(noise(i,78.2)*ground*.62).toFixed(1)}));
    let r='';
    for (let i=0;i<64;i++) {
      if (noise(i,1.3)<.28) continue;
      const a=(i*5.625+noise(i,3.7)*3.6)*Math.PI/180, w=(.5+1.6*noise(i,9.1))*Math.PI/180, L=.42+.58*noise(i,5.3);
      const p=(d,o) => (Math.cos(a+o)*d).toFixed(3)+' '+(Math.sin(a+o)*d).toFixed(3);
      r += 'M'+p(.13,-w*.12)+'L'+p(L,-w*.36)+'L'+p(L,w*.36)+'L'+p(.13,w*.12)+'Z';
    }
    rayPath.setAttribute('d',r);
    paint();
  }

  function sample(h,look) {
    const L=looks[look], other=look==='porcelain'?pale:dark;
    const height = Math.sin(Math.PI*clamp((h-RISE)/(SET-RISE),-.6,1.6));
    const keys=[[-.55,other.night],[-.2,other.dusk],[.1,other.gold],[.36,blendAll(other.gold,L.day,.3)],[.62,blendAll(other.gold,L.day,.8)],[.86,L.day]];
    let c=keys[0][1];
    for (let i=1;i<keys.length;i++) if (height>keys[i-1][0]) c=blendAll(keys[i-1][1],keys[i][1],smooth(keys[i-1][0],keys[i][0],height));
    return {c,height};
  }
  function blendAll(a,b,t) { return a.map((v,i) => blend(v,b[i],t)); }

  function paint() {
    if (!W) return;
    const look = document.documentElement.dataset.look in looks ? document.documentElement.dataset.look : 'obsidian', L=looks[look];
    const mid = shown.start+shown.length/2, h = mid/60, s = sample(h,look), c = s.c;
    const up = smooth(-.12,.04,s.height), night = 1-smooth(-.4,-.04,s.height), warm = 1-smooth(.12,.84,s.height);
    stops.forEach((e,i) => e.setAttribute('stop-color',css(c[i])));
    stars.setAttribute('opacity',(night*.75).toFixed(2));

    // The disc stands on its hour. It is low at both ends of the day.
    const x = at(mid), R = small?26:42, skyline = ground-tall*.5;
    const y = night>.5 ? skyline-(ground*.42)*smooth(-.3,-1,s.height)-R*.6 : skyline-(skyline-R*2.1)*clamp(s.height,-.4,1)+R*.35*warm;
    const moonUp = 1-smooth(-.42,-.2,s.height), moonY = skyline-(skyline-R*2.4)*.82*moonUp+R*1.4*(1-moonUp);
    const cy = up>0 ? y : moonY, tint = blend(L.sun,'#ffbe6b',warm*.92);
    sun.setAttribute('opacity',up>0?1:0); moon.setAttribute('opacity',up>0?0:1);
    orb.setAttribute('transform',`translate(${x.toFixed(1)} ${cy.toFixed(1)})`);
    sun.setAttribute('r',(R*(1+.22*warm)).toFixed(1));
    discStops[0].setAttribute('stop-color',css(blend(L.sun,'#ffe2a6',warm))); discStops[1].setAttribute('stop-color',css(blend(tint,'#f5803f',warm*.8)));
    const m=R*.86; set(moonBack,{r:m,fill:css(blend(c[1],'#dfe6f0',.16))}); set(moonLit,{d:`M0 ${-m}A${m} ${m} 0 0 1 0 ${m}A${(m*.36).toFixed(1)} ${m} 0 0 0 0 ${-m}Z`,fill:'#e9edf3'});
    const reach = Math.max(W,H)*(up>0?.5+.16*warm:.3);
    set(glow,{cx:x,cy,r:reach}); set(beam,{cx:0,cy:0,r:1});
    glowStops.forEach(e => e.setAttribute('stop-color',up>0?css(tint):'#a9bbd8'));
    halo.setAttribute('opacity',(up>0?(look==='porcelain'?.75:.5)+.5*warm:.34).toFixed(2));
    beamStops.forEach(e => e.setAttribute('stop-color',css(tint)));
    rays.setAttribute('transform',`translate(${x.toFixed(1)} ${cy.toFixed(1)}) scale(${(W*(small?.62:.36)).toFixed(1)})`);
    rays.setAttribute('opacity',(up*(look==='porcelain'?.9:.62)).toFixed(2));
    let t=''; const r0=R*(1+.22*warm)+9;
    for (let i=0;i<72;i++) { const a=i*Math.PI/36, r1=r0+(i%6?3:7); t += `M${(x+Math.cos(a)*r0).toFixed(1)} ${(cy+Math.sin(a)*r0).toFixed(1)}L${(x+Math.cos(a)*r1).toFixed(1)} ${(cy+Math.sin(a)*r1).toFixed(1)}`; }
    set(ring,{d:t,stroke:css(up>0?tint:'#dfe6f0'),opacity:look==='porcelain'&&up>0&&warm<.5?.0:.55});
    let w='';
    for (let k=0;k<11;k++) { const p=[]; for (let X=-20;X<=W+20;X+=22) p.push([X,H*.13+k*8+24*Math.sin(X/190+k*.055)+15*Math.sin(X/83+1.4+k*.11)+30*Math.exp(-(((X-x)/150)**2))]); w+=line(p); }
    set(drift,{d:w,stroke:L.ink,opacity:look==='porcelain'?.13:.1});

    const all = items(), scale = small?1.75:1.28;
    for (const r of ridges) {
      const f=r.far, pts=[], shift=lean*[0,5,10,16,23][f], gap=tall*.165;
      const xs=[]; for (let X=-30;X<=W+30;X+=small?2.5:3.5) xs.push(X);
      // A summit always gets its own point, so it stays sharp wherever it moves.
      if (!f) { for (const i of all) xs.push(at(i.start+i.length/2)); xs.sort((a,b) => a-b); }
      for (const X of xs) {
        const u=X-shift;
        let Y;
        if (!f) { Y=ground-6-rough(X,2.1,6); let up=0; for (const i of all) up+=Math.pow(hill(X,at(i.start+i.length/2),tall*i.height,hour*Math.max(i.length/60*.62,.7)*scale),2.4); Y-=Math.pow(up,1/2.4); }
        else Y=ground-14-f*gap-rough(u+f*311,f*1.9,16+f*7)+16*Math.cos((u-W*.5)/420)*f*.35;
        pts.push([X,Y]);
      }
      const d=line(pts), body=`${d}V${ground+2}H-30Z`, top=Math.min(...pts.map(p => p[1])), col=blend(c[4],c[3],f/4);
      const lit=blend(col,c[2],.1+f*.09);
      r.body.setAttribute('d',body); r.clip.setAttribute('d',body);
      set(r.fill,{y1:top.toFixed(0),y2:ground}); r.stops[0].setAttribute('stop-color',css(lit)); r.stops[1].setAttribute('stop-color',css(blend(lit,c[4],f?.35:.7)));
      let inner=''; const n=f?3:7;
      for (let j=1;j<=n;j++) inner += line((f?pts.filter((_,i) => i%2===0):pts).map(p => [p[0],p[1]+j*(f?13:11.5)+j*j*.35]));
      set(r.lines,{d:inner,stroke:f?L.ink:css(up>0?tint:'#c4d0e2'),'stroke-opacity':f?.07:look==='porcelain'?.3:.17});
      set(r.crest,{d,stroke:f?L.ink:css(look==='porcelain'?L.ink:up>0?tint:'#cfd9e8'),'stroke-width':f?.7:1.4,'stroke-opacity':f?.24:.85});
    }
    base.setAttribute('fill',L.floor); footStops.forEach(e => e.setAttribute('stop-color',L.floor));

    const hh=tall*(.6+.2*(shown.length-60)/120), crown=ground-6-hh;
    set(needle,{d:`M${x.toFixed(1)} ${Math.min(cy+R*(up>0?1+.22*warm:.86),crown).toFixed(1)}V${ax+11}`}); set(bead,{cx:x.toFixed(1),cy:ground+8});
    const row=ax-34;
    fixed.forEach((f,i) => place(cards[i],f,row)); place(own,shown,row);
    const gx=at(shown.start), gw=at(shown.start+shown.length)-gx, ww=Math.max(gw*.7,46);
    grip.setAttribute('d',`M${(x-ww).toFixed(1)} ${ax+6}V${(ground-hh*.3).toFixed(1)}L${x.toFixed(1)} ${(ground-hh-26).toFixed(1)}L${(x+ww).toFixed(1)} ${(ground-hh*.3).toFixed(1)}V${ax+6}Z`);
    slider.style.left=(x-ww)+'px'; slider.style.width=ww*2+'px'; slider.style.top=(ground-hh-20)+'px'; slider.style.height=(ax-ground+hh+26)+'px';
  }
  function place(k,i,y) {
    const x=at(i.start), w=Math.max(at(i.start+i.length)-x,8), h=24;
    set(k.rect,{x:x.toFixed(1),y,width:w.toFixed(1),height:h}); k.mark.setAttribute('d',`M${(x+5).toFixed(1)} ${y+5}v${h-10}`);
    const room=w>k.text.textContent.length*6.4+14;
    const flip=x+w/2>W-96;
    set(k.text,{x:(room?x+13:x+w/2+(flip?-8:8)).toFixed(1),y:room?y+16.5:y-9,'text-anchor':!room&&flip?'end':'start'});
    const from=at(shown.start)-14, to=at(shown.start+shown.length)+14, wide=k.text.textContent.length*7+18;
    const covered=k!==own && x<to && x+wide>from;
    k.text.setAttribute('visibility',covered || (!room && k!==own) ? 'hidden':'visible');
    if (k.more) k.more.setAttribute('d',`M${(x-8).toFixed(1)} ${y+7}l-5 5l5 5M${(x+w+8).toFixed(1)} ${y+7}l5 5l-5 5`);
  }

  function light(h) {
    if (h<RISE) return 'Before sunrise';
    if (h<RISE+1.3) return 'Early light';
    if (h<11) return 'Clear morning light';
    if (h<14) return 'High sun, short shadows';
    if (h<SET-1.9) return 'Soft afternoon light';
    if (h<SET-.35) return 'Golden hour';
    if (h<SET+.55) return 'The last light';
    return 'After dark';
  }
  const clash = () => fixed.find(f => walk.start<f.start+f.length && walk.start+walk.length>f.start);
  function tell() {
    const end=walk.start+walk.length, time=clock(walk.start)+' – '+clock(end), hit=clash(), word=light((walk.start+end)/120);
    get('when').textContent=time; get('light').textContent=hit ? word+'. Overlaps '+hit.name.toLowerCase() : word;
    own.g.classList.toggle('clash',Boolean(hit));
    set(slider,{'aria-valuenow':walk.start,'aria-valuetext':time+'. '+get('light').textContent});
    get('earlier').disabled=walk.start<=FIRST; get('later').disabled=end>=LAST;
    get('longer').disabled=walk.length>=180||end>=LAST; get('undo').disabled=!history.length;
  }
  function run(now) {
    const dt=clamp(now-(last||now-16),4,60); frame=0; last=now; let busy=false;
    // Time constants in milliseconds, so 60 and 160 Hz screens move alike.
    const ease=(v,to,ms,eps) => { const n=v+(to-v)*(1-Math.exp(-dt/ms)); if (Math.abs(to-n)<eps) return to; busy=true; return n; };
    if (calm.matches) { shown={...walk}; lean=leanTo=0; }
    else { shown.start=ease(shown.start,drag?drag.free:walk.start,drag?30:95,.4); shown.length=ease(shown.length,walk.length,95,.4); lean=ease(lean,leanTo,220,.004); }
    paint(); if (busy) wake(); else last=0;
  }
  function wake() { if (!frame) frame=requestAnimationFrame(run); }
  function revise(change) {
    if (drag) return;
    const next={...walk,...change}; next.start=clamp(next.start,FIRST,LAST-next.length);
    if (next.start===walk.start && next.length===walk.length) return;
    history.push(walk); walk=next; root.classList.add('touched'); tell(); wake();
  }
  get('earlier').addEventListener('click',() => revise({start:walk.start-30}));
  get('later').addEventListener('click',() => revise({start:walk.start+30}));
  get('longer').addEventListener('click',() => revise({length:walk.length+30}));
  get('undo').addEventListener('click',() => { if (!drag && history.length) { walk=history.pop(); tell(); wake(); } });
  slider.addEventListener('keydown',e => {
    const by={ArrowLeft:-STEP,ArrowDown:-STEP,ArrowRight:STEP,ArrowUp:STEP,PageDown:-60,PageUp:60}[e.key];
    if (by) revise({start:walk.start+by}); else if (e.key==='Home') revise({start:FIRST}); else if (e.key==='End') revise({start:LAST-walk.length}); else return;
    e.preventDefault();
  });
  slider.addEventListener('pointerdown',e => {
    if (drag || !e.isPrimary || e.button!==0) return;
    slider.setPointerCapture(e.pointerId); drag={id:e.pointerId,x:e.clientX,from:walk,free:walk.start}; root.classList.add('held','touched');
  });
  slider.addEventListener('pointermove',e => {
    if (!drag || drag.id!==e.pointerId) return;
    drag.free=clamp(drag.from.start+(e.clientX-drag.x)/hour*60,FIRST,LAST-walk.length);
    const start=Math.round(drag.free/STEP)*STEP;
    if (start!==walk.start) { walk={...walk,start}; tell(); }
    wake();
  });
  function finish(e) {
    if (!drag || drag.id!==e.pointerId) return;
    if (e.type==='pointercancel') walk=drag.from; else if (walk.start!==drag.from.start) history.push(drag.from);
    drag=null; root.classList.remove('held'); tell(); wake();
  }
  for (const n of ['pointerup','pointercancel','lostpointercapture']) slider.addEventListener(n,finish);

  // Step sideways and the far ridges keep pace with you. This is the parallax in the name.
  if (matchMedia('(hover: hover)').matches) {
    root.addEventListener('pointermove',e => { if (!drag) { leanTo=clamp((e.clientX-root.getBoundingClientRect().left)/W*2-1,-1,1); wake(); } });
    root.addEventListener('pointerleave',() => { leanTo=0; wake(); });
  }
  new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-look']});
  new ResizeObserver(size).observe(root);
  document.querySelector('.keys').hidden=false;
  tell(); size();
})();
