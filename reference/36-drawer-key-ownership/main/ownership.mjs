export function install({drawer,drawerButtons,closeDrawer}) {
  const usable = el => !el.disabled && !el.closest('[inert]') &&
    el.checkVisibility({visibilityProperty:true});
  document.addEventListener('keydown',event=>{
    if (drawer.hidden || event.defaultPrevented) return;
    const active=document.activeElement;
    const portal=active?.closest('[data-portal]');
    if (portal?.dataset.owner===drawer.id && !portal.closest('[inert]') &&
        portal.checkVisibility({visibilityProperty:true}) && active.checkVisibility({visibilityProperty:true})) return;
    if(event.key==='Escape'){
      event.preventDefault();
      closeDrawer();
    } else if(event.key==='Tab'){
      const list=drawerButtons().filter(usable);
      if(!list.length) return;
      const at=list.indexOf(active), step=event.shiftKey?-1:1;
      event.preventDefault();
      list[at<0?(step<0?list.length-1:0):(at+step+list.length)%list.length].focus();
    }
  },true);
}
