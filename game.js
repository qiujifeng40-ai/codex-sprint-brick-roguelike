(() => {
  'use strict';
  const $=s=>document.getElementById(s);
  const {clamp,skills,FLOOR}=Physics;
  const game=$('game'),canvas=$('field'),overlay=$('overlay'),panel=$('modal'),sound=$('sound');
  // A flick on the board can suppress the browser's next synthetic click.
  // Handle completed button taps directly, without also firing the delayed click.
  let tapStart=null;
  game.addEventListener('touchstart',e=>{
    const button=e.target.closest('button');
    const p=e.changedTouches[0];
    tapStart=button&&!button.disabled&&e.touches.length===1?
      {button,x:p.clientX,y:p.clientY}:null
  },{passive:true});
  game.addEventListener('touchend',e=>{
    const tap=tapStart;tapStart=null;
    if(!tap||!e.cancelable)return;
    const p=e.changedTouches[0];
    e.preventDefault();
    if(Math.hypot(p.clientX-tap.x,p.clientY-tap.y)<14&&
       document.elementFromPoint(p.clientX,p.clientY)?.closest('button')===tap.button)tap.button.click()
  },{passive:false});
  game.addEventListener('touchcancel',()=>{tapStart=null},{passive:true});
  function resize(){
    const safe=getComputedStyle(document.body);
    const top=parseFloat(safe.paddingTop),bottom=parseFloat(safe.paddingBottom);
    const w=innerWidth,h=innerHeight-top-bottom;
    game.style.top=(innerHeight+top-bottom)/2+'px';
    game.style.setProperty('--zoom',Math.min(w/390,h/844));
  }
  resize();window.addEventListener('resize',resize);
  const read=(key)=>{try{return Number(localStorage.getItem('neon.'+key))||0}catch{return 0}};
  const store=(key,n)=>{try{localStorage.setItem('neon.'+key,n)}catch{}};
  let best=read('score'),furthest=read('round'),muted=!!read('mute');
  let ctx,master,lastTone=0;
  function unlock(){
    if(muted)return;
    try{
      if(!ctx){
        const AC=window.AudioContext||window.webkitAudioContext;
        if(!AC)return;
        ctx=new AC();master=ctx.createGain();master.gain.value=.26;master.connect(ctx.destination)
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    }catch{}
  }
  function tone(freq,dur=.08,amp=.18,type='sine',delay=0,to=0){
    if(muted||!ctx||ctx.state!=='running')return;
    const at=ctx.currentTime+delay,osc=ctx.createOscillator(),vol=ctx.createGain();
    osc.type=type;osc.frequency.setValueAtTime(freq,at);
    if(to)osc.frequency.exponentialRampToValueAtTime(to,at+dur);
    vol.gain.setValueAtTime(.0001,at);vol.gain.exponentialRampToValueAtTime(amp,at+.005);
    vol.gain.exponentialRampToValueAtTime(.0001,at+dur);
    osc.connect(vol);vol.connect(master);osc.start(at);osc.stop(at+dur+.005)
  }
  function chime(notes){notes.forEach((n,i)=>tone(n,.26,.28,'sine',i*.07))}
  function syncSound(){
    sound.setAttribute('aria-pressed',muted);
    sound.setAttribute('aria-label',muted?'开启声音':'静音');
    if(master)master.gain.value=muted?0:.26
  }
  syncSound();
  sound.onclick=()=>{muted=!muted;store('mute',+muted);unlock();syncSound();tone(820)};
  function record(){
    if(run.score>best){best=run.score;store('score',best)}
    if(run.round>furthest){furthest=run.round;store('round',furthest)}
  }
  function message(text,sec=1.4){
    $('notice').textContent=text;$('notice').style.opacity=1;noticeTimer=sec
  }
  const renderer=new Renderer(canvas);
  Art.sky($('sky'));
  let run,modal='',speed=1,aiming=false,cancel=false,angle=.405,pointer=null;
  let noticeTimer=0,comboTimer=0,lastCombo=0,keyboard=false;
  let ticks=0,frames=0,accumulator=0,then=0;
  function event(type,x,y,a,b){
    renderer.effect(type,x,y,a,b);
    switch(type){
      case 'launch':tone(315,.16,.22,'triangle',0,790);noticeTimer=0;$('notice').style.opacity=0;break;
      case 'hit':{
        comboTimer=.88;lastCombo=b;
        if(ctx&&ctx.currentTime-lastTone>.028){
          lastTone=ctx.currentTime;
          const freq=338*Math.pow(2,Math.min(b,65)/29);
          tone(freq,.128,.29);tone(freq*2.015,.069,.105,'triangle')
        }break
      }
      case 'item':chime([785,1050,1320]);break;
      case 'laser':tone(1330,.19,.16,'triangle',0,175);break;
      case 'fire':tone(162,.21,.27,'triangle',0,40);break;
      case 'recall':tone(740,.16,.25,'sine',0,280);break;
      case 'boss':chime([220,165,110]);break;
      case 'choice':chime([524,659,784,1047]);break;
      case 'select':chime([660,880,1320]);break;
      case 'finish':case 'round':record();break;
      case 'over':record();chime([415,329,277,208]);break
    }
  }
  function start(){
    const urlSeed=new URLSearchParams(location.search).get('seed');
    const seed=urlSeed===null?Math.floor(Math.random()*4294967296):Number(urlSeed)>>>0;
    run=new Physics.Run(seed,event);
    renderer.reset();aiming=cancel=keyboard=false;angle=.405;pointer=null;
    speed=1;lastCombo=comboTimer=noticeTimer=0;
    $('notice').style.opacity=0;closeModal();record();syncHud();draw()
  }
  const shapes=[
    'M54 17 29 51H46L40 76 69 39H52L59 17Z',
    'M45 15Q47 33 34 40L32 31Q14 57 37 70Q50 78 63 69Q80 56 62 30L59 42Q56 24 45 15Z',
    'M48 20V76M24 34L72 62M24 62L72 34M40 26 48 34 56 26M40 70 48 62 56 70M24 43 35 41 32 30M64 66 61 55 72 53M72 43 61 41 64 30M24 53 35 55 32 66',
    'M18 46H78V50H18ZM21 38H73V40H21ZM21 56H73V58H21ZM49 25 53 42 69 48 53 54 49 71 44 54 28 48 44 42Z',
    'M18 42H52L45 29 76 48 45 67 52 54H18L28 48Z',
    'M48 20Q25 46 29 58Q33 74 48 74Q64 74 67 58Q70 47 48 20Z',
    'M68 21 63 47Q68 66 46 73Q21 73 22 51Q23 38 38 33L58 23 47 34Z',
    'M45 72V51L27 34V45H21V23H43V29H32L48 45 64 29H53V23H75V45H69V34L51 51V72Z',
    'M43 23H53V43H73V53H53V73H43V53H23V43H43Z',
    'M48 20 72 44H59V71H37V44H24Z',
    'M48 19 54 39 75 33 60 49 75 66 54 59 48 78 42 59 21 66 36 49 21 33 42 39Z',
    'M23 24H37V48A11 11 0 0 0 59 48V24H73V48A25 25 0 0 1 23 48Z',
    'M17 48 36 32V42H60V32L79 48 60 64V54H36V64Z',
    'M19 52H32L41 26 51 65 60 37 67 52H78V57H63L60 53 50 79 40 42 35 57H19Z'
  ];
  function icon(i){
    const c=skills[i][3],ice=i===2,fire=i===1;
    return `<svg viewBox="0 0 96 96" aria-hidden="true">
      <defs>
        <radialGradient id="orb${i}" cx=".33" cy=".24" r=".8">
          <stop stop-color="#fff" stop-opacity=".64"/><stop offset=".22" stop-color="${c}"/><stop offset=".63" stop-color="${c}" stop-opacity=".64"/><stop offset=".92" stop-color="#1c123d" stop-opacity=".82"/><stop offset="1" stop-color="${c}"/>
        </radialGradient>
        <radialGradient id="bloom${i}"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
      </defs>
      <circle cx="48" cy="48" r="48" fill="url(#bloom${i})" opacity=".66"/>
      <g fill="none" stroke="${c}" transform="rotate(-28 48 48)">
        <ellipse cx="48" cy="48" rx="44" ry="17" opacity=".9"/>
        <circle cx="48" cy="48" r="36.5" stroke-dasharray="24 17 42 5 6 19" stroke-width="1.3"/>
      </g>
      <circle cx="48" cy="48" r="28" fill="url(#orb${i})" stroke="${c}" stroke-width="2.5"/>
      <path d="M28 36Q33 27 45 26" fill="none" stroke="white" stroke-width="2.4" opacity=".72" stroke-linecap="round"/>
      <g stroke-linecap="round" stroke-linejoin="round">
        <path d="${shapes[i]}" fill="${ice?'none':'#291240'}" stroke="#210d40" opacity=".47" stroke-width="${ice?6:3}" transform="translate(0 2)"/>
        <path d="${shapes[i]}" fill="${ice?'none':fire?'#ffed8d':'white'}" stroke="white" stroke-width="${ice?3.2:1.2}"/>
      </g>
      ${fire?'<path fill="#fff" d="M48 44Q53 52 44 56L41 52Q32 67 49 70Q65 68 48 44Z"/>':''}
      <path fill="white" d="m73 12 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM18 56l1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5Z"/>
      <circle fill="${c}" cx="23" cy="23" r="2.7"/><circle fill="${c}" cx="74" cy="74" r="2.1"/>
    </svg>`
  }
  const colorVars=c=>'--accent:'+c+';--tint:'+c+'49;--haze:'+c+'26';
  function closeModal(){
    modal='';overlay.hidden=true;panel.replaceChildren();
    for(const el of game.children)el.inert=false;
    then=performance.now();accumulator=0;
  }
  function openModal(name,html){
    stopAim();modal=name;overlay.hidden=false;
    for(const el of game.children)if(el!==overlay)el.inert=true;
    panel.className=name;panel.innerHTML=html;
  }
  function options(){
    openModal('choice',`<div class="title"><h2 id="modal-title">选择强化</h2></div>
      <p>三选一，本局持续生效</p>`+
      run.offers.map(i=>{
        const [title,first,second,c]=skills[i];
        return `<button class="option" data-skill="${i}" style="${colorVars(c)}">${icon(i)}
          <span><strong>${title}</strong><small>${first}\n${second}</small></span></button>`
      }).join(''));
  }
  const summary=()=>`<div class="summary"><div>本局得分<b>${run.score}</b></div><div>最高回合<b>${furthest}</b></div></div>`;
  const action=(cmd,label,cls='primary')=>`<button class="${cls}" data-cmd="${cmd}">${label}</button>`;
  function pause(){
    if(modal)return;
    openModal('pause',`<h2 id="modal-title">游戏暂停</h2>${summary()}
      <p>当前第 ${run.round} 回合　·　最高连击 ${run.maxCombo}</p>
      ${action('resume','继续游戏')}${action('restart','重新开始','secondary')}`);
  }
  function bag(){
    if(modal)return;
    let lines='';
    skills.forEach(([title,first,second,c,k],i)=>{
      const n=k?run.hand[k]:run.levels[i];
      if(n)lines+=`<div style="${colorVars(c)}">${icon(i)}<span><b>${title} ×${n}</b><small>${k?second:first+'，'+second}</small></span></div>`
    });
    openModal('bag',`<h2 id="modal-title">我的技能</h2>
      <p class="rules">滑动瞄准，松手发射全部弹球。第一颗落地的位置就是下回合的发射点。每轮增加 1 颗白球，绿点再加 1 颗。<br>拾取宝箱或每过 2 回合，可选一次强化。每 5 回合首领来袭，别让砖块越过红线！</p>
      <div class="list">${lines}</div>${action('resume','返回游戏')}`);
  }
  function over(){
    openModal('over',`<h2 id="modal-title">防线突破</h2>
      <p>坚持了 ${run.round} 回合　·　击碎 ${run.destroyed} 块砖</p>${summary()}
      <p>最高分 ${best}　·　本局最高连击 ${run.maxCombo}</p>
      ${action('new','再来一局')}`);
  }
  panel.onclick=e=>{
    const button=e.target.closest('button');if(!button)return;
    unlock();
    if(button.dataset.skill!==undefined){
      const id=Number(button.dataset.skill);
      if(run.choose(id)){
        closeModal();
        if(run.stage==='choice')options();else message('获得「'+skills[id][0]+'」',1);
        syncHud();draw()
      }
      return
    }
    switch(button.dataset.cmd){
      case 'resume':closeModal();break;
      case 'restart':openModal('confirm',`<h2 id="modal-title">重新开始？</h2><p>本局进度会重置，最高纪录会保留。</p>${action('resume','继续当前对局')}${action('new','确认重开','secondary')}`);break;
      case 'new':start();break
    }
  };
  $('pause').onclick=pause;$('skills').onclick=bag;
  $('speed').onclick=()=>{
    unlock();speed=3-speed;tone(speed>1?990:530);
    syncHud();
  };
  $('recall').onclick=()=>{unlock();run.recall();syncHud()};
  function stopAim(){
    if(pointer!==null&&canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);
    pointer=null;aiming=keyboard=cancel=false
  }
  function updateAim(e){
    const bounds=canvas.getBoundingClientRect();
    const x=(e.clientX-bounds.left)*390/bounds.width,y=(e.clientY-bounds.top)*592/bounds.height;
    cancel=y>=573;
    angle=clamp(Math.atan2(x-run.x,Math.max(22,FLOOR-y)),-1.32,1.32)
  }
  canvas.addEventListener('pointerdown',e=>{
    if(modal||pointer!==null||run.stage!=='ready'||e.button!==0)return;
    e.preventDefault();unlock();pointer=e.pointerId;canvas.setPointerCapture(pointer);
    aiming=true;keyboard=false;updateAim(e);noticeTimer=0;$('notice').style.opacity=0;
  });
  canvas.addEventListener('pointermove',e=>{if(e.pointerId===pointer)updateAim(e)});
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId!==pointer)return;
    updateAim(e);
    if(!cancel&&!modal)run.launch(angle);
    stopAim();syncHud();
  });
  for(const ev of ['pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{if(e.pointerId===pointer)stopAim()});
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(aiming)stopAim();
      else if(['pause','bag','confirm'].includes(modal))closeModal();
      else if(!modal)pause();return
    }
    if(modal||pointer!==null||e.target.closest('button')&&e.key===' ')return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      if(run.stage!=='ready')return;
      e.preventDefault();aiming=keyboard=true;angle=clamp(angle+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.006:.035),-1.32,1.32)
    }else if(e.key===' '&&run.stage==='ready'){e.preventDefault();unlock();run.launch(angle);stopAim()}
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){stopAim();record();if(!modal&&run.stage==='firing')pause()}
    then=performance.now()
  });
  window.addEventListener('pagehide',record);
  const write=(el,s)=>{s=String(s);if(el.textContent!==s)el.textContent=s};
  let oldRound=0,oldScore=-1,oldBest=-1,oldSpeed=0;
  function syncHud(){
    if(oldScore!==run.score||oldBest!==best){
      oldScore=run.score;oldBest=best;
      for(const [el,n] of [[$('score'),run.score],[$('best'),Math.max(best,run.score)]]){
        write(el,n);el.style.fontSize=(String(n).length>6?19:25)+'px'
      }
    }
    if(run.round!==oldRound){
      write($('round'),oldRound=run.round);
      const r=(run.round-1)%5;
      [...$('progress').children].forEach((el,i)=>el.setAttribute('class',i===4?(r===4?'boss':''):(i<=r?'on':'')))
    }
    const live=run.stage==='firing',busy=run.stage!=='ready';
    $('recall').disabled=!live;
    if(oldSpeed!==speed){$('speed').setAttribute('aria-pressed',speed===2);oldSpeed=speed}
    $('skill-count').hidden=run.rewards===0;write($('skill-count'),run.rewards);
    $('hint').classList.toggle('live',busy||aiming);
    let guide=aiming?(cancel?'松手取消发射':keyboard?'方向键瞄准，空格发射':'松开发射 · 下滑至底部取消'):'滑动瞄准，松开发射';
    if(live)guide='场上 '+run.balls.length+' 颗　·　待发 '+run.left+' 颗';
    if(run.stage==='recalling')guide='正在回收弹球';
    if(run.stage==='moving')guide='本轮 '+run.combo+' 次连击';
    if(run.stage==='ready'&&!aiming&&run.round%5===0)guide='首领来袭！击败它可获得强化';
    write($('guide'),guide);
    const show=comboTimer>0&&lastCombo>=3&&live;
    $('combo').style.opacity=show?Math.min(1,comboTimer*4):0;
    if(show)write($('combo').firstElementChild,lastCombo)
  }
  function draw(){renderer.paint(run,aiming,angle,cancel)}
  function frame(ms){
    const dt=clamp((ms-then)/1000,0,.08);then=ms;
    if(!modal&&!document.hidden){
      frames++;
      const rate=run.stage==='firing'?speed:1;
      accumulator+=dt*rate;
      while(accumulator>=Physics.STEP){
        run.step(Physics.STEP);accumulator-=Physics.STEP;ticks++;
        if(run.stage==='choice'||run.stage==='over')break
      }
      renderer.update(dt);
      if(noticeTimer>0){
        noticeTimer=Math.max(0,noticeTimer-dt);
        $('notice').style.opacity=Math.min(1,noticeTimer*5)
      }
      comboTimer-=dt;
      syncHud();draw();
      if(run.stage==='choice')options();else if(run.stage==='over')over()
    }
    requestAnimationFrame(frame)
  }
  // Inspection only. Snapshots contain fresh copies and no handles into the simulation.
  Object.defineProperty(window,'__game',{value:Object.freeze({
    snapshot(){
      return {
        seed:run.seed,phase:modal||run.stage,stage:run.stage,round:run.round,
        score:run.score,best:Math.max(best,run.score),furthest,combo:run.combo,maxCombo:run.maxCombo,
        hits:run.totalHits,destroyed:run.destroyed,picked:run.picked,events:{...run.events},
        activeEffects:[...new Set(renderer.fx.map(e=>e.type))],
        hand:[...run.hand],count:run.count,active:run.balls.length,left:run.left,returned:run.returned,
        kinds:[...new Set(run.balls.map(b=>b.kind))],x:run.x,first:run.first,angle,aiming,
        aim:renderer.aimPts.map(p=>({...p})),speed,muted,bossWaves:[...run.bossWaves],
        offers:[...run.offers],levels:[...run.levels],rewards:run.rewards,recalls:run.recalls,
        bricks:run.bricks.filter(b=>b.hp>0).map(b=>({...b})),frames,ticks,elapsed:run.spent
      }
    }
  })});
  start();document.fonts.load('22px Digits','0123456789').then(()=>{Art.resetDigits();draw()});requestAnimationFrame(frame)
})();
