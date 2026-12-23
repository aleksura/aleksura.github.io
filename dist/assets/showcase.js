(function(){
 const demo=document.querySelector('.party-demo');
 const buttons=[...document.querySelectorAll('[data-party-step]')];
 if(!demo||!buttons.length)return;
 const labels={invite:'Иллюстрация приглашения по QR',approve:'Иллюстрация сверки кода и согласия',listen:'Иллюстрация совместного звучания'};
 const caption=demo.querySelector('[data-party-caption]');
 buttons.forEach(btn=>btn.addEventListener('click',()=>{
   const phase=btn.dataset.partyStep;
   if(!Object.hasOwn(labels,phase))return;
   demo.dataset.partyStage=phase;
   buttons.forEach(other=>other.setAttribute('aria-pressed',String(other===btn)));
   caption.textContent=labels[phase];
 }));
})();
