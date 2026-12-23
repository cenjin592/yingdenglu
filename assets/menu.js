/* 保存以游戏页面为单位；无痕或禁止存储时仍可正常游戏。 */
window.ShadowSave = (function(){
  const KEY='yingdenglu.progress.v2';
  const defaults=()=>({unlocked:0,current:0,started:false,completed:false,best:[null,null,null,null],music:75,effects:85,muted:false});
  let data=defaults(), persistent=true;
  try {
    const value=JSON.parse(localStorage.getItem(KEY)||'null');
    if(value && typeof value==='object'){
      if(Number.isInteger(value.unlocked)) data.unlocked=Math.min(3,Math.max(0,value.unlocked));
      if(Number.isInteger(value.current)) data.current=Math.min(data.unlocked,Math.max(0,value.current));
      data.started=!!value.started; data.completed=!!value.completed;
      if(Array.isArray(value.best)) data.best=data.best.map((_,i)=>value.best[i]&&Number.isFinite(value.best[i].stars)?value.best[i]:null);
      for(const k of ['music','effects']) if(Number.isFinite(value[k]))data[k]=Math.min(100,Math.max(0,value[k]));
      data.muted=!!value.muted;
    }
  }catch(e){persistent=false}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(data));persistent=true}catch(e){persistent=false}}
  function start(i){data.current=i;data.started=true;save()}
  function clear(i,stats){
    if(!data.best[i]||stats.stars>data.best[i].stars||(stats.stars===data.best[i].stars&&stats.time<data.best[i].time))data.best[i]=stats;
    if(i===3)data.completed=true;
    data.unlocked=Math.max(data.unlocked,Math.min(3,i+1));data.current=Math.min(3,i+1);save()
  }
  return {data,start,clear,save,get persistent(){return persistent}};
})();
