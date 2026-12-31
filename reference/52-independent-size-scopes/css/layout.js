const limit = document.querySelector('#pane-limit');
const pane = document.querySelector('#pane');
function fit() { pane.style.setProperty('--limit', limit.valueAsNumber + 'px'); }
limit.addEventListener('input', fit);
fit();
