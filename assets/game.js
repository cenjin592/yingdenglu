(function () {
'use strict';
const $=id=>document.getElementById(id), cv=$('cv'), ctx=cv.getContext('2d'), W=960,H=540;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), lerp=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2;
let pixelScale=1;function resizeCanvas(){pixelScale=Math.min(2,Math.max(1,cv.clientWidth*(devicePixelRatio||1)/W));cv.width=Math.round(W*pixelScale);cv.height=Math.round(H*pixelScale)}window.addEventListener('resize',resizeCanvas);document.addEventListener('fullscreenchange',resizeCanvas);resizeCanvas();
const IMG={}, sound=window.ShadowSound, saved=window.ShadowSave, reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  var TERRAIN_WIDTH = 1300, TERRAIN_HEIGHT = 410;
  var LEVELS = [
    { name: '第一关 · 山野', bg: 'bg', w: 3400, goal: 3230, foes: [640, 1420, 2150, 2880], prefix: 'foe',
      terrain: [
        [0, 327], [95, 327], [145, 325], [200, 320], [240, 316],
        [257, 323], [267, 335], [283, 324], [300, 317], [330, 300],
        [345, 298], [365, 305], [382, 313], [420, 311], [470, 309],
        [530, 308], [615, 309], [680, 313], [718, 318], [735, 329],
        [760, 331], [815, 327], [855, 328], [898, 323], [925, 326],
        [1030, 327], [1047, 335], [1062, 342], [1076, 331], [1100, 321],
        [1120, 316], [1150, 328], [1185, 330], [1220, 324], [1300, 330]
      ] },
    { name: '第二关 · 洞窟', bg: 'bg2', w: 3000, goal: 2830, foes: [600, 1300, 2000, 2600], prefix: 'new',
      terrain: [
        [0, 302], [50, 302], [95, 297], [150, 297], [188, 298],
        [198, 306], [213, 338], [239, 334], [280, 333], [294, 329],
        [310, 314], [330, 295], [343, 292], [354, 298], [390, 299],
        [435, 297], [490, 296], [550, 295], [580, 291], [630, 293],
        [680, 296], [720, 290], [741, 300], [765, 290], [799, 288],
        [835, 284], [875, 282], [925, 279], [950, 272], [985, 270],
        [1015, 269], [1033, 275], [1050, 290], [1067, 293], [1084, 312],
        [1105, 328], [1128, 332], [1155, 330], [1200, 330], [1230, 328],
        [1270, 326], [1300, 322]
      ] },
    window.CliffLevel,
    {name:"第四关 · 古戏台",bg:"stage",w:960,goal:805,foes:[],terrain:[[0,328],[1300,328]],boss:true}
  ];

  var CONTACT = {
    hero_idle: [715, 801, 56], hero_walkA: [770, 804], hero_walkC: [636, 803], hero_atk: [548, 803],
    foe_idle: [668, 804, 255], foe_walk: [659, 802, 325], foe_bite: [673, 804],
    new_idle: [763, 804], new_walk: [735, 801], new_bite: [722, 804]
  };


const names=LEVELS.map(l=>l.name);
const chapters=[
  {intro:'跟随风中的三点金光，寻回散落的火种。',story:'山野的风渐渐停了。聚拢的灯火照亮了通往洞窟的路。',task:'寻回三枚火种'},
  {intro:'借灯光辨认石壁上的灯座，靠近按 E 点亮。',story:'洞窟的石壁重新泛起微光。山的另一侧，影猴守着通天之路。',task:'点亮三盏石灯'},
  {intro:'踏过天堑。松裂的石阶会短暂坍塌，抵达右上洞口。',story:'越过天堑，古戏台的轮廓浮现。困住众影的吞灯魇就在幕上。',task:'抵达右上洞口'},
  {intro:'吞灯魇镇守戏台。躲开蓄力攻击，夺回最后的灯火。',story:'四盏灯火齐明，古镇的长街再度醒来。',task:'击败吞灯魇'}
];
let level=0,WORLD=LEVELS[0],state='loading',hero={},foes=[],cam={x:0,y:0};
let keys={},blockedKeys=new Set(),checkpoint=0,spawnTime=0,spawnSide=1,jumpBuffer=0,dropRequested=false,coyoteTime=0;
let sceneTime=0,shake=0,banner=0,hitstop=0,energy=0,heals=0,stats={},objectives=[],orbs=[],particles=[],trails=[],crumbles=[],hazards=[],notice='',noticeT=0,ultimateT=0;
let endingTimer=0,endingToken=0;
const ATTACKS=[
  {name:'横斩',duration:.29,cd:.33,hit:.18,range:184,damage:1,angle:-.02},
  {name:'挑月',duration:.34,cd:.38,hit:.20,range:192,damage:1,angle:-.23},
  {name:'破影',duration:.46,cd:.57,hit:.25,range:220,damage:2,angle:.15}
];
function load(name,src){
  return new Promise(resolve=>{let img=new Image();img.onload=()=>{IMG[name]=img;resolve(true)};img.onerror=()=>{console.warn('素材未加载',src);resolve(false)};img.src=src});
}
function terrainY(x){
  const u=clamp(x*TERRAIN_WIDTH/WORLD.w,0,TERRAIN_WIDTH), p=WORLD.terrain;
  for(let i=1;i<p.length;i++)if(u<=p[i][0])return lerp(p[i-1][1],p[i][1],(u-p[i-1][0])/(p[i][0]-p[i-1][0]))*H/TERRAIN_HEIGHT;
  return p[p.length-1][1]*H/TERRAIN_HEIGHT;
}
function ground(f){return WORLD.platforms?f.footY:terrainY(f.x)}
function deltaY(f){return Math.abs(hero.footY-ground(f))}
function mkFoe(x,prefix){
 return {x,prefix,hp:3,maxhp:3,hurt:0,vx:0,dead:0,phase:'idle',cd:.65+Math.random()*.5,wind:0,bite:0,biteHit:false,facing:-1,step:0,walkDir:0};
}
function notify(msg,t=2.4){notice=msg;noticeT=t}
function releaseControls(){Object.keys(keys).forEach(k=>{if(keys[k])blockedKeys.add(k)});keys={};jumpBuffer=0;dropRequested=false}
function placeAtCheckpoint(){
  const p=WORLD.checkpoints[checkpoint];hero.x=p.x;hero.platform=p.platform;hero.lastPlatform=p.platform;hero.footY=WORLD.surfaceY(p.platform,p.x);hero.vy=0;hero.yOff=0;hero.onGround=true;
}
function loadLevel(i){
  for(const p of LEVELS[2].platforms)p.disabled=false;
  level=i;WORLD=LEVELS[i];cam={x:0,y:0};shake=0;sceneTime=0;hitstop=0;energy=0;heals=0;ultimateT=0;noticeT=0;
  hero={x:150,hp:3,maxhp:3,facing:1,vy:0,footY:0,onGround:true,yOff:0,hurt:0,atkT:0,atkCd:0,combo:0,chainT:0,queued:false,hasHit:false,dash:0,dashCd:0,dashDir:1,trailT:0,step:0,moving:false,walkDir:0,platform:null,lastPlatform:null};
  foes=WORLD.foes.map(x=>mkFoe(x,WORLD.prefix));checkpoint=0;spawnTime=1.5;spawnSide=1;jumpBuffer=0;dropRequested=false;coyoteTime=0;
  stats={time:0,kills:0,flames:0,damage:0,ultimates:0};
  objectives=[];orbs=[];particles=[];trails=[];hazards=[];crumbles=[];
  if(WORLD.platforms){placeAtCheckpoint();crumbles=[5,10,12,34,37].map(index=>({p:WORLD.platforms[index],timer:0,phase:'solid',delay:index===5?1.35:.85}))}
  else hero.footY=terrainY(hero.x);
  if(level===0)objectives=[420,1450,2480].map(x=>({x,y:terrainY(x)-63,type:'fire',done:false}));
  if(level===1){
    objectives=[770,1630,2440].map(x=>({x,y:terrainY(x)-60,type:'seal',done:false}));
    hazards=[1060,2180].map(x=>({x,kind:'rock',phase:'idle',timer:0,cool:0}));
  }
  if(WORLD.boss){
    let b=mkFoe(730,'boss');Object.assign(b,{hp:24,maxhp:24,cd:1.25,mode:'idle',wind:0,pattern:0,phaseTwo:false,attackX:0,age:0,stagger:0});foes=[b];
    // 戏台灯座提供第一轮灯火，首领受击也会释放火种。
    orbs=[{x:260,y:terrainY(260)-85,life:Infinity,age:0,value:25},{x:480,y:terrainY(480)-85,life:Infinity,age:0,value:25},{x:620,y:terrainY(620)-85,life:Infinity,age:0,value:25}];
  }
  banner=2.6;notify(chapters[i].intro,5.0);
}
function startLevel(i){
  if(!Number.isInteger(i)||i<0||i>=LEVELS.length)return;
  clearTimeout(endingTimer);endingToken++;$('endScene').className='';$('endScene').setAttribute('aria-hidden','true');$('endLamps').replaceChildren();releaseControls();
  loadLevel(i);saved.start(i);state='play';$('over').classList.remove('show');$('hint').hidden=false;$('pause').disabled=false;sound.start(i);updateHint();document.activeElement?.blur();
}
function fmtTime(t){const s=Math.floor(t);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function showPanel(kind,options={}){
  state=kind;releaseControls();let menu=kind==='menu',paused=kind==='pause',choose=kind==='choose',settings=kind==='settings',lost=kind==='lose',final=kind==='win',clear=kind==='clear';
  $('over').classList.add('show');$('hint').hidden=true;$('pause').disabled=kind!=='pause';
  $('lamps').hidden=settings||choose;$('rating').hidden=true;$('stats').hidden=true;$('chooser').hidden=!choose;$('settings').hidden=!(paused||settings);
  $('chapter').textContent=(menu||settings||choose)?'非遗皮影 · 影灯录':WORLD.name;
  $('ovt').textContent=menu?'影灯录':paused?'暂歇片刻':choose?'选一幕':settings?'声音设置':lost?'灯灭了':final?'全部通关':'通关成功';
  $('ovs').textContent=menu?(saved.data.started?'续接灯火，或重启已解锁的篇章。':'灯灭影散，执剑寻回四幕灯火。'):paused?'影戏暂歇，灯火仍明。':choose?'完成前一关即可开启下一幕。':settings?'调整配乐和音效音量。':lost?'重燃灯火，再战此关。':chapters[level].story;
  const lit=menu||choose||settings?(saved.data.completed?4:saved.data.unlocked):paused||lost?level:level+1;
  document.querySelectorAll('#lamps img').forEach((img,i)=>img.className=i<lit?'lit'+((clear||final)&&i===level?' new':''):'');
  const b=$('ovb'),s=$('secondary'),t=$('tertiary');b.hidden=false;s.hidden=false;t.hidden=false;
  if(menu){b.textContent=saved.data.started?'继续游戏':'开始游戏';s.textContent='关卡选择';t.textContent='片头动画'}
  else if(paused){b.textContent='继续游戏';s.textContent='重试本关';t.textContent='游戏菜单'}
  else if(choose){b.textContent='返回菜单';s.hidden=true;t.hidden=true;renderChooser()}
  else if(settings){b.textContent='返回菜单';s.hidden=true;t.hidden=true}
  else if(lost){b.textContent='重试本关';s.textContent='关卡选择';t.textContent='游戏菜单'}
  else if(final){b.textContent='再玩一次';s.textContent='关卡选择';t.textContent='游戏菜单'}
  else {b.textContent='下一关';s.textContent='重玩本关';t.textContent='游戏菜单'}
  if(menu){$('keytip').textContent=saved.persistent?'进度自动保存 · Enter 确认':'当前浏览器未允许长期存档 · Enter 确认'}
  else $('keytip').textContent=paused?'Esc 继续 · M 静音':'Enter 确认';
  if(clear||final||lost){
    const stars=options.stars||0;$('rating').hidden=lost;$('rating').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
    $('stats').hidden=false;$('stats').replaceChildren();
    [[fmtTime(stats.time),'用时'],[stats.kills,'击败'],[stats.flames,'灯火'],[stats.damage,'受伤']].forEach(([val,label])=>{
      const box=document.createElement('span'),bold=document.createElement('b');bold.textContent=val;box.append(bold,document.createTextNode(label));$('stats').append(box);
    });
  }
  b.focus({preventScroll:true});
}
function renderChooser(){
  $('chooser').replaceChildren();
  names.forEach((name,i)=>{let b=document.createElement('button'),info=document.createElement('small');b.type='button';b.disabled=i>saved.data.unlocked;b.textContent=name;info.textContent=b.disabled?'未解锁':saved.data.best[i]?'★'.repeat(saved.data.best[i].stars)+'  '+fmtTime(saved.data.best[i].time):'未通关';b.append(info);b.addEventListener('click',()=>startLevel(i));$('chooser').append(b)});
}
function toMenu(){clearTimeout(endingTimer);endingToken++;$('endScene').className='';$('endScene').setAttribute('aria-hidden','true');$('endLamps').replaceChildren();sound.finish();showPanel('menu')}
function pauseGame(){if(state!=='play')return;sound.pause();showPanel('pause')}
function unpause(){if(state!=='pause')return;state='play';releaseControls();$('over').classList.remove('show');$('hint').hidden=false;$('pause').disabled=false;sound.unpause();document.activeElement?.blur()}
function proceed(){
  if(state==='menu')startLevel(saved.data.started?saved.data.current:0);
  else if(state==='pause')unpause();
  else if(state==='clear')startLevel(level+1);
  else if(state==='lose')startLevel(level);
  else if(state==='win')startLevel(0);
  else if(state==='choose'||state==='settings')toMenu();
  else if(state==='ending')finishEnding();
}
function finalStars(){return 1+(stats.damage<=2?1:0)+(stats.damage===0||stats.flames>=3?1:0)}
function result(outcome){
  if(state!=='play')return;
  releaseControls();shake=0;banner=0;noticeT=0;
  if(outcome==='lose'){sound.finish('fall');showPanel('lose');return}
  let stars=finalStars();saved.clear(level,{...stats,stars});
  sound.finish(outcome==='win'?'finale':'clear');
  if(outcome==='win')startEnding(stars);
  else showPanel('clear',{stars});
}
function startEnding(stars){
  state='ending';$('hint').hidden=true;$('pause').disabled=true;$('endScene').className='show';$('endScene').setAttribute('aria-hidden','false');
  $('endLamps').replaceChildren();
  for(let i=0;i<4;i++){let img=new Image();img.src='images/lamp.webp';img.style.left=(25+i*15)+'%';img.style.animationDelay=(i*.26)+'s';$('endLamps').append(img)}
  $('endCaption').textContent='失落的灯火，终于循着影子归来……';
  let token=++endingToken;setTimeout(()=>{if(state==='ending'&&token===endingToken){$('endScene').classList.add('illuminate');$('endCaption').textContent='一灯照万影，万影归一灯。古镇戏幕再开。'}},1300);
  $('endSkip').focus({preventScroll:true});endingTimer=setTimeout(()=>{if(token===endingToken&&state==='ending')finishEnding(stars)},5600)
}
function finishEnding(stars=finalStars()){
  if(state!=='ending')return;clearTimeout(endingTimer);endingToken++;endSkip.hidden=true;endLamps.replaceChildren();endCaption.textContent='一灯照万影，万影归一灯。古镇戏幕再开。';$('endScene').classList.add('illuminate');showPanel('win',{stars})
}
$('ovb').onclick=proceed;
$('secondary').onclick=()=>{if(state==='pause'||state==='clear')startLevel(level);else showPanel('choose')};
$('tertiary').onclick=()=>{if(state==='menu')location.href='index.html';else toMenu()};
$('pause').onclick=()=>{pauseGame();$('pause').blur()};
$('full').onclick=()=>{if(document.fullscreenElement){document.exitFullscreen?.().catch(()=>{})}else document.documentElement.requestFullscreen?.().catch(()=>{});$('full').blur()};
$('endSkip').onclick=()=>finishEnding();
for(const [id,key,val] of [['musicRange','music','musicVal'],['effectRange','effects','effectVal']]){let input=$(id);input.value=saved.data[key];$(val).textContent=input.value+'%';input.oninput=()=>{saved.data[key]=+input.value;$(val).textContent=input.value+'%';sound.volumes()}}
function movementDirection(){return (keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)}
const GAME_KEYS=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','Space','ShiftLeft','ShiftRight','KeyK','KeyE','KeyM','Escape']);
window.addEventListener('keydown',e=>{
  if(e.code==='KeyM'&&!e.repeat&&e.target?.tagName!=='INPUT'){e.preventDefault();sound.toggle();return}
  if(e.code==='Escape'&&!e.repeat){e.preventDefault();if(state==='play')pauseGame();else if(state==='pause')unpause();else if(state==='choose'||state==='settings')toMenu();else if(state==='ending')finishEnding();return}
  if(state!=='play'){
    if(e.code==='Enter'&&!e.repeat&&e.target?.tagName!=='INPUT'&&e.target?.tagName!=='BUTTON'){e.preventDefault();proceed()}
    if(e.code==='Space'&&e.target?.tagName!=='INPUT'&&e.target?.tagName!=='BUTTON')e.preventDefault();
    return;
  }
  if(e.target?.tagName==='BUTTON'&&['Enter','Space'].includes(e.code))return;
  if(GAME_KEYS.has(e.code))e.preventDefault();
  if(e.repeat||blockedKeys.has(e.code)||keys[e.code])return;
  keys[e.code]=true;
  if(e.code==='KeyW'||e.code==='ArrowUp')jumpBuffer=.15;
  if(e.code==='KeyS'||e.code==='ArrowDown')dropRequested=true;
  if(e.code==='KeyJ'||e.code==='Space')attack();
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')dodge();
  if(e.code==='KeyK')ultimate();
  if(e.code==='KeyE')interact();
});
window.addEventListener('keyup',e=>{keys[e.code]=false;blockedKeys.delete(e.code)});
window.addEventListener('blur',()=>{keys={};blockedKeys.clear();jumpBuffer=0;dropRequested=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')pauseGame()});
function attack(){
  if(state!=='play'||hero.dash>0)return;
  if(hero.atkCd>0){if(hero.atkCd<.30)hero.queued=true;return}
  hero.combo=hero.chainT>0?hero.combo%3+1:1;
  const a=ATTACKS[hero.combo-1];hero.facing=movementDirection()||hero.facing;
  hero.atkT=a.duration;hero.atkCd=a.cd;hero.chainT=a.cd+.55;hero.hasHit=false;hero.queued=false;sound.swing(hero.combo);
}
function dodge(){
  if(hero.dashCd>0||state!=='play')return;
  hero.dashDir=movementDirection()||hero.facing;hero.facing=hero.dashDir;
  hero.dash=.20;hero.dashCd=.90;hero.atkT=0;hero.atkCd=.1;hero.queued=false;hero.chainT=0;hero.trailT=0;sound.effect('dash');
}
function burst(x,y,count=15,color='#e5ac5b',ink=false){
  if(reduceMotion.matches)count=Math.max(3,Math.floor(count*.33));
  for(let i=0;i<count;i++){
    let a=Math.random()*TAU,spd=40+Math.random()*210,life=.24+Math.random()*.5;
    particles.push({x,y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd-40,life,max:life,size:ink?2+Math.random()*6:1+Math.random()*3.3,color,ink});
  }
  if(particles.length>340)particles.splice(0,particles.length-340);
}
function spawnOrb(x,y,value=25){orbs.push({x,y,life:14,age:0,value});burst(x,y,8,'#ffd582')}
function collect(value){
  energy=Math.min(100,energy+value);stats.flames++;heals++;sound.effect('spark',.98+Math.random()*.11);burst(hero.x,hero.footY-60,9,'#ffdb87');
  if(heals>=3){heals=0;if(hero.hp<hero.maxhp){hero.hp++;notify('灯火护身 · 恢复一盏生命',2)}}
  if(energy===100)notify('灯火已满 · 按 K 释放万影归灯',3);
}
function hitFoe(f,damage,dir){
  if(f.hp<=0||f.spawning>0)return;
  f.hp=Math.max(0,f.hp-damage);f.hurt=.18;f.vx=dir*(WORLD.platforms?175:175);
  if(f.prefix!=='boss'){f.phase='idle';f.wind=0;f.bite=0;}
  const y=ground(f)-(f.prefix==='boss'?115:64);
  shake=Math.max(shake,damage>1?1.1:.55);hitstop=Math.max(hitstop,damage>1?.055:.032);
  burst(f.x,y,damage>1?22:12,'#f8c36b');burst(f.x,y,8,'#24140d',true);sound.effect('impact',damage>1?.84:1);
  if(f.prefix==='boss'){
    if(damage>=2&&(!f.staggerLock||f.staggerLock<=0)){f.stagger=.24;f.mode='stagger';f.cd=.6;f.wind=0;f.staggerLock=2.4}
    // 每损失三点生命释放一枚火种。
    if(Math.floor((f.hp+damage)/3)>Math.floor(f.hp/3)&&f.hp>0)spawnOrb(f.x-dir*55,y,26);
  }
  if(f.hp===0){f.dead=1.4;stats.kills++;spawnOrb(f.x,y, f.prefix==='boss'?50:25);burst(f.x,y,22,'#24120a',true);sound.effect('fall')}
}
function swing(){
  let a=ATTACKS[hero.combo-1],rage=hero.combo===3;
  for(const f of foes){
    if(f.hp<=0||(f.spawning||0)>0)continue;
    const dx=(f.x-hero.x)*hero.facing,range=(WORLD.platforms?a.range*.70:a.range)+(f.prefix==='boss'?62:0);
    if(dx>=-25&&dx<=range&&deltaY(f)<(WORLD.platforms?(hero.combo===2?103:81):(hero.combo===2?150:115)))hitFoe(f,a.damage,hero.facing);
  }
  if(rage&&WORLD.boss)burst(hero.x+hero.facing*110,hero.footY-75,8,'#ffe19c');
}
function ultimate(){
  if(energy<100){notify('灯火不足 · 收集金色火种',1.4);return}
  energy=0;ultimateT=1.35;hero.hurt=Math.max(hero.hurt,1.65);hero.atkT=0;hero.atkCd=.3;hero.queued=false;hero.chainT=0;
  stats.ultimates++;sound.effect('ultimate');notify('万影归灯',1.4);shake=1.3;
  const view=W/(WORLD.zoom||1),viewH=H/(WORLD.zoom||1);
  for(let f of foes)if(f.hp>0&&f.x>=cam.x-30&&f.x<=cam.x+view+30&&(!WORLD.platforms||f.footY>=cam.y-60&&f.footY<=cam.y+viewH+80))hitFoe(f,f.prefix==='boss'?5:4,Math.sign(f.x-hero.x)||hero.facing);
  if(hero.hp<hero.maxhp)hero.hp++;
  burst(hero.x,hero.footY-50,40,'#ffe5a2');
}
function damageHero(sourceX){
  if(state!=='play'||hero.hp<=0||hero.hurt>0||hero.dash>0||ultimateT>0)return false;
  hero.hp--;stats.damage++;hero.hurt=1.0;let dir=sourceX<hero.x?1:-1;
  if(WORLD.platforms)WORLD.move(hero,dir*34,0,0,false);else{hero.x=clamp(hero.x+dir*46,70,WORLD.w-70);if(hero.onGround||hero.footY>terrainY(hero.x)){hero.footY=terrainY(hero.x);hero.vy=0;hero.onGround=true}}
  shake=1.25;sound.effect('hurt');burst(hero.x,hero.footY-60,14,'#a73e25',true);return true
}
function interact(){
  if(level!==1)return;
  let seal=objectives.find(o=>!o.done&&Math.abs(o.x-hero.x)<105&&Math.abs(o.y-(hero.footY-60))<120);
  if(seal){seal.done=true;collect(25);sound.effect('gong',1.18);notify('石灯已亮 '+doneObjectives()+' / '+objectives.length,2)}
  else notify('靠近未点亮的石灯，再按 E',1.5)
}
function doneObjectives(){return objectives.filter(o=>o.done).length}
function readyExit(){return doneObjectives()===objectives.length}
function updateObjects(dt){
  if(level===0)for(let o of objectives)if(!o.done&&Math.abs(o.x-hero.x)<65&&Math.abs(o.y-(hero.footY-65))<85){o.done=true;collect(25);notify('火种 '+doneObjectives()+' / '+objectives.length,1.8)}
  for(let o of orbs){
    o.age+=dt;o.life-=dt;
    const dx=hero.x-o.x,dy=hero.footY-62-o.y,d=Math.hypot(dx,dy);
    if(d<165){let speed=250+(165-d)*3;if(d<20){o.life=0;collect(o.value);continue}o.x+=dx/d*speed*dt;o.y+=dy/d*speed*dt}
  }
  orbs=orbs.filter(o=>o.life>0);
  if(level===1)for(let h of hazards){
    if(h.phase==='idle'){h.cool=Math.max(0,h.cool-dt);if(!h.cool&&Math.abs(h.x-hero.x)<190){h.phase='warn';h.timer=.95;sound.effect('gong',.77)}}
    else if(h.phase==='warn'){h.timer-=dt;if(h.timer<=0){h.phase='fall';h.timer=.34}}
    else if(h.phase==='fall'){h.timer-=dt;if(h.timer<=0){h.phase='spent';h.timer=.38;burst(h.x,terrainY(h.x),24,'#573e27',true);shake=Math.max(shake,.45);sound.effect('impact',.65);if(Math.abs(h.x-hero.x)<70&&hero.yOff<95)damageHero(h.x)}}
    else {h.timer-=dt;if(h.timer<=0){h.phase='idle';h.cool=4.5}}
  }
  if(WORLD.platforms)for(let c of crumbles){
    if(c.phase==='solid'&&hero.onGround&&hero.platform===c.p){c.phase='warn';c.timer=c.delay;sound.effect('gong',1.55);notify('石阶松裂 · 快跳离开',1.2)}
    else if(c.phase==='warn'){c.timer-=dt;if(c.timer<=0){c.phase='gone';c.timer=2.7;c.p.disabled=true;let x=(c.p.left+c.p.right)/2,y=WORLD.surfaceY(c.p,x);burst(x,y,22,'#775237',true);if(hero.platform===c.p){hero.platform=null;hero.onGround=false;hero.footY+=4;hero.vy=50}sound.effect('impact',.74)}}
    else if(c.phase==='gone'){c.timer-=dt;if(c.timer<=0){c.phase='solid';c.p.disabled=false}}
  }
}
function updateParticles(dt){
  for(let p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.ink?210:100)*dt;p.vx*=Math.pow(.13,dt)}
  particles=particles.filter(p=>p.life>0);
  for(let t of trails)t.life-=dt;trails=trails.filter(t=>t.life>0);
}
function moveHero(dt,dir){
  if(dir&&hero.atkT<=0&&hero.dash<=0)hero.facing=dir;
  if(hero.dash>0){
    hero.dash-=dt;hero.trailT-=dt;
    if(hero.trailT<=0){hero.trailT=.035;trails.push({x:hero.x,y:hero.footY,facing:hero.facing,life:.22})}
    dir=hero.dashDir;
  }
  let dashing=hero.dash>0;
  if(WORLD.platforms){
    const drop=dropRequested&&hero.onGround&&!dashing,leap=!drop&&!dashing&&jumpBuffer>0&&(hero.onGround||coyoteTime>0);
    dropRequested=false;jumpBuffer=leap?0:Math.max(0,jumpBuffer-dt);coyoteTime=drop||leap?0:hero.onGround?.09:Math.max(0,coyoteTime-dt);
    if(leap)sound.effect('leap');
    if(!leap&&!keys.KeyW&&!keys.ArrowUp&&hero.vy<-470)hero.vy=-470;
    let speed=dashing?790:WORLD.speed*(hero.atkT>0?.58:1)*(hero.hurt>0?.87:1);
    if(dashing&&Math.abs(hero.vy)>200)hero.vy*=Math.pow(.12,dt);
    WORLD.move(hero,dir*speed*dt,dt,leap?WORLD.jump:0,drop);
    let floor=WORLD.supportBelow(hero.x,hero.footY);hero.yOff=floor===null?140:Math.max(0,floor-hero.footY);
    for(let i=checkpoint+1;i<WORLD.checkpoints.length;i++)if(hero.platform===WORLD.checkpoints[i].platform){checkpoint=i;notify('灯火路标 · 已点亮',2);sound.effect('spark')}
    if(hero.footY>WORLD.h+100){
      hero.hp--;stats.damage++;sound.effect('hurt');hero.dash=0;hero.queued=false;hero.chainT=0;
      if(hero.hp>0){placeAtCheckpoint();cam.x=clamp(hero.x-W/WORLD.zoom*.42,0,WORLD.w-W/WORLD.zoom);hero.hurt=1.3;hero.atkT=0;hero.atkCd=0;jumpBuffer=0;coyoteTime=0;foes=[];spawnTime=1.5;spawnSide=1;notify('灯火路标 · 已返回',2)}
    }
  }else{
    let speed=dashing?820:265*(hero.atkT>0?.43:1)*(hero.hurt>0?.87:1);
    hero.x=clamp(hero.x+dir*speed*dt,70,WORLD.w-70);
    if(!WORLD.boss&&!readyExit()&&hero.x>WORLD.goal-20){hero.x=WORLD.goal-20;if(noticeT<=0)notify(level===0?'还需收集 '+(3-doneObjectives())+' 枚火种':'还需点亮 '+(3-doneObjectives())+' 盏石灯',2.1)}
    const gy=terrainY(hero.x);
    if(jumpBuffer>0&&hero.onGround&&!dashing){hero.vy=-790;hero.onGround=false;jumpBuffer=0;sound.effect('leap')}
    jumpBuffer=Math.max(0,jumpBuffer-dt);dropRequested=false;
    if(hero.onGround)hero.footY=gy;
    else{hero.vy+=2600*dt;hero.footY+=hero.vy*dt;if(hero.footY>=gy){hero.footY=gy;hero.vy=0;hero.onGround=true}}
    hero.yOff=Math.max(0,gy-hero.footY);
  }
}
function updateFoes(dt){
 for(const f of foes){
   if(f.dead>0){f.dead-=dt;continue}if(f.hp<=0)continue;
   f.hurt=Math.max(0,f.hurt-dt);f.cd=Math.max(0,f.cd-dt);
   const d=hero.x-f.x,dir=Math.sign(d)||f.facing,old=f.x;
   if(f.hurt>0){f.x+=f.vx*dt;f.vx*=Math.pow(.008,dt)}
   else if(f.wind>0){f.wind-=dt;if(f.wind<=0){f.bite=.23;f.biteHit=false;f.phase='bite'}}
   else if(f.bite>0){
     f.bite-=dt;f.x+=f.facing*235*dt;
     if(!f.biteHit&&Math.abs(f.x-hero.x)<100&&hero.yOff<55){f.biteHit=true;damageHero(f.x)}
     if(f.bite<=0){f.cd=1.12+Math.random()*.5;f.phase='idle'}
   }else if(Math.abs(d)<440){
     if(!f.alerted){f.alerted=true;sound.roar(false)}
     f.facing=dir;
     if(f.cd<=0&&Math.abs(d)<175){f.wind=.46;f.phase='idle';sound.roar(true)}
     else if(Math.abs(d)>100){f.x+=dir*92*dt;f.phase='walk'}else f.phase='idle';
   }else f.phase='idle';
   f.x=clamp(f.x,60,WORLD.w-60);let dx=f.x-old;
   if(f.phase==='walk'&&dx){let nd=Math.sign(dx);if(f.walkDir!==nd)f.step=0;f.step+=Math.abs(dx);f.walkDir=nd}else f.walkDir=0;
 }
}
function updateMonkeys(dt){
  foes=foes.filter(f=>f.dead>0||f.hp>0&&f.footY<WORLD.h+100);
  spawnTime-=dt;
  if(spawnTime<=0&&foes.length<3){
    let side=spawnSide,entrance=WORLD.spawnNear(hero,side);
    if(!entrance)entrance=WORLD.spawnNear(hero,side=-side);
    spawnTime=entrance?2.9:.6;
    if(entrance){let f=mkFoe(entrance.x,'monkey');Object.assign(f,{hp:2,maxhp:2,footY:entrance.y,vy:0,platform:entrance.platform,onGround:true,facing:-side,spawning:.4,walking:false,airVX:0,age:0});foes.push(f);sound.roar(false);spawnSide=-side}
  }
  for(let f of foes){
    if(f.hp<=0){f.dead-=dt;continue}if(f.spawning>0){f.spawning-=dt;continue}
    f.age+=dt;f.cd=Math.max(0,f.cd-dt);f.hurt=Math.max(0,f.hurt-dt);
    let d=hero.x-f.x,high=Math.abs(f.footY-hero.footY),dx=0,lift=0;f.walking=false;
    if(f.hurt>0){dx=f.vx*dt;f.vx*=Math.pow(.008,dt)}
    else if(f.bite>0){dx=f.facing*300*dt}
    else if(f.wind>0){f.wind-=dt;if(f.wind<=0){f.bite=.26;f.biteHit=false}}
    else if(!f.onGround)dx=f.airVX*dt;
    else if(f.cd<=0&&Math.abs(d)<102&&high<62){f.facing=Math.sign(d)||f.facing;f.wind=.43;sound.roar(true)}
    else if(f.platform===hero.lastPlatform){if(Math.abs(d)>56)dx=Math.sign(d)*Math.min(Math.abs(d)-56,190*dt)}
    else if(f.platform&&!f.platform.disabled){const leap=WORLD.routeTo(f.platform,hero.lastPlatform,f.x,hero.x);if(leap){let approach=leap.from-f.x;if(Math.abs(approach)>3)dx=Math.sign(approach)*Math.min(Math.abs(approach),195*dt);else{f.x=leap.from;f.footY=WORLD.surfaceY(f.platform,f.x);f.airVX=leap.vx;lift=WORLD.monkeyJump}}}
    if(dx&&!f.bite&&!f.hurt)f.facing=Math.sign(dx);if(lift&&f.airVX)f.facing=Math.sign(f.airVX);
    f.walking=f.onGround&&dx!==0&&!f.bite&&!f.hurt&&!f.wind;WORLD.move(f,dx,dt,lift,false);
    if(f.bite>0){let toward=(hero.x-f.x)*f.facing;if(!f.biteHit&&toward>-18&&toward<69&&Math.abs(hero.footY-f.footY)<60){f.biteHit=true;damageHero(f.x)}f.bite-=dt;if(f.bite<=0)f.cd=1.24+Math.random()*.4}
  }
}
function updateBoss(dt){
  const f=foes[0];if(!f||f.hp<=0){if(f)f.dead=Math.max(0,f.dead-dt);return}
  f.age+=dt;f.hurt=Math.max(0,f.hurt-dt);f.staggerLock=Math.max(0,(f.staggerLock||0)-dt);
  if(!f.phaseTwo&&f.hp<=f.maxhp/2){f.phaseTwo=true;notify('吞灯魇 · 狂怒',2.5);sound.roar(true);burst(f.x,terrainY(f.x)-120,28,'#ca3d21')}
  const speed=f.phaseTwo?1.24:1;
  if(f.mode==='stagger'){f.stagger-=dt;if(f.stagger<=0){f.mode='idle';f.cd=.63}return}
  if(f.mode==='wind'){
    f.wind-=dt;
    if(f.wind<=0){
      f.mode='attack';f.attackT=f.pattern===0?.43:f.pattern===1?.62:.34;f.biteHit=false;sound.effect('gong',f.pattern===1?.7:.9);
      if(f.pattern===1){f.waveX=f.x;f.waveAge=0}
      if(f.pattern===2){burst(f.attackX,terrainY(f.attackX)-45,30,'#d65025');shake=.7;if(Math.abs(hero.x-f.attackX)<91&&hero.yOff<105)damageHero(f.attackX)}
    }
  }else if(f.mode==='attack'){
    f.attackT-=dt;
    if(f.pattern===0){f.x=clamp(f.x+f.facing*570*dt*speed,115,WORLD.w-115);if(!f.biteHit&&Math.abs(hero.x-f.x)<118&&hero.yOff<85){f.biteHit=true;damageHero(f.x)}}
    if(f.pattern===1){f.waveAge+=dt;f.waveX+=f.facing*650*dt*speed;if(!f.biteHit&&Math.abs(hero.x-f.waveX)<57&&hero.yOff<58){f.biteHit=true;damageHero(f.waveX)}}
    if(f.attackT<=0){f.mode='recover';f.cd=f.phaseTwo?.78:1.04;f.pattern=(f.pattern+1)%3}
  }else if(f.mode==='recover'){f.cd-=dt;if(f.cd<=0){f.mode='idle';f.cd=.38}}
  else{
    let d=hero.x-f.x;f.facing=Math.sign(d)||f.facing;f.cd-=dt;
    if(Math.abs(d)>190&&f.pattern===0)f.x=clamp(f.x+f.facing*82*dt*speed,115,WORLD.w-115);
    if(f.cd<=0){f.mode='wind';f.windMax=f.pattern===2?.88:.78;f.wind=f.windMax/speed;f.attackX=clamp(hero.x,90,WORLD.w-90);sound.roar(true)}
  }
}
function update(dt){
  sceneTime+=dt;stats.time+=dt;if(noticeT>0)noticeT-=dt;if(banner>0)banner-=dt;if(ultimateT>0)ultimateT=Math.max(0,ultimateT-dt);
  if(shake>0)shake=Math.max(0,shake-dt*5);
  updateParticles(dt);
  if(hitstop>0){hitstop-=dt;return}
  const old=hero.x,dir=movementDirection();
  hero.hurt=Math.max(0,hero.hurt-dt);hero.dashCd=Math.max(0,hero.dashCd-dt);hero.chainT=Math.max(0,hero.chainT-dt);
  moveHero(dt,dir);hero.moving=Math.abs(hero.x-old)>0.05;
  if(hero.moving&&hero.onGround){if(hero.walkDir!==dir)hero.step=0;hero.step+=Math.abs(hero.x-old);hero.walkDir=dir}
  if(hero.atkT>0){hero.atkT=Math.max(0,hero.atkT-dt);if(!hero.hasHit&&hero.atkT<ATTACKS[hero.combo-1].hit){hero.hasHit=true;swing()}}
  hero.atkCd=Math.max(0,hero.atkCd-dt);if(hero.queued&&hero.atkCd===0){hero.queued=false;attack()}
  const viewW=W/(WORLD.zoom||1);cam.x+= (clamp(hero.x-viewW*(WORLD.platforms?.42:.38),0,Math.max(0,WORLD.w-viewW))-cam.x)*Math.min(1,dt*8);
  if(WORLD.platforms){const viewH=H/WORLD.zoom;cam.y+=(clamp(hero.footY-viewH*.69,0,Math.max(0,WORLD.h-viewH))-cam.y)*Math.min(1,dt*6)}
  if(hero.hp>0){if(WORLD.boss)updateBoss(dt);else if(WORLD.platforms)updateMonkeys(dt);else updateFoes(dt);updateObjects(dt)}
  if(hero.hp<=0)result('lose');
  else if(WORLD.boss&&foes[0].hp<=0){
    // 保留首领消散和拾取最后灯火的时间。
    if(foes[0].dead<=.12)result('win')
  }else if(!WORLD.boss&&hero.x>=WORLD.goal&&readyExit()&&(!WORLD.platforms||hero.platform===WORLD.exit))result('clear');
}
function updateHint(){
  $('hint').textContent=level===1?'A/D 行走　W 跳跃　J 连斩　Shift 闪避　E 点灯　K 大招　Esc 暂停':level===2?'A/D 行走　W 轻按小跳 / 长按高跳　S 下落　J 连斩　Shift 闪避　K 大招':'A/D 行走　W 跳跃　J / 空格 连斩　Shift 闪避　K 万影归灯　Esc 暂停';
}

/* ---------- 画面：原作皮影素材、可读的动作反馈与实景灯火 ---------- */
function label(text,x,y,size=14,color='#eacba0',align='left'){
 ctx.font=size+'px "KaiTi","STKaiti","SimSun",serif';ctx.textAlign=align;ctx.textBaseline='middle';
 ctx.save();ctx.shadowColor='#140a03';ctx.shadowBlur=5;ctx.fillStyle=color;ctx.fillText(text,x,y);ctx.restore()
}
function glow(x,y,r,color='rgba(255,180,66,.65)'){
  if(r<=0)return;let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(255,156,45,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
}
function terrainAngle(x,s){return clamp(Math.atan2(terrainY(x+s)-terrainY(x-s),s*2),-.45,.45)}
function drawBg(){let img=IMG[WORLD.bg];if(img)ctx.drawImage(img,-cam.x,0,WORLD.w,WORLD.h||H);else{ctx.fillStyle='#553a21';ctx.fillRect(0,0,W,H)}}
function caveLight(){
 if(level!==1)return;
 let x=hero.x-cam.x,y=hero.footY-90;ctx.save();
 let g=ctx.createRadialGradient(x,y,90,x,y,385);g.addColorStop(0,'rgba(9,5,3,0)');g.addColorStop(.54,'rgba(9,5,3,.19)');g.addColorStop(1,'rgba(9,5,3,.62)');
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 for(let o of objectives)if(o.done)glow(o.x-cam.x,o.y,142,'rgba(255,182,70,.31)');ctx.restore()
}
function shadow(x,y,r,opacity=.62){
 ctx.save();ctx.translate(x-cam.x,y+2);ctx.scale(1,.25);ctx.globalAlpha=opacity;let g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'#130b05');g.addColorStop(1,'#130b0500');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.restore()
}
function stepOffset(distance,stride,direction){return Math.sin(distance/stride*TAU)*stride*.075*direction}
function sprite(img,contact,x,y,scale,facing=1,tilt=0,alpha=1){
 ctx.save();ctx.globalAlpha*=alpha;ctx.translate(x-cam.x,y);ctx.rotate(tilt);if(facing<0)ctx.scale(-1,1);ctx.drawImage(img,-contact[0]*scale,-contact[1]*scale,img.width*scale,img.height*scale);ctx.restore();
}
function lamp(x,y,h,lit=true,alpha=1){
 if(!IMG.lamp)return;ctx.save();ctx.globalAlpha*=alpha;let w=h*IMG.lamp.width/IMG.lamp.height;if(!lit)ctx.filter='brightness(.47) grayscale(.75)';else{ctx.shadowColor='#ffbd56';ctx.shadowBlur=11;ctx.filter='brightness(1.12) saturate(1.25)'}ctx.drawImage(IMG.lamp,x-w/2,y-h/2,w,h);ctx.restore()
}
function flame(x,y,r,brightness=1){
 ctx.save();ctx.globalAlpha*=brightness;glow(x,y,r*2.6,'rgba(255,187,58,.53)');
 if(IMG.flame){let h=r*2.2,w=h*IMG.flame.width/IMG.flame.height;ctx.drawImage(IMG.flame,x-w/2,y-h*.65,w,h)}else{ctx.fillStyle='#ffe3a1';ctx.beginPath();ctx.ellipse(x,y,r*.5,r,0,0,TAU);ctx.fill()}ctx.restore()
}
function drawTrailMarkers(){
 if(!WORLD.platforms)return;
 WORLD.trail.forEach((p,i)=>{let x=p[0]-cam.x,y=WORLD.surfaceY(WORLD.platforms[p[1]],p[0])-12,last=i===WORLD.trail.length-1;if(x<-40||x>W/WORLD.zoom+40)return;
  if(last){glow(x,y-12,59,'rgba(255,213,106,.60)');lamp(x,y-21,43,true);label('洞口',x,y-55,15,'#ffe3a6','center')}
  else {const jump=[408,771,1102,1715].includes(p[0]);glow(x,y,jump?28:18,'rgba(255,175,65,.48)');flame(x,y,jump?8:5.5,.9);if(jump)label('W 跳跃',x,y-22,13,'#ffe3a6','center')}
 });
 for(let c of crumbles){let p=c.p,x=(p.left+p.right)*.5-cam.x,y=WORLD.surfaceY(p,(p.left+p.right)/2);
  ctx.save();ctx.lineWidth=3;ctx.strokeStyle=c.phase==='gone'?'#7e201abb':c.phase==='warn'?'#ffbd5d':'#a77a4890';ctx.setLineDash(c.phase==='gone'?[5,6]:[4,3]);ctx.beginPath();ctx.moveTo(p.left-cam.x,y-1);ctx.lineTo(p.right-cam.x,y-1);ctx.stroke();ctx.setLineDash([]);
  if(c.phase==='warn'){ctx.fillStyle='#fdd488';ctx.globalAlpha=.6+.3*Math.sin(sceneTime*35);ctx.beginPath();ctx.moveTo(x-6,y+2);ctx.lineTo(x+2,y+10);ctx.lineTo(x-4,y+19);ctx.lineTo(x+9,y+24);ctx.strokeStyle='#3b180a';ctx.stroke()}
  if(c.phase==='gone'){ctx.fillStyle='#170c08b8';ctx.fillRect(p.left-cam.x,y-3,p.right-p.left,7);label('复原 '+Math.ceil(c.timer),x,y-13,11,'#ffb875','center')}ctx.restore()
 }
}
function drawObjectives(){
 for(let o of objectives){
  const x=o.x-cam.x,y=o.y;
  if(x<-95||x>W+95)continue;
  if(o.type==='fire'){
    if(o.done){glow(x,y+15,16,'rgba(194,132,49,.22)');continue}
    let bob=Math.sin(sceneTime*2.8+o.x*.01)*5;flame(x,y+bob,13);
    label('火种',x,y-34,12,'#ffdf9c','center')
  }else{
    const near=!o.done&&Math.abs(o.x-hero.x)<105;
    ctx.save();ctx.fillStyle='#21150c';ctx.strokeStyle='#8c693b';ctx.lineWidth=1.2;ctx.fillRect(x-19,y+20,38,14);ctx.strokeRect(x-19,y+20,38,14);ctx.fillRect(x-12,y-10,24,30);ctx.strokeRect(x-12,y-10,24,30);ctx.restore();
    if(o.done)glow(x,y-7,84,'rgba(255,181,53,.39)');
    lamp(x,y-3,49,o.done);label(o.done?'已点亮':near?'E 点亮':'石灯',x,y-40,near?15:12,o.done?'#ffd888':'#eed2a8','center');
  }
 }
 if(!WORLD.platforms&&!WORLD.boss){let x=WORLD.goal-cam.x,y=terrainY(WORLD.goal);if(x>-100&&x<W+100){
    ctx.save();if(readyExit()){glow(x,y-55,74,'rgba(255,186,72,.42)');lamp(x,y-62,66,true);label('前往下一幕',x,y-113,16,'#ffdea0','center')}
    else {lamp(x,y-62,62,false);label('灯火未齐',x,y-112,15,'#f1a376','center')}ctx.restore();
 }}
}
function warningZone(x,y,width,alpha=.55){
 ctx.save();ctx.globalAlpha=alpha;let g=ctx.createLinearGradient(0,y-22,0,y+8);g.addColorStop(0,'#d3391800');g.addColorStop(1,'#ff7f3a');ctx.fillStyle=g;ctx.fillRect(x-width/2,y-22,width,26);ctx.strokeStyle='#ffc17a';ctx.lineWidth=1.25;ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(x-width/2,y+3);ctx.lineTo(x+width/2,y+3);ctx.stroke();ctx.restore()
}
function drawHazards(){
 for(let h of hazards){
  const x=h.x-cam.x,y=terrainY(h.x);if(h.phase==='idle')continue;
  if(h.phase==='warn'||h.phase==='fall'){
    warningZone(x,y,145,.45+.28*Math.sin(sceneTime*19));if(h.phase==='warn')label('落石',x,y-44,15,'#ffc890','center');
    let q=h.phase==='fall'?1-h.timer/.34:0;let ry=lerp(45,y-16,q*q);
    ctx.save();ctx.translate(x,ry);ctx.rotate(q*3);ctx.fillStyle='#433022';ctx.strokeStyle='#c3a079';ctx.beginPath();ctx.moveTo(-16,-8);ctx.lineTo(-7,-20);ctx.lineTo(12,-17);ctx.lineTo(19,3);ctx.lineTo(7,14);ctx.lineTo(-15,12);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
  }else if(h.phase==='spent'){glow(x,y-8,42,'rgba(178,102,42,.27)')}
 }
}
function drawTrail(){
 const im=IMG.hero_idle;if(!im)return;
 const s=(WORLD.platforms?133:188)/im.height;
 for(let t of trails){ctx.save();ctx.filter='sepia(.65) saturate(1.4)';sprite(im,CONTACT.hero_idle,t.x+(CONTACT.hero_idle[0]-im.width/2)*s*t.facing,t.y,s,t.facing,0,t.life/.22*.32);ctx.restore()}
}
function drawHero(){
 const cliff=!!WORLD.platforms,attackNow=hero.atkT>0,walking=hero.onGround&&hero.moving&&!attackNow;
 let key=attackNow?(hero.combo===2&&IMG.hero_up?'hero_up':hero.combo===3&&IMG.hero_heavy?'hero_heavy':'hero_atk'):walking?(Math.floor(hero.step/34)%2?'hero_walkC':'hero_walkA'):'hero_idle';
 let img=IMG[key]||IMG.hero_idle;if(!img)return;let c=CONTACT[key]||CONTACT.hero_idle;
 const facing=hero.facing,scale=(cliff?133:188)/(key==='hero_up'?img.height/.92:key==='hero_heavy'?img.height/.83:img.height);
 let x=hero.x+(walking?stepOffset(hero.step,34,hero.walkDir):0)+(c[0]-img.width/2)*scale*facing,y=hero.footY,tilt=0;
 if(key==='hero_up'||key==='hero_heavy')x=hero.x;
 if(cliff){let floor=WORLD.surfaceY(hero.platform,x);if(hero.onGround&&floor===null)x=hero.x;if(hero.onGround&&floor!==null)y=floor;let base=WORLD.supportBelow(x,y);if(base!==null&&base-y<180)shadow(x,base,31,.45*(1-(base-y)/180))}
 else{if(hero.onGround){y=terrainY(x);if(c[2])tilt=terrainAngle(x,c[2]*scale)}shadow(x,terrainY(x),36,hero.yOff>5?.42:.65)}
 if(attackNow&&key==='hero_atk')tilt+=ATTACKS[hero.combo-1].angle*facing;
 ctx.save();ctx.shadowColor=hero.dash>0?'#f7c470':'#da994355';ctx.shadowBlur=hero.dash>0?15:5;
 if(hero.hurt>0&&Math.floor(hero.hurt*19)%2)ctx.globalAlpha=.50;
 sprite(img,c,x,y,scale,facing,tilt);ctx.restore();
 if(attackNow)drawSlash(y,cliff);
 if(hero.dash>0){ctx.save();ctx.strokeStyle='#eebc6e9c';ctx.lineWidth=1.4;for(let j=0;j<4;j++){let px=hero.x-cam.x-facing*(15+j*10),py=y-45-j*11;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-facing*(38+j*7),py+3);ctx.stroke()}ctx.restore()}
}
function drawSlash(y,cliff){
 let a=ATTACKS[hero.combo-1],q=1-hero.atkT/a.duration;if(q<.05||q>.96)return;
 const r=(cliff?75:103)*(hero.combo===3?1.22:1),x=hero.x-cam.x,s=hero.facing;
 ctx.save();ctx.translate(x,y);ctx.scale(s,1);ctx.globalCompositeOperation='screen';
 let a0=hero.combo===2?.7-q*2.2:hero.combo===3?-1.8+q*.9:-1.25+q*.75;
 let a1=hero.combo===2?a0+.92:a0+1.72;let centerY=cliff?-59:-86;
 const opacity=Math.sin(q*Math.PI);
 for(let j=0;j<3;j++){ctx.strokeStyle=j===0?'rgba(240,137,38,'+(.24*opacity)+')':j===1?'rgba(255,195,100,'+(.7*opacity)+')':'rgba(255,245,202,'+(.82*opacity)+')';ctx.lineWidth=(hero.combo===3?1.4:1)*[16,7,2][j];ctx.beginPath();ctx.arc(cliff?17:31,centerY,r+j*1.7,a0,a1);ctx.stroke()}
 ctx.restore();
}
function bar(x,y,w,h,p,fill='#ab4127'){
 ctx.save();ctx.fillStyle='#150d07e5';ctx.fillRect(x-1,y-1,w+2,h+2);ctx.strokeStyle='#b88b54';ctx.lineWidth=.75;ctx.strokeRect(x-1,y-1,w+2,h+2);ctx.fillStyle=fill;ctx.fillRect(x,y,w*clamp(p,0,1),h);ctx.restore()
}
function warningEye(x,y,remaining){
 ctx.save();glow(x,y,21,'rgba(255,64,29,.6)');ctx.fillStyle='#ffe0a0';ctx.beginPath();ctx.ellipse(x,y,4.6,2.5,0,0,TAU);ctx.fill();ctx.restore();
}
function drawFoes(){
 for(let f of foes){
  if(f.hp<=0&&f.dead<=0)continue;
  const pre=f.prefix,walk=f.phase==='walk'&&f.walkDir!==0&&f.hp>0;
  let key=pre+(f.bite>0?'_bite':walk&&Math.floor(f.step/17)%2===0?'_walk':'_idle');
  let img=IMG[key]||IMG[pre+'_idle'];if(!img)continue;
  const c=CONTACT[key]||CONTACT[pre+'_idle'],scale=150/img.height,flip=-f.facing;
  let x=f.x+(walk?stepOffset(f.step,17,f.walkDir):0)+(c[0]-img.width/2)*scale*flip,y=terrainY(x);
  let alpha=f.hp<=0?Math.max(0,f.dead/1.4):1,tilt=c[2]?terrainAngle(x,c[2]*scale):0;
  shadow(x,y,51,.57*alpha);ctx.save();if(f.hp<=0)ctx.filter='grayscale(1) brightness(.5)';else if(f.hurt>0)ctx.filter='brightness(1.75)';if(f.wind>0)tilt-=f.facing*.09;
  sprite(img,c,x,y,scale,flip,tilt,alpha);ctx.restore();
  if(f.hp>0&&Math.abs(hero.x-f.x)<460){bar(f.x-cam.x-26,y-143,52,4,f.hp/f.maxhp);if(f.wind>0){warningZone(f.x-cam.x+f.facing*58,y,175,.46);warningEye(f.x-cam.x+f.facing*24,y-93,f.wind)}}
 }
}
function drawMonkeys(){
 if(!IMG.monkey)return;
 for(let f of foes){
   let frame=Math.floor(f.age*2)%2,x=f.x-cam.x,y=f.footY;const floor=WORLD.supportBelow(f.x,y);
   if(floor!==null&&floor-y<180)shadow(f.x,floor,25,.42*(1-(floor-y)/180));
   ctx.save();if(f.dead>0)ctx.globalAlpha=Math.min(1,f.dead);if(f.hurt>0)ctx.filter='brightness(1.7)';
   if(f.spawning>0){glow(x,y-28,38,'rgba(115,69,30,.7)');ctx.globalAlpha=clamp(1-f.spawning/.4,0,1)}
   if(!f.onGround)frame=f.vy<-530?10:f.vy<-130?11:f.vy<370?12:13;
   else if(f.wind>0)frame=f.wind>.15?14:15;else if(f.bite>0)frame=f.bite>.16?16:f.bite>.07?17:18;else if(f.walking)frame=2+Math.floor(f.age*13)%8;
   ctx.translate(x,y);if(f.facing<0)ctx.scale(-1,1);
   let s=1.23;ctx.drawImage(IMG.monkey,frame%8*152,Math.floor(frame/8)*132,152,132,-76*s,-111*s,152*s,132*s);ctx.restore();
   if(f.hp>0&&f.spawning<=0){bar(x-18,y-109,36,3,f.hp/f.maxhp);if(f.wind>0){warningZone(x+f.facing*28,y,110,.48);warningEye(x+f.facing*26,y-56,f.wind)}}
 }
}
function drawBoss(){
 let f=foes[0],strike=!!(f&&f.hp>0&&f.mode==='attack'&&IMG.boss_atk),img=strike?IMG.boss_atk:IMG.boss;if(!f||f.hp<=0&&f.dead<=0||!img)return;
 let y=terrainY(f.x),x=f.x-cam.x,alpha=f.hp<=0?Math.max(0,f.dead/1.4):1,scale=(strike?236:258)/img.height;
 // Boss 原始朝左；转向采用镜像，蓄力时后仰，挥击时前倾。
 let flip=-f.facing,tilt=(f.mode==='wind'?-f.facing*.10:f.mode==='attack'?f.facing*.035:Math.sin(sceneTime*1.8)*.012);
 if(f.phaseTwo)glow(x,y-124,125,'rgba(170,43,16,.30)');
 if(f.mode==='wind'){
   let t=f.wind;let col=.42+.22*Math.sin(sceneTime*22);
   if(f.pattern===0){warningZone(x+f.facing*152,y,305,col);label('冲撞 · 闪避',x,y-277,16,'#ffd7a0','center')}
   if(f.pattern===1){warningZone(x+f.facing*235,y,470,col);label('震地 · 跳跃',x,y-277,16,'#ffd7a0','center')}
   if(f.pattern===2){warningZone(f.attackX-cam.x,y,182,col);glow(f.attackX-cam.x,y-24,55,'rgba(255,74,26,.35)');label('灯焰 · 离开光圈',f.attackX-cam.x,y-55,15,'#ffbd76','center')}
 }
 if(f.mode==='attack'&&f.pattern===1){let px=f.waveX-cam.x;glow(px,y-15,58,'rgba(255,100,29,.54)');ctx.save();ctx.strokeStyle='#ffd084';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(px,y-9,28,12,0,Math.PI,TAU);ctx.stroke();ctx.restore()}
 if(f.mode==='attack'&&f.pattern===2){let px=f.attackX-cam.x;glow(px,y-72,99,'rgba(255,77,22,.5)');flame(px,y-63,36,clamp(f.attackT/.34,0,1))}
 shadow(f.x,y,77,.76*alpha);ctx.save();if(f.hurt>0)ctx.filter='brightness(1.5)';if(f.hp<=0)ctx.filter='grayscale(.85) brightness(.6)';
 sprite(img,[img.width*(strike?.56:.455),img.height*.98],f.x,y,scale,flip,tilt,alpha);ctx.restore();
 if(f.mode==='wind')warningEye(x+f.facing*28,y-207,f.wind)
}
function drawOrbs(){
 for(let o of orbs){let x=o.x-cam.x,y=o.y+Math.sin(o.age*4)*2.8,alpha=o.life<2?clamp(o.life/2,0,1):1;flame(x,y,10,alpha)}
}
function drawParticles(){
 ctx.save();
 for(let p of particles){ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;let x=p.x-cam.x;ctx.beginPath();if(p.ink)ctx.ellipse(x,p.y,p.size,p.size*.52,p.vx*.02,0,TAU);else{ctx.moveTo(x,p.y-p.size);ctx.lineTo(x+p.size*.48,p.y);ctx.lineTo(x,p.y+p.size);ctx.lineTo(x-p.size*.48,p.y);ctx.closePath()}ctx.fill()}
 ctx.restore()
}
function motes(){
 if(reduceMotion.matches)return;ctx.save();
 for(let i=0;i<(level===3?28:20);i++){
  let t=sceneTime+i*7.21,x=((i*157+1040+(level===1?0:t*(10+i%7)+18*Math.sin(t))-cam.x*.16)%1040+1040)%1040-30,y=t*(level===1?126+i:13+i%8)%560;
  ctx.globalAlpha=(.15+.12*Math.sin(t*2))*Math.sin(Math.min(1,y/560)*Math.PI);ctx.fillStyle=['#cba34a','#fff1bf','#ffd47d','#ffca72'][level];ctx.beginPath();
  if(level===0)ctx.ellipse(x,y,4.8,1.6,t*.6,0,TAU);else if(level===1)ctx.ellipse(x,y,.75,4.3,0,0,TAU);else ctx.arc(x,540-y,1.5,0,TAU);ctx.fill();
 }ctx.restore()
}
function drawAtmosphere(){
 motes();if(IMG.paper){ctx.save();ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=.21;ctx.drawImage(IMG.paper,0,0,W,H);ctx.restore()}
 let g=ctx.createRadialGradient(W/2,H/2,H*.29,W/2,H/2,H*.98);g.addColorStop(0,'#07040100');g.addColorStop(1,'#070301a3');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)
}
function drawUltimate(){
 if(ultimateT<=0)return;let p=1-ultimateT/1.35,x=(hero.x-cam.x)*(WORLD.zoom||1),y=(hero.footY-cam.y)*(WORLD.zoom||1)-80;
 ctx.save();ctx.fillStyle='rgba(21,8,2,'+(.39*Math.sin(p*Math.PI))+')';ctx.fillRect(0,0,W,H);glow(x,y,230,'rgba(255,191,65,.30)');
 ctx.translate(x,y);ctx.rotate(p*.25);ctx.strokeStyle='rgba(255,222,145,'+(.8*(1-p))+')';ctx.lineWidth=2.2;
 let r=35+p*208;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();
 for(let j=0;j<12;j++){ctx.save();ctx.rotate(j*TAU/12);ctx.beginPath();ctx.moveTo(0,-r);ctx.quadraticCurveTo(r*.16,-r*.64,0,-r*.43);ctx.quadraticCurveTo(-r*.16,-r*.64,0,-r);ctx.stroke();ctx.beginPath();ctx.moveTo(-r*.09,-r*.83);ctx.quadraticCurveTo(0,-r*.95,r*.09,-r*.83);ctx.stroke();ctx.restore()}
 ctx.beginPath();ctx.arc(0,0,r*.39,0,TAU);ctx.stroke();ctx.restore();
 ctx.save();ctx.globalCompositeOperation='screen';let a=Math.sin(p*Math.PI);ctx.strokeStyle='rgba(255,210,120,'+(.52*a)+')';ctx.lineWidth=20*(1-p)+1;ctx.beginPath();ctx.ellipse(x,y,70+p*W,26+p*H*.44,0,0,TAU);ctx.stroke();ctx.restore();
 label('万 影 归 灯',W/2,110,32,'#ffdf9a','center')
}
function drawHUD(){
 ctx.save();
 let g=ctx.createLinearGradient(0,0,0,119);g.addColorStop(0,'rgba(20,9,4,.88)');g.addColorStop(1,'rgba(20,9,4,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,119);
 // 左上三盏生命灯和灯火能量。
 for(let i=0;i<3;i++){let x=35+i*32;if(i<hero.hp)glow(x,29,24,'rgba(255,185,61,.35)');lamp(x,29,34,i<hero.hp)}
 label('灯火',24,64,13,'#e9c89a');bar(70,60,117,7,energy/100,energy===100?'#ffd57b':'#ca9b46');label(energy===100?'K 可释放':energy+' / 100',202,64,12,energy===100?'#ffdb86':'#e0c497');
 label('闪避',24,84,12,'#d2ae7c');bar(70,81,72,5,1-hero.dashCd/.90,hero.dashCd>0?'#b08459':'#edbc78');
 if(hero.combo>0&&hero.chainT>0){label('连斩 '+hero.combo+' · '+ATTACKS[hero.combo-1].name,154,84,12,'#f3c781')}
 label(WORLD.name,480,21,19,'#f2d6ab','center');
 const task=chapters[level].task+(objectives.length?'  '+doneObjectives()+' / '+objectives.length:'');
 label(task,480,45,14,'#f0c48e','center');
 if(!WORLD.boss){let p=clamp(hero.x/WORLD.goal,0,1);bar(386,60,188,4,p,'#dca463')}
 else{
  let f=foes[0];label(f.phaseTwo?'吞灯魇 · 狂怒':'吞灯魇',480,70,16,f.phaseTwo?'#ef8b59':'#e5bf85','center');bar(313,85,334,8,f.hp/f.maxhp,f.phaseTwo?'#ca4a27':'#9a3223');
 }
 if(WORLD.platforms&&hero.footY-cam.y<32){let x=(hero.x-cam.x)*WORLD.zoom;ctx.fillStyle='#ffe1a1';ctx.beginPath();ctx.moveTo(x,105);ctx.lineTo(x-8,118);ctx.lineTo(x+8,118);ctx.closePath();ctx.fill()}
 if(noticeT>0&&banner<=0){
  ctx.font='16px "KaiTi","SimSun",serif';let w=Math.min(W-40,ctx.measureText(notice).width+40);
  let grd=ctx.createLinearGradient(W/2-w/2,0,W/2+w/2,0);grd.addColorStop(0,'#1d0e0600');grd.addColorStop(.12,'#1d0e06de');grd.addColorStop(.88,'#1d0e06de');grd.addColorStop(1,'#1d0e0600');ctx.fillStyle=grd;ctx.fillRect(W/2-w/2,H-52,w,30);label(notice,W/2,H-37,16,'#ffdfaa','center')
 }
 ctx.restore()
}
function drawBanner(){
 if(banner<=0||state!=='play')return;
 ctx.save();ctx.globalAlpha=Math.min(1,banner/.42,(2.6-banner)/.21);
 let g=ctx.createLinearGradient(0,0,W,0);g.addColorStop(0,'#160b0500');g.addColorStop(.18,'#160b05ce');g.addColorStop(.82,'#160b05ce');g.addColorStop(1,'#160b0500');
 ctx.fillStyle=g;ctx.fillRect(0,185,W,112);ctx.fillStyle='#b28c526f';ctx.fillRect(150,185,660,1);ctx.fillRect(150,296,660,1);
 label(WORLD.name,W/2,228,31,'#ffe4b6','center');label(chapters[level].intro,W/2,267,15,'#e9c694','center');
 ctx.fillStyle='#8f3124';ctx.fillRect(720,198,32,35);ctx.strokeStyle='#d2a56a';ctx.strokeRect(723,201,26,29);label('影',736,216,21,'#f7d7a5','center');ctx.restore()
}
function draw(){
 ctx.setTransform(pixelScale,0,0,pixelScale,0,0);ctx.clearRect(0,0,W,H);ctx.save();
 if(shake>0&&!reduceMotion.matches)ctx.translate((Math.random()-.5)*shake*8,(Math.random()-.5)*shake*8);
 ctx.save();if(WORLD.platforms){ctx.scale(WORLD.zoom,WORLD.zoom);ctx.translate(0,-cam.y)}
 drawBg();caveLight();drawTrailMarkers();drawHazards();drawObjectives();
 drawTrail();if(WORLD.boss)drawBoss();else if(WORLD.platforms)drawMonkeys();else drawFoes();
 drawHero();drawOrbs();drawParticles();ctx.restore();
 drawAtmosphere();ctx.restore();drawUltimate();drawHUD();drawBanner()
}
let last=0;
function loop(ts){
 let dt=clamp((ts-last)/1000||.016,.001,.047);last=ts;
 if(state==='play'){let steps=Math.ceil(dt/0.0167);for(let i=0;i<steps&&state==='play';i++)update(dt/steps)}
 draw();requestAnimationFrame(loop)
}
const paths={
 bg:'bg_scene.webp',bg2:'bg_level2.webp',bg3:'542a1338de7c0c57a1f42938a091a338.png',stage:'bg_stage.webp',boss:'shadow_boss.webp',boss_atk:'shadow_boss_atk.webp',monkey:'monkey_atlas.png',
 hero_idle:'hero_idle.png',hero_walkA:'hero_walkA.png',hero_walkC:'hero_walkC.png',hero_atk:'hero_atk.png',hero_up:'hero_up.webp',hero_heavy:'hero_heavy.webp',
 foe_idle:'foe_idle.png',foe_walk:'foe_walk.png',foe_bite:'foe_bite.png',new_idle:'new_idle.png',new_walk:'new_walk.png',new_bite:'new_bite.png',paper:'paper.jpg',lamp:'lamp.webp',flame:'flame.webp'
};
Promise.all(Object.entries(paths).map(([k,v])=>load(k,'images/'+v))).then(()=>{
 // 原动作图保留原始支撑脚；补充动作图单独裁切，脚底坐标按透明边缘校准。
 if(IMG.hero_up)CONTACT.hero_up=[IMG.hero_up.width*.47,IMG.hero_up.height*.97];
 if(IMG.hero_heavy)CONTACT.hero_heavy=[IMG.hero_heavy.width*.35,IMG.hero_heavy.height*.97];
 if(!IMG.stage||!IMG.boss){$('loading').textContent='戏台素材未加载，请确认 images 文件夹完整';return}
 loadLevel(0);$('loading').hidden=true;showPanel('menu');requestAnimationFrame(t=>{last=t;loop(t)});
});
})();


