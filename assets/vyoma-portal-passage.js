/* Portal Passage is isolated to this homepage section. No network or database calls. */
(() => {
  "use strict";
  const root = document.querySelector("[data-vp-passage]");
  if (!root || root.dataset.vpInitialized) return;
  const q = selector => root.querySelector(selector);
  const stage=q(".vp-stage"), dune=q(".vp-scene--dune"), alchemy=q(".vp-scene--alchemy"),ring=q(".vp-ring"),
    dArt=dune?.querySelector(".vp-art"),aArt=alchemy?.querySelector(".vp-art"),
    dCopy=q(".vp-copy--dune"),aCopy=q(".vp-copy--alchemy"),
    fill=q(".vp-fill"),hint=q(".vp-hint-text"),caption=q(".vp-caption"),
    goD=q("[data-vp-go='dune']"),goA=q("[data-vp-go='alchemy']"),replay=q(".vp-replay"),
    anchor=q(".vp-anchor"),atmosphere=q(".vp-atmosphere");
  if (![stage,dune,alchemy,ring,dArt,aArt,dCopy,aCopy,fill,hint,caption,goD,goA,replay,anchor,atmosphere].every(Boolean)) return;
  root.dataset.vpInitialized="true";
  const dCards=[...dCopy.querySelectorAll(".vp-domain")],aCards=[...aCopy.querySelectorAll(".vp-domain")];
  const reduce=matchMedia("(prefers-reduced-motion: reduce)"),narrowShort=matchMedia("(max-width: 560px) and (max-height: 740px)"),
    desktopShort=matchMedia("(max-height: 565px)"),register=document.getElementById("globalRegisterBtn");
  const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
  const range=(v,a,b)=>smooth((v-a)/(b-a));
  const mix=(a,b,t)=>Math.round(a+(b-a)*t);
  let raf=0,target=0,current=0,active=-1,enhanced=false,ownedRegisterTheme=false,visible=false,measureRaf=0;
  let finished=false;
  function releaseTheme(){
    if(!ownedRegisterTheme||!register)return;
    if(["dune","alchemy"].includes(register.dataset.regTheme)) register.dataset.regTheme="galaxy";
    ownedRegisterTheme=false;
  }
  function updateTheme(which){
    if(!register)return;
    const rect=root.getBoundingClientRect(),probe=Math.min(260,innerHeight*.35);
    if(rect.top<=probe&&rect.bottom>=probe){
      const theme=which===0?"dune":"alchemy";
      if(register.dataset.regTheme!==theme)register.dataset.regTheme=theme;
      ownedRegisterTheme=true;
    }else releaseTheme();
  }
  function setActive(which){
    if(active!==which){
      active=which;
      for(const [el,on] of [[dCopy,which===0],[aCopy,which===1]]){
        el.inert=!on;el.setAttribute("aria-hidden",String(!on));el.style.pointerEvents=on?"auto":"none";
      }
      goD.setAttribute("aria-current",String(which===0));goA.setAttribute("aria-current",String(which===1));
    }
    root.dataset.vpActive=which===0?"dune":"alchemy";
    updateTheme(which);
  }
  function setStatic(){
    enhanced=false;root.classList.remove("vp-ready");document.documentElement.classList.remove("vp-enabled");
    for(const el of [dCopy,aCopy]){
      el.inert=false;el.removeAttribute("aria-hidden");el.style.removeProperty("pointer-events");el.style.removeProperty("opacity");el.style.removeProperty("transform");
    }
    for(const el of [...dCards,...aCards]){el.style.removeProperty("opacity");el.style.removeProperty("transform");}
    active=-1;root.dataset.vpActive="static";
    anchor.style.top=aCopy.offsetTop+"px";
    updateTheme(aCopy.getBoundingClientRect().top<innerHeight*.35?1:0);
  }
  function setEnhanced(){
    enhanced=true;root.classList.add("vp-ready");document.documentElement.classList.add("vp-enabled");anchor.style.removeProperty("top");
    target=progress();current=target;setActive(current<.47?0:1);render(current);
    // Prevent pinned layouts where the content cannot fit around the existing HUD.
    const available=stage.clientHeight-(innerWidth<=560?170:135);
    if(Math.max(dCopy.offsetHeight,aCopy.offsetHeight)>available)setStatic();
  }
  function chooseMode(){
    if(reduce.matches||narrowShort.matches||desktopShort.matches||!CSS.supports("clip-path","circle(20px at 50% 50%)"))setStatic();
    else setEnhanced();
    if(window.ScrollTrigger?.refresh)window.ScrollTrigger.refresh();
  }
  function progress(){
    const rect=root.getBoundingClientRect();
    return clamp(-rect.top/Math.max(1,root.offsetHeight-stage.offsetHeight));
  }
  function render(p){
    if(!enhanced)return;
    const rect=root.getBoundingClientRect();
    if(rect.bottom<=0||rect.top>=innerHeight){
      releaseTheme();root.classList.add("vp-offscreen");visible=false;return;
    }
    if(!visible){root.classList.remove("vp-offscreen");visible=true;}
    const reveal=range(p,.18,.73),enter=range(p,.48,.9),exit=range(p,.18,.44),mobile=innerWidth<561;
    const cx=stage.clientWidth*(mobile?.73:.77),cy=stage.clientHeight*(mobile?.35:.48);
    const maxR=Math.hypot(Math.max(cx,stage.clientWidth-cx),Math.max(cy,stage.clientHeight-cy))+30;
    const radius=reveal*maxR;
    alchemy.style.clipPath="circle("+radius.toFixed(1)+"px at "+cx+"px "+cy+"px)";
    ring.style.left=cx+"px";ring.style.top=cy+"px";ring.style.width=(radius*2)+"px";ring.style.height=(radius*2)+"px";
    ring.style.opacity=String(range(p,.18,.28)*(1-range(p,.65,.73)));
    dArt.style.transform="translate3d("+(-65*range(p,0,.74))+"px,"+(22*p)+"px,0) scale("+(1.08+.15*range(p,0,.65))+")";
    aArt.style.transform="translate3d("+(30*(1-reveal))+"px,"+(-22*(1-reveal))+"px,0) scale("+(1.17-.092*range(p,.45,1))+")";
    const move=mobile?20:85;
    dCopy.style.opacity=String(1-exit);dCopy.style.transform="translate3d("+(-move*exit)+"px,calc(-50% - "+(16*exit)+"px),0)";
    aCopy.style.opacity=String(enter);aCopy.style.transform="translate3d("+(move*(1-enter))+"px,calc(-50% + "+(18*(1-enter))+"px),0)";
    dCards.forEach((el,i)=>{let t=range(p,.17+i*.012,.43+i*.012);el.style.opacity=String(1-t);el.style.transform="translate3d("+(-18*t)+"px,"+(-8*t)+"px,0)";});
    aCards.forEach((el,i)=>{let t=range(p,.55+i*.028,.78+i*.028);el.style.opacity=String(t);el.style.transform="translate3d("+(12*(1-t))+"px,"+(10*(1-t))+"px,0)";});
    const blend=range(p,.22,.76);
    root.style.setProperty("--vp-accent","rgb("+mix(255,184,blend)+","+mix(190,189,blend)+","+mix(125,255,blend)+")");
    fill.style.width=(p*100)+"%";setActive(p<.47?0:1);
    const capText=p<.47?"Scroll to cross into Alchemy":"The future is in your hands";
    if(caption.textContent!==capText)caption.textContent=capText;
    caption.style.opacity=String(clamp(1-range(p,.2,.4)+range(p,.68,.9)));
    const hintText=p>.84?"You’ve reached Alchemy":"Scroll to travel between worlds";
    if(hint.textContent!==hintText)hint.textContent=hintText;
    if(finished!==(p>.80)){finished=p>.80;replay.classList.toggle("vp-shown",finished);replay.tabIndex=finished?0:-1;}
  }
  function tick(){
    raf=0;current+=(target-current)*.115;
    if(Math.abs(target-current)<.00045)current=target;
    render(current);
    if(Math.abs(target-current)>.00045)raf=requestAnimationFrame(tick);
  }
  function onScroll(){
    if(!enhanced){updateTheme(aCopy.getBoundingClientRect().top<innerHeight*.35?1:0);return;}
    const rect=root.getBoundingClientRect();
    if(rect.top>=innerHeight||rect.bottom<=0){releaseTheme();visible=false;root.classList.add("vp-offscreen");current=target=rect.top>=innerHeight?0:1;return;}
    target=progress();if(!raf)raf=requestAnimationFrame(tick);
  }
  function measure(){if(measureRaf)cancelAnimationFrame(measureRaf);measureRaf=requestAnimationFrame(()=>{measureRaf=0;chooseMode();onScroll();});}
  function go(p){
    if(!enhanced){(p>.5?aCopy:dCopy).scrollIntoView({behavior:reduce.matches?"auto":"smooth",block:"start"});return;}
    const top=root.getBoundingClientRect().top+window.scrollY;
    window.scrollTo({top:top+(root.offsetHeight-stage.offsetHeight)*p,behavior:"smooth"});
  }
  goD.addEventListener("click",()=>go(0));
  goA.addEventListener("click",()=>go(.95));
  replay.addEventListener("click",()=>{goD.focus({preventScroll:true});go(0);});
  for(let i=0;i<30;i++){
    const node=document.createElement("i");node.className="vp-particle";
    node.style.left=(Math.sin(i*54.7)*.5+.5)*100+"%";node.style.top=(Math.cos(i*41.7)*.5+.5)*100+"%";
    node.style.setProperty("--vp-duration",4+(i%7)*.85+"s");node.style.setProperty("--vp-delay",-(i%13)*.6+"s");
    atmosphere.append(node);
  }
  chooseMode();onScroll();
  window.addEventListener("scroll",onScroll,{passive:true});
  window.addEventListener("resize",measure,{passive:true});
  window.addEventListener("load",measure,{once:true});
  // Recompute after fonts settle without altering the user's scroll position.
  document.fonts?.ready.then(measure).catch(()=>{});
  for(const mq of [reduce,narrowShort,desktopShort]){mq.addEventListener?.("change",measure);}
  document.addEventListener("click",event=>{
    const link=event.target.closest("a[href='#alchemy'],a[href='index.html#alchemy'],a[href='#dune'],a[href='index.html#dune']");
    if(!link||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
    event.preventDefault();const to=link.getAttribute("href").endsWith("#alchemy")?"#alchemy":"#dune";
    history.pushState(null,"",to);go(to==="#alchemy"?.95:0);
  });
})();
