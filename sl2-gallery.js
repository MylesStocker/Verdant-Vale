'use strict';

// Mercury Lake • the distant scenery is reflected immediately. The optical
// game's four-second character history belongs to the scene controller.
const sl2Gallery = (() => {
  const W = 512, H = 480, shore = 275;
  let view, landscape;
  const {floor, abs, round, sin, max} = Math;
  const stations = {
    bridge:{shift:-19, sun:245, height:84, zenith:'#234478', sky:'#2987b8'},
    relay:{shift:20, sun:216, height:74, zenith:'#293e91', sky:'#36868f'},
    crossing:{shift:-10, sun:184, height:85, zenith:'#58529a', sky:'#aa81c0'},
    quartet:{shift:13, sun:266, height:72, zenith:'#643c95', sky:'#e88399'},
    overlook:{shift:0, sun:300, height:91, zenith:'#255492', sky:'#409ccb'},
  };
  const rect = (c, color, x,y,w,h) => {
    c.fillStyle = color;
    c.fillRect(round(x),round(y),round(w),round(h));
  };

  function wash(c, top, bottom, colors) {
    const grad = c.createLinearGradient(0,top,0,bottom);
    colors.forEach((color,i) => grad.addColorStop(i/(colors.length-1),color));
    rect(c,grad,0,top,W,bottom-top);
  }

  function thread(c, color, x1,y1,x2,y2,width=1) {
    const n = max(1,abs(x2-x1),abs(y2-y1));
    for (let i=0; i<=n; i++) rect(c,color,x1+(x2-x1)*i/n,y1+(y2-y1)*i/n,width,width);
  }

  function bead(c,x,y,r,col) {
    for (let i=-r; i<=r; i++) {
      const s = floor(Math.sqrt(r*r-i*i));
      rect(c,col,x-s,y+i,s*2+1,1);
    }
  }

  function sky(c,{sun,height,zenith,sky}) {
    wash(c,0,shore,[zenith,sky,'#92d9de','#fff2b7','#ffa788','#d97689']);
    const glow = c.createRadialGradient(sun,height,8,sun,height,106);
    glow.addColorStop(0,'#fff5a7'); glow.addColorStop(1,'#fff7ad00');
    rect(c,glow,0,0,W,200);
    bead(c,sun,height,21,'#ffeb9e');
    bead(c,sun,height,19,'#fffde3');
    for (let i=0;i<16;i++) {
      const x = (i*169+sun*3)%620-80, y = 28+(i*61)%79;
      const size = 8+(i*23)%54;
      rect(c,'#ffeac977',x,y,size,2);
      rect(c,'#ffffed73',x+size*.22,y-2,size*.54,3);
      rect(c,'#fff6cf8a',x-7,y+3,size+29,1);
      if (i%3===1) {
        rect(c,'#fffcde62',x+14,y-5,size*.32,4);
        rect(c,'#ffe6c856',x+33,y+6,size*.45,1);
      }
    }
    rect(c,'#ffe6a9aa',sun-32,height+6,66,1);
    rect(c,'#fff8c1c9',sun-25,height+10,42,1);
  }

  // Hand-cut profiles with ledges, seams and split vertical faces. The coarse
  // strata line up across a formation even where its cap shears off.
  function formation(c,points,base,palette,seed) {
    const [edge,sun,mid,shadow,deep] = palette;
    for (let j=1;j<points.length;j++) {
      const [x1,y1] = points[j-1], [x2,y2] = points[j];
      for (let x=x1;x<x2;x++) {
        const fault = floor(x/7) + floor(x/17) + seed;
        const y = round(y1+(y2-y1)*(x-x1)/(x2-x1))+fault%3;
        const shade = (fault*29)%13;
        const wall = shade<=2 ? deep : shade<6 ? shadow : shade<10 ? mid : sun;
        rect(c,wall,x,y,1,base-y);
        rect(c,edge,x,y,1,1+shade%3);
        if ((x+seed)%11===0) rect(c,shadow,x,y+2,1,8+shade);
        const tilt = floor(x*.047+3*sin(x*.022));
        for (let band=y+7+((400+tilt-y)%22); band<base; band+=22) {
          rect(c,shadow,x,band,1,2);
          rect(c,shade<6 ? mid : sun,x,band+2,1,3);
          if (shade>=8) rect(c,edge,x,band+2,1,1);
          rect(c,deep,x,band+6,1,1);
          if ((fault+band)%4<2) rect(c,mid,x,band+13,1,3);
        }
      }
    }
  }

  function span(c,from,to,y,sag) {
    const cable = '#713f62';
    for (let x=from;x<=to;x++) {
      const f=(x-from)/(to-from), b=y+round(4*sag*f*(1-f));
      rect(c,cable,x,b-10,1,1);
      if ((x-from)%8===0) rect(c,cable,x,b-10,1,11);
      rect(c,'#ffbc7f',x,b,1,1);
      rect(c,cable,x,b+1,1,3);
      if (x%4===0) rect(c,'#4d385a',x,b+2,1,3);
    }
    for (const x of [from,to]) {
      rect(c,'#613851',x-2,y-20,5,26);
      rect(c,'#ffb975',x-1,y-19,1,21);
      rect(c,cable,x-4,y-20,9,2);
      bead(c,x,y-23,2,'#ffcd73');
    }
  }

  // Open upper arcade with its abandoned, cross-braced predecessor below.
  function arcade(c,x,y,count,closed) {
    const w = count*14;
    const trim = closed ? '#ab6561' : '#ffcd77';
    for(let i=0;i<count;i++) {
      const a=x+14*i;
      rect(c,'#4e344f',a,y,14,23);
      rect(c,closed ? '#352d4a' : '#fdad6c',a+3,y+3,10,16);
      rect(c,closed ? '#6d4153' : '#824764',a+4,y+4,9,15);
      if (closed) {
        for(let k=0;k<4;k++) rect(c,'#402c4a',a+3,y+6+k*4,10,1);
        thread(c,trim,a+3,y+4,a+12,y+18);
        thread(c,trim,a+12,y+4,a+3,y+18);
      } else {
        rect(c,'#392849',a+5,y+6,8,12);
        rect(c,'#ffb064',a+7,y+10,2,4);
        rect(c,trim,a+1,y+1,1,17);
      }
      thread(c,'#67374a',a+9,y+22,a,y+30,2);
    }
    rect(c,'#502948',x-4,y-4,w+8,5);
    rect(c,trim,x-3,y-4,w+6,1);
    rect(c,trim,x,y+20,w,1);
    if (!closed) {
      for (let i=0;i<5;i++) rect(c,i===0?'#ffbd6a':'#277986',x+7-i*2,y-9+i,w-14+i*4,1);
      rect(c,'#ffdc87',x+w/2,y-20,1,11);
      bead(c,x+w/2,y-21,2,'#ffec96');
    }
  }

  function paintCliffs(c,station) {
    const {shift} = station;
    sky(c,station);
    const distant=['#ffe2a2','#fbd49e','#f3ba95','#e9ab95','#d19499'];
    const haze=['#ffbc89','#df8890','#d47b89','#a76787','#9b6387'];
    const red=['#ffaa68','#e27247','#c05143','#963e4c','#673451'];
    const near=['#f18a4e','#c04a34','#99363a','#6a2844','#432442'];
    formation(c,[[0,92],[54,71],[101,114],[128,105],[145,116],[160,106],[169,79],[198,77],
      [204,94],[215,95],[226,112],[251,124],[257,111],[271,110],[276,118],[324,128],
      [355,96],[362,92],[365,71],[374,71],[380,91],[403,98],[426,115],[512,61]],206,distant,2);
    wash(c,80,206,['#ffe2a000','#ffe2b7a4','#f6bbc2']);
    formation(c,[[0,63],[127,101],[136,119],[157,119],[164,144],[209,151],[232,135],
      [244,133],[248,112],[258,110],[261,133],[269,135],[274,145],[320,162],[350,139],
      [378,138],[391,98],[413,97],[427,114],[512,108]],232,haze,7);
    wash(c,112,232,['#e799a400','#ec9db1cc','#ffcead']);
    if (station===stations.relay || station===stations.crossing) {
      formation(c,[[170,201],[201,148],[210,98],[225,94],[234,149],[256,169]],221,haze,5);
      span(c,120+shift,219,117,20);
      span(c,218,400+shift,103,23);
      arcade(c,202,87,2,false);
    } else span(c,124+shift,397+shift,128,28);
    // The skyline changes as the route winds round the lip of the basin.
    formation(c,[[0,46],[46,45],[52,64],[69,69],[74,94],[96,99],[99,112],
      [129+shift,114],[138+shift,146],[146+shift,148],[157+shift,187],[194+shift,205],
      [199+shift,228],[217+shift,245]],shore,red,3);
    formation(c,[[305+shift,248],[312+shift,222],[345+shift,198],[354+shift,177],
      [372+shift,173],[382+shift,113],[408+shift,112],[411+shift,88],[429+shift,85],
      [436+shift,75],[453+shift,74],[462+shift,43],[512,41]],shore,red,6);
    arcade(c,100+shift,103,2,false);
    arcade(c,391+shift,95,4,false);
    span(c,48,106+shift,94,11);
    span(c,436+shift,510,78,9);
    formation(c,[[0,53],[16,55],[18,79],[34,80],[44,137],[69,136],[82,173],[94,175],
      [98,196],[125,205],[133,226],[161,239],[163,253]],shore,near,2);
    formation(c,[[387,248],[391,219],[428,199],[439,161],[464,160],[474,117],
      [484,117],[493,72],[512,68]],shore,near,8);
    if (station===stations.overlook) arcade(c,413,142,5,true);
    wash(c,130,shore,['#ec9fbc00','#ffbfac66','#ffc293ee']);
    // Iron mirage: bands of azurite, rose, violet and gold.
    wash(c,166,shore,['#be9cfc00','#a198e9aa','#f09acca3','#ffbd7ec2','#fff2bc']);
    for(let i=0;i<84;i++){
      const x = (i*83)%630-120, y=183+(i*29)%88;
      rect(c,i%2?'#ffeecb4d':'#77cfe944',x,y,12+i*37%110,i%4===0?2:1);
    }
    rect(c,'#fffee0',0,shore-2,W,2);
  }

  function lake(c,t,sun) {
    const silver = ['#fffae8','#e2edff','#afc1dc','#dce5f0','#8e9fc4','#495687'];
    wash(c,shore,H,silver);
    if (landscape) {
      c.globalAlpha=.29;
      for(let y=0;y<H-shore;y+=2) {
        const ripple = round(sin(y*1.37+t*1.8)*(1+y*.022)+sin(y*.22-t));
        c.drawImage(landscape,3,shore-y-2,W-6,2,ripple-6,shore+y,W+12,2);
      }
      c.globalAlpha=1;
    }
    for(let i=0;i<260;i++){
      const x=(i*233)%570-52, y=shore+2+(i*97)%203;
      rect(c,['#f8faff75','#627ab643','#fff5e47f'][i%3],x+sin(t+i)*3,y,3+i*11%39,1);
    }
    for(let i=0;i<73;i++) {
      const d=(i*71)%202;
      const x=sun+sin(i*33+t*.9)*(9+d*.3);
      const w=round(15+9*sin(i+t*1.3));
      rect(c,'#fffdff75',x-w,d+shore,2*w,1+(i%3));
      rect(c,'#fffbd6',x-w*.5,d+shore,w,1);
    }
    for(let i=0;i<35;i++) {
      const r=round(3*sin(i*2+t*2.3))-1;
      if (r<1) continue;
      const x=(i*157)%W, y=shore+7+(i*59)%175;
      rect(c,'#fff',x-r*2,y,4*r+1,1);
      rect(c,'#fff',x,y-r,1,2*r+1);
    }
  }

  function pennant(c,x,y,color,t) {
    for (let i=0;i<18;i++) {
      const offset = sin(t*4-i/4)*i/8;
      rect(c,color,x+i,y+offset,1,8-floor(i/2.25));
      rect(c,'#ffcf69',x+i,y+offset,1,1);
    }
  }

  function draw(c,time,stage) {
    c.save();
    c.imageSmoothingEnabled=false;
    const station = stage==='prize' ? stations.quartet : stations[stage] || stations.overlook;
    // Keep a single paint layer for the current viewpoint. No external images,
    // preload, or state changes when the debug route is not in use.
    if (view!==station && typeof document.createElement==='function') {
      landscape = document.createElement('canvas');
      landscape.width=W; landscape.height=shore;
      paintCliffs(landscape.getContext('2d'),station);
      view=station;
    }
    if (landscape) c.drawImage(landscape,0,0);
    else wash(c,0,shore,['#3895b5','#f6b49b']);
    pennant(c,115+station.shift,85,'#d74557',time);
    pennant(c,420+station.shift,77,'#128e9a',time+.4);
    lake(c,time,station.sun);
    c.restore();
  }

  function platform(c,x,y,width,bridge,time) {
    if (width<=0) return;
    c.save();
    c.beginPath();
    c.rect(x,y,width,18);
    c.clip();
    const rim=bridge?'#147182':'#37213e', inlay=bridge?'#0eaab7':'#286270';
    rect(c,rim,x,y,width,16);
    rect(c,bridge?'#adffff':'#ffb454',x,y+1,width,4);
    rect(c,bridge?'#ecfffd':'#fff2b9',x,y+1,width,2);
    rect(c,inlay,x,y+7,width,6);
    rect(c,bridge?'#70ebf4':'#c57245',x,y+14,width,1);
    for(let a=x;a<x+width;a+=24) {
      rect(c,rim,a,y+1,1,4);
      rect(c,rim,a,y+7,4,11);
      rect(c,bridge?'#cbffff':'#ffbc66',a+1,y+8,2,2);
      rect(c,'#09193a66',a+5,y+7,18,2);
      for(let k=-3;k<=3;k++) {
        const d = 4-abs(k);
        rect(c,bridge?'#78fcff':'#da904f',a+13-d,y+10+k,d*2,1);
      }
      rect(c,bridge?'#fff':'#7f3b49',a+11,y+9,4,2);
    }
    rect(c,rim,x+width-3,y,3,18);
    if (bridge) rect(c,'#d5ffffaa',x+(time*80)%(width+12)-12,y+1,12,14);
    c.restore();
  }

  function net(c,x,y,width) {
    if (width<=0) return;
    c.save();
    for(let i=0;i<width;i++) {
      const f=i/width, h=y+round(24*f*(1-f));
      rect(c,'#774351',x+i,h,1,2);
      rect(c,'#fac477',x+i,h,1,1);
      rect(c,'#774351',x+i,h+6,1,1);
      rect(c,'#975854',x+i,h+abs(i%10-5)+1,1,1);
      rect(c,'#975854',x+i,h+6-abs(i%10-5),1,1);
    }
    c.restore();
  }
  // Two continuous cliff profiles drift at different speeds. Only the
  // 512-pixel window is mirrored. Both caches are private to this painter.
  let ridge, bluffs;
  function cliffs(near){
    const layer=document.createElement('canvas');
    layer.width=1900;layer.height=shore;
    const p=layer.getContext('2d');
    const heights=near?[65,201,122,228,86,164,58,224,148,79,224,53,197,134]:
      [96,127,65,142,107,128,92,147,81,113,68,120,100,88];
    const points=[];
    for(const [i,h] of heights.entries()){
      const x=i*148;
      points.push([x,h+22],[x+14,h+17],[x+20,h],[x+53,h-3],[x+59,h+18],
        [x+70,h+18],[x+73,h+42],[x+91,h+53],[x+107,near?234:h+68],[x+144,h+26]);
    }
    formation(p,points,shore,near?['#ffb26a','#df6943','#b44541','#823649','#53274b']:
      ['#ffe4aa','#f5b187','#dd8792','#b96f8c','#975c86'],near?6:2);
    if(near){
      for(let i=0;i<12;i++){
        const x=i*148+33,y=heights[i]-9;
        if(heights[i]<170)arcade(p,x-12,y,2,false);
        if(heights[i+1]>175&&heights[i]<170){
          span(p,x,x+296,y,31);
          arcade(p,x+4,y+46,3,true);
        }
      }
    }
    return layer;
  }
  function promenade(c,time,camera){
    if(typeof document.createElement!=='function')return draw(c,time,'bridge');
    if(!ridge){ridge=cliffs(false);bluffs=cliffs(true);}
    if(view!=='walk'){
      landscape=document.createElement('canvas');landscape.width=W;landscape.height=shore;view='walk';
    }
    const p=landscape.getContext('2d'),sun=round(342-camera*.048);
    const late=camera/3750;
    sky(p,{sun,height:81+round(13*late),zenith:'#243b80',sky:'#3c9bcc'});
    p.drawImage(ridge,-round(camera*.11),0);
    wash(p,88,shore,['#ffc09900','#ffbad6b0','#ffe4b4']);
    p.drawImage(bluffs,-round(camera*.34),0);
    wash(p,103,shore,['#ee89a300','#ef8ca049','#b3a0eeaf','#ffbf94','#fff6c1']);
    rect(p,'rgba(177,55,142,'+late*.24+')',0,0,W,shore);
    for(let i=0;i<29;i++){
      const x=(i*73+1200-round(camera*.2))%630-65;
      rect(p,'#fff1db70',x,176+(i*23)%87,21+i%7*9,1);
    }
    c.save();c.imageSmoothingEnabled=false;
    c.drawImage(landscape,0,0);lake(c,time,sun);c.restore();
  }

  // A garden at each landing, planted in old glazed measuring pots.
  function gardens(c,time,camera){
    for(const [i,x] of [36,564,871,1141,1270,1797,1900,2325,2570,2670,2980,3230,3350,3695,3780,4233].entries()){
      if(x<camera-120 || x>camera+620)continue;
      const dark='#3b2442',brass='#fdb565';
      if([0,1,4,5,8,11,14].includes(i)){
        const top=i%2?72:66;
        rect(c,dark,x-6,top,12,238-top);
        rect(c,'#954356',x-4,top,8,230-top);
        rect(c,'#de7750',x-3,top,3,227-top);
        for(const h of [top,top+9,187,212]){
          rect(c,dark,x-10,h,20,7);rect(c,brass,x-9,h+1,18,2);
        }
        for(const d of [-1,1]){
          thread(c,dark,x,top+39,x+d*39,top,4);
          thread(c,brass,x,top+36,x+d*36,top,2);
        }
        rect(c,dark,x-45,top-4,90,9);rect(c,brass,x-43,top-3,86,2);
        for(let k=-4;k<=4;k++){
          const n=x+k*10,r=7+(i+k*7+35)%11;
          bead(c,n,top-6,r,'#234352');bead(c,n,top-10,r-2,'#308677');
          bead(c,n-3,top-15,4,'#9ccb72');
          const h=top+6+((i+k+6)*11)%25;
          thread(c,'#315b54',n,top,n,h,2);
          for(let j=0;j<4;j++)bead(c,n+sin(j*4+time)*2,h-j*4,3,j%2?'#ffd1bc':'#ec627d');
        }
        pennant(c,x+5,top+22,i%2?'#128e9a':'#d74557',time);
      }
      const petals=['#ff754d','#ffcf54','#c49aff','#fff1ce'][i%4];
      for(let k=-3;k<=3;k++){
        const u=x+4*k, y=205+(k*k*5+i*3)%14;
        thread(c,'#324358',x,227,u,y,3);
        bead(c,u,y+2,6,'#226064');bead(c,u-2,y,4,'#61ad72');
        bead(c,u+1,y-4,3,petals);bead(c,u,y-5,1,'#fff1ad');
      }
      rect(c,dark,x-13,220,26,18);rect(c,'#27788a',x-11,222,22,13);
      rect(c,dark,x-17,218,34,5);rect(c,brass,x-16,219,32,2);
      bead(c,x,229,4,brass);bead(c,x,229,2,'#b1434f');
    }
  }
  return Object.freeze({draw,platform,net,promenade,gardens});
})();
