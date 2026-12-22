'use strict';

// Mercury Lake puppet stage. The recorded pose clock drives the limbs and the
// recorded scene clock drives blink and secondary motion, even in the silver.
const sl2Actors = (() => {
  const {sin, cos, PI, abs, max, min} = Math;
  const ink = '#170f27', gold = '#eeab41', glint = '#ffea94';
  const spectrum = ['#7922da','#353adc','#009eff','#00d597','#9edf27','#ffcf15','#ff7715','#f93629'];
  const highlights = ['#c280ff','#7874ff','#67edff','#7bffde','#eaff5f','#fff687','#ffbc3c','#ff9071'];

  function draw(c, actor, time = 0) {
    const {id, pose, age = 0, x, y, face = 1} = actor;
    const liora = id === 'liora', vey = id === 'vey';
    const cloth = liora ? ['#585644','#7e976e','#b5c99c','#e6edcb','#fff4d4'] :
      vey ? ['#591a32','#a33039','#df483a','#ff8945','#ffe599'] :
      ['#0e1125','#192237','#283e65','#476998','#6d9ecb'];
    const skin = vey ? '#c17148' : liora ? '#ffddb2' : '#ffcba4';
    const shade = vey ? '#904037' : '#df8967';
    function poly(fill, ...p) {
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(p[0],p[1]);
      for (let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
      c.closePath();
      c.fill();
    }
    function oval(fill, u,v,w,h) {
      c.fillStyle = fill;
      c.beginPath();
      c.ellipse(u,v,w,h,0,0,2*PI);
      c.fill();
    }
    function line(color, weight, ...p) {
      c.strokeStyle = color;
      c.lineWidth = weight;
      c.beginPath();
      c.moveTo(p[0],p[1]);
      for (let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
      c.stroke();
    }
    function box(color,u,v,w,h) {
      c.fillStyle = color;
      c.fillRect(u,v,w,h);
    }
    function pivot(u,v,angle) {
      c.save();
      c.translate(u,v);
      c.rotate(angle);
    }
    const walking = pose === 'walk' || pose === 'backstep';
    const jump = pose === 'jump', fall = pose === 'fall', air = jump || fall;
    const dance = pose === 'dance', wave = pose === 'wave', finish = pose === 'finish';
    const back = pose === 'backstep';
    const cycle = (age / (back ? .8 : .52)) % 1;
    const phase = 2*PI*cycle;
    const stride = walking ? cos(phase) * (back ? -1 : 1) : 0;
    // Four seconds, two bars. A pair of toe taps followed by a slower
    // sweep out and up. The next phrase starts as both hands come down.
    const bar = age % 4;
    const beat = PI*age;
    const sway = sin(beat*2);
    const reach = dance && bar>2 ? sin((bar-2)*PI/2)**2 : 0;
    const bend = pose === 'land' ? max(0,1-age/.22) : 0;
    const breath = sin(time*3 + (liora ? .9 : 0));
    const shift = dance ? 4*sway*(1-reach) : finish ? 2 : 0;
    const bob = bend*6 + (walking ? 1.35*cos(phase*2) : dance ? 2*cos(beat*4) : .55*breath);
    const tilt = dance ? .22*sway*(1-reach) : finish ? .18 : wave ? -.11 :
      pose === 'backstep' ? -.1 : walking || jump ? .12 : fall ? -.1 : .025*breath;
    const trail = dance ? -8*cos(beat*2) : pose === 'backstep' ? 4 :
      walking ? -5+2*sin(phase-.8) : air ? -8 : 1.1*sin(time*2);
    const flare = dance ? 5+4*abs(sway) : air ? 6 : 3*abs(stride);
    const waist = -30+bob-(liora?2:0);

    function leg(side) {
      const lead = side*stride, passing = walking ? max(0,-side*sin(phase)) : 0;
      // The support foot sweeps linearly, matching the course's 104 px/s
      // walk and 39 px/s backward steps. The free foot arcs through.
      const stance = Math.abs(4*cycle-2)-1;
      const step = passing>0 ? lead : side*stance*(back?-1:1);
      const foot = walking ? step*(back?7.8:13.52) : air ? side*11-3 :
        dance ? side*(7+7*max(0,side*sway)) :
        finish ? side*10 : side*4;
      const lift = passing*7 + (air ? (side===1 ? (jump?10:2) : 9) :
        dance ? 7*max(0,side*sway) : 0);
      const knee = shift*.4 + foot*.46 + 1 + passing*6 + (jump?6:0) + 6*bend;
      const ky = -16 + bob/2 - lift*.6;
      const path = [shift+side*2,waist-2,knee,ky,foot,-4-lift];
      line(ink,6.4,...path);
      line(vey?'#175365':side===1?skin:shade,3.7,...path);
      pivot(foot,-4-lift,passing*.63 - lead*.19 + (air?.35:0));
      poly(ink,-3,-2,2,-2,3,0,6,1,7,4,-3,4);
      poly(vey?'#167582':liora?'#c4a06c':'#293249',-2,-1,1,-1,2,1,5,1,6,3,-2,3);
      box(glint,2,.5,2,1.5);
      c.restore();
    }

    function skirt() {
      if (vey) {
        poly(ink,-7,-2,7,-2,10,12,4,18,0,10,-12,15);
        poly('#146477',-6,-2,6,-2,8,12,4,15,0,7,-10,12);
        line(gold,1,-10,11,0,6,4,14,8,11);
        return;
      }
      // The fabric opens over the leading shin. The back panel trails the
      // hips and its bias cut hem lifts later than the front one.
      const l = -13+trail-flare, r = 13+flare+trail*.2;
      const h = 25 + (liora?2:0) - bob*.8 - flare*.68;
      const a = h+sin(time*4)*.9+(air?-6:0), b = h-abs(stride)*3;
      const m = trail*.45+stride*2;
      poly(ink,-7,-2,7,-2,r,b-2,r-1,b+1,m,h+4,l+3,a+1,l-1,a-3,l+5,10);
      poly(liora?'#b5956f':'#151833',-6,0,6,0,r-1,b-1,m,h+3,l+1,a-2);
      poly(liora?'#fae6bc':'#354b73',-4,0,4,0,r-3,b,m,h+2,l+5,a-1);
      poly(liora?'#fff8e2':'#4a6991',1,2,m+4,h-1,m,h+1);
      poly(cloth[1],-6,-1,3,0,m-4,h,l+2,a,l,a-3,l+6,11);
      poly(cloth[2],-5,0,-2,0,l+7,a-4,l+2,a-2);
      poly(cloth[1],6,-2,3,0,r-7,b-4,r,b-2);
      poly(cloth[2],6,0,r-5,b-5,r-1,b-3);
      line(gold,1,l+2,a-3,m-5,h-3,1,2);
      line(glint,.95,r-2,b-4,r-6,b-6,4,2);
      for (let i=0;i<3;i++) {
        const t = i*.11, u = (m-5)*(.8-t), v = (h-3)*(.8-t);
        poly(gold,u,v,u-2,v-3,u-2,v-1);
      }
    }

    // Angles are measured from downward. Each elbow can move independently.
    function arm(side) {
      const near = side < 0;
      let upper = side*(.17 + .045*breath), lower = .16;
      if (walking) { upper = .63*side*stride; lower = .36+.18*side*stride; }
      if (wave && !near) {
        upper = 1.22;
        lower = 1.78+.54*sin(age*14);
      } else if (finish) {
        upper = near ? -2.38 : 2.34;
        lower = .23*side;
      } else if (dance) {
        upper = side*(1.54+.55*sway*side*(1-reach)+.8*reach);
        lower = side*(.32+.27*cos(beat*2));
      } else if (air) {
        upper = side*(jump?1.05:1.77);
        lower = jump ? .66 : side*.34;
      } else if (vey && !near) { upper=1.03; lower=1.1+.22*breath; }
      else if (bend) { upper=side*.85; lower=.56; }
      pivot(side*6,-13,-upper);
      line(ink,7,0,0,0,8.5);
      line(cloth[2],4.8,0,0,0,8.5);
      line(cloth[3],1,-1,0,-1,5);
      line(gold,1,-2,1,0,3,2,1);
      pivot(0,8.5,-lower);
      const w = liora ? 4.6 : 3.4;
      const open = wave || dance || finish;
      line(ink,5,0,8,0,11);
      line(skin,3.7,0,8,0,11);
      if (open) {
        line(skin,1.5,-1,11,-2,13);
        line(skin,1.5,1,11,1,13.6);
        line(skin,1.45,1,10,2.7,10.8);
      }
      poly(ink,-3,0,0,-3,3,0,w,9,-w,9);
      poly(cloth[2],-2,0,0,-2,2,0,w-1,8,-w+1,8);
      poly(cloth[3],-1,0,0,0,1,7,-w+1,7);
      line(gold,1.4,1-w,7,w-1,7);
      box(glint,-1,5,1.5,2);
      c.restore();
      c.restore();
    }

    function torso() {
      poly(ink,-4,-18,4,-18,8,-14,8,-7,6,2,-7,2,-9,-13);
      poly(cloth[2],-3,-17,3,-17,7,-13,7,-8,5,1,-6,0,-8,-13);
      poly(liora?'#fff1d7':cloth[3],-4,-15,6,-15,6,-9,2,-1);
      poly(skin,-3,-21,4,-21,4,-14,1,-10,-3,-14);
      line(gold,1,-5,-15,1,-6,6,-14);
      box('#70402c',-7,-2,14,4);
      box(ink,-7,1,14,1);
      poly(gold,0,0,2,-3,5,0,2,3);
      box(glint,1,-1,2,2);
      if (liora) {
        poly(ink,-8,-1,-1,1,-2,9,-10,7);
        poly('#995027',-7,0,-2,1,-3,8,-9,6);
        line(gold,1,-7,2,-5,4,-3,3);
      }
      if (vey) {
        poly('#044355',-9,-16,-4,-21,2,-14,9,-18,6,-10,-4,-9);
        line('#76fff2',1,-8,-15,-4,-12,7,-14);
        box(glint,0,-13,3,3);
      }
    }
    function hair() {
      if (liora) {
        // A separate travelling wave down each lock; the tips follow the step.
        for (let i=0;i<8;i++) {
          const path = [];
          for (let j=0;j<=9;j++) {
            const t = j/9;
            const flow = (walking ? phase : time*3)-t*4-.16*i;
            const u = -6+i*1.8 + t*(trail*1.1-10+i*.65) + (1+t*1.6)*sin(t*14+i*.16) + sin(flow)*2.1*t;
            path.push(u, -34 + t*(36-3*cos(i*2)-(air?7:0)) + 1.2*t*cos(flow));
          }
          line(ink,5.5,...path);
          line(spectrum[i],4,...path);
          line(highlights[i],1.2,...path.slice(8,14));
        }
      } else if (!vey) {
        for (let i=0;i<5;i++) {
          const u = -8-2*cos(i*3)+trail*.3, v = -33+i*3.6+sin(i+time*4)*.55;
          oval(ink,u,v,5,5);
          oval('#242138',u,v,4,4);
          line('#49455e',1.1,u-3,v,u-2,v-2,u,v-3);
        }
        line(gold,1.1,-11,-29,-7,-26);
        box(glint,-11,-29,2,2);
      }
    }

    function head() {
      const front = pose === 'turn' || dance || finish;
      const turn = front ? 0 : 2;
      const blink = (time + (liora ? 1.54 : 0))%3.35 < .095 || (dance && sway > .6);
      const dark = liora ? '#923821' : vey ? '#3c1e29' : '#151423';
      const shine = liora ? '#ffa623' : vey ? '#974841' : '#46405d';
      pivot(0,-28, dance ? -.23*sway : jump ? -.18 : fall ? .21 : wave ? -.12 : .035*breath);
      oval(ink,0,-2,10.5,11);
      oval(dark,0,-2,10,10);
      poly(ink,-9,-5,6,-7,10,-2,10,5,turn+1,10,-6,7);
      poly(shade,-8,-5,6,-6,9,-2,9,5,turn+1,9,-6,6);
      poly(skin,-6,-4,6,-6,9,-1,9,4,turn+1,8,-4,6);
      oval(shade,-7,2,2,2.6);
      box(gold,-8,4,2,3);
      box(glint,-8,5,1,1);
      for (const side of [-1,1]) {
        const u = turn + side*4;
        line(dark,1,u-1.5,-2,u,-2.5,u+1.5,-2);
        if (blink) {
          line(ink,1.2,u-1.5,2,u,.8,u+1.5,2);
        } else {
          box('#fffcdf',u-2,0,4,3);
          box(ink,u-1+turn*.3,0,3,3.5);
          box(liora?'#00b8dc':'#8072d2',u-1+turn*.3,2,2.7,1.5);
          box(ink,u-2,-.6,4.5,1.3);
          box('#fff',u-.7+turn*.3,.3,1.2,1.2);
        }
      }
      line('#a14142',1,turn-1,5.2,turn+1,5.6,turn+2.6,wave||dance||finish?4.3:5.1);
      if (vey) {
        for (let i=0;i<5;i++) {
          const u = -12+i*2;
          line(ink,3,-5,-6,u,-10-i*1.6);
          line(i%2?glint:gold,1,-5,-6,u,-10-i*1.6);
        }
        poly(ink,-11,-4,-6,-12,7,-10,13,-4);
        poly('#146478',-10,-5,-5,-11,6,-9,10,-5);
        line(gold,1.5,-10,-4,12,-4);
        line(ink,2,-8,1,10,1);
        for (let i of [-2,7]) {
          oval(ink,i,1,4.5,4.5);
          oval(gold,i,1,3.8,3.8);
          oval('#135574',i,1,3,3);
          line('#6df9ff',1.6,i-1.5,2,i+1,-1);
        }
      } else if (liora) {
        for (let i=0;i<8;i++) {
          const side = i<4 ? -1 : 1;
          const k = i<4 ? i : 7-i;
          const u = 1+side*(10-k*.8);
          const color = spectrum[7-i];
          line(color,3.2,1+side*1.2,-10.4+k*1.5,u*.65,-9.6+k*1.5,u,-4+k,side*9,3);
          line(highlights[7-i],1.2,u*.65,-10+k*1.5,u*.85,-8+k*1.5);
        }
        line('#fb4327',4,-8,-3,-10,5,-7,12,-8,18,-5,24+breath);
        line('#ffbd32',1.6,-7,-3,-9,5,-6,12,-7,17);
        line('#215ce2',2.7,9,-2,10,5,8,10,9,15);
      } else {
        poly(dark,-10,-1,-8,-9,1,-12,8,-9,10,-3,10,1,4,-6,-1,-3,-5,-3,-7,3);
        line(shine,2,-8,-3,-6,-7,-1,-10,3,-10);
        line('#70637e',1,-7,-5,-4,-8);
        line('#37354e',2,-5,-3,1,-7,4,-7);
        line(dark,1.9,-6,-2,-7,1,-5,5,-6,9+breath);
        line(dark,1.4,8,-4,10,2,9,6);
      }
      c.restore();
    }

    c.save();
    c.lineCap='round';
    c.lineJoin='round';
    c.translate(x,y);
    c.scale(face,1);
    leg(-1);
    leg(1);
    pivot(shift,waist,tilt);
    hair();
    arm(1);
    c.restore();
    pivot(shift,waist,0);
    skirt();
    c.restore();
    pivot(shift,waist,tilt);
    torso();
    arm(-1);
    head();
    c.restore();
    c.restore();
  }

  return Object.freeze({draw});
})();
