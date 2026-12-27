'use strict';
(() => {
 const byId=id=>document.getElementById(id);
 const slider=byId('exposure');
 if(slider){
  const image=document.querySelector('.lake');
  const control=document.querySelector('.controls');
  const reset=byId('reset');
  function tone(){
   const v=Number(slider.value)/10;
   const t=(v>0?'+':'')+v.toFixed(1);
   byId('level').value=t;
   slider.setAttribute('aria-valuetext',t);
   image.style.filter='brightness('+Math.pow(2,v*.87)+')';
  }
  function failed(){
   image.hidden=true;
   control.hidden=true;
   document.querySelector('.fallback').hidden=false;
   byId('caption').textContent='The drawing is unavailable. You can still read the design notes.';
  }
  image.addEventListener('error',failed);
  slider.addEventListener('input',tone);
  reset.addEventListener('click',()=>{slider.value='0';tone()});
  control.hidden=false;
  tone();
  if(image.complete && !image.naturalWidth)failed();
 }
 if(!byId('days'))return;
 const days=Array.from(document.querySelectorAll('[data-day]'));
 let plan={day:2,start:660,duration:60};
 const previous=[];
 const format=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 const pos=min=>[300+143*Math.sin(min*Math.PI/360),200-143*Math.cos(min*Math.PI/360)];
 function paint(){
  const d=days[plan.day].getAttribute('aria-label');
  const end=plan.start+plan.duration;
  const a=pos(plan.start),b=pos(end);
  const times=format(plan.start)+' – '+format(end);
  byId('wn').textContent=d.toUpperCase();byId('wnTime').textContent=times;
  byId('arc').setAttribute('d','M'+a.join(' ')+' A143 143 0 0 1 '+b.join(' '));
  for(const [el,[x,y]] of [['from',a],['to',b]]){
   byId(el).setAttribute('cx',x);byId(el).setAttribute('cy',y);
  }
  byId('explain').textContent='Photo walk on '+d+' from '+format(plan.start)+' to '+format(end)+'.';
  for(const button of days)button.setAttribute('aria-pressed',String(Number(button.dataset.day)===plan.day));
  byId('later').disabled=end>=1080;
  byId('longer').disabled=plan.duration>=180||end>=1080;
  byId('undo').disabled=previous.length===0;
 }
 function revise(change){previous.push(plan);plan={...plan,...change};paint()}
 for(const button of days)button.addEventListener('click',()=>{
  const day=Number(button.dataset.day);
  if(day!==plan.day)revise({day});
 });
 byId('later').addEventListener('click',()=>revise({start:plan.start+30}));
 byId('longer').addEventListener('click',()=>revise({duration:plan.duration+30}));
 byId('undo').addEventListener('click',()=>{if(previous.length){plan=previous.pop();paint()}});
 document.querySelector('.controls').hidden=false;
 paint();
})();
