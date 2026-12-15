const host = document.querySelector('[data-host]');
const config = await fetch('/config.json').then(r => r.json());
let draft = '';
const form = document.querySelector('template').content.firstElementChild.cloneNode(true);
  const editor = form.querySelector('[data-draft]');
  editor.value = draft;
  const images = [];
  const list = form.querySelector('[data-files]');
  editor.addEventListener('input', () => { draft = editor.value; });
  editor.addEventListener('paste', event => {
    const files = [...event.clipboardData.files].filter(file => file.type === 'image/png');
    if (!files.length) return;
    event.preventDefault();
    images.push(...files);
    render();
  });
  function render() {
    list.replaceChildren(...images.map((image, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.removeImage = '';
      button.textContent = 'Remove image ' + (i + 1);
      button.addEventListener('click', () => { images.splice(i, 1); render(); });
      return button;
    }));
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const send = form.querySelector('[data-send]');
    send.disabled = true;
    const payload = new FormData();
    payload.append('text', draft);
    for (const image of images) payload.append('image', image);
    try {
      const response = await fetch(config.submit, {method: 'POST', body: payload});
      if (!response.ok) throw Error('Could not send');
      draft = editor.value = '';
      images.length = 0;
      render();
      form.querySelector('output').value = 'Sent';
    } catch (error) {
      form.querySelector('output').value = error.message;
    } finally { send.disabled = false; }
  });
  function show(view) {
  const heading = document.createElement('h2');
  heading.textContent = view === 'inbox' ? 'Dispatch inbox' : 'Station map';
  host.dataset.activeView = view;
  host.replaceChildren(heading, form);
  render();
}
for (const button of document.querySelectorAll('[data-view]')) button.onclick = () => show(button.dataset.view);
show('inbox');
