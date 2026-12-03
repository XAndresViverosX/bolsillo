// Página de inicio dentro del equipo: sale en inglés si ese es el idioma elegido.
chrome.storage.local.get('prefs2').then((got) => {
  const pref = got && got.prefs2 && got.prefs2.lang;
  const lang = pref === 'en' || pref === 'es' ? pref : (navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en';
  if (lang !== 'en') return;
  document.documentElement.lang = 'en';
  document.getElementById('t1').textContent = 'Type an address in the bar above';
  document.getElementById('t2').innerHTML = 'Any site works, including your local server, for example <kbd>localhost:3000</kbd>.';
  document.getElementById('t3').textContent = 'You can also go to the tab you want to test and click the Bolsillo icon.';
});
