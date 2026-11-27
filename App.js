(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const pages = $$('.page');
  const menu = $('#site-sidebar');
  const menuButton = $('#menu-button');
  const backdrop = $('#menu-backdrop');
  const search = $('#search-dialog');
  const picker = $('#slide-picker');
  const counter = $('#counter');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let menuMode = '';
  let pendingTarget = null;
  let searchTrigger;
  function byHash(hash) {
    try { return document.getElementById(decodeURIComponent(hash.slice(1))); }
    catch { return null; }
  }
  function pageOf(target) {
    return target?.closest('.page') || (target === $('#conteudo') ? pages[0] : null);
  }
  const first = pageOf(byHash(location.hash)) || pages[0];
  document.documentElement.classList.add('ready');
  const deck = new Splide('#conteudo', {
    type:'slide', start:pages.indexOf(first), arrows:false, pagination:false,
    speed:motion.matches ? 0 : 350, rewind:false, keyboard:false, drag:true, perMove:1, flickMaxPages:1, waitForTransition:false,
    dragMinThreshold:{ mouse:8, touch:18 }, focusableNodes:'[data-deck-managed]',
    noDrag:'button, a, input, summary, [role="tablist"], .copec-table-scroll',
    live:false, i18n:{ carousel:'apresentação', slide:'tela', slideLabel:'%s de %s' }
  });
  function syncMenu(open, mode = '') {
    menuMode = open ? mode : '';
    menu.classList.toggle('open',open);
    menu.inert = !open;
    menu.setAttribute('aria-hidden',String(!open));
    menuButton.setAttribute('aria-expanded',String(open));
    $('#nav-toggle').setAttribute('aria-expanded',String(open));
    backdrop.hidden = !open || mode === 'hover';
  }
  function dismissMenu(focus = false) {
    if (focus) menuButton.focus({preventScroll:true});
    syncMenu(false);
  }
  const edge = $('#menu-edge');
  function hover(event) {
    if (event.pointerType === 'mouse' && !search.open && menuMode !== 'button') syncMenu(true,'hover');
  }
  function leave(event) {
    if (menuMode === 'hover' && !menu.contains(event.relatedTarget) && !edge.contains(event.relatedTarget)) {
      dismissMenu(menu.contains(document.activeElement));
    }
  }
  edge.addEventListener('pointerenter',hover);
  edge.addEventListener('pointerleave',leave);
  menu.addEventListener('pointerleave',leave);
  menuButton.addEventListener('click',() => { syncMenu(true,'button'); $('#nav-toggle').focus(); });
  $('#nav-toggle').addEventListener('click',() => dismissMenu(true));
  backdrop.addEventListener('click',() => dismissMenu(true));
  menu.addEventListener('focusout',event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget) && event.relatedTarget !== menuButton) dismissMenu();
  });
  syncMenu(false);

  function selectTab(tab, focus = false) {
    const group = tab.closest('[data-tab-group]');
    group.querySelectorAll('[role="tab"]').forEach(item => {
      const selected = item === tab;
      item.setAttribute('aria-selected',String(selected));
      item.tabIndex = selected ? 0 : -1;
      document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
    });
    if (focus) tab.focus();
  }
  $$('[data-tab-group]').forEach(group => {
    const tabs = [...group.querySelectorAll('[role="tab"]')];
    selectTab(tabs.find(tab => tab.getAttribute('aria-selected') === 'true') || tabs[0]);
    tabs.forEach((tab,index) => {
      tab.addEventListener('click',() => selectTab(tab));
      tab.addEventListener('keydown',event => {
        const positions = {ArrowRight:index+1, ArrowDown:index+1, ArrowLeft:index-1, ArrowUp:index-1, Home:0, End:tabs.length-1};
        if (!(event.key in positions)) return;
        event.preventDefault(); event.stopPropagation();
        selectTab(tabs[(positions[event.key]+tabs.length)%tabs.length],true);
      });
    });
  });
  function showTarget(target) {
    if (!target) return;
    const detail = target.closest('details');
    if (detail) detail.open = true;
    const panel = target.closest('[role="tabpanel"]');
    if (panel) selectTab(document.querySelector('[role="tab"][aria-controls="'+CSS.escape(panel.id)+'"]'));
    const page = pageOf(target);
    if (!page) return;
    if (target === page) page.scrollTop = 0;
    else page.scrollTop += target.getBoundingClientRect().top - page.getBoundingClientRect().top - 16;
  }
  function go(target, updateHistory = true) {
    const page = pageOf(target);
    if (!page) return;
    dismissMenu();
    if (updateHistory && target.id && location.hash !== '#'+target.id) history.pushState(null,'','#'+target.id);
    if (pages[deck.index] === page) { showTarget(target); page.focus({preventScroll:true}); return; }
    pendingTarget = target;
    deck.go(pages.indexOf(page));
  }
  function navigate(index) {
    if (pages[index]) go(pages[index]);
  }
  function syncPage(index) {
    const page = pages[index];
    pages.forEach((item,i) => { item.inert = i !== index; });
    counter.textContent = (index + 1)+' / '+pages.length;
    counter.setAttribute('aria-label','Slide '+(index+1)+' de '+pages.length+'. Escolher slide');
    $('#page-context').textContent = [page.dataset.number,page.dataset.label].filter((v,i,a) => a.indexOf(v) === i).join(' · ');
    $('#prev').disabled = index === 0;
    $('#next').disabled = index === pages.length-1;
    $('.meter span').style.width = ((index+1)*100/pages.length)+'%';
    $$('#main-nav a').forEach(link => {
      const current = link.hash === '#'+page.dataset.topic;
      link.classList.toggle('active',current);
      if (current) link.setAttribute('aria-current','location'); else link.removeAttribute('aria-current');
    });
    $$('.nav-block').forEach(block => block.classList.toggle('is-current',block.dataset.block === page.dataset.block));
    $('#interaction-status').textContent = 'Tela '+(index+1)+' de '+pages.length+'. '+page.dataset.label;
  }
  deck.on('move', index => {
    if (!pendingTarget) history.pushState(null,'','#'+pages[index].id);
    syncPage(index);
    showTarget(pendingTarget || pages[index]);
    pendingTarget = null;
  });
  deck.on('moved', index => {
    if (document.activeElement === document.body || document.activeElement.closest('.page')) pages[index].focus({preventScroll:true});
  });
  const pageIds = pages.map(page => page.id);
  function restoreIds() { pages.forEach((page,i) => { page.id = pageIds[i]; }); }
  deck.on('refresh',() => queueMicrotask(restoreIds));
  deck.mount();
  restoreIds();
  syncPage(deck.index);
  showTarget(byHash(location.hash));
  const pickerNumber = $('#picker-number');
  const pickerList = $('#picker-list');
  pickerNumber.max = String(pages.length);
  function chooseSlide(index) {
    picker.close();
    navigate(index);
  }
  const options = pages.map((page,index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const number = document.createElement('span');
    number.textContent = String(index+1).padStart(2,'0');
    const title = page.querySelector('.continuation h2')?.textContent || page.dataset.label;
    button.append(number,document.createTextNode(title));
    button.addEventListener('click',() => chooseSlide(index));
    item.append(button);
    pickerList.append(item);
    return button;
  });
  counter.addEventListener('click',() => {
    dismissMenu();
    options.forEach((button,index) => {
      if (index === deck.index) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    pickerNumber.value = String(deck.index+1);
    counter.setAttribute('aria-expanded','true');
    picker.showModal();
    const current = options[deck.index];
    current.focus({preventScroll:true});
    current.scrollIntoView({block:'center',behavior:'instant'});
  });
  $('#picker-close').addEventListener('click',() => picker.close());
  picker.addEventListener('close',() => counter.setAttribute('aria-expanded','false'));
  picker.addEventListener('click',event => {
    if (event.target !== picker) return;
    const box = picker.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) picker.close();
  });
  $('#picker-form').addEventListener('submit',event => {
    event.preventDefault();
    chooseSlide(pickerNumber.valueAsNumber-1);
  });
  pickerList.addEventListener('keydown',event => {
    const index = options.indexOf(event.target);
    if (index < 0) return;
    const target = {ArrowUp:index-1,ArrowDown:index+1,Home:0,End:options.length-1};
    if (!(event.key in target)) return;
    event.preventDefault();
    options[Math.max(0,Math.min(target[event.key],options.length-1))].focus();
  });
  $('#prev').addEventListener('click',() => navigate(deck.index-1));
  $('#next').addEventListener('click',() => navigate(deck.index+1));
  document.addEventListener('click',event => {
    const a = event.target.closest('a[href^="#"]');
    if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = byHash(a.hash);
    if (!pageOf(target)) return;
    event.preventDefault(); go(target);
  });
  window.addEventListener('hashchange',() => go(byHash(location.hash) || pages[0],false));
  function syncMotion() {
    deck.options = {speed: motion.matches ? 0 : 350};
    document.documentElement.classList.toggle('motion-paused',motion.matches);
  }
  motion.addEventListener('change',syncMotion);
  syncMotion();

  const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const index = pages.map(page => normalize(page.textContent+' '+page.dataset.label));
  function renderResults() {
    const words = normalize($('#search-input').value.trim()).split(/\s+/).filter(Boolean);
    const results = $('#search-results');
    results.replaceChildren();
    const matches = pages.map((page,i) => ({page,i,score:words.filter(w => normalize(page.dataset.label).includes(w)).length}))
      .filter(({i}) => words.every(w => index[i].includes(w)))
      .sort((a,b) => b.score - a.score);
    matches.forEach(({page,i}) => {
      const button = document.createElement('button');
      button.className = 'search-result';
      const label = document.createElement('span'); label.textContent = String(i+1).padStart(2,'0');
      const title = document.createElement('strong'); title.textContent = page.dataset.label;
      button.append(label,title);
      button.addEventListener('click',() => { search.close(); go(page); page.focus({preventScroll:true}); });
      results.append(button);
    });
    $('#search-status').textContent = results.children.length+' de '+pages.length+' telas';
  }
  function openSearch() {
    searchTrigger = document.activeElement; dismissMenu();
    search.showModal(); renderResults(); $('#search-input').focus();
  }
  $('#search-open').addEventListener('click',openSearch);
  $('#search-close').addEventListener('click',() => { search.close(); searchTrigger?.focus({preventScroll:true}); });
  $('#search-input').addEventListener('input',renderResults);
  search.addEventListener('click',event => {
    if (event.target !== search) return;
    const box = search.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) search.close();
  });
  document.addEventListener('keydown',event => {
    if (picker.open || search.open || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    if (menuMode && event.key === 'Escape') { dismissMenu(true); return; }
    if (event.target.matches('input,textarea,select,[contenteditable="true"]')) return;
    if (event.key === '/') { event.preventDefault(); openSearch(); return; }
    if (menuMode || event.target.closest('[role="tablist"]')) return;
    const dest = {ArrowRight:deck.index+1,ArrowLeft:deck.index-1,PageDown:deck.index+1,PageUp:deck.index-1,Home:0,End:pages.length-1};
    if (event.key in dest) { event.preventDefault(); navigate(dest[event.key]); }
  });
  let printState;
  window.addEventListener('beforeprint',() => {
    if (printState) return;
    printState = $$('details').map(d => [d,d.open]);
    printState.forEach(([d]) => { d.open = true; });
    pages.forEach(p => { p.inert = false; });
  });
  window.addEventListener('afterprint',() => {
    printState?.forEach(([d,open]) => { d.open = open; });
    printState = null; syncPage(deck.index);
  });
  $('#print-button').addEventListener('click',async () => {
    dismissMenu(true);
    await Promise.all($$('img').map(im => { im.loading='eager'; return im.decode().catch(() => {}); }));
    window.print();
  });
  // A descrição e a seleção das conexões permanecem acessíveis no teclado e no toque.
  const diagram = $('.copec-articulation-diagram');
  const cards = [...diagram.querySelectorAll('[data-articulation]')];
  const caption = $('#articulation-status');
  const defaultCaption = caption.textContent;
  const descriptions = {
    interna:'Articulação interna: Cmt Log, Chefias, COEx e ODS / ODG → COPEC.',
    especifica:'Articulação específica: referência interforças da COPAC · FAB → COPEC.',
    externa:'Articulação externa: República Federativa do Brasil → COPEC.'
  };
  let selected = '';
  function highlight(key) {
    diagram.dataset.active = key;
    cards.forEach(card => card.classList.toggle('is-highlighted',card.dataset.articulation === key));
  }
  function choose(key) {
    selected = key; highlight(key); caption.textContent = descriptions[key] || defaultCaption;
    cards.forEach(card => card.setAttribute('aria-pressed',String(card.dataset.articulation === key)));
  }
  diagram.querySelector('.articulation-hint').hidden = false;
  cards.forEach(card => {
    const key = card.dataset.articulation;
    card.disabled = false;
    ['pointerenter','focus'].forEach(type => card.addEventListener(type,() => highlight(key)));
    ['pointerleave','blur'].forEach(type => card.addEventListener(type,() => highlight(selected)));
    card.addEventListener('click',() => choose(key === selected ? '' : key));
    card.addEventListener('keydown',event => { if (event.key === 'Escape') choose(''); });
  });
})();




