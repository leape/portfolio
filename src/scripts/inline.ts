/**
 * Inline scripts that must run before first paint or before any bundle loads.
 * Astro does not hash `is:inline` scripts for the CSP, so astro.config.ts hashes
 * exactly these strings. Render them only with `set:html` so the bytes match.
 */

import { t } from '../i18n/ui';

/** Applies a stored colour scheme before first paint (ThemeSwitch stores it). */
export const themeInitScript = `try{var s=localStorage.getItem('theme');if(s==='light'||s==='dark')document.documentElement.dataset.theme=s}catch(e){}`;

/**
 * Applies the play mode state before first paint (src/lib/play): data-play-unlocked once the
 * mode was on (shows the footer counter), data-play while it is on, data-pride while the
 * pride colour scheme is chosen in play mode (light only, so it forces data-theme="light"). Runs after themeInitScript. Mirrors parseState in src/lib/play/state.ts.
 */
export const playInitScript = `try{var p=JSON.parse(localStorage.getItem('play')||'null'),d=document.documentElement.dataset;if(p&&typeof p==='object'){var on=p.on===true;if(on||p.unlocked===true||(Array.isArray(p.found)&&p.found.length))d.playUnlocked='';if(on){d.play='';if(p.pride===true){d.pride='';d.theme='light'}}}}catch(e){}`;

/**
 * Root page: an explicit earlier choice (localStorage "lang", set in the settings menu)
 * wins; otherwise the first browser language that is de or en; otherwise en. The browser
 * languages follow the system language unless the user changed them. No cookies.
 */
export const languageRedirectScript = `(function(){var t='';try{t=localStorage.getItem('lang')||''}catch(e){}if(t!=='de'&&t!=='en'){var l=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'en'];t='en';for(var i=0;i<l.length;i++){var c=String(l[i]).toLowerCase().slice(0,2);if(c==='de'||c==='en'){t=c;break}}}location.replace('/'+t+'/')})();`;

/** German 404 title, same format as BaseLayout ("title · site name"). */
const notFoundTitleDe = `${t('de', 'notFound.title')} · ${t('de', 'site.name')}`;

/**
 * 404 page (M6): GitHub Pages serves one 404.html for every unknown path, so the page picks
 * the German copy for paths under /de/. Runs inside <main>, before the copy blocks paint.
 * The page language becomes German; the frame (rail, its popovers and dialogs, footer)
 * stays English, so <body> is marked English and <main> German. Without JavaScript the
 * page stays English.
 */
export const notFoundLocaleScript = `(function(){if(/^\\/de(\\/|$)/.test(location.pathname)){var d=document.documentElement,m=document.getElementById('main');d.dataset.locale='de';d.lang='de';document.body.lang='en';if(m)m.lang='de';document.title=${JSON.stringify(notFoundTitleDe)}}})();`;

export const inlineScripts = [
  themeInitScript,
  playInitScript,
  languageRedirectScript,
  notFoundLocaleScript,
];
