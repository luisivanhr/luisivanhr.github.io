function siteBaseUrl() {
  return (document.documentElement.dataset.baseurl || "").replace(/\/$/, "");
}

function siteUrl(path) {
  if (!path) return siteBaseUrl() || "/";
  if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(path) || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
    return path;
  }
  const base = siteBaseUrl();
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}` || "/";
}

// ===== Tooltips, feeds (unchanged minimal) =====
(function(){
  const tooltip = document.getElementById('tooltip');
  function fmtDate(iso){ try { return new Date(iso).toLocaleDateString(); } catch(e){ return ''; } }
  function staticPreviewFor(target) {
    if (target !== 'about' || !tooltip) return null;
    return {
      title: tooltip.dataset.aboutTitle || 'About me',
      summary: tooltip.dataset.aboutSummary || '',
      image: tooltip.dataset.aboutImage || ''
    };
  }
  const previewCache = Object.create(null);
  async function getFeed(url){
    if(!url) return {"items":[{"title":"(placeholder)","url":"#","date": new Date().toISOString(),"summary":"No feed yet.","image":""}]};
    if(previewCache[url]) return previewCache[url];
    try {
      const res = await fetch(url, {cache:'no-store'});
      if(!res.ok) throw new Error('HTTP '+res.status);
      const data = await res.json();
      previewCache[url] = data;
      return data;
    } catch(e) {
      return {"items":[{"title":"(placeholder)","url":"#","date": new Date().toISOString(),"summary":"No feed yet.","image":""}]};
    }
  }
  function newsDateKey(item){
    const raw = item && item.date ? item.date : '';
    if (!raw) return '';
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.valueOf())) return String(raw).slice(0, 10);
    return parsed.toISOString().slice(0, 10);
  }
  function latestNewsGroup(items){
    if (!Array.isArray(items) || items.length === 0) return [];
    let latestKey = '';
    let latestTime = -Infinity;
    items.forEach(item => {
      const key = newsDateKey(item);
      const time = key ? new Date(`${key}T00:00:00Z`).getTime() : -Infinity;
      if (time > latestTime) {
        latestTime = time;
        latestKey = key;
      }
    });
    return items.filter(item => newsDateKey(item) === latestKey);
  }
  function showTooltip(x, y, item, target){
    tooltip.dataset.target = target || '';
    const title = tooltip.querySelector('.title');
    const meta = tooltip.querySelector('.meta');
    if (target === 'news' && Array.isArray(item)) {
      const items = item.length ? item : [{title: 'News', summary: 'No feed yet.', date: new Date().toISOString(), image: ''}];
      const img = tooltip.querySelector('.thumb');
      const firstImage = items.find(entry => entry.image);
      tooltip.classList.add('news-group');
      tooltip.classList.toggle('has-thumb', Boolean(firstImage && firstImage.image));
      title.classList.remove('about-name');
      title.textContent = items.length === 1 ? (items[0].title || 'News') : 'Latest news';
      meta.replaceChildren();
      if (firstImage && firstImage.image) {
        img.src = firstImage.image;
        img.hidden = false;
      } else {
        img.removeAttribute('src');
        img.hidden = true;
      }

      const list = document.createElement('div');
      list.className = 'news-hover-list';
      items.forEach(entry => {
        const row = document.createElement('div');
        row.className = 'news-hover-item';

        const heading = document.createElement('strong');
        heading.textContent = entry.title || '';
        row.appendChild(heading);

        const detail = document.createElement('span');
        const source = entry.source_section ? String(entry.source_section).replace(/_/g, ' ') : '';
        detail.textContent = [source, fmtDate(entry.date || '')].filter(Boolean).join(' - ');
        if (detail.textContent) row.appendChild(detail);

        if (entry.summary) {
          const copy = document.createElement('em');
          copy.textContent = entry.summary;
          row.appendChild(copy);
        }

        list.appendChild(row);
      });
      meta.appendChild(list);
      tooltip.hidden = false;
      const margin = 16;
      const width = tooltip.offsetWidth || 320;
      const height = tooltip.offsetHeight || 160;
      const maxLeft = Math.max(margin, window.innerWidth - width - margin);
      const maxTop = Math.max(margin, window.innerHeight - height - margin);
      tooltip.style.left = Math.min(Math.max(margin, x + margin), maxLeft) + 'px';
      tooltip.style.top  = Math.min(Math.max(margin, y + margin), maxTop) + 'px';
      return;
    }
    tooltip.classList.remove('news-group');
    title.textContent = item.title || '';
    meta.textContent = [item.summary || '', fmtDate(item.date || '')].filter(Boolean).join(' - ');
    const img = tooltip.querySelector('.thumb');
    tooltip.classList.toggle('has-thumb', Boolean(item.image));
    if(item.image){ img.src = item.image; img.hidden = false; } else { img.hidden = true; }

    if (target === 'about') {
      const parts = (item.summary || '').split('|').map(part => part.trim()).filter(Boolean);
      title.textContent = parts[0] || item.title || 'About me';
      title.classList.add('about-name');
      meta.textContent = '';

      const detail = document.createElement('div');
      detail.className = 'about-detail';
      detail.textContent = parts.slice(1).join(' | ');

      const cta = document.createElement('strong');
      cta.className = 'about-cta';
      cta.textContent = 'Click to learn more!';

      if (detail.textContent) meta.appendChild(detail);
      meta.appendChild(cta);

      if (item.image) {
        img.src = item.image;
        img.hidden = false;
      } else {
        img.removeAttribute('src');
        img.hidden = true;
      }
    } else {
      title.classList.remove('about-name');
    }
    tooltip.hidden = false;
    const margin = 16;
    const width = tooltip.offsetWidth || 320;
    const height = tooltip.offsetHeight || 160;
    const maxLeft = Math.max(margin, window.innerWidth - width - margin);
    const maxTop = Math.max(margin, window.innerHeight - height - margin);
    tooltip.style.left = Math.min(Math.max(margin, x + margin), maxLeft) + 'px';
    tooltip.style.top  = Math.min(Math.max(margin, y + margin), maxTop) + 'px';
  }
  function hideTooltip(){ tooltip.hidden = true; }

  const hotspots = document.querySelectorAll('#desk-hotspots .hotspot');
  let activeHotspot = null;
  let hoverRequestId = 0;
  hotspots.forEach(h => {
    const feed = h.getAttribute('data-feed');
    const enter = async () => {
      const target = h.getAttribute('data-target') || '';
      const staticItem = feed ? null : staticPreviewFor(target);
      if (!feed && !staticItem) return;
      activeHotspot = h;
      const requestId = ++hoverRequestId;
      const data = feed ? await getFeed(feed) : null;
      if (requestId !== hoverRequestId || activeHotspot !== h) return;
      const item = staticItem || (target === 'news' ? latestNewsGroup(data.items || []) : (data.items?.[0] || {}));
      const r = h.getBoundingClientRect();
      showTooltip(r.right, r.top, item, target);
      if (r.right + tooltip.offsetWidth + 24 > window.innerWidth && r.left > tooltip.offsetWidth + 20)
        tooltip.style.left = (r.left - tooltip.offsetWidth - 15) + 'px';
    };
    const leave = () => {
      if (activeHotspot === h) activeHotspot = null;
      hoverRequestId += 1;
      hideTooltip();
    };
    h.addEventListener('mouseenter', enter);
    h.addEventListener('mouseleave', leave);
    h.addEventListener('focus', enter);
    h.addEventListener('blur', leave);
  });

// --- Rotating screen for "models" feed --------------------------------
(function(){
  const el = document.getElementById('screen-models');
  if (!el) return;

  // studio.js positions the slide on the monitor in the room.
  const modelLink = el.closest('a');
  const src = el.getAttribute('data-src');
  const SAMPLE_SIZE = 8;
  const RECENT_COUNT = 3;
  const SAMPLE_CACHE_KEY = 'desk.models.monitor.sample.v1';
  let items = [];
  let idx = 0;
  let timer = null;

  // Make a slide DOM node for an item
  function makeSlide(item){
    const div = document.createElement('div');
    div.className = 'slide';
    div.dataset.modelTitle = item.title || '';
    const imgUrl = item.preview_image || item.image || item.cover || '';
    const image = document.createElement('div');
    image.className = 'img';
    if (imgUrl) image.style.backgroundImage = `url("${imgUrl}")`;

    const caption = document.createElement('div');
    caption.className = 'caption';
    const title = document.createElement('strong');
    title.textContent = item.title || 'Untitled model';
    caption.appendChild(title);

    div.append(image, caption);
    return div;
  }

  function modelKey(item){
    return item.url || item.source_id || item.title || '';
  }

  function hasVisual(item){
    return Boolean(item.image || item.cover);
  }

  function feedSignature(list){
    return list.map(item => [
      modelKey(item),
      item.date || '',
      item.image || item.cover || ''
    ].join('|')).join('||');
  }

  function readCachedSample(signature, byKey){
    try {
      const raw = sessionStorage.getItem(SAMPLE_CACHE_KEY);
      if (!raw) return null;
      const cached = JSON.parse(raw);
      if (!cached || cached.signature !== signature || !Array.isArray(cached.keys)) return null;
      const sample = cached.keys.map(key => byKey.get(key)).filter(Boolean);
      return sample.length === cached.keys.length ? sample : null;
    } catch (_) {
      return null;
    }
  }

  function writeCachedSample(signature, sample){
    try {
      sessionStorage.setItem(SAMPLE_CACHE_KEY, JSON.stringify({
        signature,
        keys: sample.map(modelKey).filter(Boolean)
      }));
    } catch (_) {}
  }

  function randomSample(pool, count){
    const copy = pool.slice();
    const take = Math.min(count, copy.length);
    for (let i = 0; i < take; i += 1) {
      const j = i + Math.floor(Math.random() * (copy.length - i));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy.slice(0, take);
  }

  function selectMonitorItems(all){
    const visual = all.filter(hasVisual);
    const candidates = visual.length ? visual : all;
    if (candidates.length <= SAMPLE_SIZE) return candidates;

    const byKey = new Map(candidates.map(item => [modelKey(item), item]));
    const signature = feedSignature(candidates);
    const cached = readCachedSample(signature, byKey);
    if (cached) return cached;

    const recentCount = Math.min(RECENT_COUNT, candidates.length);
    const recent = candidates.slice(0, recentCount);
    const sampled = randomSample(candidates.slice(recentCount), SAMPLE_SIZE - recent.length);
    const selected = recent.concat(sampled);
    writeCachedSample(signature, selected);
    return selected;
  }

  // Swap slides with fade
  function show(i){
    if (!items.length) return;
    idx = (i + items.length) % items.length;
    const item = items[idx];

    // Click-through to the model page
    modelLink.href = item.url || '#';
    modelLink.setAttribute('aria-label', 'Open ' + (item.title || 'current model'));

    const next = makeSlide(item);
    el.appendChild(next);

    // force reflow to enable transition
    // eslint-disable-next-line no-unused-expressions
    next.offsetHeight;
    next.classList.add('show');

    // remove old slides after fade
    const olds = el.querySelectorAll('.slide.show');
    if (olds.length > 1) {
      setTimeout(() => {
        olds.forEach((s, k) => { if (k < olds.length - 1) s.remove(); });
      }, 550);
    }
  }

  async function start(){
    try {
      // use your existing getFeed if available; otherwise fetch here
      const data = (typeof getFeed === 'function')
        ? await getFeed(src)
        : await (await fetch(src, {cache:'no-store'})).json();

      const all = Array.isArray(data.items) ? data.items : [];
      items = selectMonitorItems(all);

      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'slide show';
        const caption = document.createElement('div');
        caption.className = 'caption';
        const title = document.createElement('strong');
        title.textContent = 'No models yet';
        caption.appendChild(title);
        empty.appendChild(caption);
        el.replaceChildren(empty);
        return;
      }

      show(0);

      // rotation cadence (respect reduced motion by slowing down)
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const period = reduce ? 8000 : 4000; // ms between slides

      // Keep the current link stable when the pointer or keyboard is on the monitor.
      const pause = () => clearInterval(timer);
      const resume = () => {
        pause();
        if (!document.hidden && items.length>1 && !modelLink.matches(':hover, :focus')) {
          timer = setInterval(() => show(idx + 1), period);
        }
      };
      modelLink.addEventListener('mouseenter', pause);
      modelLink.addEventListener('focus', pause);
      modelLink.addEventListener('mouseleave', resume);
      modelLink.addEventListener('blur', resume);
      document.addEventListener('visibilitychange', resume);
      resume();
    } catch (e) {
      console.warn('Models screen failed:', e);
    }
  }

  // This script is deferred. Start as soon as the markup exists, without
  // waiting for the room artwork or any other scripts.
  start();
})();

})();
// ===== Board Math: load JSON and render with KaTeX or MathJax if present =====
function hydrateBoardMath(){
  const board = document.querySelector('.board-math');
  if (!board) return;

  async function renderLatex(latexList){
    const cached = document.querySelector('#desk-equations')?.content;
    const lines = cached ? Array.from(cached.querySelectorAll('svg[data-tex]')) : [];
    if (lines.length === latexList.length && lines.every((line, i) => line.dataset.tex === latexList[i])) {
      board.replaceChildren(cached.cloneNode(true));
      return;
    }
    // The editable JSON always wins. Only changed equations need a typesetter.
    if (!window.katex && !window.MathJax) {
      const base = 'https://cdn.jsdelivr.net/npm/katex@0.16.10/dist/';
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = base + 'katex.min.css';
      const script = document.createElement('script');
      script.src = base + 'katex.min.js';
      await new Promise(resolve => {
        script.onload = script.onerror = resolve;
        document.head.append(css, script);
      });
    }
    // Clear the board
    board.replaceChildren();
    // Use KaTeX if available
    if (window.katex && typeof window.katex.render === 'function'){
      latexList.forEach(src => {
        const block = document.createElement('div');
        block.className = 'board-eq';
        board.appendChild(block);
        try{
          window.katex.render(String(src), block, {displayMode: true, throwOnError: false});
        }catch(_){
          block.textContent = String(src);
        }
      });
      return;
    }
    // Else use MathJax v3 if available
    if (window.MathJax && typeof window.MathJax.typesetPromise === 'function'){
      latexList.forEach(src => {
        const block = document.createElement('div');
        block.className = 'board-eq';
        block.textContent = `$$${String(src)}$$`;
        board.appendChild(block);
      });
      try { await window.MathJax.typesetPromise([board]); } catch(_){}
      return;
    }
    // Fallback: plain TeX text
    latexList.forEach(src => {
      const block = document.createElement('pre');
      block.style.margin = '0';
      block.textContent = String(src);
      board.appendChild(block);
    });
  }

  const src = board.getAttribute('data-src');
  if (!src){
    // No data source: just typeset existing content if any
    const existing = board.textContent.trim();
    if (existing) renderLatex([existing]);
    return;
  }

  // Fetch JSON and pick reasonable fields
  fetch(src, {cache:'no-store'}).then(r => r.ok ? r.json() : null).then(data => {
    if (!data){ return; }
    let list = [];
    if (Array.isArray(data)){
      list = data.map(String);
    } else if (Array.isArray(data.equations)){
      list = data.equations.map(String);
    } else if (Array.isArray(data.items)){
      // try common "items" format: {items:[{latex:'..'} or {math:'..'} or {text:'..'}]}
      list = data.items.map(it => String(it.latex || it.math || it.text || '')).filter(Boolean);
    } else if (typeof data.latex === 'string'){
      list = [data.latex];
    } else if (typeof data.math === 'string'){
      list = [data.math];
    } else if (typeof data === 'object'){
      // Generic: concatenate string values
      list = Object.values(data).filter(v => typeof v === 'string');
    }
    if (list.length === 0) return;
    renderLatex(list);
  }).catch(()=>{
    // ignore errors; leave board empty
  });
}

hydrateBoardMath();
