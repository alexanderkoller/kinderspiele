(function(){
'use strict';
var W=1280,H=800,$=function(i){return document.getElementById(i);};
var stage=$('stage'),wrap=$('wrap');
var save={stars:[0,0,0]};try{var s=JSON.parse(localStorage.getItem('zugspiel')||'null');if(s&&s.stars)save=s;}catch(e){}
function persist(){try{localStorage.setItem('zugspiel',JSON.stringify(save));}catch(e){}}
function resize(){var aw=wrap.clientWidth,ah=wrap.clientHeight,sc=Math.min(aw/W,ah/H);stage.style.transform='scale('+sc+')';stage.style.left=((aw-W*sc)/2)+'px';stage.style.top=((ah-H*sc)/2)+'px';}
window.addEventListener('resize',resize);resize();
var screens=['menu','plan','film','end'];
var SPK_ON='<svg viewBox="0 0 40 40" width="34" height="34"><path d="M6,15 h7 l9,-7 v24 l-9,-7 h-7 z" fill="#0E1730"/><path d="M27,13 q5,7 0,14 M31,9 q8,11 0,22" fill="none" stroke="#0E1730" stroke-width="3" stroke-linecap="round"/></svg>';
var SPK_OFF='<svg viewBox="0 0 40 40" width="34" height="34"><path d="M6,15 h7 l9,-7 v24 l-9,-7 h-7 z" fill="#0E1730"/><path d="M27,14 l10,12 M37,14 l-10,12" fill="none" stroke="#E5484D" stroke-width="4" stroke-linecap="round"/></svg>';
function paintMute(){$('mute').innerHTML=Sound.isMuted()?SPK_OFF:SPK_ON;}
paintMute();$('mute').addEventListener('click',function(e){e.stopPropagation();Sound.setMuted(!Sound.isMuted());paintMute();Sound.sfx('tap');});
document.addEventListener('pointerdown',function(e){Sound.unlock();if(e.target.closest&&e.target.closest('button')&&e.target.id!=='mute')Sound.sfx('tap');},true);
function show(n){document.body.style.background=(n==='menu'||n==='plan')?'#16233F':'';stage.setAttribute('data-scr',n==='end'?'film':n);Sound.music(n==='menu'?'menu':(n==='plan'?'plan':'film'));screens.forEach(function(k){$('s-'+k).style.display=(k===n||(n==='end'&&k==='film')||(k==='end'&&n==='end'))?'block':'none';});}
function starsHtml(n){var o='';for(var i=0;i<3;i++)o+='<svg viewBox="0 0 48 48" width="40" height="40"><path d="M24,3 l6.5,13.5 l14.5,2 l-10.5,10.3 l2.5,14.7 l-13,-7 l-13,7 l2.5,-14.7 l-10.5,-10.3 l14.5,-2 z" fill="'+(i<n?'#FFC94A':'#3A5488')+'" stroke="#0E1730" stroke-width="3" stroke-linejoin="round"/></svg>';return o;}
function menu(){var h='';LEVELS.forEach(function(l,i){var open=true;
 h+='<button type="button" class="lv" data-i="'+i+'"'+(open?'':' disabled')+'><span class="n">'+(open?(i+1):'🔒')+'</span><span class="t">'+l.title+'</span><span class="st">'+starsHtml(save.stars[i]||0)+'</span></button>';});
 $('levels').innerHTML=h;Array.prototype.forEach.call(document.querySelectorAll('.lv'),function(b){b.addEventListener('click',function(){openLevel(+b.getAttribute('data-i'));});});show('menu');}
var cur=0,curPlan=[],curRes=null;
function openLevel(i,opts){cur=i;show('plan');Plan.show(i,opts||{});}
function startFilm(i,plan){cur=i;curPlan=plan;curRes=Sim.run(LEVELS[i],plan);show('film');Film.play(LEVELS[i],curRes,{
  onBack:function(){Film.stop();openLevel(cur,{plan:curPlan});},
  onEnd:function(r){showEnd(r);}});}
Plan.mount($('s-plan'),{onMenu:menu,onPlay:startFilm});
Film.mount($('s-film'));
function showEnd(r){var ok=r.ok;if(ok){save.stars[cur]=Math.max(save.stars[cur]||0,r.stars);persist();}
 var next=ok&&cur+1<LEVELS.length;
 $('end-stars').innerHTML=ok?starsHtml(r.stars):'';
 $('end-title').textContent=ok?(r.stars===3?'Super! Perfekt!':'Geschafft!'):'Nochmal versuchen!';
 $('end-next').style.display=next?'inline-flex':'none';
 $('end-plan').textContent=ok?'Plan ändern':'Plan verbessern';
 $('end-plan').className='btn'+(ok||next?'':' go');
 $('s-end').style.display='block';}
function hideEnd(){$('s-end').style.display='none';}
$('end-replay').addEventListener('click',function(){hideEnd();Film.stop();startFilm(cur,curPlan);});
$('end-plan').addEventListener('click',function(){hideEnd();Film.stop();var f=curRes.fail;openLevel(cur,{plan:curPlan,failIndex:f?f.planIndex:null,failText:f?f.text:'',failCode:f?f.code:null,stars:curRes.stars});});
$('end-next').addEventListener('click',function(){hideEnd();Film.stop();openLevel(cur+1);});
$('end-menu').addEventListener('click',function(){hideEnd();Film.stop();menu();});
menu();
})();
