// No imports, build step or remote services. Relative links also work from a local folder.
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 1024px) and (min-height: 660px) and (hover: hover) and (pointer: fine)');
  const mobile = matchMedia('(max-width: 1023px)');
  const nav = $('.site-header');
  const menu = $('#menu');
  const trigger = $('header .menu-trigger');
  const portrait = $('.portrait');
  const halo = $('.halo');
  const work = $('#work');
  const cards = all('.project');
  const tabs = all('.selector button');
  let pinned = false;
  let active = -1;
  let pending = null;
  let settleTimer = 0;

  // Native dialog keeps focus inside the menu and handles Escape.
  trigger.addEventListener('click', () => {
    menu.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    $('.close', menu).focus();
    if (!reduced.matches) menu.animate([{opacity: 0, transform:'translateY(-12px)'}, {opacity: 1, transform:'none'}], {duration:220, easing:'ease-out'});
  });
  menu.addEventListener('close', () => trigger.setAttribute('aria-expanded', 'false'));
  $('.close', menu).addEventListener('click', () => menu.close());
  all('a', menu).forEach(a => a.addEventListener('click', () => menu.close()));
  mobile.addEventListener('change', () => { if (menu.open) menu.close(); });

  // Duplicate only the display copy of the skills. Screen readers hear the list once.
  const ticker = $('.ticker');
  let belt;
  let paused = false;
  let hovering = false;
  let focused = false;
  function playState() {
    if (!belt) return;
    if (paused || hovering || focused || document.hidden) belt.pause();
    else belt.play();
  }
  function initBelt() {
    if (!ticker) return;
    const track = $('.ticker-track');
    const list = $('ul',track);
    const progress = belt ? belt.currentTime / belt.effect.getTiming().duration : 0;
    if (belt) belt.cancel();
    belt = null;
    all('[aria-hidden]', track).forEach(node => node.remove());
    ticker.classList.toggle('roll', !reduced.matches);
    if (reduced.matches) return;
    const width = list.getBoundingClientRect().width;
    if (!width) return;
    const extra = Math.ceil(ticker.offsetWidth / width) + 1;
    for (let i = 0; i < extra; i++) {
      const copy = list.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      track.append(copy);
    }
    const duration = width / 26 * 1000;
    belt = track.animate([{ transform:'translateX(0)' }, { transform:'translateX(-' + width + 'px)' }], {duration, iterations:Infinity});
    belt.currentTime = (progress % 1) * duration;
    playState();
  }
  if (ticker) {
    const control = $('.ticker-control');
    ticker.addEventListener('pointerenter', e => { hovering = e.pointerType === 'mouse'; playState(); });
    ticker.addEventListener('pointerleave', () => { hovering = false; playState(); });
    control.addEventListener('focus', () => { focused = control.matches(':focus-visible'); playState(); });
    control.addEventListener('blur', () => { focused = false; playState(); });
    control.addEventListener('click', () => {
      paused = !paused;
      ticker.classList.toggle('paused', paused);
      control.setAttribute('aria-label', paused ? 'Play skills ticker' : 'Pause skills ticker');
      if (!paused) hovering = focused = false;
      playState();
    });
    document.addEventListener('visibilitychange', playState);
  }

  // Desktop scroll positions are also reachable by the three project buttons.
  function select(i) {
    if (active === i) return;
    active = i;
    cards.forEach((card, n) => {
      card.classList.toggle('active', i === n);
      if (pinned && n !== i && card.contains(document.activeElement)) tabs[i].focus({preventScroll:true});
      card.inert = pinned && n !== i;
      tabs[n].setAttribute('aria-pressed', String(n === i));
    });
    $('.current-kind').textContent = ' / ' + cards[i].dataset.kind;
  }
  function stepSize() {
    return (work.offsetHeight - $('.stage', work).offsetHeight) / (cards.length - 1);
  }
  function scrollYFor(i) {
    return work.getBoundingClientRect().top + window.scrollY + stepSize() * i;
  }
  function release() { pending = null; clearTimeout(settleTimer); requestFrame(); }
  function goToCard(i, instant = false) {
    if (!pinned) {
      cards[i].scrollIntoView({block:'start', behavior: instant ? 'instant' : 'auto'});
      return;
    }
    select(i);
    pending = i;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(release, 1300);
    window.scrollTo({top:scrollYFor(i), behavior:instant ? 'instant' : 'smooth'});
  }
  function updateScroll() {
    const y = window.scrollY;
    nav.classList.toggle('solid', y > 26);
    if (portrait && !reduced.matches && wide.matches) {
      const t = Math.min(1, Math.max(0, y / window.innerHeight));
      portrait.style.translate = '0 ' + (-20 * t) + 'px';
      halo.style.transform = 'translateY(' + (-36 * t) + 'px)';
    }
    if (!pinned) return;
    const span = stepSize();
    const distance = -work.getBoundingClientRect().top;
    if (pending !== null && Math.abs(distance - span * pending) < 2) pending = null;
    if (pending === null) select(Math.max(0, Math.min(cards.length - 1, Math.round(distance / span))));
  }
  let frame = 0;
  function requestFrame() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; updateScroll(); });
  }
  function layout() {
    if (!work) return;
    pending = null;
    pinned = wide.matches && !reduced.matches && innerHeight >= parseFloat(getComputedStyle(document.documentElement).fontSize)*40;
    work.classList.toggle('pinned', pinned);
    // Avoid pinning when a large system font would hide part of a story.
    if (pinned && $('.project-stack').offsetHeight + nav.offsetHeight > innerHeight) {
      pinned = false;
      work.classList.remove('pinned');
    }
    active = -1;
    select(0);
    if (!pinned) cards.forEach(card => {card.inert = false;});
    portrait.style.removeProperty('translate');
    halo.style.removeProperty('transform');
    initBelt();
    updateScroll();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => goToCard(i));
    tab.addEventListener('keydown', e => {
      if (!['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) return;
      e.preventDefault();
      let next = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = tabs.length - 1;
      tabs[next].focus({preventScroll:true});
      goToCard(next);
    });
  });
  addEventListener('scroll',requestFrame,{passive:true});
  ['wheel','touchstart','keydown'].forEach(event => addEventListener(event, () => {
    if (pending !== null) release();
  },{passive:true}));
  let resizing = 0;
  addEventListener('resize', () => {clearTimeout(resizing); resizing = setTimeout(layout,120);});
  [reduced,wide].forEach(query => query.addEventListener('change', layout));
  layout();
  updateScroll();

  // Preserve section URLs for direct visits, including each project's return link.
  function navigate(hash, instant) {
    const node = document.getElementById(hash.slice(1));
    if (!node) return;
    if (hash === '#skills') $('details', node).open = true;
    const index = cards.indexOf(node);
    if (index !== -1) goToCard(index,instant);
    else if (node === work && pinned) goToCard(0,instant);
    else node.scrollIntoView({block:'start', behavior:instant || reduced.matches ? 'instant' : 'smooth'});
    if (hash === '#top') $('.brand').focus({preventScroll:true});
    else node.focus({preventScroll:true});
  }
  all('a[href^="#"]').forEach(link => link.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const hash = link.hash;
    if (hash !== location.hash) {
      try {history.pushState(null, '', hash);}
      catch {location.hash = hash;}
    }
    navigate(hash,false);
  }));
  addEventListener('hashchange', () => navigate(location.hash || '#top',true));
  document.fonts.ready.then(() => {
    layout();
    if (location.hash && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') navigate(location.hash,true);
  });

  // Use native details for a readable fallback, and animate its actual height.
  all('details').forEach(panel => {
    const summary = $('summary',panel);
    let anim;
    summary.addEventListener('click',e => {
      if (reduced.matches) return;
      e.preventDefault();
      if (anim) return;
      const closing = panel.open;
      const from = panel.getBoundingClientRect().height;
      panel.open = true;
      const to = closing ? summary.getBoundingClientRect().height + 1 : panel.getBoundingClientRect().height;
      panel.style.overflow = 'hidden';
      anim = panel.animate([{height:from+'px'},{height:to+'px'}],{duration:200,easing:'ease-out'});
      anim.onfinish = () => {panel.open = !closing;panel.style.overflow = '';anim = null;};
    });
  });
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (!reduced.matches && (!entry.target.matches('.project') || !pinned)) entry.target.classList.add('arrived');
      observer.unobserve(entry.target);
    }
  },{threshold:.06});
  all('.reveal, .project, .case-content').forEach(node => {
    if (!node.matches('.project') || !pinned) observer.observe(node);
  });

  const copyButton = $('#copy');
  if (copyButton) {
    let reset;
    copyButton.addEventListener('click',async () => {
      const status = $('.copy-feedback');
      const address = $('#address');
      clearTimeout(reset);
      let copied = false;
      try {await navigator.clipboard.writeText(address.textContent);copied = true;}
      catch {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(address);
        selection.removeAllRanges();
        selection.addRange(range);
        try {copied = document.execCommand('copy');} catch {}
        if (copied) selection.removeAllRanges();
      }
      status.textContent = copied ? 'Email copied' : 'Select and copy the address above.';
      reset = setTimeout(() => {status.textContent = '';},copied ? 2000 : 6000);
    });
  }

  // These small demos use illustrative data and never submit anything.
  const study = $('.case')?.dataset.case;
  if (study === 'copilot') {
    const options = all('.demo-actions button');
    options.forEach((button, i) => button.addEventListener('click', () => {
      const arriving = i === 0 ? 12 : 0;
      options.forEach((el, j) => el.setAttribute('aria-pressed',String(i === j)));
      $('#due').textContent = arriving;
      $('#gap').textContent = (50 - 24 - arriving) + ' units short';
      $('#reason').textContent = arriving ? 'Count the 12 units arriving this week.' : 'The 12 units arrive after the deadline.';
    }));
  }
  if (study === 'aisleiq') {
    const boxes = all('.packages i');
    let count = 18;
    function showCount() {
      const missing = boxes.length - count;
      boxes.forEach((box,i) => box.classList.toggle('missing',i >= count));
      $('#scanned').textContent = count;
      $('#count-result').textContent = missing ? missing + (missing === 1 ? ' carton' : ' cartons') + ' to check' : 'All 20 cartons received';
      $('#scan').disabled = !missing;
    }
    $('#scan').addEventListener('click',() => {count = Math.min(count+1,boxes.length);showCount();});
    $('#reset').addEventListener('click',() => {count = 18;showCount();});
  }
  if (study === 'kaggle') {
    const rounds = all('.fold-row');
    let round = 0;
    $('#next-round').addEventListener('click',() => {
      round = (round + 1) % rounds.length;
      rounds.forEach((row,i) => row.classList.toggle('chosen', i === round));
      $('.round').textContent = 'Round ' + (round+1) + ' tests group ' + (round+1) + ' and trains on the other four.';
      $('#next-round').textContent = round === rounds.length - 1 ? 'Start again' : 'Next round';
    });
  }
})();
