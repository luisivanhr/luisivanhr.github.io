if (window.katex) {
  document.querySelectorAll('.jump-equations [data-tex]').forEach(line => {
    window.katex.render(line.dataset.tex, line, {throwOnError: false});
  });
}
