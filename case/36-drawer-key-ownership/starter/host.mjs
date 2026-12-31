import { install } from './ownership.mjs';
const drawer = document.querySelector('[data-drawer]');
const drawerButtons = () => [...drawer.querySelectorAll('button')];
const layer = document.querySelector('[data-layers]');
let opener, picker;
const options = ['Harbor time', 'Mountain time', 'Valley time'];

function open(event) {
  opener = event.currentTarget;
  drawer.hidden = false;
  drawer.querySelector('button').focus();
}
function closeDrawer() {
  drawer.hidden = true;
  removePicker(false);
  opener?.focus();
}
function removePicker(restore) {
  const source = picker?.source;
  picker?.node.remove();
  picker = undefined;
  if (restore) source?.focus();
}
function openPicker(event) {
  if (picker) return;
  const source = event.currentTarget;
  const node = document.createElement('div');
  node.setAttribute('role','dialog');
  node.setAttribute('aria-label','Time zone choices');
  node.dataset.portal = '';
  node.dataset.owner = drawer.id;
  const buttons = options.map((label,i) => {
    const b = document.createElement('button');
    b.dataset.choice = String(i);
    b.textContent = label;
    node.append(b);
    b.addEventListener('click', () => {
      source.textContent = label;
      removePicker(true);
    });
    return b;
  });
  node.addEventListener('keydown', event => {
    if (event.defaultPrevented) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      removePicker(true);
    } else if (event.key === 'Tab') {
      const i = buttons.indexOf(document.activeElement);
      if (i < 0) return;
      event.preventDefault();
      const step = event.shiftKey ? -1 : 1;
      buttons[(i + step + buttons.length) % buttons.length].focus();
    }
  });
  layer.append(node);
  picker = {source,node};
  buttons[0].focus();
}

export function attach() {
  for (const button of document.querySelectorAll('[data-open]')) button.addEventListener('click',open);
  for (const button of drawer.querySelectorAll('[data-picker-trigger]')) button.addEventListener('click',openPicker);
  for (const button of drawer.querySelectorAll('[data-drawer-key]')) {
    button.addEventListener('click',closeDrawer);
  }
  install({drawer,drawerButtons,closeDrawer});
  document.documentElement.dataset.ready = 'true';
}
attach();
