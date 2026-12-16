export function install({drawer,drawerButtons,closeDrawer}) {
  drawer.addEventListener('keydown', event=>{
    if(event.defaultPrevented || drawer.hidden) return;
    if(event.key==='Escape'){
      event.preventDefault();
      closeDrawer();
      return;
    }
    if(event.key!=='Tab') return;
    const possible=drawerButtons().filter(el =>
      !el.matches(':disabled') && !el.closest('[hidden],[inert]') &&
      el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible');
    const current=possible.indexOf(document.activeElement);
    if(possible.length === 0 || current===-1) return;
    const direction=event.shiftKey?-1:1;
    const next=possible.at((current+direction+possible.length)%possible.length);
    event.preventDefault();
    next.focus();
  });
}
