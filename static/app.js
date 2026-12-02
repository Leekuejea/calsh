// Calsh landing interactions: nav, menu, scroll reveal, tile tilt, aurora parallax, phone demos.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---- nav: solid after scroll, mobile menu
  const nav = document.querySelector('[data-nav]');
  if (nav) {
    const onScroll = () => nav.classList.toggle('scrolled', scrollY > 12);
    onScroll(); addEventListener('scroll', onScroll, { passive: true });
    const btn = nav.querySelector('[data-menu]');
    const setOpen = (open) => { nav.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
    btn?.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
    nav.querySelectorAll('.links a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  }

  // legal pages on a phone: the document tabs scroll sideways, so bring the current one into view
  document.querySelector('.links.static [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });

  // ---- reveal on scroll
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px' });
  document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

  // ---- tilt + parallax (pointer devices only)
  if (fine && !reduce) {
    document.querySelectorAll('[data-tilt]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 6}deg`);
        el.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -6}deg`);
      });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
    const hero = document.querySelector('.hero');
    const aurora = hero?.querySelector('.aurora');
    hero?.addEventListener('pointermove', (e) => {
      aurora.style.setProperty('--px', `${(e.clientX / innerWidth - 0.5) * -40}px`);
      aurora.style.setProperty('--py', `${(e.clientY / innerHeight - 0.5) * -30}px`);
    });
  }

  // ---- phone demos: a sentence typed into the one input, then the conversation: the line as a bubble,
  //      and the answer under it as a component, the way the app shows it
  const data = JSON.parse(document.getElementById('demo-data')?.textContent || 'null');
  if (!data) return;
  const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
  const L = data.labels, btn = (label, cls) => el('span', `a-btn sm ${cls}`, label);

  class Demo {
    constructor(root) {
      this.input = root.querySelector('[data-input]');
      this.field = this.input.parentElement;
      this.talk = root.querySelector('[data-talk]');
      this.hint = this.input.textContent;
      this.token = 0; this.visible = false;
      new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }, { threshold: 0.2 }).observe(root);
    }
    answer(it) {
      const box = (title, ...kids) => el('div', 'a-ans', el('div', 'a-ans-h', el('b', '', title)), ...kids);
      const line = (text) => el('div', 'a-ans-l', text);
      if (it.kind === 'ok') return box(it.title, line(it.line), el('div', 'a-btns', btn(L.undo, ''), btn(L.edit, '')));
      if (it.kind === 'danger') return box(it.title, line(it.line), el('div', 'a-btns', btn(L.cancel, ''), btn(L.del, 'crit')));
      if (it.kind === 'warn') return box(it.title, line(`${L.existing} · ${it.line}`), el('div', 'a-btns', btn(L.anyway, ''), btn(L.other, 'solid')));
      return box(it.title, ...it.line.split(' · ').map((s) => el('div', 'a-row', el('span', 'a-t', s))));
    }
    add(node) { this.talk.append(node); requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('show'))); return node; }
    async run(it, fast = reduce) {
      const t = ++this.token, alive = () => t === this.token;
      if (!fast) {
        this.field.classList.add('typing');
        for (let i = 1; i <= it.you.length; i++) { if (!alive()) return; this.input.textContent = it.you.slice(0, i); await sleep(32 + Math.random() * 30); }
        await sleep(260); if (!alive()) return;
      }
      this.field.classList.remove('typing'); this.input.textContent = this.hint;
      // One turn at a time on this small screen: the line, then its answer in place of "확인 중".
      this.talk.replaceChildren();
      this.add(el('div', 'a-said', el('span', '', it.you)));
      if (!fast) { const w = this.add(el('div', 'a-work', el('i'), L.working)); await sleep(1100); if (!alive()) return; w.remove(); }
      this.add(this.answer(it));
    }
    clear() { this.token++; this.talk.replaceChildren(); this.field.classList.remove('typing'); this.input.textContent = this.hint; }
    async loop(items) {
      for (let i = 0; ; i = (i + 1) % items.length) {
        while (!this.visible || document.hidden) await sleep(400);
        await this.run(items[i]);
        await sleep(3200);
      }
    }
  }

  const heroEl = document.querySelector('[data-demo="hero"]');
  if (heroEl) {
    const hero = new Demo(heroEl);
    if (reduce) hero.run(data.hero[0], true);
    else setTimeout(() => hero.loop(data.hero), 900);
  }

  const sayEl = document.querySelector('[data-demo="say"]');
  if (sayEl) {
    const demo = new Demo(sayEl);
    const buttons = [...document.querySelectorAll('[data-say]')];
    const pick = (k) => {
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === k)));
      demo.clear(); demo.run(data.say[k]);
    };
    buttons.forEach((b, k) => b.addEventListener('click', () => pick(k)));
    const first = new IntersectionObserver(([e]) => { if (e.isIntersecting) { first.disconnect(); pick(0); } }, { threshold: 0.4 });
    first.observe(sayEl);
  }
})();
