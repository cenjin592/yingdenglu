window.ShadowSound = (function () {
  'use strict';
  const button=document.getElementById('sound'), cfg=ShadowSave.data;
  const tracks=['mountain','cavern','cliff','stage'], calls=['beast','fiend','monkey','boss'];
  let track=null, stage=0, playing=false, paused=false, gain=0, fade=0, slash=0,lastRoar=-Infinity;
  const clips={}, gains={slash1:.72,slash2:.76,slash3:.83,impact:.55,leap:.33,hurt:.48,fall:.38,beast:.51,fiend:.46,monkey:.40,clear:.64,finale:.68,dash:.57,spark:.50,ultimate:.76,gong:.59,boss:.61};
  function clip(path){let a=new Audio('audio/'+path+'.wav');a.preload='auto';return a}
  const music=tracks.map(n=>{let a=clip('music/'+n);a.loop=true;a.volume=0;return a});
  Object.keys(gains).forEach(name=>clips[name]=clip('sfx/'+name));
  function play(a){const p=a.play();if(p)p.catch(e=>{if(!['AbortError','NotAllowedError'].includes(e.name))console.warn('无法播放',a.src,e)})}
  function volumes(){if(track)track.volume=Math.min(1,gain*cfg.music/100); for(let n of Object.keys(clips))clips[n].volume=gains[n]*cfg.effects/100;ShadowSave.save()}
  function effect(name,rate=1){const a=clips[name];if(!a||cfg.muted||document.hidden||paused)return;a.currentTime=0;a.playbackRate=rate;play(a)}
  function hush(){Object.values(clips).forEach(a=>a.pause())}
  function resume(){if(track&&playing&&!paused&&!cfg.muted&&!document.hidden&&track.paused)play(track)}
  function fadeTo(to,ms){cancelAnimationFrame(fade);const start=performance.now(),from=gain,target=track;function step(t){if(target!==track)return;const p=Math.max(0,Math.min(1,(t-start)/ms));gain=from+(to-from)*p;if(track)track.volume=gain*cfg.music/100;if(p<1)fade=requestAnimationFrame(step);else if(!to&&track)track.pause()}fade=requestAnimationFrame(step)}
  window.addEventListener('keydown',resume);window.addEventListener('pointerdown',resume);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(track)track.pause();hush()}else resume()});
  function start(i){cancelAnimationFrame(fade);hush();if(track)track.pause();stage=i;lastRoar=-Infinity;track=music[i];track.currentTime=0;track.volume=0;gain=0;paused=false;playing=true;resume();fadeTo(.41,600)}
  function finish(result){cancelAnimationFrame(fade);paused=false;playing=false;if(track)fadeTo(0,380);hush();if(result)effect(result)}
  function pause(){paused=true;if(track)track.pause();hush()}
  function unpause(){paused=false;resume()}
  function sync(){button.setAttribute('aria-pressed',String(cfg.muted));button.textContent=cfg.muted?'静音 M':'声音 M';button.title=cfg.muted?'开启声音':'关闭声音';volumes()}
  function toggle(){cfg.muted=!cfg.muted;sync();if(cfg.muted){if(track)track.pause();hush()}else resume()}
  button.addEventListener('click',()=>{toggle();button.blur()});sync();
  return {start,finish,pause,unpause,toggle,effect,volumes,swing(combo){effect('slash'+(combo||((slash++%3)+1)),combo===3?.83:1)},
    roar(attack){const now=performance.now();if(now-lastRoar<950)return;lastRoar=now;const a=clips[calls[stage]];a.preservesPitch=false;effect(calls[stage],(attack?1.06:.91)+Math.random()*.07)}
  };
})();
