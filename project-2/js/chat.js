// Project 2: the two chat windows. Demo only: nothing is sent anywhere yet.
'use strict';
(()=>{
 const form=document.getElementById('chat-form'),input=document.getElementById('visitor-message');
 const response=document.getElementById('portrait-response'),status=document.getElementById('chat-status'),send=document.getElementById('send-message');
 let busy=false;
 const sync=()=>{send.disabled=busy||!input.value.trim();};
 input.addEventListener('input',sync);
 input.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!send.disabled)form.requestSubmit();}
 });
 form.addEventListener('submit',async e=>{
  e.preventDefault();const message=input.value.trim();if(!message||busy)return;
  busy=true;sync();response.setAttribute('aria-busy','true');status.textContent='Receiving…';
  // Layout prototype only. No message is transmitted or persisted.
  await new Promise(resolve=>setTimeout(resolve,500));
  response.textContent='Your message came through. Once the chatbot is connected, my response will appear here.';
  response.removeAttribute('aria-busy');status.textContent='Demo · not connected';busy=false;sync();
 });
})();
