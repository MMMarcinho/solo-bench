const limit = document.querySelector('#pane-limit');
const pane = document.querySelector('#pane');
function fit() { pane.style.setProperty('--limit', limit.valueAsNumber + 'px'); }
limit.addEventListener('input', fit);
fit();
const q = id => document.getElementById(id);
const mq = matchMedia('(min-width: 720px)');
function nav() {
 q('nav-wide').hidden = !((window.visualViewport?.width ?? innerWidth) >= 720);
 q('nav-compact').hidden = ((window.visualViewport?.width ?? innerWidth) >= 720);
}
function tools(width) {
 const full = width >= 360;
 q('tools-full').hidden = !full;
 q('tools-compact').hidden = full;
}
window.visualViewport?.addEventListener('resize', nav); window.addEventListener('resize', nav);
new ResizeObserver(entries => tools(entries[0].contentRect.width)).observe(pane);
nav();
tools(pane.getBoundingClientRect().width);
