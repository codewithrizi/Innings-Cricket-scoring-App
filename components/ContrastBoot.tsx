import { THEMES, THEME_KEY, themeCss } from "@/lib/themes";

/** Applies saved colour theme + sunlight contrast before first paint (no flash). */
export default function ContrastBoot() {
  const bars = Object.fromEntries(THEMES.map((t) => [t.id, t.bar]));
  const js = `try{var d=document.documentElement;var t=localStorage.getItem('${THEME_KEY}');var b=${JSON.stringify(bars)};if(t&&b[t]){d.dataset.theme=t;var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',b[t])}if(localStorage.getItem('innings:contrast')==='high')d.dataset.contrast='high';if(sessionStorage.getItem('innings:splash')==='1')d.dataset.splashSeen='1'}catch(e){}` + `;(function(){function send(m,st){try{var b=JSON.stringify({message:String(m).slice(0,500)+' [early]',stack:String(st||'').slice(0,4000),url:location.pathname+location.search});navigator.sendBeacon&&navigator.sendBeacon('/api/client-error',new Blob([b],{type:'application/json'}))}catch(e){}}function stale(m){return /ChunkLoadError|Loading chunk|dynamically imported module|Importing a module script failed/i.test(String(m))}function reload(){try{var k='innings:stale-reload',l=+sessionStorage.getItem(k)||0;if(Date.now()-l<30000)return false;sessionStorage.setItem(k,String(Date.now()));location.reload();return true}catch(e){return false}}window.addEventListener('error',function(e){var m=(e.error&&e.error.message)||e.message;if(stale(m)&&reload())return;if(!window.__inningsReady)send(m,e.error&&e.error.stack)});window.addEventListener('unhandledrejection',function(e){var r=e.reason||{};if(stale(r.message||r)&&reload())return;if(!window.__inningsReady)send(r.message||r,r.stack)})})();`;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: themeCss() }} />
      <script dangerouslySetInnerHTML={{ __html: js }} />
    </>
  );
}
