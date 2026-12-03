/**
 * Applies the stored theme before first paint, so the page never shows one
 * theme and then flips to the other.
 *
 * It is a fixed string with nothing interpolated into it — kept in its own
 * module so `next.config.mjs` can hash it, and the page can carry a nonce,
 * without the two copies drifting apart.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.classList.toggle('dark',t==='dark')}catch(e){}})()`;
