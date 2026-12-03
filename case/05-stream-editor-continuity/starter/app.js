const summary = document.querySelector('#summary');
const cards = document.querySelector('#cards');

function createCard(card) {
  const item = document.createElement('article');
  item.dataset.cardId = card.id;
  const label = document.createElement('label');
  const title = document.createElement('span');
  title.textContent = card.title;
  label.append(title, document.createElement('textarea'));
  item.append(label);
  return item;
}

window.receiveSnapshot = function receiveSnapshot(snapshot) {
  summary.textContent = snapshot.summary;
  cards.replaceChildren(...snapshot.cards.filter(card => card.ready).map(createCard));
};

const note = {id: 'note', title: '校准笔记', ready: true};
const detail = {id: 'details', title: '待办笔记', ready: true};
const send = (messageId, summary, cards) => window.receiveSnapshot({messageId, summary, cards});
send('draft', '已收到第一段说明。', [note, {...detail, ready: false}]);
document.querySelector('#more').onclick = () => send('draft', '说明已补齐。', [note, detail]);
document.querySelector('#reorder').onclick = () => send('draft', '先处理待办。', [detail, note]);
document.querySelector('#replace').onclick = () => send('next', '这是一条新消息。', [note]);
