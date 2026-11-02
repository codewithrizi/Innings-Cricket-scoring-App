import { THEMES, THEME_KEY, themeCss } from "@/lib/themes";

/** Applies saved colour theme + sunlight contrast before first paint (no flash). */
export default function ContrastBoot() {
  const bars = Object.fromEntries(THEMES.map((t) => [t.id, t.bar]));
  const js = `try{var d=document.documentElement;var t=localStorage.getItem('${THEME_KEY}');var b=${JSON.stringify(bars)};if(t&&b[t]){d.dataset.theme=t;var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',b[t])}if(localStorage.getItem('innings:contrast')==='high')d.dataset.contrast='high';if(sessionStorage.getItem('innings:splash')==='1')d.dataset.splashSeen='1'}catch(e){}`;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: themeCss() }} />
      <script dangerouslySetInnerHTML={{ __html: js }} />
    </>
  );
}
