export function install({ drawer, drawerButtons, closeDrawer }) {
  document.addEventListener('keydown', event => {
    if (drawer.hidden || document.querySelector('[data-portal]')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDrawer();
    } else if (event.key === 'Tab') {
      const buttons = drawerButtons();
      const step = event.shiftKey ? -1 : 1;
      const index = buttons.indexOf(document.activeElement);
      event.preventDefault();
      const next = index < 0 ? 0 : (index + step + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }
  }, true);
}
