// Bolsillo: service worker.
// Enciende y apaga el simulador al hacer clic en el ícono y limpia las reglas de red
// de una pestaña cuando deja de ser un simulador.

const SIM_URL = chrome.runtime.getURL('sim/index.html');

// El ícono enciende y apaga el simulador en la misma pestaña: sobre una página, la abre dentro
// del equipo; sobre el simulador, vuelve a la página normal.
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab || typeof tab.id !== 'number') return;
  const url = typeof tab.url === 'string' ? tab.url : '';
  if (url.startsWith(SIM_URL)) {
    let page = '';
    try {
      page = new URL(url).searchParams.get('url') || '';
    } catch (_) {}
    if (!/^https?:\/\//i.test(page)) return;
    await clearRules(tab.id);
    await chrome.tabs.update(tab.id, { url: page });
    return;
  }
  const isWeb = /^https?:\/\//i.test(url);
  await chrome.tabs.update(tab.id, { url: SIM_URL + (isWeb ? '?url=' + encodeURIComponent(url) : '') });
});

function ruleIds(tabId) {
  // Igual que en sim.js: enteros de 32 bits derivados del id de la pestaña.
  const base = (tabId % 500000000) * 2;
  return [base + 1, base + 2];
}

function clearRules(tabId) {
  return chrome.declarativeNetRequest
    .updateSessionRules({ removeRuleIds: ruleIds(tabId) })
    .catch(() => {});
}

chrome.tabs.onRemoved.addListener((tabId) => {
  clearRules(tabId);
});

// Si la pestaña del simulador navega a otra dirección, sus reglas ya no aplican. Se quitan apenas
// empieza la navegación, para que la página normal no alcance a pedir nada con el User-Agent del equipo.
function leftSimulator(details) {
  if (details.frameId !== 0) return;
  if (details.url.startsWith(SIM_URL)) return;
  clearRules(details.tabId);
}
chrome.webNavigation.onBeforeNavigate.addListener(leftSimulator);
chrome.webNavigation.onCommitted.addListener(leftSimulator);

// La captura en segundo plano necesita las imágenes y fuentes de la página como datos. Las pide
// aquí, donde los permisos de la extensión evitan el bloqueo entre sitios. Solo atiende a la
// página que está dentro del simulador.
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (!msg || msg.type !== 'bolsillo-fetch' || typeof msg.url !== 'string') return;
  // Solo desde un marco dentro de una pestaña (la página del simulador), nunca desde otra extensión.
  if (sender.id !== chrome.runtime.id || !sender.tab || !sender.frameId) return;
  if (!/^https?:/i.test(msg.url)) {
    respond({ data: false });
    return;
  }
  (async () => {
    try {
      const res = await fetch(msg.url, { credentials: 'include' });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      if (blob.size > 15e6) throw new Error('muy grande');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      respond({ data: `data:${blob.type || 'application/octet-stream'};base64,${btoa(bin)}` });
    } catch (_) {
      respond({ data: false });
    }
  })();
  return true;
});
