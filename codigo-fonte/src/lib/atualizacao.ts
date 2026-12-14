// Mantém o app instalado sempre na versão publicada mais recente.
// Compara o arquivo principal desta versão com o do index.html publicado;
// se mudou, avisa o app (evento 'nova-versao'), que mostra o botão "Atualizar".

/** Nome do arquivo principal (com hash) desta versão, ex.: "index-BTpsamuu.js". */
export function versaoAtual(): string {
  const s = document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/index-"]');
  return s?.src.split('/').pop() ?? 'dev';
}

/** Procura uma versão nova publicada. Devolve true se houver. */
export async function procurarAtualizacao(): Promise<boolean> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update().catch(() => undefined);
    const res = await fetch(`./index.html?v=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return false;
    const html = await res.text();
    const m = html.match(/assets\/(index-[\w-]+\.js)/);
    const nova = !!m && versaoAtual() !== 'dev' && m[1] !== versaoAtual();
    if (nova) window.dispatchEvent(new Event('nova-versao'));
    return nova;
  } catch {
    return false; // sem internet: segue na versão guardada
  }
}

/** Recarrega já na versão nova (limpa os arquivos guardados da antiga). */
export async function aplicarAtualizacao(): Promise<void> {
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update().catch(() => undefined);
  } catch { /* segue */ }
  window.location.replace(`./?v=${Date.now()}`);
}

/** Verifica ao abrir, ao voltar para o app e a cada 30 minutos. */
export function acompanharAtualizacoes(): void {
  const checar = () => { if (navigator.onLine) void procurarAtualizacao(); };
  window.addEventListener('load', () => setTimeout(checar, 1500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checar(); });
  window.addEventListener('online', checar);
  setInterval(checar, 30 * 60 * 1000);
}
