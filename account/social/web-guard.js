// UI deterrence only; the Worker checks visibility for every media request.
for(const event of ['dragstart','contextmenu'])document.addEventListener(event,e=>{if(e.cancelable&&e.target instanceof Element&&e.target.closest('img,video,audio'))e.preventDefault();},{capture:true,passive:false});
