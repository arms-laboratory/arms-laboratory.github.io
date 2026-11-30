(()=>{const filterBar=document.querySelector('.filters');filterBar.hidden=false;
filterBar.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{
 const category=button.dataset.category;let count=0;
 document.querySelectorAll('.card').forEach(card=>{const visible=category==='all'||card.dataset.category===category;card.hidden=!visible;if(visible)count++;});
 filterBar.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
 document.querySelector('#result-count').textContent=category==='all'?'9 simulators · 2 calculators':`${count} ${category==='Companion calculators'?'calculators':'simulators'}`;
 document.querySelector('#collection-title').textContent=category==='all'?'Choose a system. Follow what happens.':category;
}));
})();