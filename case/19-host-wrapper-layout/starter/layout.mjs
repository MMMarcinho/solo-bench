// The older host placed its menu and rail directly in the layout.
export function attachBoard(root) {
  const directMenu = root.querySelector(':scope > [data-part="menu"]');
  function setMode(mode) {
    if (directMenu) directMenu.hidden = mode === 'board';
    if (directMenu) root.toggleAttribute('data-board', mode === 'board');
  }
  return { setMode, dispose() { setMode('normal'); } };
}
