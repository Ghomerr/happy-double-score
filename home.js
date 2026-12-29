(() => {
  'use strict';

  const { $ } = App;

  $('#btn-share').addEventListener('click', () => App.share({
    title: 'Fiches de scores multi-jeux',
    text: 'Scannez ce code pour ouvrir les fiches de scores sur un autre appareil.',
    path: '',
    qr: 'assets/qr.svg',
  }));

  const btnInstall = $('#btn-install');
  document.addEventListener('app:installable', () => { btnInstall.hidden = false; });
  btnInstall.addEventListener('click', async () => {
    await App.install();
    btnInstall.hidden = !App.canInstall();
  });
})();
