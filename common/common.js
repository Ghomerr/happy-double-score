// Socle commun : icônes, utilitaires, messages, partage, installation et mode hors ligne.
// À charger avant le script de la page ; expose l'objet global App.
window.App = (() => {
  'use strict';

  const BASE_URL = 'https://ghomerr.github.io/happy-double-score/';
  const SW_URL = new URL('../sw.js', document.currentScript.src).href;

  /* ---------- Icônes ---------- */
  const ICONS = {
    grid: '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    qr: '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98"/><path d="m15.41 6.51-6.82 3.98"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    del: '<path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z"/><path d="m18 9-6 6"/><path d="m12 9 6 6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  };
  const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  /* ---------- Utilitaires ---------- */
  const $ = (s, root = document) => root.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const uid = () => Math.random().toString(36).slice(2, 10);

  document.querySelectorAll('[data-icon]').forEach(b => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)));

  /* ---------- Dialogues : fermeture par la croix ou en touchant le fond ---------- */
  document.addEventListener('click', e => {
    const d = e.target.closest('dialog');
    if (d && (e.target === d || e.target.closest('[data-close]'))) d.close();
  });

  /* ---------- Toast ---------- */
  let toastTimer = 0;
  function showToast(msg, actionLabel, onAction) {
    const t = $('#toast');
    $('#toast-msg').textContent = msg;
    const b = $('#toast-action');
    b.hidden = !actionLabel;
    b.textContent = actionLabel || '';
    b.onclick = () => { hideToast(); if (onAction) onAction(); };
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 5000);
  }
  function hideToast() {
    $('#toast').hidden = true;
    clearTimeout(toastTimer);
  }

  /* ---------- Partage ---------- */
  let shareDlg = null, shared = null, copiedTimer = 0;

  function buildShare() {
    const d = make('dialog');
    d.id = 'dlg-share';
    d.setAttribute('aria-labelledby', 'share-title');
    d.innerHTML = `
      <div class="dlg-head">
        <h2 id="share-title">Partager l'application</h2>
        <button type="button" class="kp-nav" data-close aria-label="Fermer">${icon('x')}</button>
      </div>
      <div class="dlg-body share">
        <img class="qr" width="240" height="240">
        <p></p>
        <a class="share-url" target="_blank" rel="noopener"></a>
        <div class="dlg-foot">
          <button type="button" class="btn" id="btn-share-native" hidden>${icon('share')}<span>Partager</span></button>
          <button type="button" class="btn primary" id="btn-copy-link">${icon('copy')}<span id="copy-label"></span></button>
        </div>
      </div>`;
    document.body.append(d);

    $('#btn-share-native', d).addEventListener('click', () => {
      navigator.share({ title: shared.title, url: shared.url }).catch(() => {});
    });
    $('#btn-copy-link', d).addEventListener('click', async () => {
      let ok = false;
      try {
        await navigator.clipboard.writeText(shared.url);
        ok = true;
      } catch (e) {
        // Repli pour les contextes non sécurisés (fichier local, http).
        const t = make('textarea');
        t.value = shared.url;
        t.style.cssText = 'position:fixed;opacity:0';
        d.append(t);
        t.select();
        try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
        t.remove();
      }
      $('#copy-label', d).textContent = ok ? 'Lien copié ✓' : 'Copie impossible';
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => { $('#copy-label', d).textContent = 'Copier le lien'; }, 2200);
    });
    return d;
  }

  // path : chemin de la page partagée, relatif à la racine du site ; qr : image du QR code correspondant.
  function share({ title, text, path, qr }) {
    shareDlg = shareDlg || buildShare();
    shared = { title, url: BASE_URL + path };
    const img = $('.qr', shareDlg);
    img.src = qr;
    img.alt = `QR code vers ${shared.url}`;
    $('p', shareDlg).textContent = text;
    const a = $('.share-url', shareDlg);
    a.href = shared.url;
    a.textContent = shared.url.replace(/^https:\/\/|\/$/g, '');
    $('#btn-share-native', shareDlg).hidden = !navigator.share;
    $('#copy-label', shareDlg).textContent = 'Copier le lien';
    shareDlg.showModal();
  }

  /* ---------- PWA ---------- */
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installPrompt = e;
    document.dispatchEvent(new Event('app:installable'));
  });
  const canInstall = () => !!installPrompt;
  async function install() {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    installPrompt = null;
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register(SW_URL).catch(() => {}));
  }

  return { $, esc, make, uid, icon, showToast, hideToast, share, canInstall, install };
})();
