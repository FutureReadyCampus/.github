(() => {
  "use strict";

  const colors = ["#76dfde", "#f0bb77", "#a9a1ed", "#91c59a", "#e997a6"];
  const phases = [2.08, 5.38, 3.93, 0.62, 2.98];
  const tracks = [0.35, 0.49, 0.67, 0.82, 0.98];
  const whole = Math.PI * 2;
  const instances = new WeakMap();

  function tint(hex, amount, alpha = 1) {
    const n = parseInt(hex.slice(1), 16);
    const channels = [n >> 16, (n >> 8) & 255, n & 255].map(channel =>
      Math.round(amount >= 0 ? channel + (255 - channel) * amount : channel * (1 + amount))
    );
    return 'rgba(' + channels.join(',') + ',' + alpha + ')';
  }

  function overlap(a, b, margin = 0) {
    return a.x < b.x + b.w + margin && b.x < a.x + a.w + margin &&
      a.y < b.y + b.h + margin && b.y < a.y + a.h + margin;
  }

  window.mountCampusOrbit = function mountCampusOrbit(canvas, systems, onSelect) {
    instances.get(canvas)?.();
    const ctx = canvas.getContext("2d");
    if (!ctx) return { select() {} };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const nodes = systems.slice(0, 5).map((system, i) => ({
      name: String(system.name || ""), color: colors[i],
      moons: Array.isArray(system.repos) ? system.repos.length : Number(system.repos) || 0
    }));
    let seed = 5423;
    const random = () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const stars = Array.from({ length: 175 }, () => ({
      x: random(), y: random(), r: 0.3 + random() * 0.85, a: 0.12 + random() * 0.48
    }));
    let width = 0, height = 0, dpr = 1, frame = 0, last = 0, time = 0;
    let chosen = -1, hover = -1, visible = true, geometry = [];
    let sceneScale, cx, cy, axisX, axisY, tilt;

    function orbit(radius, angle) {
      const x = Math.cos(angle) * axisX * radius;
      const z = Math.sin(angle) * radius;
      const perspective = 1 / (1 - z * 0.075);
      return {
        x: cx + (x + axisY * z * 0.16) * perspective,
        y: cy + (axisY * z + tilt * x) * perspective,
        z
      };
    }

    function dot(x, y, radius, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(radius, 0.1), 0, whole);
      ctx.fill();
    }

    function halo(x, y, radius, stops) {
      const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
      stops.forEach(([at, color]) => light.addColorStop(at, color));
      dot(x, y, radius, light);
    }

    function orbitLine(r, color) {
      ctx.beginPath();
      for (let k = 0; k <= 144; k++) {
        const p = orbit(r, k * whole / 144);
        if (k === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }

    function sun() {
      const r = 12.5 * sceneScale;
      halo(cx, cy, r * 5.8, [[0, "#ffd7a15c"], [0.24, "#f7ae6660"], [0.48, "#db855024"], [1, "#e9a14d00"]]);
      const surface = ctx.createRadialGradient(cx - r * .34, cy - r * .4, 0, cx, cy, r * 1.1);
      [[0, "#fff8dd"], [.53, "#ffe4a4"], [.87, "#fbc980"], [1, "#e99763"]].forEach(([a,b]) => surface.addColorStop(a,b));
      dot(cx, cy, r, surface);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = "#ffd9a533";
      ctx.lineWidth = .65;
      [1.27, 1.49].forEach((v, i) => {
        ctx.beginPath();
        ctx.arc(0, 0, r * v, .36 + i * 2, 5.65 + i * 2);
        ctx.stroke();
      });
      ctx.restore();
    }

    function paintNode(p) {
      const { x, y, r, color, i, moons } = p;
      const active = i === chosen || i === hover;
      halo(x, y, r * (active ? 4.8 : 3.4), [
        [0, tint(color, 0, active ? .46 : .25)],
        [.4, tint(color, 0, active ? .16 : .07)], [1, tint(color, 0, 0)]
      ]);
      const moonPositions = Array.from({length: moons}, (_, j) => {
        const angle = j * whole / Math.max(1, moons) + i * .74 + time * .07;
        const lane = r * (2.1 + .21 * (j % 2));
        return {x:x + Math.cos(angle) * lane, y:y + lane * (.38 * Math.sin(angle) - .26 * Math.cos(angle)), front:Math.sin(angle) > 0, r: (j % 3 === 0 ? 1.65 : 1.2) * sceneScale};
      });
      const moonside = front => moonPositions.filter(m => m.front === front).forEach(m =>
        dot(m.x, m.y, m.r, tint(color, front ? .4 : .05, front ? .94 : .52)));
      moonside(false);
      const sphere = ctx.createRadialGradient(x - .52*r, y - .6*r, .06*r, x + .05*r, y + .04*r, 1.26*r);
      [[0,.68],[.22,.35],[.5,-.08],[.75,-.57],[.92,-.78],[1,-.47]].forEach(([v,c]) => sphere.addColorStop(v,tint(color,c)));
      dot(x, y, r, sphere);
      ctx.save();
      ctx.beginPath(); ctx.arc(x,y,r,0,whole); ctx.clip();
      ctx.translate(x, y); ctx.rotate(-.37 + .12*i);
      // Surface bands follow the sphere; their curvature changes by latitude.
      for(let row = -2; row <= 2; row++) {
        ctx.beginPath(); ctx.moveTo(-1.1*r, row*r*.31);
        ctx.bezierCurveTo(-.45*r, (row*.31+.18)*r, .45*r, (row*.31+.20)*r, 1.1*r, (row*.31-.10)*r);
        ctx.lineWidth = Math.max(.7, r*(row%2 ? .09 : .15));
        ctx.strokeStyle = row%2 ? tint(color,.50,.15) : tint(color,-.72,.16);
        ctx.stroke();
      }
      ctx.restore();
      if (i === 1 || i === 3 || active) {
        ctx.beginPath(); ctx.ellipse(x,y,2.35*r,.60*r,-.25,0,Math.PI);
        ctx.lineWidth = active ? 1.4 : .9;
        ctx.strokeStyle = tint(color,.18, active ? .70 : .46); ctx.stroke();
      }
      moonside(true);
    }

    function tags(points) {
      const compact = width < 540;
      const font = Math.max(10, Math.min(compact ? 11 : 13, 11.5 * sceneScale));
      ctx.font = '500 '+font+'px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'middle';
      const box = (x,y,r) => ({x:x-r,y:y-r,w:r*2,h:r*2});
      const occupied = [box(cx,cy,18*sceneScale), ...points.map(p => box(p.x,p.y,p.r+4))];
      const order = points.slice().sort((a,b) => (b.i===chosen)-(a.i===chosen));
      order.forEach(p => {
        const limit = Math.max(58, Math.min(width*.34, 180));
        let label = p.name;
        while (label.length > 1 && ctx.measureText(label).width > limit) label = label.slice(0,-1);
        if (label !== p.name) label = label.slice(0,-1)+'…';
        const w = ctx.measureText(label).width + 12, h = font + 8, gap = p.r + 9;
        const starts = [[0,1],[0,-1],[1,.6],[-1,.6],[1,-.6],[-1,-.6]];
        let best = null, bestPenalty = Infinity;
        for(let ring = 0; ring < 4; ring++) {
          for (const [dx,dy] of starts) {
            const tx = p.x + dx*(gap+ring*9);
            const ty = p.y + dy*(gap+ring*9);
            const x = Math.max(3, Math.min(width-3-w, tx + (dx > 0 ? 0 : dx < 0 ? -w : -w/2)));
            const y = Math.max(2, Math.min(height-2-h, ty + (dy > 0 ? 0 : -h)));
            const rect = {x,y,w,h};
            const penalty = occupied.filter(other => overlap(rect,other,2)).length * 100 + ring * 4;
            if (penalty < bestPenalty) { best = rect; bestPenalty = penalty; }
          }
        }
        occupied.push(best);
        p.tag = best;
        const active = p.i===chosen || p.i===hover;
        const dist = Math.hypot(best.x+best.w*.5-p.x,best.y+best.h*.5-p.y);
        if (dist > p.r + h + 5) {
          ctx.beginPath(); ctx.moveTo(p.x,p.y+p.r);
          ctx.lineTo(Math.max(best.x+3,Math.min(best.x+w-3,p.x)),best.y+best.h*.5);
          ctx.strokeStyle = tint(p.color,0,.48); ctx.lineWidth=.75; ctx.stroke();
        }
        ctx.fillStyle = active ? 'rgba(8,14,27,.96)' : 'rgba(8,14,27,.8)';
        ctx.fillRect(best.x,best.y,best.w,best.h);
        ctx.fillStyle = active ? tint(p.color,.55) : '#d4deed';
        ctx.fillText(label, best.x + 6, best.y + best.h*.5);
        if (active) {
          ctx.fillStyle = tint(p.color,.10,.90);
          ctx.fillRect(best.x,best.y+4,1.5,best.h-8);
        }
      });
    }

    function draw() {
      if (!width || !height) return;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,width,height);
      for (const s of stars) {
        dot(s.x*width,s.y*height,s.r,'rgba(189,212,235,'+s.a+')');
      }
      halo(cx, cy, Math.max(70, Math.min(width,height)*.61), [[0,"#39496935"],[.65,"#23364d19"],[1,"#18293d00"]]);
      nodes.forEach((n,i) => orbitLine(tracks[i],tint(n.color,0,i===chosen?.52:.25)));
      geometry = nodes.map((n,i) => {
        const p = orbit(tracks[i], phases[i] + .135*Math.sin(time*.028 + i*.60));
        return {...n,...p,i,r: sceneScale*([8.3,9.7,10.9,11.8,12.2][i])*(1+.09*p.z)};
      });
      geometry.filter(p => p.z<0).sort((a,b)=>a.z-b.z).forEach(paintNode);
      sun();
      geometry.filter(p => p.z>=0).sort((a,b)=>a.z-b.z).forEach(paintNode);
      tags(geometry);
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = rect.width; height = rect.height;
      dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const bw = Math.round(width*dpr), bh = Math.round(height*dpr);
      if(canvas.width!==bw) canvas.width=bw;
      if(canvas.height!==bh) canvas.height=bh;
      cx=width*.50; cy=height*.50;
      axisX=Math.max(1, width*.43); axisY=Math.max(1,Math.min(height*.34,width*.235));
      tilt = -Math.min(.17,height*.14/axisX);
      sceneScale=Math.max(.70,Math.min(1.6,width/545,height/315));
      draw();
    }

    function tick(now) {
      frame=0;
      if (!visible || document.hidden || reduced.matches) return;
      if (!last || now-last>=32) {
        if(last) time+=Math.min(.12,(now-last)/1000);
        last=now; draw();
      }
      frame=requestAnimationFrame(tick);
    }
    function resume() {
      if(frame) cancelAnimationFrame(frame);
      frame=0; last=0;
      if(reduced.matches) time=0;
      draw();
      if(visible && !document.hidden && !reduced.matches) frame=requestAnimationFrame(tick);
    }
    function hit(e) {
      const rect=canvas.getBoundingClientRect(), x=e.clientX-rect.left, y=e.clientY-rect.top;
      const at = geometry.find(p => p.tag && x>=p.tag.x && x<=p.tag.x+p.tag.w && y>=p.tag.y && y<=p.tag.y+p.tag.h);
      if(at) return at.i;
      let index=-1, nearest=Infinity;
      for(const p of geometry) {
        const dist=Math.hypot(x-p.x,y-p.y);
        if(dist<=Math.max(15,p.r*1.75) && dist<nearest){ nearest=dist; index=p.i; }
      }
      return index;
    }
    function pointer(e) {
      const i=hit(e);
      if(i!==hover) {hover=i;canvas.style.cursor=i<0?'':'pointer';draw();}
    }
    function leave() {hover=-1;canvas.style.cursor='';draw();}
    function click(e) {
      const i=hit(e);
      if(i>=0) {chosen=i;draw();if(typeof onSelect==="function") onSelect(i);}
    }
    const ro=new ResizeObserver(resize); ro.observe(canvas);
    const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;resume();});
    io.observe(canvas);
    canvas.addEventListener("pointermove",pointer);
    canvas.addEventListener("pointerleave",leave);
    canvas.addEventListener("click",click);
    document.addEventListener("visibilitychange",resume);
    window.addEventListener("resize",resize);
    reduced.addEventListener("change",resume);
    instances.set(canvas,()=>{
      ro.disconnect();io.disconnect();cancelAnimationFrame(frame);
      canvas.removeEventListener("pointermove",pointer);canvas.removeEventListener("pointerleave",leave);
      canvas.removeEventListener("click",click);document.removeEventListener("visibilitychange",resume);
      window.removeEventListener("resize",resize);reduced.removeEventListener("change",resume);
    });
    resize();resume();
    return {select(index){chosen=Number.isInteger(index)&&index>=0&&index<nodes.length?index:-1;draw();}};
  };
})();
