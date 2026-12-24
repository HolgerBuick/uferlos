// Installieren, Teilen und automatische Updates.
const $ = id => document.getElementById(id); let timer = 0;
export function toast(t, ms = 3200) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => e.classList.remove('show'), ms); }

const framed = (() => { try { return self !== top; } catch { return true; } })();
const link = () => location.origin + location.pathname.replace(/index\.html$/, '');
export async function share(text, url = link()) {
  const data = { title: 'Lichtbruch', text, url };
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share(data); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + ' ' + data.url); toast('Link kopiert. Jetzt nur noch einfügen und verschicken.'); } catch { toast(data.url, 9000); }
}

export function setupApp() {
  const btn = $('install'), installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone; let ask = null, safe = true, ready = false;
  btn.hidden = $('share').hidden = framed; if (installed) btn.hidden = true;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
  addEventListener('appinstalled', () => { btn.hidden = true; toast('Installiert. Lichtbruch hat jetzt ein eigenes Symbol und läuft auch ohne Internet.'); });
  btn.onclick = async () => {
    if (ask) { ask.prompt(); await ask.userChoice.catch(() => {}); ask = null; return; }
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform);
    toast(ios ? 'In Safari: „Teilen“ antippen, dann „Zum Home-Bildschirm“.' : 'Im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.', 8000);
  };
  // Neue Fassung: laedt im Hintergrund vollstaendig, wird dann im Menue uebernommen, nie mitten im Spiel
  const apply = () => { if (ready && safe) { ready = false; try { sessionStorage.setItem('lichtbruch-neu', '1'); } catch {} location.reload(); } };
  try { if (sessionStorage.getItem('lichtbruch-neu')) { sessionStorage.removeItem('lichtbruch-neu'); toast('Lichtbruch wurde aktualisiert.'); } } catch {}
  if (!framed && 'serviceWorker' in navigator) {
    let had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { ready = true; apply(); } had = true; });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => { if (!reg) return;
      const look = () => { reg.update().catch(() => {}); reg.active?.postMessage('pruefen'); };
      setTimeout(look, 4000); setInterval(look, 30 * 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
    }).catch(() => {});
  }
  return { canShare: !framed, safe(v) { safe = v; setTimeout(apply, 0); } };
}
