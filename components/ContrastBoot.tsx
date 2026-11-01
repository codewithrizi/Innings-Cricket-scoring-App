/** Applies the persisted sunlight-contrast preference before first paint (no flash). */
export default function ContrastBoot() {
  const js = `try{if(localStorage.getItem('innings:contrast')==='high')document.documentElement.dataset.contrast='high';if(sessionStorage.getItem('innings:splash')==='1')document.documentElement.dataset.splashSeen='1'}catch(e){}`;
  return <script dangerouslySetInnerHTML={{ __html: js }} />;
}
