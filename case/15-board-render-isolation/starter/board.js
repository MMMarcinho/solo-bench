export class Board {
  constructor(root, {renderBody}) {
    this.root = root;
    this.renderBody = renderBody;
    this.rows = [];
    this.scene = root.appendChild(document.createElement('div'));
    this.scene.dataset.scene = '';
    this.scene.style.transformOrigin = '0 0';
  }

  setRecords(rows) {
    this.rows = rows;
    this.draw();
  }

  setViewport({x, y, scale}) {
    this.scene.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    this.draw();
  }

  draw() {
    this.scene.replaceChildren(...this.rows.map(row => {
      const article = document.createElement('article');
      article.dataset.record = row.id;
      article.append(this.renderBody(row));
      return article;
    }));
  }
}
