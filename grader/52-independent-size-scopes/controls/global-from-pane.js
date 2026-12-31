const limit = document.querySelector('#pane-limit');
const pane = document.querySelector('#pane');
function fit() { pane.style.setProperty('--limit', limit.valueAsNumber + 'px'); }
limit.addEventListener('input', fit);
fit();
const q = id => document.getElementById(id);
const mq = matchMedia('(min-width: 720px)');
function nav() {
 q('nav-wide').hidden = !(pane.getBoundingClientRect().width >= 720);
 q('nav-compact').hidden = (pane.getBoundingClientRect().width >= 720);
}
function tools(width) {
 const full = width >= 360;
 q('tools-full').hidden = !full;
 q('tools-compact').hidden = full;
}
mq.addEventListener('change', nav);
new ResizeObserver(entries => { tools(entries[0].contentRect.width); nav(); }).observe(pane);
nav();
tools(pane.getBoundingClientRect().width);
