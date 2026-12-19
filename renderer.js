class Renderer {
  constructor(canvas){
    this.g=canvas.getContext('2d');
    this.g.setTransform(2,0,0,2,0,0);
    this.g.lineJoin=this.g.lineCap='round';
    this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reset();
    this.core=Art.sprite(64,64,g=>{
      Art.glow(g,32,32,32,'#00eaff',.54);
      Art.glow(g,32,32,19,'#12deff',.92);
      Art.orb(g,32,32,8.5,'#fff','#5ffaff',1.8);
      Art.orb(g,32,32,12.7,null,'#5df4ffad',.9);
    });
    this.dot=Art.sprite(18,18,g=>{
      Art.glow(g,9,9,9,'#15e7ff',.9);
      Art.orb(g,9,9,2.6,'#ecffff','#55ffff',.55)
    });
    this.trails=Art.ink.map((color,i)=>Art.sprite(60,16,g=>{
      const a=i?color:'#77bcff';
      Art.path(g,'M0 8 58 2V14Z',Art.lin(g,0,0,60,0,a+'00',a+'27',a+'ed'));
      Art.path(g,'M5 8 58 6V10Z',Art.lin(g,4,0,60,0,'#ffffff00',a+'55','#ffffffcf'))
    }));
    this.bursts=['#ff7c19','#45a9ff','#c05dff'].map(c=>Art.sprite(144,144,g=>{
      Art.glow(g,72,72,72,c,.56);
      Art.glow(g,72,72,42,c,.93);
      Art.glow(g,72,72,25,'#fff4bb');
      for(let i=0;i<14;i++){
        g.save();g.translate(72,72);g.rotate(i*2.4);
        const r=24+(i%4)*9;
        Art.path(g,'M-4 0L0 -'+r+' 4 0Z',Art.lin(g,0,0,0,-r,'#fff5c9dd',c+'8a',c+'00'));g.restore();
      }
    }))
  }
  reset(){this.fx=[];this.sparks=[];this.words=[];this.shake=0;this.pulse=0;this.time=0;this.aimPts=[]}
  pop(x,y,text,color='#fff',size=15){
    if(this.words.length>11)this.words.shift();
    this.words.push({x:Physics.clamp(x,44,346),y:Math.max(46,y),text,color,size,life:.76})
  }
  spray(x,y,c,count,speed=155){
    if(this.reduce)count=Math.ceil(count/3);
    for(let i=0;i<count&&this.sparks.length<255;i++){
      const angle=Math.random()*Math.PI*2,v=speed*(.25+Math.random()*.85);
      const life=.19+Math.random()*.38;
      this.sparks.push({x,y,c:i%5?c:'#fff',dx:Math.sin(angle)*v,dy:Math.cos(angle)*v-28,life,max:life,r:Math.random()*1.65+.9,star:i%6===0})
    }
  }
  fxAdd(type,x,y,max,more){
    if(this.fx.length>60)this.fx.shift();
    this.fx.push({type,x,y,max,life:max,...more})
  }
  effect(type,x,y,a,b){
    switch(type){
      case 'hit':this.spray(x,y,a,4,115);break;
      case 'wall':this.spray(x,y,'#72e7ff',2,66);break;
      case 'shot':this.pulse=1;this.spray(x,y,'#66fcff',3,58);break;
      case 'break':
        this.spray(x.x,x.y,y,x.kind==='boss'?55:16,204);
        this.pop(x.x,x.y,'+'+a,'#fff7a2',x.kind==='boss'?25:16);
        this.fxAdd('ring',x.x,x.y,.28,{color:y,r:37});this.shake=Math.max(this.shake,1.45);break;
      case 'critical':this.pop(x.x,x.y,'暴击','#ffca6a');break;
      case 'item':{
        const plus=x.kind==='plus',c=plus?'#7cffb4':'#ffde4b';
        this.spray(x.x,x.y,c,20,150);this.pop(x.x,x.y,plus?'+1 球':'技能宝箱',c,16);
        this.fxAdd('ring',x.x,x.y,.42,{color:c,r:36});break
      }
      case 'land':this.spray(x,Physics.FLOOR,'#92f5ff',3,48);break;
      case 'lightning':{
        const pts=[[x,y]],distance=Math.hypot(a-x,b-y),n=Math.ceil(distance/8);
        for(let i=1;i<n;i++){
          const p=i/n,r=(Math.random()-.5)*17;
          pts.push([x+(a-x)*p+(y-b)*r/distance,y+(b-y)*p+(a-x)*r/distance])
        }
        pts.push([a,b]);
        this.fxAdd(type,x,y,.36,{pts});this.spray(a,b,'#82ccff',7,129);break
      }
      case 'fire':this.fxAdd(type,x,y,.48,{r:a});this.spray(x,y,'#ffab38',24,228);this.shake=2.8;break;
      case 'ice':this.spray(x.x,x.y,'#a0ffff',10);break;
      case 'shock':this.fxAdd('ring',x,y,.55,{r:430,color:'#74bfff'});break;
      case 'laser':this.fxAdd(type,0,x,.42);this.spray(18,x,'#ff5fcd',10);this.spray(372,x,'#ff5fcd',10);break;
      case 'over':this.shake=0;break
    }
  }
  update(dt){
    this.time+=dt;
    this.pulse=Math.max(0,this.pulse-7*dt);
    this.shake=Math.max(0,this.shake-16*dt);
    for(const list of [this.sparks,this.fx,this.words]){
      let n=0;
      for(const p of list){
        p.life-=dt;
        if(p.life<=0)continue;
        if(list===this.sparks){
          p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=320*dt;
        }
        list[n++]=p;
      }
      list.length=n;
    }
  }
  effects(g){
    const {orb,glow,ray,lin,draw}=Art;
    for(const e of this.fx){
      const t=1-e.life/e.max,q=1-t;
      g.save();g.globalAlpha=Math.min(1,q*1.6);
      if(e.type==='ring'){
        orb(g,e.x,e.y,e.r*(1-q*q),null,e.color,1+2*q)
      }else if(e.type==='fire'){
        const r=e.r*(.26+.57*(1-q*q));
        draw(g,this.bursts[0],e.x,e.y,r/50);
        orb(g,e.x,e.y,r*.85,null,'#ff7a2766',8*q);
        orb(g,e.x,e.y,r*.85,null,'#fff194',2.5*q);
        orb(g,e.x,e.y,r*.69,null,'#ffdc5f88',1.2);
        for(let i=0;i<12;i++){
          const a=i*2.4,d=r*(.52+.004*i*i);
          ray(g,e.x+Math.cos(a)*d,e.y+Math.sin(a)*d,(3+3*(i%3))*q,'#ffdc53')
        }
      }else if(e.type==='laser'){
        const y=e.y;
        g.fillStyle=lin(g,0,y-21,0,y+21,'#ff007700','#ff128527','#ff27a5b7','#fe007827','#ff007700');
        g.fillRect(11,y-21,368,42);
        g.fillStyle='#ff4dae';g.fillRect(11,y-4*q,368,8*q);
        g.fillStyle='#fff';g.fillRect(11,y-2*q,368,4*q);
        g.fillStyle='#ff88d1';g.fillRect(12,y-7,366,.9);g.fillRect(12,y+7,366,.9);
        ray(g,23,y,15,'#fff9fb');ray(g,367,y,15,'#fff9fb')
      }else if(e.type==='lightning'){
        g.beginPath();
        for(const p of e.pts)g.lineTo(p[0],p[1]);
        for(const [w,c] of [[13,'#4149ff47'],[7,'#428aff93'],[4,'#42cbff'],[2,'#fff']]){
          g.lineWidth=w*(.46+q*.54);g.strokeStyle=c;g.stroke();
        }
        const end=e.pts[e.pts.length-1];
        ray(g,end[0],end[1],14*q,'#daffff');
      }
      g.restore();
    }
    for(const p of this.sparks){
      const a=p.life/p.max;
      g.globalAlpha=Math.min(1,a*2);
      if(p.star)ray(g,p.x,p.y,p.r*(1+2*a),p.c);
      else{
        g.lineWidth=p.r*a+.5;g.strokeStyle=p.c;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.dx*.025*a,p.y-p.dy*.025*a);g.stroke()
      }
    }
    g.globalAlpha=1
  }
  aim(g,run,pts,preview){
    const {draw,orb,lin,ray,glow}=Art;
    let phase=preview?12:6+(this.time*34%14.5);
    for(let i=1;i<pts.length;i++){
      const s=pts[i-1],e=pts[i],len=Math.hypot(e.x-s.x,e.y-s.y);
      const d=preview?Math.min(98,len):len;
      const dx=(e.x-s.x)/len,dy=(e.y-s.y)/len;
      if(!preview){
        g.beginPath();g.moveTo(s.x,s.y);g.lineTo(e.x,e.y);g.lineWidth=1.2;g.strokeStyle='#70faff5c';g.stroke()
      }
      for(;phase<d;phase+=14.5){
        if(preview)g.globalAlpha=.93-phase/d*.55;
        draw(g,this.dot,s.x+phase*dx,s.y+phase*dy,preview?.87:1.05);
      }
      phase-=d;g.globalAlpha=1;
      if(preview){
        if(len>105){
          g.save();g.translate(s.x+dx*103,s.y+dy*103);g.rotate(Math.atan2(dy,dx));
          Art.path(g,'M-8 -6 0 0 -8 6',null,'#92fcffcc',3);g.restore()
        }
        break
      }
      if(e.wall){
        glow(g,e.x,e.y,27,'#09ecff',.87);
        orb(g,e.x,e.y,10.4,null,'#77faff',1.4);ray(g,e.x,e.y,15,'#fff',.21);
        orb(g,e.x,e.y,4.4,'#fff');
      }else{
        glow(g,e.x,e.y,23,'#18dfff',.9);
        orb(g,e.x,e.y,12+Math.sin(this.time*6)*1.3,null,'#85faff',1.5);
        orb(g,e.x,e.y,6.3,'#fff','#44ffff',2);
        for(let k=0;k<4;k++){
          const a=Math.PI/2*k;
          Art.path(g,'M'+(e.x+Math.cos(a)*9)+' '+(e.y+Math.sin(a)*9)+'l'+(7*Math.cos(a))+' '+(7*Math.sin(a)),null,'#eaffff',1.6)
        }
      }
    }
  }
  paint(run,aiming,angle,cancel){
    const {g,time}=this,{draw,orb,ray,digits,glow,rect}=Art;
    const ready=run.stage==='ready',firing=run.stage==='firing'||run.stage==='recalling';
    const x=run.x,y=Physics.FLOOR;
    g.clearRect(0,0,390,592);g.save();
    if(this.shake&&!this.reduce)g.translate((Math.random()*2-1)*this.shake,(Math.random()*2-1)*this.shake);
    const show=ready&&!cancel,points=show?run.aim(angle):[];
    this.aimPts=aiming?points:[];
    const selected=aiming?points[points.length-1]?.id:-1;
    for(const b of run.bricks)if(b.hp>0)Art.brick(g,b,time,b.id===selected);
    if(show)this.aim(g,run,points,!aiming);
    this.effects(g);
    if(firing&&run.first!==null){
      const a=run.first;
      glow(g,a,y,22,'#70ffca',.55);
      orb(g,a,y,6,'#b1ffe6','#50ffb5',1.4);
      Art.path(g,'M'+(a-5)+' 522l5 5 5 -5',null,'#89ffd1',2.4)
    }
    for(const b of run.balls){
      if(!this.reduce){
        g.save();g.translate(b.x,b.y);g.rotate(Math.atan2(b.dy,b.dx));
        g.drawImage(this.trails[b.kind],-41,-6.2,42,12.4);g.restore()
      }
      draw(g,Art.balls[b.kind],b.x,b.y)
    }
    g.restore();
    const catX=Physics.clamp(x,46,344),catY=563+(this.reduce?0:Math.sin(time*3)*1.3)+this.pulse*2;
    draw(g,Art.cat,catX,catY,.95);
    const remaining=firing?run.left:run.count;
    if(remaining>0)draw(g,this.core,x,y,1+.045*Math.sin(time*4)+this.pulse*.19);
    else if(firing)orb(g,x,y,5,null,'#83faff99',1.6);
    const right=x<304,badgeX=x+(right?1:-1)*(remaining>=100?49:43);
    if(remaining>0){
      const w=remaining>=100?60:50;
      rect(g,badgeX-w/2,527,w,23,11,'#0c1238c9','#5280c187',1);
      digits(g,'×'+remaining,badgeX,538,16,'#fff',null)
    }
    for(const p of this.words){
      g.globalAlpha=Math.min(1,p.life*3.8);
      const py=Math.min(p.y,p.x>262?419:492)-32*(1-p.life/.76);
      if(/^[+0-9]+$/.test(p.text))digits(g,p.text,p.x,py,p.size,p.color,'#311337ce',3);
      else{
        g.textAlign='center';g.textBaseline='middle';g.font='900 '+p.size+'px '+Art.CJK;g.lineWidth=4;
        g.strokeStyle='#17122d';g.fillStyle=p.color;g.strokeText(p.text,p.x,py);g.fillText(p.text,p.x,py)
      }
    }
    g.globalAlpha=1;
  }
}
