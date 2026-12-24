// Installieren, Teilen und automatische Updates.
const $ = id => document.getElementById(id); let timer = 0;
export function toast(t, ms = 3200) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => e.classList.remove('show'), ms); }

const framed = (() => { try { return self !== top; } catch { return true; } })();
const link = () => location.origin + location.pathname.replace(/index\.html$/, '');
export async function share(text, url = link()) {
  const data = { title: 'Uferlos', text, url };
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share(data); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copy(text + ' ' + data.url);
}
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Link kopiert. Jetzt nur noch einfügen.'); } catch { toast(t, 9000); } }

// Ohne Angebot des Browsers geht es nur ueber sein Menue: Schritte passend zum Geraet
function steps() {
  const u = navigator.userAgent, li = l => '<ol>' + l.map(t => `<li>${t}</li>`).join('') + '</ol>', copyB = '<button data-do="copy">Link kopieren</button>';
  if (/iP(hone|ad|od)/.test(u) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)) return /Safari\//.test(u) ? li(['Tippe im Browser auf <b>Teilen</b> (Kästchen mit Pfeil, manchmal hinter den drei Punkten)', 'Wähle <b>Zum Home-Bildschirm</b>', 'Tippe auf <b>Hinzufügen</b>']) + '<p>Der Punkt fehlt? Dann öffne den Link in Safari.</p>' + copyB : li(['Kopiere den Link', 'Öffne <b>Safari</b> und füge ihn oben ein', 'Tippe dort auf <b>Teilen</b>, dann <b>Zum Home-Bildschirm</b>']) + copyB;
  if (/Android/.test(u)) { const chrome = /Chrome\//.test(u) && !/; wv\)|SamsungBrowser|EdgA|OPR|FB_IAB|FBAN|Instagram/.test(u), menu = ['Tippe im Browser auf das <b>Menü</b> (drei Punkte oder Striche)', 'Wähle <b>Zum Startbildschirm hinzufügen</b> oder <b>App installieren</b>', 'Bestätige mit <b>Installieren</b>']; return li(menu) + (chrome ? '<p>Vielleicht ist Uferlos schon installiert. Schau nach dem Otter-Symbol.</p>' : `<p>Der Punkt fehlt? In Chrome geht es sicher.</p><a href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end">In Chrome öffnen</a>`); }
  if (/Firefox/.test(u)) return '<p>Firefox kann das am PC nicht überall. Öffne den Link in Chrome oder Edge.</p>' + copyB;
  if (/Mac/.test(u) && !/Chrome/.test(u)) return li(['Klick oben im Menü auf <b>Ablage</b>', 'Wähle <b>Zum Dock hinzufügen</b>']);
  return li(['Klick rechts in der Adresszeile auf das <b>Installieren-Symbol</b>', 'Oder: Browser-Menü, dann <b>Uferlos installieren</b>']) + '<p>Nichts davon da? Dann ist es vielleicht schon installiert.</p>';
}

export function setupApp(guide) {
  const btn = $('install'), installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone; let safe = true, ready = false;
  btn.hidden = $('share').hidden = framed; if (installed) btn.hidden = true;
  addEventListener('appinstalled', () => { btn.hidden = true; toast('Installiert. Uferlos hat jetzt ein eigenes Symbol und läuft auch ohne Internet.'); });
  // Das Angebot des Browsers faengt index.html ab, weil es vor dem Spiel ankommen kann
  btn.onclick = async () => { const ask = window.__ask; window.__ask = null; if (ask) try { await ask.prompt(); const c = await ask.userChoice; if (c.outcome === 'accepted') toast('Wird installiert. Gleich findest du den Otter bei deinen Apps.', 6000); return; } catch {} guide(steps()); };
  document.addEventListener('click', e => { if (e.target.dataset?.do === 'copy') copy(link()); });
  // Neue Fassung: laedt im Hintergrund vollstaendig, wird dann im Menue uebernommen, nie mitten im Spiel
  const apply = () => { if (ready && safe) { ready = false; try { sessionStorage.setItem('uferlos-neu', '1'); } catch {} location.reload(); } };
  try { if (sessionStorage.getItem('uferlos-neu')) { sessionStorage.removeItem('uferlos-neu'); toast('Uferlos wurde aktualisiert.'); } } catch {}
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
