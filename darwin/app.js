(() => {
  'use strict';

  const { $, esc, make, uid, icon, showToast, hideToast } = App;

  /* ---------- Règles ---------- */
  const MAX_PLAYERS = 5, START_PLAYERS = 2, DARWIN_POINTS = 2;
  // Catégories saisies au clavier ; le pion Darwin est géré à part (un seul détenteur).
  const CATS = [
    { name: 'Découvertes', short: 'Découv.', icons: ['decouvertes'], quick: [1, 2, 3, 4], hint: 'PV des animaux visibles (+4 avec Robert Mc Cormick).' },
    { name: 'Cartographie', short: 'Carto.', icons: ['boussole', '×', 'carte'], quick: [], hint: 'Nombre de boussoles × nombre de cartes visibles, par exemple 3 × 4.' },
    { name: 'Publications', short: 'Publi.', icons: ['publications'], quick: [5], hint: '5 PV par publication.' },
    { name: 'Théories', short: 'Théor.', icons: ['theories'], quick: [], hint: 'PV de chaque théorie : 6 + 4 + 2…' },
  ];
  const THEORIES = 3;
  const STORE_KEY = 'darwin/partie-en-cours';

  /* ---------- État ---------- */
  // Une case est une liste de termes à additionner : '3', '12' ou un produit '3×4'.
  const TERM = /^\d{1,3}(×\d{1,3})?$/;
  const newPlayer = (name = '') => ({ id: uid(), name, cells: CATS.map(() => []) });
  const freshGame = () => ({ players: Array.from({ length: START_PLAYERS }, () => newPlayer()), darwin: null });

  function normalize(s) {
    if (!s || !Array.isArray(s.players) || !s.players.length) return freshGame();
    const players = s.players.slice(0, MAX_PLAYERS).map(p => {
      const base = newPlayer(p && typeof p.name === 'string' ? p.name : '');
      if (p && p.id) base.id = String(p.id);
      base.cells = base.cells.map((_, c) => {
        const src = p && p.cells && p.cells[c];
        // Un produit interrompu (« 3× ») est ramené à son premier facteur.
        return Array.isArray(src) ? src.map(t => String(t).replace(/×$/, '')).filter(t => TERM.test(t)) : [];
      });
      return base;
    });
    return { players, darwin: players.some(p => p.id === s.darwin) ? s.darwin : null };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (e) { /* stockage indisponible ou corrompu */ }
    return freshGame();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignoré */ }
  }

  let state = load();
  let sel = null;     // { p, c } : case en cours de saisie
  let fresh = true;   // vrai : le prochain chiffre commence une nouvelle valeur

  const displayName = i => state.players[i].name.trim() || `Joueur ${i + 1}`;
  const selCell = () => state.players[sel.p].cells[sel.c];

  /* ---------- Calcul ---------- */
  const termValue = t => t.split('×').reduce((v, f) => (f === '' ? v : v * Number(f)), 1);
  const cellValue = cell => cell.reduce((s, t) => s + termValue(t), 0);
  const termText = t => t.replace('×', ' × ');

  function playerStats(p) {
    const cats = p.cells.map(cellValue);
    const darwin = state.darwin === p.id ? DARWIN_POINTS : 0;
    return {
      cats, darwin,
      started: darwin > 0 || p.cells.some(c => c.length),
      total: cats.reduce((a, b) => a + b, 0) + darwin,
    };
  }

  // Classement : total, puis points de Théories ; au-delà, la victoire est partagée.
  function ranking() {
    const list = state.players.map((p, i) => ({ i, name: displayName(i), ...playerStats(p) }))
      .sort((a, b) => b.total - a.total || b.cats[THEORIES] - a.cats[THEORIES] || a.i - b.i);
    list.forEach((s, k) => {
      const prev = list[k - 1];
      s.rank = prev && prev.total === s.total && prev.cats[THEORIES] === s.cats[THEORIES] ? prev.rank : k + 1;
    });
    return list;
  }

  /* ---------- Feuille ---------- */
  const labelHTML = (icons, name) => `<span class="ics" aria-hidden="true">${
    icons.map(n => (n === '×' ? '<b>×</b>' : `<img src="assets/${n}${n === 'pion-darwin' ? '.png' : '.svg'}" alt="">`)).join('')
  }</span><span class="txt">${name}</span>`;

  // Structure commune à la feuille à l'écran et aux feuilles vierges imprimées.
  function buildGrid(root, n, head, cell, total) {
    const grid = make('div', 'grid');
    grid.style.setProperty('--n', n);
    const add = (cls, node) => { node.classList.add(...cls.split(' ')); grid.append(node); return node; };
    const label = (cls, icons, name) => {
      const l = add(cls, make('div'));
      l.innerHTML = labelHTML(icons, name);
      l.title = name;
    };
    const cols = Array.from({ length: n }, (_, i) => i);

    add('title', make('div')).innerHTML = '<span>Sur les traces de</span><b>Darwin</b>';
    cols.forEach(i => add('head', head(i)));
    CATS.forEach((cat, c) => {
      label('label', cat.icons, cat.name);
      cols.forEach(i => add('cell', cell(i, c)));
    });
    label('label', ['pion-darwin'], 'Pion Darwin');
    cols.forEach(i => add('cell', cell(i, CATS.length)));
    add('label total-label', make('div')).textContent = 'TOTAL';
    cols.forEach(i => add('total', total(i)));

    root.innerHTML = '<img class="map" src="assets/carte-monde.webp" alt="">';
    root.append(grid);
  }

  let refs = null;

  function buildSheet() {
    refs = { names: [], cells: [], totals: [] };
    buildGrid($('#sheet'), state.players.length, i => {
      const h = make('label');
      h.innerHTML = '<img src="assets/naturaliste.svg" alt="">';
      const inp = make('input', 'name');
      inp.type = 'text';
      inp.autocomplete = 'off';
      inp.maxLength = 24;
      inp.placeholder = `Joueur ${i + 1}`;
      inp.value = state.players[i].name;
      inp.dataset.p = i;
      inp.setAttribute('aria-label', `Prénom du joueur ${i + 1}`);
      inp.setAttribute('enterkeyhint', 'done');
      h.append(inp);
      refs.names.push(inp);
      refs.cells.push([]);
      return h;
    }, (i, c) => {
      const b = make('button');
      b.type = 'button';
      b.dataset.p = i;
      b.dataset.c = c;
      refs.cells[i][c] = b;
      return b;
    }, i => (refs.totals[i] = make('div')));
  }

  function renderSheet() {
    const ranks = ranking();
    state.players.forEach((p, i) => {
      const st = playerStats(p);
      p.cells.forEach((cell, c) => {
        const b = refs.cells[i][c];
        const detail = cell.length > 1 || (cell[0] || '').includes('×');
        b.innerHTML = cell.length
          ? `<span class="v">${st.cats[c]}</span>${detail ? `<small>${cell.map(termText).join(' + ')}</small>` : ''}`
          : '';
        b.classList.toggle('sel', !!sel && sel.p === i && sel.c === c);
        b.setAttribute('aria-label', `${displayName(i)}, ${CATS[c].name} : ${cell.length ? st.cats[c] : 'vide'}`);
      });

      const d = refs.cells[i][CATS.length];
      d.innerHTML = st.darwin ? `<span class="v">${st.darwin}</span>` : '';
      d.setAttribute('aria-pressed', st.darwin > 0);
      d.setAttribute('aria-label', `${displayName(i)}, pion Darwin`);

      const first = state.players.length > 1 && st.total > 0 && ranks.find(r => r.i === i).rank === 1;
      refs.totals[i].textContent = st.started ? st.total : '';
      refs.totals[i].classList.toggle('first', first);
    });
  }

  function renderSummary() {
    const holder = state.players.findIndex(p => p.id === state.darwin);
    $('#summary').textContent = holder < 0
      ? 'Touchez une case pour noter des points. Pion Darwin : pas encore attribué.'
      : `Pion Darwin : ${displayName(holder)}.`;
    $('#btn-add').hidden = state.players.length >= MAX_PLAYERS;
  }

  /* ---------- Clavier de saisie ---------- */
  function renderKeypad() {
    const kp = $('#keypad');
    kp.hidden = !sel;
    if (sel) {
      const cat = CATS[sel.c], cell = selCell();
      $('#kp-player').textContent = displayName(sel.p);
      $('#kp-where').textContent = cat.name;
      $('#kp-hint').textContent = cat.hint;

      const terms = cell.map((t, i) => {
        const cur = !fresh && i === cell.length - 1;
        return `<button type="button" class="term${cur ? ' cur' : ''}" data-term="${i}" aria-label="Retirer ${termText(t)}">${termText(t)}</button>`;
      });
      if (fresh) terms.push('<span class="term cur wait" aria-hidden="true"></span>');
      $('#kp-terms').innerHTML = terms.join('<i>+</i>');
      $('#kp-terms').scrollLeft = 1e6;
      $('#kp-total').textContent = `= ${cellValue(cell)}`;

      const quick = $('#kp-quick');
      quick.innerHTML = cat.quick.map(v => `<button type="button" class="act" data-quick="${v}"><b>+${v}</b></button>`).join('');
      quick.hidden = !cat.quick.length;

      const multi = state.players.length > 1;
      kp.querySelectorAll('[data-act$="-player"]').forEach(b => { b.style.visibility = multi ? '' : 'hidden'; });
    }
    updateKeypadHeight();
  }

  function updateKeypadHeight() {
    const kp = $('#keypad');
    document.documentElement.style.setProperty('--kp-h', kp.hidden ? '0px' : kp.offsetHeight + 'px');
  }

  function render() {
    if (!refs || refs.names.length !== state.players.length) buildSheet();
    renderSheet();
    renderKeypad();
    renderSummary();
  }

  function mutate(fn) {
    fn();
    save();
    render();
  }

  // Remplace toute la partie (joueurs compris) et reconstruit la feuille.
  function replaceState(next) {
    state = next;
    sel = null;
    refs = null;
    hideToast();
    save();
    render();
  }

  /* ---------- Saisie ---------- */
  // Termine la valeur en cours : « 3× » sans second facteur redevient « 3 ».
  function commitTerm() {
    if (sel) {
      const cell = selCell(), last = cell.length - 1;
      if (last >= 0 && cell[last].endsWith('×')) {
        cell[last] = cell[last].slice(0, -1);
        save();
      }
    }
    fresh = true;
  }

  function select(p, c) {
    if (document.activeElement && document.activeElement.matches('.name')) document.activeElement.blur();
    commitTerm();
    hideToast();
    sel = { p, c };
    render();
    requestAnimationFrame(() => {
      if (sel) refs.cells[sel.p][sel.c].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    });
  }

  function deselect() {
    if (!sel) return;
    commitTerm();
    sel = null;
    render();
  }

  // Suivant : catégorie suivante du même joueur, puis joueur suivant.
  function move(step) {
    const idx = sel.p * CATS.length + sel.c + step;
    if (idx < 0) return;
    if (idx >= state.players.length * CATS.length) return deselect();
    select(Math.floor(idx / CATS.length), idx % CATS.length);
  }
  function movePlayer(step) {
    const n = state.players.length;
    select((sel.p + step + n) % n, sel.c);
  }
  const moveCat = step => select(sel.p, Math.max(0, Math.min(CATS.length - 1, sel.c + step)));

  function pressDigit(d) {
    mutate(() => {
      const cell = selCell();
      if (fresh || !cell.length) {
        cell.push(d);
        fresh = false;
        return;
      }
      const factors = cell[cell.length - 1].split('×');
      const f = factors.pop();
      if (f.length < 3) factors.push(f === '0' ? d : f + d);
      else factors.push(f);
      cell[cell.length - 1] = factors.join('×');
    });
  }

  function pressTimes() {
    const cell = selCell(), last = cell.length - 1;
    if (last < 0 || cell[last].includes('×')) return;
    mutate(() => {
      cell[last] += '×';
      fresh = false;
    });
  }

  function pressPlus() {
    commitTerm();
    render();
  }

  function pressBackspace() {
    const cell = selCell(), last = cell.length - 1;
    if (last < 0) return;
    mutate(() => {
      cell[last] = cell[last].slice(0, -1);
      fresh = !cell[last];
      if (fresh) cell.pop();
    });
  }

  function addQuick(v) {
    commitTerm();
    mutate(() => { selCell().push(String(v)); });
  }

  function removeTerm(i) {
    commitTerm();
    mutate(() => { selCell().splice(i, 1); });
  }

  function clearCell() {
    mutate(() => {
      selCell().length = 0;
      fresh = true;
    });
  }

  function pressKey(k) {
    if (!sel) return;
    if (k === 'del') pressBackspace();
    else if (k === '+') pressPlus();
    else if (k === '×') pressTimes();
    else pressDigit(k);
  }

  function act(name) {
    if (!sel) return;
    if (name === 'close') deselect();
    else if (name === 'next') move(1);
    else if (name === 'prev-player') movePlayer(-1);
    else if (name === 'next-player') movePlayer(1);
  }

  // Le pion Darwin n'a qu'un détenteur : l'attribuer à un joueur le retire au précédent.
  function toggleDarwin(i) {
    deselect();
    const { id } = state.players[i];
    mutate(() => { state.darwin = state.darwin === id ? null : id; });
  }

  /* ---------- Joueurs et parties ---------- */
  function addPlayer() {
    if (state.players.length >= MAX_PLAYERS) return;
    deselect();
    mutate(() => { state.players.push(newPlayer()); });
    refs.names[state.players.length - 1].focus();
  }

  function removePlayer(i) {
    if (!confirm(`Retirer ${displayName(i)} et ses scores ?`)) return;
    const players = state.players.filter((_, k) => k !== i);
    if (!players.length) players.push(newPlayer());
    replaceState(normalize({ players, darwin: state.darwin }));
  }

  function newGame() {
    if (!confirm('Commencer une nouvelle partie ? Les scores seront effacés, les joueurs conservés.')) return;
    replaceState({ players: state.players.map(p => ({ ...newPlayer(p.name), id: p.id })), darwin: null });
  }

  function resetAll() {
    if (!confirm('Tout réinitialiser ? Les scores et les joueurs seront effacés.')) return;
    replaceState(freshGame());
  }

  /* ---------- Tableau des scores ---------- */
  function openScores() {
    deselect();
    const list = ranking();
    const first = list.filter(s => s.rank === 1).map(s => s.name);
    const status = $('#scores-status');
    const started = list.some(s => s.started);
    let msg = 'Aucun point noté pour le moment.';
    if (started) {
      msg = first.length > 1
        ? `${first.join(', ')} sont à égalité avec ${list[0].total} points.`
        : `${first[0]} est en tête avec ${list[0].total} points.`;
      if (!state.darwin) msg += ' Le pion Darwin (2 PV) n\'est pas encore attribué.';
    }
    status.textContent = msg;

    $('#scores-table').innerHTML = `<thead><tr><th>#</th><th class="pname">Joueur</th><th>Total</th>${
      CATS.map(c => `<th title="${c.name}">${c.short}</th>`).join('')}<th title="Pion Darwin">Darwin</th></tr></thead><tbody>${
      list.map(s => `<tr class="${started && s.rank === 1 ? 'first' : ''}"><td class="rank"><span>${s.rank}</span></td><td class="pname">${esc(s.name)}</td><td class="tot">${s.total}</td>${
        s.cats.map(v => `<td class="r">${v}</td>`).join('')}<td class="r">${s.darwin}</td></tr>`).join('')}</tbody>`;
    $('#dlg-scores').showModal();
  }

  /* ---------- Impression ---------- */
  async function printBlank() {
    const layout = Number(($('#dlg-print input[name="layout"]:checked') || {}).value || 8);
    const area = $('#print-area');
    area.className = 'l' + layout;
    area.innerHTML = '';
    for (let k = 0; k < layout; k++) {
      const f = make('div', 'fiche blank');
      buildGrid(f, MAX_PLAYERS, () => {
        const h = make('div');
        h.innerHTML = '<img src="assets/naturaliste.svg" alt="">';
        return h;
      }, () => make('div'), () => make('div'));
      area.append(f);
    }
    $('#page-style').textContent = `@page { size: A4 ${layout === 4 ? 'landscape' : 'portrait'}; margin: 8mm; }`;
    await Promise.all([...area.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    $('#dlg-print').close();
    setTimeout(() => window.print(), 80);
  }
  window.addEventListener('afterprint', () => { $('#print-area').innerHTML = ''; });

  /* ---------- Évènements ---------- */
  $('#sheet').addEventListener('click', e => {
    const b = e.target.closest('button.cell');
    if (!b) return;
    const p = +b.dataset.p, c = +b.dataset.c;
    if (c === CATS.length) toggleDarwin(p);
    else select(p, c);
  });
  $('#sheet').addEventListener('focusin', e => { if (e.target.matches('.name')) deselect(); });
  $('#sheet').addEventListener('input', e => {
    if (!e.target.matches('.name')) return;
    state.players[+e.target.dataset.p].name = e.target.value;
    save();
    renderSummary();
  });
  $('#sheet').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('.name')) e.target.blur();
  });

  $('#keypad').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !sel) return;
    if (b.dataset.key) pressKey(b.dataset.key);
    else if (b.dataset.quick) addQuick(b.dataset.quick);
    else if (b.dataset.term) removeTerm(+b.dataset.term);
    else if (b.dataset.act) act(b.dataset.act);
  });

  document.addEventListener('keydown', e => {
    if (!sel || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('input, textarea') || document.querySelector('dialog[open]')) return;
    const k = e.key;
    if (/^\d$/.test(k)) pressDigit(k);
    else if (k === '+') pressPlus();
    else if (k === '*' || k === 'x' || k === 'X') pressTimes();
    else if (k === 'Backspace') pressBackspace();
    else if (k === 'Delete') clearCell();
    else if (k === 'Enter' || (k === 'Tab' && !e.shiftKey)) move(1);
    else if (k === 'Tab') move(-1);
    else if (k === 'ArrowRight') movePlayer(1);
    else if (k === 'ArrowLeft') movePlayer(-1);
    else if (k === 'ArrowDown') moveCat(1);
    else if (k === 'ArrowUp') moveCat(-1);
    else if (k === 'Escape') deselect();
    else return;
    e.preventDefault();
  });

  // Toucher en dehors de la feuille et du clavier ferme la saisie.
  document.addEventListener('pointerdown', e => {
    if (sel && !e.target.closest('.fiche, .keypad, .toast, dialog, .topbar')) deselect();
  });
  window.addEventListener('resize', updateKeypadHeight);

  $('#btn-add').addEventListener('click', addPlayer);
  $('#btn-scores').addEventListener('click', openScores);
  $('#btn-print').addEventListener('click', () => $('#dlg-print').showModal());
  $('#btn-do-print').addEventListener('click', printBlank);
  $('#btn-menu').addEventListener('click', () => {
    $('#m-players').innerHTML = state.players.map((_, i) =>
      `<button type="button" class="btn small" data-remove="${i}" aria-label="Retirer ${esc(displayName(i))}">${esc(displayName(i))}${icon('x')}</button>`).join('');
    $('#m-install').hidden = !App.canInstall();
    $('#dlg-menu').showModal();
  });

  const fromMenu = fn => () => { $('#dlg-menu').close(); fn(); };
  $('#m-new').addEventListener('click', fromMenu(newGame));
  $('#m-players').addEventListener('click', e => {
    const b = e.target.closest('[data-remove]');
    if (b) fromMenu(() => removePlayer(+b.dataset.remove))();
  });
  $('#m-reset').addEventListener('click', fromMenu(resetAll));
  $('#m-help').addEventListener('click', fromMenu(() => $('#dlg-help').showModal()));
  $('#m-share').addEventListener('click', fromMenu(() => App.share({
    title: 'Sur les traces de Darwin – Feuille de score',
    text: 'Scannez ce code pour ouvrir la feuille de score sur un autre appareil.',
    path: 'darwin/',
    qr: 'assets/qr.svg',
  })));
  $('#m-install').addEventListener('click', fromMenu(App.install));

  // Synchronise si la partie est modifiée dans un autre onglet.
  window.addEventListener('storage', e => {
    if (e.key !== STORE_KEY) return;
    state = load();
    sel = null;
    refs = null;
    render();
  });

  render();
})();
