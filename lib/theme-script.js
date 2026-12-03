/**
 * Applies the stored theme before first paint, so the page never shows one
 * theme and then flips to the other.
 *
 * A fixed string with nothing interpolated into it, kept out of the layout so
 * the inline script it renders stays readable. `layout.js` stamps it with the
 * per-request nonce from `proxy.js`, which is what keeps `script-src` free of
 * 'unsafe-inline'.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.classList.toggle('dark',t==='dark')}catch(e){}})()`;
