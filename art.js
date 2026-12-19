// Original Canvas art. Static scenery and frequently used sprites are baked once at 2×.
const Art = (() => {
  const TAU = 2 * Math.PI, CJK = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  const ink = ['#e6f8ff','#ffe761','#ff752f','#76eaff','#ff4ea5','#c07aff','#66ff94','#689bff','#ff91dc'];
  const palettes = {
    cyan: ['#24eafa','#acffff','#097ba3','#074460','#0f3656'],
    blue: ['#4795ff','#b4daff','#295cd4','#172a80','#152763'],
    violet:['#a66aff','#efbfff','#7030cc','#421585','#33166b'],
    rose: ['#ff489f','#ffb5e6','#c22176','#811047','#62133f'],
    orange:['#ff9940','#ffe39b','#db5515','#882a13','#64211a'],
    boss: ['#ff3f6f','#ffd2cb','#d42355','#660d38','#3b102e']
  };
  function sprite(w,h,fn){
    const c=document.createElement('canvas');c.width=w*2;c.height=h*2;
    const g=c.getContext('2d');g.scale(2,2);g.lineJoin=g.lineCap='round';fn(g,w,h);return c;
  }
  function draw(g,s,x,y,size=1){
    const w=s.width*.5*size,h=s.height*.5*size;
    g.drawImage(s,x-w*.5,y-h*.5,w,h);
  }
  function gradient(f,colors){colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));return f}
  function lin(g,x,y,X,Y,...colors){return gradient(g.createLinearGradient(x,y,X,Y),colors)}
  function rad(g,x,y,r,...colors){return gradient(g.createRadialGradient(x,y,0,x,y,r),colors)}
  function paint(g,color,stroke,width=1){
    if(color){g.fillStyle=color;g.fill()}
    if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
  }
  function orb(g,x,y,r,color,stroke,width){g.beginPath();g.arc(x,y,r,0,TAU);paint(g,color,stroke,width)}
  function glow(g,x,y,r,c,a=1){
    g.save();g.globalAlpha*=a;orb(g,x,y,r,rad(g,x,y,r,c,c+'61',c+'00'));g.restore();
  }
  function rect(g,x,y,w,h,r,color,stroke,width){
    g.beginPath();g.roundRect(x,y,w,h,r);paint(g,color,stroke,width);
  }
  function path(g,d,c,s,w=1){
    const p=new Path2D(d);
    if(c){g.fillStyle=c;g.fill(p)}
    if(s){g.lineWidth=w;g.strokeStyle=s;g.stroke(p)}
  }
  function ray(g,x,y,r,c,thin=.26){
    g.beginPath();
    for(let i=0;i<8;i++){
      const d=i%2?r*thin:r,a=i*TAU/8;
      g.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);
    }
    g.closePath();paint(g,c)
  }
  function digits(g,str,x,y,px,color='#fff',outline='#080f2f66',width=2){
    g.font=px+'px Digits,Arial,sans-serif';g.textAlign='center';g.textBaseline='alphabetic';
    y+=px*.35;
    if(outline){g.lineWidth=width;g.strokeStyle=outline;g.strokeText(str,x,y)}
    g.fillStyle=color;g.fillText(str,x,y);
  }
  // Separate scenery seed keeps gameplay and its replays independent of decoration.
  function sky(canvas){
    const g=canvas.getContext('2d');g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,390,592);
    g.lineJoin=g.lineCap='round';
    let seed=7193023;
    function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
    const border='M24 4H366L380 18V575L366 589H24L10 575V18Z';
    g.save();g.clip(new Path2D(border));
    g.fillStyle=lin(g,0,0,0,590,'#080f2a','#060922','#090d2b','#101139','#1b1648','#070b24');
    g.fillRect(0,0,390,592);
    glow(g,287,277,214,'#3243a2',.19);glow(g,10,336,165,'#4726bc',.32);
    glow(g,357,510,184,'#6228d3',.36);glow(g,140,576,170,'#137be6',.34);
    // An angled dust lane and tiny distant stars.
    g.globalCompositeOperation='lighter';
    for(let i=0;i<220;i++){
      const x=random()*392,y=457-x*.49+(random()+random()-1)*100;
      glow(g,x,y,9+random()*58,random()<.55?'#4736bd':'#2359a4',random()*.057);
    }
    g.globalCompositeOperation='source-over';
    for(let i=0;i<880;i++){
      const x=random()*389,y=random()*543,r=random()**3*1+.22;
      g.globalAlpha=.18+random()*.65;
      const c=['#97bcff','#cdaaff','#ffffff','#7a88fb'][i%4];
      if(i%28===0){glow(g,x,y,7,c,.33);ray(g,x,y,r*3.3+.65,c,.15)}
      else orb(g,x,y,r*.8,c);
    }
    g.globalAlpha=1;
    for(const [x,y,l] of [[240,281,68],[278,392,92],[40,457,36],[171,236,44],[323,298,24]]){
      path(g,'M'+x+' '+y+'l'+l+' '+(-l*.55),null,lin(g,x,y,x+l,y-l*.55,'#b4b3ffbb','#6c74ff66','#675bfe00'),1);
      glow(g,x,y,4,'#74aeff',.6);
    }
    // Ringed planet with a backlit atmosphere, bands painted inside the limb.
    g.save();g.translate(82,336);g.rotate(-.37);
    glow(g,-7,-4,80,'#8550fe',.42);
    function rings(front){
      const colors=['#96aaff38','#996aff67','#b195fbd1','#8558ecb2','#c3b8ffa6','#bc85ff5a'];
      [48,54,58,61,67,75].forEach((r,i)=>{
        g.beginPath();g.ellipse(0,0,r,r*.185,0,front?0:Math.PI,front?Math.PI:TAU);
        paint(g,null,colors[i],[1,3,1.6,3,1,.6][i])
      });
    }
    g.globalAlpha=.78;rings(false);
    orb(g,0,0,36,rad(g,9,14,53,'#090d29','#141349','#282379','#7951d3','#e5b2ff'));
    g.save();g.beginPath();g.arc(0,0,36,0,TAU);g.clip();
    for(let i=0;i<19;i++){
      const k=random()*70-35;
      path(g,'M-40 '+k+'q42 12 85 2',null,'#baa5ff10',random()*5+.5)
    }
    glow(g,-24,-30,27,'#ac6fff',.55);g.restore();
    g.beginPath();g.arc(0,0,35.7,Math.PI*.78,Math.PI*1.75);
    paint(g,null,lin(g,-33,17,4,-34,'#685aff55','#b885ff96','#e1c4ff'),1);
    rings(true);g.restore();
    glow(g,46,310,11,'#a674ff',.66);ray(g,46,310,4,'#e6cfff',.18);
    orb(g,311,346,8,rad(g,315,350,14,'#090d2b','#1c2361','#4061b8','#6ba1ec'));
    // Distant layered mountains and floating, faceted rock silhouettes.
    glow(g,189,565,162,'#976bff',.4);
    for(let k=0;k<3;k++){
      const floor=515+k*14;let x=-2;
      const pts=[];
      while(x<415){
        pts.push([x,floor-(Math.abs(x-195)*.31+random()*41)*(1-k*.06)]);
        x+=13+random()*25;
      }
      const ridge='M'+pts.map(p=>p.join(' ')).join('L');
      path(g,ridge+'V580H-5Z',lin(g,0,425,0,540,['#412686','#251766','#0a102e'][k],['#24276c','#171642','#090d27'][k]));
      path(g,ridge,null,['#8961f985','#776aff80','#516eff94'][k],1);
      for(let j=0;j<pts.length-1;j++){
        const [x,y]=pts[j],[X,Y]=pts[j+1];
        if((x<195)===(y<Y))path(g,'M'+x+' '+y+'L'+X+' '+Y+'L'+(X+20)+' '+(Y+42)+'Z',k===2?'#24388177':'#8a66ff29');
      }
    }
    for(const [x,y,r] of [[31,403,6],[54,419,3],[333,384,11],[352,364,4],[298,414,5]]){
      g.save();g.translate(x,y);g.scale(r/10,r/10);g.rotate(x);
      path(g,'M-8 -4 -1 -10 8 -6 10 4 1 10 -9 5Z','#171346','#54419e',1);
      path(g,'M-8 -4 -1 -10 8 -6 -2 -2Z','#534292');
      path(g,'M-2 -2 8 -6 10 4 1 10Z','#31246a');g.restore()
    }
    g.fillStyle=lin(g,0,511,0,590,'#0a1232','#0c1335','#090c25');g.fillRect(0,511,390,80);
    glow(g,195,576,130,'#2c54ec',.16);
    for(let i=-12;i<=12;i++)path(g,'M'+(195+i*19)+' 511L'+(195+i*40)+' 592',null,'#5d75e927',.8);
    for(const y of [517,526,538,554,575])path(g,'M5 '+y+'H385',null,'#5d75e927',.8);
    g.fillStyle=lin(g,0,495,0,528,'#ff337000','#ff337033','#ff337000');g.fillRect(9,495,373,33);
    g.setLineDash([8,6]);path(g,'M23 511H367',null,'#ff618dbf',1.6);g.setLineDash([]);
    for(let i=0;i<2;i++){
      g.save();if(i){g.translate(390,0);g.scale(-1,1)}
      path(g,'M10 503 22 511 10 519Z','#ff4883');
      path(g,'M12 507 17 511 12 515Z','#ffe3ee');g.restore()
    }
    g.restore();
    path(g,border,null,lin(g,0,0,0,592,'#4d62a0','#303b77','#38427e','#7065ba'),1.7);
    for(let i=0;i<2;i++){
      g.save();if(i){g.translate(390,0);g.scale(-1,1)}
      g.shadowBlur=15;g.shadowColor='#2197ff';
      path(g,'M10 53V18L24 4H82',null,lin(g,10,40,75,0,'#4882ff','#52eeff','#4872ed44'),2.5);
      path(g,'M10 280V335',null,lin(g,0,280,0,335,'#3559ab','#6bd9ff','#3559ab'),2.4);
      path(g,'M10 545V575L24 589H88',null,lin(g,10,560,78,590,'#735aff','#b391ff','#695aff33'),2.5);
      g.shadowBlur=0;
      path(g,'M11 503V519',null,'#ff4488',3);
      g.restore()
    }
  }

  function tile(theme,type){
    const boss=type==='boss',s=boss?95:45;
    return sprite(s+32,s+32,(g,w)=>{
      g.translate(w/2,w/2);
      const [neon,hi,shade,deep,base]=palettes[theme],u=s/2;
      g.shadowColor=neon+'91';g.shadowBlur=18;
      rect(g,-u,-u,s,s,8,base,neon,1.5);g.shadowBlur=0;
      rect(g,-u,-u,s,s,8,lin(g,0,-u,0,u,shade,deep,base,deep),lin(g,0,-u,0,u,hi,neon,neon),2.1);
      g.save();g.beginPath();g.roundRect(-u+1,-u+1,s-2,s-2,7);g.clip();
      g.shadowColor=neon;g.shadowBlur=13;
      rect(g,-u-1,-u-1,s+2,s+2,9,null,neon,3);
      g.shadowBlur=0;
      path(g,'M-'+u+' -'+u+'H'+u+'V-'+(u*.69)+'L-'+u+' '+(u*.21)+'Z','#ffffff0e');
      path(g,'M-'+u+' '+u+'H'+u+'V'+(u*.28)+'Z',neon+'14');
      g.restore();
      rect(g,-u+3,-u+3,s-6,s-6,5,null,hi+'38',.8);
      path(g,'M'+(-u+5)+' '+(-u+1)+'h'+(s*.41),null,hi,1.2);
      path(g,'M'+(u-7)+' '+(u-.25)+'h-5',null,hi,.9);
      if(type==='shield'){
        path(g,'M0 -18Q9 -14 16 -14L15 4Q13 12 0 19Q-13 12 -15 4L-16 -14Q-9 -14 0 -18Z',lin(g,-16,0,16,0,'#82c9ff5a','#1841a4','#6091f769'),'#b6dfffad',1.6);
        path(g,'M0 -15 12 -11 11 3 0 15Z','#accbff22')
      }
      if(type==='bomb'){
        g.rotate(-.22);
        path(g,'M4 -9 Q7 -20 13 -14',null,'#ffdf73',2.7);
        rect(g,0,-13,8,7,1,'#501429','#ffd46e',1.5);
        orb(g,-2,2,12.5,rad(g,-6,-4,18,'#9a3545','#541332','#2b1334'),'#fff2bd',1.65);
        path(g,'M-11 0 Q-10 -5 -6 -6',null,'#ffa253',2);
        path(g,'M1 -7 -7 4 -2 4 -4 11 5 0 0 0Z','#ffc338','#ffe398',.7);
        glow(g,13,-13,9,'#ffad1f');ray(g,13,-13,6,'#fff5a9');g.rotate(.22)
      }
      if(boss){
        glow(g,0,-13,40,'#fc224b',.6);
        path(g,'M-34 -35 -21 -27Q0 -40 21 -27L34 -35 29 -14 30 -3 15 3 12 9H-12L-15 3 -30 -3 -29 -14Z',lin(g,0,-31,0,10,'#fb7796','#f7205d','#900d46'),'#ffa2a3',2.3);
        path(g,'M-23 -19 -4 -13 -6 -7 -16 -7ZM23 -19 4 -13 6 -7 16 -7Z','#23072b');
        path(g,'M-17 -15 -7 -12 -8 -10 -14 -10ZM17 -15 7 -12 8 -10 14 -10Z','#ffdf57');
        path(g,'M-5 5V1M5 5V1',null,'#57082b',3);
        path(g,'M-12 -41 -5 -36 0 -43 5 -36 12 -41 9 -32H-9Z','#ffdf65','#fff3ab',1.4);
        rect(g,-37,33,74,5,3,'#26091e')
      }
    })
  }
  function pickup(kind){
    return sprite(64,64,g=>{
      g.translate(32,32);
      if(kind==='plus'){
        glow(g,0,0,31,'#10ff84',.46);glow(g,0,0,20,'#0bffa2',.48);
        orb(g,0,0,16,null,'#73ffcf6b',1);
        orb(g,0,0,12.6,rad(g,0,4,17,'#029d66','#0ae36c','#c5ffab'),'#86ffc3',1.4);
        path(g,'M0 -6V6M-6 0H6',null,'#fff',3.9);
        ray(g,13,-12,4.3,'#c6ffcf')
      }else{
        glow(g,0,1,31,'#f68f13',.62);
        g.rotate(-.09);
        path(g,'M-16 1V-7Q-16 -14 -10 -14H10Q16 -14 16 -7V1Z',lin(g,0,-14,0,1,'#ffe47f','#ffac0f','#df4e09'),'#fff0a4',1.5);
        rect(g,-16,0,32,13,3,lin(g,0,0,0,13,'#b4320e','#fa8206','#feac0f'),'#ffe67a',1.6);
        path(g,'M-10 -13V12M10 -13V12',null,'#ffe568',3);
        path(g,'M-16 -1H16',null,'#822303',3);
        rect(g,-5,-4,10,10,2,'#ffea76','#fff6af',1.2);orb(g,0,0,1.7,'#924702');
        path(g,'M0 0V3',null,'#924702',1.6);
        ray(g,15,-13,6,'#fffcd7');ray(g,-16,8,3,'#fffbd6');
      }
    })
  }
  function pilot(){
    return sprite(94,64,g=>{
      g.translate(47,29);
      const metal=lin(g,0,-18,0,22,'#e3efff','#fff','#b5c8ff','#575bad');
      const rim='#423e9b';
      glow(g,0,3,33,'#237dff',.66);
      g.save();g.scale(1,.17);orb(g,0,131,36,rad(g,0,131,36,'#5cbeffaa','#2278f288','#3355ff00'));g.restore();
      // Paired wing tips and anti-gravity engines.
      for(let i=0;i<2;i++){
        g.save();if(i)g.scale(-1,1);
        glow(g,-17,16,14,'#00ddff',.83);
        path(g,'M-22 13H-12L-17 27Z',lin(g,0,14,0,27,'#e7ffff','#10dfff','#18afff00'));
        path(g,'M-19 -4Q-32 -4 -34 10L-28 14 -12 9Z',metal,rim,1.6);
        path(g,'M-27 1 -32 10 -28 12 -23 2Z','#6542e8');
        rect(g,-23,9,12,7,2,'#333a96','#91aaff',1.4);
        path(g,'M-20 16H-14',null,'#86faff',2);g.restore();
      }
      path(g,'M-23 -5 -21 -20Q-20 -24 -17 -22L-8 -15Q0 -17 8 -15L17 -22Q20 -24 21 -20L23 -5Q28 15 9 17H-9Q-28 15 -23 -5Z',metal,'#6560cc',1.5);
      path(g,'M-18 -18 -19 -10 -12 -13ZM18 -18 19 -10 12 -13Z','#fb58b3');
      path(g,'M-19 -3Q-18 -10 0 -10Q18 -10 19 -3Q22 11 7 12H-7Q-22 11 -19 -3Z',lin(g,0,-10,0,12,'#223d79','#0a1235','#151645'),'#585fbb',1.6);
      path(g,'M-17 -2Q-15 -8 -4 -8',null,'#b3dcff96',1.3);
      g.shadowColor='#0bfaff';g.shadowBlur=10;
      rect(g,-10,-3,4,8,2,'#51faff');rect(g,6,-3,4,8,2,'#51faff');
      g.shadowBlur=0;
      path(g,'M-3 4Q-2 6 0 4Q2 6 3 4',null,'#85ecff',1.25);
      path(g,'M-15 5H-13M13 5H15',null,'#fc83ca',1.65);
      path(g,'M-4 -15 0 -11 4 -15Z','#3386ea');
    })
  }
  function marble(color,i){
    return sprite(36,36,g=>{
      glow(g,18,18,18,color,.36);glow(g,18,18,11,color,.76);
      orb(g,18,18,5.1,rad(g,17,17,6,'#fff',i?'#ffffff':'#f5ffff',color),color,1);
      orb(g,17.4,17.4,2.5,'#fff');
    })
  }
  const cache={};
  const resetDigits=()=>{for(const key in cache)delete cache[key]};
  const tiles={};
  Object.keys(palettes).forEach(c=>tiles[c]=tile(c,c==='boss'?'boss':'normal'));
  tiles.shield=tile('blue','shield');tiles.bomb=tile('orange','bomb');
  const balls=ink.map(marble);
  const plus=pickup('plus'),chest=pickup('chest'),cat=pilot();
  function label(g,hp,x,y,boss){
    const key=hp+'_'+boss;
    if(!cache[key]){
      if(Object.keys(cache).length>256)for(const k in cache)delete cache[k];
      const l=String(hp).length,px=boss?(l>=5?18:23):(l<=2?22:l===3?17:13);
      cache[key]=sprite(boss?86:48,32,(c,w)=>digits(c,hp,w/2,16,px,'#fff','#07051c50',2.6));
    }
    draw(g,cache[key],x,y)
  }
  function brick(g,b,time,selected){
    const {x,y,kind:k,theme}=b,boss=k==='boss',u=boss?47.5:22.5;
    if(k==='plus'||k==='chest'){
      draw(g,k==='plus'?plus:chest,x,y+1.8*Math.sin(time*3+x));
      return
    }
    g.save();g.translate(x,y);
    if(b.hit>0){const s=1+.095*Math.sin(b.hit*Math.PI*2);g.scale(s,s)}
    draw(g,tiles[k==='normal'?theme:k],0,0);
    if(k!=='bomb'){
      label(g,b.hp,0,boss?22:0,boss);
      if(boss)rect(g,-36,34,72*b.hp/b.max,3,1.5,'#ffdf81');
    }
    if(b.hp<b.max*.7&&b.max>2){
      path(g,'M-'+(u-4)+' -'+u+'l5 6 -3 3 7 5 -4 -5 3 -3Z','#080524c9','#e8faff47',.65);
      if(b.hp<=b.max*.35)path(g,'M'+(u-6)+' '+u+'l-6 -6 4 -4 -3 -6 6 7 -3 3 7 6Z','#080627b3','#ffffff5e',.75);
    }
    if(b.frozen){
      rect(g,-u,-u,u*2,u*2,8,'#78eaff6b','#caffff',2);
      path(g,'M9 -16 17 -8M17 -16 9 -8M13 -18V-6M7 -12H19',null,'#fff',1.4)
    }
    if(b.hit>0||selected){
      g.globalAlpha=selected?.95:b.hit;
      rect(g,-u,-u,u*2,u*2,8,selected?'#ffffff28':'#ffffff72','#fff',2.3)
    }
    g.restore()
  }
  return {resetDigits,sky,draw,orb,glow,rect,path,ray,lin,rad,digits,brick,ink,balls,cat,TAU,CJK,sprite};
})();
