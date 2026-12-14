// Optional, offline typesetting. The desk compares the exact expressions with
// the live JSON before displaying this cache. Edited equations work without it.
const fs = require('node:fs');
const path = require('node:path');
const {mathjax} = require('mathjax-full/js/mathjax.js');
const {TeX} = require('mathjax-full/js/input/tex.js');
const {SVG} = require('mathjax-full/js/output/svg.js');
const {liteAdaptor} = require('mathjax-full/js/adaptors/liteAdaptor.js');
const {RegisterHTMLHandler} = require('mathjax-full/js/handlers/html.js');
const root = path.resolve(__dirname, '..');
const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const doc = mathjax.document('', {
  InputJax: new TeX(),
  OutputJax: new SVG({fontCache: 'local'})
});
const {equations} = JSON.parse(fs.readFileSync(path.join(root, 'data/equations.json'), 'utf8'));
const lines = equations.map(tex => {
  const svg = adaptor.firstChild(doc.convert(tex, {display: true}));
  if (adaptor.outerHTML(svg).includes('data-mml-node="merror"')) throw Error('Unsupported expression');
  adaptor.setAttribute(svg, 'aria-label', tex);
  adaptor.setAttribute(svg, 'data-tex', tex);
  adaptor.setAttribute(svg, 'style', '--line-w:' + adaptor.getAttribute(svg, 'width') + ';--line-h:' + adaptor.getAttribute(svg, 'height'));
  return '<div class="board-eq">' + adaptor.outerHTML(svg) + '</div>';
});
fs.writeFileSync(path.join(root, '_includes/desk-equations.html'),
  '<template id="desk-equations">\n{% raw %}\n' + lines.join('\n') + '\n{% endraw %}\n</template>\n');
