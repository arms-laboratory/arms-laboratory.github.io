(()=>{
const el=id=>document.getElementById(id),panel=el('panel-shop'),image=el('shop-game-image'),picture=el('shop-game-picture'),source=el('shop-game-motion-source'),canvas=el('shop-scene-canvas'),sheet=el('shop-frame-sheet'),ctx=canvas.getContext('2d'),play=el('shop-build-toggle'),sound=el('shop-sound-toggle'),line=el('shop-dialogue-line'),announce=el('shop-dialogue-announcement'),choices=el('shop-game-choices'),conversation=el('shop-conversation'),status=el('shop-scene-status'),finish=el('shop-text-finish'),player=el('shop-player-line'),afterNo=el('shop-after-no'),continueLink=el('shop-participation-continue'),motion=matchMedia('(prefers-reduced-motion: reduce)');
const prompt='Hey! Want to help us build this place?',poster=source.getAttribute('srcset'),gif=image.getAttribute('src'),duration=10800;
let stage='idle',elapsed=0,last=0,raf=null,frame=-1,entered=false,autoResume=false,soundOn=false,audio=null,timer=null,navigation=null,speech='',count=0,done=null,lastTone=-1000,toneIndex=0,blobURL=null;
function bleep(){if(panel.hidden||document.hidden||!soundOn||!audio||audio.state!=='running')return;const now=performance.now();if(now-lastTone<65)return;lastTone=now;const osc=audio.createOscillator(),gain=audio.createGain();osc.type='square';osc.frequency.value=[261.63,329.63,392,293.66][toneIndex++%4];gain.gain.setValueAtTime(.0001,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.012,audio.currentTime+.004);gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.03);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.035)}

// Cue times follow the 120 ms sprite frames. No timers queue sounds while paused.
const sceneCues=[];
for(const [start,end] of [[120,1920],[3840,5040],[6840,7800],[9360,10440]]){
 for(let time=start;time<end;time+=240)sceneCues.push({time,kind:'step'});
}
for(const [start,end] of [[2160,3600],[5280,6600],[8040,9120]]){
 for(let time=start;time<end;time+=300)sceneCues.push({time,kind:'build'});
}
sceneCues.sort((a,b)=>a.time-b.time);
function sceneSound(kind){
 if(panel.hidden||document.hidden||!soundOn||!audio||audio.state!=='running')return;
 const step=kind==='step',now=audio.currentTime,length=step ? 0.045 : 0.075;
 const frequencies=step?[150]:[880,1318];
 for(const frequency of frequencies){
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.type=step?'sine':'triangle';
  osc.frequency.setValueAtTime(frequency,now);
  osc.frequency.exponentialRampToValueAtTime(step?75:frequency*.85,now+length);
  gain.gain.setValueAtTime(.0001,now);
  gain.gain.exponentialRampToValueAtTime((step ? 0.025 : 0.012)/frequencies.length,now+.004);
  gain.gain.exponentialRampToValueAtTime(.0001,now+length);
  osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(now+length+.005);
 }
}
function sceneSoundsBetween(before,after){
 if(!soundOn)return;
 for(const cue of sceneCues)if(cue.time>before&&cue.time<=after)sceneSound(cue.kind);
}

function stopText(){if(timer!==null)clearTimeout(timer);timer=null;done=null;finish.hidden=true}
function completeText(){if(timer!==null)clearTimeout(timer);timer=null;line.textContent=speech;count=speech.length;finish.hidden=true;const callback=done;done=null;if(callback)callback()}
function speak(text,callback){stopText();speech=text;count=0;done=callback;line.textContent='';announce.textContent=text;finish.hidden=false;function next(){count++;line.textContent=text.slice(0,count);if(count%3===0&&text[count-1]!==' ')bleep();if(count<text.length)timer=setTimeout(next,40);else completeText()}timer=setTimeout(next,40)}
function draw(index){if(!ctx||!sheet.complete||!sheet.naturalWidth)return false;canvas.hidden=false;picture.hidden=true;ctx.imageSmoothingEnabled=false;if(frame!==index){ctx.drawImage(sheet,(index%10)*384,Math.floor(index/10)*256,384,256,0,0,384,256);frame=index}return true}
function still(){if(!draw(89)){canvas.hidden=true;picture.hidden=false;source.media='not all';image.src=poster}}
function update(){play.textContent=stage==='building'?'Pause scene':stage==='paused'?'Resume scene':'Play scene';play.setAttribute('aria-pressed',String(stage==='building'));el('shop-motion-note').hidden=!motion.matches;el('shop-motion-note').textContent='Reduced motion · Play or talk when you’re ready.';status.textContent=stage==='building'?'THE BUILDER IS WORKING...':stage==='paused'?'CONSTRUCTION PAUSED':"SHOP READY. TALK TO THE BUILDER?"}
function cancelNavigation(){if(navigation!==null)clearTimeout(navigation);navigation=null}
function resetDialogue(){stopText();cancelNavigation();conversation.hidden=true;status.hidden=false;choices.hidden=true;player.hidden=true;afterNo.hidden=true;continueLink.hidden=true;announce.textContent=''}
function dialogue(){if(raf!==null)cancelAnimationFrame(raf);raf=null;stage='dialogue';elapsed=duration;still();status.hidden=true;conversation.hidden=false;choices.hidden=true;player.hidden=true;afterNo.hidden=true;continueLink.hidden=true;update();speak(prompt,()=>{choices.hidden=false})}
function tick(now){if(stage!=='building')return;const before=elapsed;elapsed=Math.min(duration,elapsed+Math.max(0,now-last));last=now;sceneSoundsBetween(before,elapsed);draw(Math.min(89,Math.floor(elapsed/120)));if(elapsed>=duration){dialogue();return}raf=requestAnimationFrame(tick)}
function fallback(){canvas.hidden=true;picture.hidden=false;source.media='not all';if(blobURL)URL.revokeObjectURL(blobURL);try{const bytes=Uint8Array.from(atob(gif.split(',')[1]),c=>c.charCodeAt(0));blobURL=URL.createObjectURL(new Blob([bytes],{type:'image/gif'}));image.src=blobURL}catch(_){image.src=gif}}
function start(restart){if(raf!==null)cancelAnimationFrame(raf);if(restart||stage!=='paused'){elapsed=0;frame=-1;resetDialogue()}stage='building';autoResume=false;if(!draw(Math.min(89,Math.floor(elapsed/120))))fallback();last=performance.now();update();raf=requestAnimationFrame(tick)}
function pause(auto){if(stage!=='building')return;if(raf!==null)cancelAnimationFrame(raf);raf=null;elapsed=Math.min(duration,elapsed+Math.max(0,performance.now()-last));stage='paused';autoResume=auto;update()}
function enter(){if(panel.hidden||document.hidden){pause(true);cancelNavigation();return}if(!entered){entered=true;if(motion.matches){still();update()}else start(true)}else if(autoResume){autoResume=false;start(false)}}
play.addEventListener('click',()=>stage==='building'?pause(false):start(stage!=='paused'));
el('shop-build-replay').addEventListener('click',()=>start(true));el('shop-talk').addEventListener('click',()=>{resetDialogue();dialogue()});finish.addEventListener('click',completeText);
sound.addEventListener('click',async()=>{soundOn=!soundOn;if(soundOn){const Audio=window.AudioContext;if(!Audio){soundOn=false;sound.textContent='Sound unavailable';sound.disabled=true;return}try{if(!audio)audio=new Audio();await audio.resume()}catch(_){soundOn=false}}sound.textContent=soundOn?'Sound on':'Sound off';sound.setAttribute('aria-pressed',String(soundOn))});
el('shop-invite-no').addEventListener('click',()=>{choices.hidden=true;player.hidden=false;player.textContent='You: No';speak("No worries. I'll keep negotiating with these pixels.",()=>{afterNo.hidden=false})});
el('shop-ask-again').addEventListener('click',()=>{player.hidden=true;afterNo.hidden=true;speak(prompt,()=>{choices.hidden=false;el('shop-invite-yes').focus()})});
el('shop-invite-yes').addEventListener('click',()=>{choices.hidden=true;player.hidden=false;player.textContent='You: Yes';speak("Great! Let's get you started.",()=>{continueLink.hidden=false;if(!panel.hidden&&!document.hidden)navigation=setTimeout(()=>{navigation=null;if(!panel.hidden&&!document.hidden)location.assign('/aems/participate/')},450)})});
motion.addEventListener('change',()=>{if(motion.matches){pause(false);if(stage==='idle')still()}else if(stage==='idle'&&!panel.hidden&&!document.hidden){start(true)}update()});
new MutationObserver(enter).observe(panel,{attributes:true,attributeFilter:['hidden']});document.addEventListener('visibilitychange',enter);sheet.addEventListener('load',()=>{if(stage==='building'||stage==='paused')draw(Math.min(89,Math.floor(elapsed/120)));else still()});
window.addEventListener('pagehide',()=>{if(blobURL)URL.revokeObjectURL(blobURL);if(audio)audio.close()});
const options=Array.from(choices.querySelectorAll('button'));let selected=0;function cursor(index){selected=(index+options.length)%options.length;options.forEach((option,i)=>option.classList.toggle('rpg-selected',i===selected))}options.forEach((option,i)=>{option.addEventListener('pointerenter',()=>cursor(i));option.addEventListener('focus',()=>cursor(i))});choices.addEventListener('keydown',event=>{let next=null;if(event.key==='ArrowDown'||event.key==='ArrowRight')next=selected+1;if(event.key==='ArrowUp'||event.key==='ArrowLeft')next=selected-1;if(event.key==='Home')next=0;if(event.key==='End')next=options.length-1;if(next!==null){event.preventDefault();cursor(next);options[selected].focus()}});cursor(0);still();update();enter();
})();

(()=>{const panel=document.getElementById('panel-shop'),copy=panel.querySelector('.shop-copy'),figure=panel.querySelector('.shop-build'),controls=panel.querySelector('.game-controlbar'),note=document.getElementById('shop-motion-note');function fit(){if(panel.hidden)return;const h=copy.getBoundingClientRect().height,extras=controls.getBoundingClientRect().height+(note.hidden?0:note.getBoundingClientRect().height+3);figure.style.setProperty('--shop-visual-width',Math.max(180,Math.floor((h-extras-2)*1.5))+'px')}new ResizeObserver(fit).observe(copy);new ResizeObserver(fit).observe(controls);new ResizeObserver(fit).observe(note);new MutationObserver(fit).observe(panel,{attributes:true,attributeFilter:['hidden']});window.addEventListener('resize',fit);document.fonts.ready.then(fit);fit()})();