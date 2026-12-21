const limit = document.querySelector('#pane-limit');
const pane = document.querySelector('#pane');
function fit() { pane.style.setProperty('--limit', limit.valueAsNumber + 'px'); }
limit.addEventListener('input', fit);
fit();
function update() {
 const width = window.visualViewport?.width ?? innerWidth;
 document.querySelector('#nav-wide').hidden = width < 720;
 document.querySelector('#nav-compact').hidden = width >= 720;
 document.querySelector('#tools-full').hidden = width < 360;
 document.querySelector('#tools-compact').hidden = width >= 360;
}
window.addEventListener('resize', update);
window.visualViewport?.addEventListener('resize', update);
update();
