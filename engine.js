// The simulation is independent of drawing, audio and the display refresh rate.
const Physics = (() => {
  const LEFT=15.5, RIGHT=374.5, TOP=9.5, FLOOR=539, DANGER=511, R=5, STEP=1/120;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const isItem=b=>b.kind==='chest'||b.kind==='plus';
  const colors={cyan:'#32efff',blue:'#568bff',violet:'#b269ff',rose:'#ff579e',orange:'#ff933a',boss:'#ff4779'};
  const skills=[
    ['雷电链球','追加 2 颗雷电球','命中后闪电跳向附近 3 块砖','#ffdf59',1],
    ['爆破火球','追加 2 颗火球','撞击时炸伤周围的砖块','#ff8355',2],
    ['极寒冰球','追加 2 颗冰球','命中有 60% 概率阻止下移','#61eaff',3],
    ['横扫激光','追加 2 颗激光球','命中时激光扫过整行','#ff6db9',4],
    ['虚空穿透','追加 2 颗穿透球','每颗可穿过前 3 块砖','#b28aff',5],
    ['腐蚀毒球','追加 2 颗毒球','中毒的砖块回合末损失 6 点','#78f894',6],
    ['陨星重击','追加 2 颗陨星球','撞击时造成 5 倍伤害','#839fff',7],
    ['碰撞分裂','每颗球首次撞砖时','有 35% 概率分裂出 2 颗子球','#fd9ad6',0,2],
    ['弹仓扩容','每回合额外获得 3 颗白球','从本回合立即生效','#61ffbc',0,3],
    ['全弹强化','所有弹球威力 +1','每次直接撞击都能生效','#ff9c5f',0,3],
    ['暴击增幅','暴击概率提升 20%','暴击造成 3 倍伤害','#ff6c83',0,3],
    ['星际磁铁','扩大拾取范围','宝箱和加球道具自动吸附','#9b97ff',0,1],
    ['脉冲扩散','爆炸半径增加 35%','同时增强油桶和火球','#e897ff',0,2],
    ['震荡连击','每累计 15 次连击','对场上所有砖块造成 1 点伤害','#6dcfff',0,2]
  ];
  function rand(seed){
    let n=seed>>>0;
    return ()=>{
      n=(n+0x6D2B79F5)|0;
      let t=Math.imul(n^(n>>>15),1|n);
      t=t+Math.imul(t^(t>>>7),61|t)^t;
      return ((t^(t>>>14))>>>0)/4294967296
    }
  }
  // Sweep a circle against the four planes and rounded corners of a tile.
  // Aim and actual flight use the same intersection routine, including corner normals.
  function cast(x,y,dx,dy,len,bricks,skip){
    let d=len,nx=0,ny=0,target=null,wall='',t;
    if(dx<0){t=(LEFT-x)/dx;if(t>=0&&t<=d){d=t;nx=1;wall='left'}}
    if(dx>0){t=(RIGHT-x)/dx;if(t>=0&&t<=d){d=t;nx=-1;wall='right'}}
    if(dy<0){t=(TOP-y)/dy;if(t>=0&&t<=d){d=t;nx=0;ny=1;wall='top'}}
    if(dy>0){t=(FLOOR-y)/dy;if(t>=0&&t<=d){d=t;nx=0;ny=-1;wall='bottom'}}
    for(const b of bricks){
      if(b.hp<=0||isItem(b)||skip?.has(b.id))continue;
      const h=b.h+R,ax=x-b.x,ay=y-b.y;
      if(Math.abs(ax)>h+Math.abs(dx)*d||Math.abs(ay)>h+Math.abs(dy)*d)continue;
      const u=h-11;
      let sx=ax>0?1:-1,sy=ay>0?1:-1;
      if(sx*dx<0){
        t=(sx*h-ax)/dx;
        if(t>=-1e-6&&t<=d&&Math.abs(ay+dy*t)<=u){
          d=Math.max(0,t);nx=sx;ny=0;target=b;wall='';continue
        }
      }
      if(sy*dy<0){
        t=(sy*h-ay)/dy;
        if(t>=-1e-6&&t<=d&&Math.abs(ax+dx*t)<=u){
          d=Math.max(0,t);nx=0;ny=sy;target=b;wall='';continue
        }
      }
      for(let i=0;i<4;i++){
        sx=i&1?1:-1;sy=i&2?1:-1;
        const a=ax-sx*u,c=ay-sy*u,p=a*dx+c*dy;
        if(p>=0)continue;
        const q=p*p-a*a-c*c+121;
        if(q<0)continue;
        t=-p-Math.sqrt(q);
        if(t<-.00001||t>d)continue;
        const rx=a+t*dx,ry=c+t*dy;
        if(rx*sx<0||ry*sy<0)continue;
        d=Math.max(t,0);nx=rx/11;ny=ry/11;target=b;wall='';
      }
    }
    return {d,nx,ny,target,wall,x:x+d*dx,y:y+d*dy}
  }
  function predict(x,angle,bricks){
    let y=FLOOR,dx=Math.sin(angle),dy=-Math.cos(angle),total=0;
    const pts=[{x,y}];
    for(let i=0;i<7;i++){
      const hit=cast(x,y,dx,dy,2000-total,bricks);
      pts.push({x:hit.x,y:hit.y,wall:hit.wall,id:hit.target?.id});
      if(hit.target||hit.wall==='bottom'||!hit.wall)break;
      total+=hit.d;
      if(hit.nx)dx=-dx;
      if(hit.ny)dy=-dy;
      x=hit.x+dx*.001;y=hit.y+dy*.001;
    }
    return pts
  }
  class Run{
    constructor(seed,emit=()=>{}){
      this.seed=seed;this.random=rand(seed);this.emit=emit;
      this.stage='ready';this.round=1;this.score=0;this.combo=0;this.maxCombo=0;this.num=0;
      this.bricks=[];this.balls=[];this.hand=[14,2,2,1,1,0,0,0];this.levels=skills.map(()=>0);
      this.offers=[];this.pending=0;this.x=195;this.first=null;this.left=0;this.returned=0;
      this.totalHits=0;this.destroyed=0;this.picked=0;this.spent=0;this.queue=[];
      this.bossWaves=[];this.recalls=0;this.rewards=0;this.shot=0;this.activeTime=0;
      this.events={lightning:0,fire:0,laser:0,freeze:0,split:0,poison:0,shock:0,pierce:0,crit:0};
      const start=[
        [8,12,'s',0,16,10,8],
        [12,0,6,'b',8,0,14],
        [0,8,'+',12,0,10,'s'],
        [6,'b',10,0,6,'+',0],
        [0,0,0,'c',0,8,0]
      ];
      start.forEach((row,r)=>row.forEach((v,c)=>{if(v)this.add(c,r,v)}));
    }
    get count(){return this.hand.reduce((n,v)=>n+v,0)}
    add(c,r,v){
      const kind=({s:'shield',b:'bomb','+':'plus',c:'chest',B:'boss'})[v]||'normal';
      const hp=typeof v==='number'?v:v==='s'?20+this.round*2:v==='B'?75+this.round*9:1;
      const theme=({s:'blue',B:'boss',b:'orange'})[v]||
        (v>=14?'rose':v>=10?'violet':v>=8?'blue':'cyan');
      const big=v==='B';
      this.bricks.push({c,r,kind,hp,max:hp,theme,x:45+c*50+(big?25:0),y:37+r*50+(big?25:0),
        id:++this.num,h:big?47.5:22.5,hit:0,frozen:false,poison:0});
    }
    wave(){
      const n=this.round,boss=n%5===0;
      const filled=(col,row)=>this.bricks.some(b=>b.hp>0&&Math.abs(b.x-45-col*50)<b.h&&Math.abs(b.y-37-row*50)<b.h);
      // Leave room in the previous wave so the two-row boss can enter without overlap.
      if(n%5===4)this.gate=Math.floor(this.random()*6);
      if(boss){
        // A frozen column can remain in a reserved space for a second turn.
        // Prefer another free pair. A completely jammed entrance is cleared
        // by the boss so a frozen tile never hides behind its hit box.
        const free=c=>![c,c+1].some(k=>filled(k,0)||filled(k,1));
        const gate=[this.gate,0,1,2,3,4,5].find(free)??this.gate;
        if(!free(gate)){
          this.bricks=this.bricks.filter(b=>b.y-b.h>110||Math.abs(b.x-70-gate*50)>47.5+b.h)
        }
        this.add(gate,0,'B');this.bossWaves.push(n);
        this.emit('boss',n);
      }
      let cols=[0,1,2,3,4,5,6].filter(c=>!(n%5===4&&(c===this.gate||c===this.gate+1))&&!filled(c,0));
      for(let i=cols.length-1;i>0;i--){
        const k=Math.floor(this.random()*(i+1));
        [cols[i],cols[k]]=[cols[k],cols[i]]
      }
      if(cols.length>1)this.add(cols.pop(),0,n%3===0?'c':'+');
      const count=Math.min(cols.length,(boss?2:3)+Math.floor(this.random()*2)+Math.min(2,Math.floor(n/12)));
      for(let i=0;i<count;i++){
        const p=this.random();
        const value=4+2*Math.floor(this.random()*5)+Math.floor(n*.85+Math.max(n-12,0)**1.32);
        this.add(cols.pop(),0,p<.135?'b':p<.26?'s':value)
      }
    }
    aim(angle){return predict(this.x,angle,this.bricks)}
    launch(angle){
      if(this.stage!=='ready')return false;
      this.stage='firing';this.shot++;this.angle=clamp(angle,-1.32,1.32);
      this.combo=0;this.first=null;this.returned=0;this.spent=0;this.cooldown=0;
      this.queue=Array(this.count).fill(0);
      // Distribute the specials evenly throughout the stream, with a white lead ball.
      const pool=this.hand.slice();let list=[];
      for(let i=1;list.length<this.count-pool[0];i=i%7+1)if(pool[i]){pool[i]--;list.push(i)}
      for(let i=0;i<list.length;i++)this.queue[Math.floor((i+.55)*(this.count-1)/list.length)+1]=list[i];
      this.left=this.queue.length;this.interval=clamp(1.07/this.count,.017,.046);
      this.emit('launch');return true
    }
    spawn(){
      const i=this.queue.length-this.left--;
      const a=this.angle+(i===0?0:Math.sin(i*2.4)*.027);
      const kind=this.queue[i];
      const ball={kind,x:this.x,y:FLOOR,dx:Math.sin(a),dy:-Math.cos(a),age:0,contacts:0,
        speed:656+(i%5)*6,trail:[],pass:kind===5?new Set():null};
      this.balls.push(ball);
      if(i%4===0)this.emit('shot',this.x,FLOOR)
    }
    pickup(ball,x1,y1,len){
      const radius=this.levels[11]?94:22;
      for(const b of this.bricks){
        if(b.hp<1||!isItem(b)||Math.abs(x1-b.x)>radius+len||Math.abs(y1-b.y)>radius+len)continue;
        const t=clamp((b.x-x1)*ball.dx+(b.y-y1)*ball.dy,0,len);
        if((x1+ball.dx*t-b.x)**2+(y1+ball.dy*t-b.y)**2>radius*radius)continue;
        b.hp=0;
        if(b.kind==='plus')this.hand[0]++;else this.pending++;
        this.picked++;this.score+=25;this.emit('item',b);
      }
    }
    hurt(b,amount,source){
      if(b.hp<1||isItem(b))return;
      const val=Math.min(b.hp,amount);
      b.hp-=val;b.hit=1;this.score+=val*2;
      if(b.hp<=0){
        this.destroyed++;
        const bonus=(b.kind==='boss'?500:10+Math.min(100,Math.floor(this.combo/5)*5));
        this.score+=bonus;this.emit('break',b,colors[b.theme],bonus);
        if(b.kind==='bomb')this.blast(b.x,b.y,108,11);
        if(b.kind==='boss'){this.pending++;this.blast(b.x,b.y,142,9)}
      }else if(source==='crit')this.emit('critical',b);
    }
    blast(x,y,range,damage){
      const r=range*(1+this.levels[12]*.35);
      this.events.fire++;this.emit('fire',x,y,r);
      for(const b of this.bricks){
        if(b.hp>0&&Math.hypot(b.x-x,b.y-y)<r+(b.h-22.5))this.hurt(b,damage,'fire');
      }
    }
    hit(ball,b){
      this.totalHits++;this.combo++;ball.contacts++;this.maxCombo=Math.max(this.maxCombo,this.combo);
      const k=ball.kind;
      const crit=this.levels[10]&&this.random()<.2*this.levels[10];
      if(crit)this.events.crit++;
      const damage=(1+this.levels[9])*(k===7?5:1)*(crit?3:1);
      this.emit('hit',ball.x,ball.y,colors[b.theme],this.combo);
      this.hurt(b,damage,crit?'crit':'direct');
      if(k===1){
        const visited=new Set([b]);let src=b;
        for(let i=0;i<3;i++){
          let target=null,min=161;
          for(const other of this.bricks){
            if(other.hp<1||isItem(other)||visited.has(other))continue;
            const d=Math.hypot(src.x-other.x,src.y-other.y);
            if(d<min){target=other;min=d}
          }
          if(!target)break;
          this.events.lightning++;this.emit('lightning',src.x,src.y,target.x,target.y);
          this.hurt(target,3,'lightning');src=target;visited.add(src);
        }
      }
      if(k===2)this.blast(ball.x,ball.y,84,3);
      if(k===3&&b.hp>0&&this.random()<.60){
        this.events.freeze++;b.frozen=true;this.emit('ice',b)
      }
      if(k===4){
        this.events.laser++;this.emit('laser',b.y);
        for(const target of this.bricks)if(target.hp>0&&Math.abs(b.y-target.y)<=target.h+1)this.hurt(target,3,'laser')
      }
      if(k===6&&b.hp>0){b.poison+=6;this.events.poison++}
      if(this.levels[7]&&ball.contacts===1&&k!==8&&this.random()<.35*this.levels[7]){
        this.events.split++;
        for(const s of [-1,1]){
          const a=Math.atan2(-ball.dy,-ball.dx)+s*.62;
          this.balls.push({x:ball.x,y:ball.y,dx:Math.cos(a),dy:Math.sin(a),speed:722,kind:8,age:0,contacts:0,trail:[]})
        }
      }
      if(this.levels[13]&&this.combo%15===0){
        this.events.shock++;this.emit('shock',ball.x,ball.y);
        for(const o of this.bricks)this.hurt(o,this.levels[13],'shock');
      }
    }
    advance(ball,dt){
      ball.age+=dt;
      let distance=dt*ball.speed*(ball.age>5?1.65:1);
      // A gentle downward bias frees the last near-horizontal ball in a corridor.
      if(ball.age>7&&Math.abs(ball.dy)<.24){
        ball.dy=.31;ball.dx=Math.sign(ball.dx)*Math.sqrt(1-.31*.31)
      }
      for(let it=0;distance>1e-6&&it<6;it++){
        const hit=cast(ball.x,ball.y,ball.dx,ball.dy,distance,this.bricks,ball.pass);
        this.pickup(ball,ball.x,ball.y,hit.d);
        ball.x=hit.x;ball.y=hit.y;distance-=hit.d;
        if(hit.wall==='bottom'||ball.age>13){
          if(this.first===null)this.first=clamp(ball.x,LEFT,RIGHT);
          this.returned++;this.emit('land',ball.x);return false
        }
        if(!hit.wall&&!hit.target)break;
        if(hit.target){
          this.hit(ball,hit.target);
          if(ball.pass&&ball.pass.size<3){ball.pass.add(hit.target.id);this.events.pierce++;continue}
        }else this.emit('wall',ball.x,ball.y);
        const v=2*(ball.dx*hit.nx+ball.dy*hit.ny);
        ball.dx-=hit.nx*v;ball.dy-=hit.ny*v;
        ball.x+=hit.nx*.002;ball.y+=hit.ny*.002;
        ball.x=clamp(ball.x,LEFT,RIGHT);ball.y=clamp(ball.y,TOP,FLOOR);
      }
      return true
    }
    recall(){
      if(this.stage!=='firing')return;
      this.recalls++;this.stage='recalling';this.wait=.24;
      if(this.first===null)this.first=this.x;
      this.returned+=this.left;this.left=0;
      for(const b of this.balls){b.fromX=b.x;b.fromY=b.y}
      this.emit('recall')
    }
    finish(){
      this.x=this.first??this.x;this.first=null;
      this.balls.length=0;this.left=0;
      for(const b of this.bricks)if(b.poison){this.hurt(b,b.poison,'poison');b.poison=0}
      this.bricks=this.bricks.filter(b=>b.hp>0);
      this.stage='moving';this.wait=.32;
      const stack=[...this.bricks].sort((a,b)=>b.y+b.h-a.y-a.h);
      for(let i=0;i<stack.length;i++){
        const b=stack[i];
        b.startY=b.y;
        let stuck=b.frozen;
        for(let j=0;j<i&&!stuck;j++){
          const below=stack[j];
          if(below.y>b.y&&Math.abs(below.x-b.x)<b.h+below.h&&below.endY-b.y-50<b.h+below.h)stuck=true
        }
        b.endY=b.y+(stuck?0:50);
        if(!stuck)b.r++;
      }
      this.emit('finish');
    }
    next(){
      for(const b of this.bricks){b.y=b.endY;b.frozen=false}
      this.bricks=this.bricks.filter(b=>!isItem(b)||b.y+b.h<=DANGER);
      if(this.bricks.some(b=>b.y+b.h>DANGER)){
        this.stage='over';this.emit('over');return
      }
      if(this.round%2===0)this.pending++;
      this.round++;this.hand[0]+=1+this.levels[8]*3;
      this.wave();
      if(this.pending>0)this.offer();
      else this.stage='ready';
      this.emit('round',this.round)
    }
    offer(){
      this.stage='choice';this.pending--;
      if(!this.rewards)this.offers=[0,1,2];
      else {
        const pool=skills.map((s,i)=>i).filter(i=>!skills[i][5]||this.levels[i]<skills[i][5]);
        this.offers=[];
        for(let j=0;j<3;j++){
          const k=Math.floor(this.random()*(j===0?7:pool.length));
          this.offers.push(pool.splice(k,1)[0])
        }
      }
      this.emit('choice')
    }
    choose(i){
      if(this.stage!=='choice'||!this.offers.includes(i))return false;
      this.levels[i]++;this.rewards++;
      if(skills[i][4])this.hand[skills[i][4]]+=2;
      if(i===8)this.hand[0]+=3;
      this.offers=[];this.emit('select',i);
      if(this.pending)this.offer();else this.stage='ready';
      return true
    }
    step(dt){
      this.activeTime+=dt;
      for(const b of this.bricks)if(b.hit>0)b.hit=Math.max(0,b.hit-dt*6);
      if(this.stage==='firing'){
        this.spent+=dt;this.cooldown-=dt;
        while(this.cooldown<=0&&this.left>0){this.spawn();this.cooldown+=this.interval}
        let n=0;
        const balls=this.balls;
        for(let i=0;i<balls.length;i++){
          const b=balls[i];
          if(this.advance(b,dt))balls[n++]=b;
        }
        balls.length=n;
        if(!this.left&&!n)this.finish()
      }else if(this.stage==='recalling'){
        this.wait-=dt;
        const t=clamp(1-this.wait/.24,0,1)**2;
        for(const b of this.balls){
          b.x=b.fromX+(this.first-b.fromX)*t;b.y=b.fromY+(FLOOR-b.fromY)*t;
        }
        if(this.wait<=0){this.returned+=this.balls.length;this.finish()}
      }else if(this.stage==='moving'){
        this.wait-=dt;
        const p=1-Math.max(0,this.wait/.32)**3;
        for(const b of this.bricks)b.y=b.startY+(b.endY-b.startY)*p;
        if(this.wait<=0)this.next()
      }
    }
  }
  return {Run,skills,STEP,LEFT,RIGHT,TOP,FLOOR,DANGER,clamp,rand};
})();
if(typeof module!=='undefined')module.exports=Physics;
