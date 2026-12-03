// Bolsillo: service worker.
// Abre el simulador al hacer clic en el ícono y limpia las reglas de red
// de una pestaña cuando deja de ser un simulador.

const SIM_URL = chrome.runtime.getURL('sim/index.html');

chrome.action.onClicked.addListener(async (tab) => {
  const isWeb = tab && typeof tab.url === 'string' && /^https?:\/\//i.test(tab.url);
  const target = SIM_URL + (isWeb ? '?url=' + encodeURIComponent(tab.url) : '');
  const opts = { url: target };
  if (tab && typeof tab.index === 'number') {
    opts.index = tab.index + 1;
    opts.openerTabId = tab.id;
  }
  await chrome.tabs.create(opts);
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

// Si la pestaña del simulador navega a otra dirección, sus reglas ya no aplican.
chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.frameId !== 0) return;
  if (details.url.startsWith(SIM_URL)) return;
  clearRules(details.tabId);
});
