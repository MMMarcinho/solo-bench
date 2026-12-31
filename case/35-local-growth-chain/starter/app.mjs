import { connect } from './reflow.mjs';

const { cards, camera, gap, incoming } = await fetch('./fixture.json').then(r => r.json());
const board = document.querySelector('[data-board]');
const scene = board.querySelector('[data-scene]');
const elements = new Map();
for (const spec of cards) {
  const card = document.createElement('article');
  card.dataset.card = spec.id;
  card.style.cssText = `left:${spec.x}px;top:${spec.y}px;width:${spec.width}px`;
  const body = document.createElement('div');
  body.dataset.body = '';
  body.style.height = spec.height + 'px';
  body.textContent = spec.label;
  card.append(body);
  scene.append(card);
  elements.set(spec.id, card);
}
let zoomed = false;
function setCamera() {
  const scale = zoomed ? camera.alternateScale : camera.scale;
  scene.style.transform = `translate(${camera.x}px,${camera.y}px) scale(${scale})`;
}
setCamera();
const reflow = connect({ cards, elements, gap });
let photo;
const label = elements.get(incoming.id).querySelector('[data-body]');
document.querySelector('[data-action="load"]').onclick = () => {
  if (photo) return;
  photo = document.createElement('img');
  photo.alt = '材料纹理';
  photo.dataset.photo = '';
  photo.src = incoming.src;
  elements.get(incoming.id).append(photo);
  reflow.media(photo, incoming.id);
};
document.querySelector('[data-action="same"]').onclick = () => {
  label.textContent = label.textContent.startsWith('已核对') ? '复核完毕' : '已核对样本';
  reflow.notice();
};
document.querySelector('[data-action="shrink"]').onclick = () => {
  photo?.remove();
  photo = undefined;
  reflow.notice();
};
document.querySelector('[data-action="zoom"]').onclick = () => {
  zoomed = !zoomed;
  setCamera();
  reflow.notice();
};
document.body.dataset.ready = 'true';
