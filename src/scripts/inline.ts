/**
 * Inline scripts that must run before first paint or before any bundle loads.
 * Astro does not hash `is:inline` scripts for the CSP, so astro.config.ts hashes
 * exactly these strings. Render them only with `set:html` so the bytes match.
 */

/** Applies a stored colour scheme before first paint (ThemeSwitch stores it). */
export const themeInitScript = `try{var s=localStorage.getItem('theme');if(s==='light'||s==='dark')document.documentElement.dataset.theme=s}catch(e){}`;

/**
 * Root page: an explicit earlier choice (localStorage "lang", set in the settings menu)
 * wins; otherwise the first browser language that is de or en; otherwise en. The browser
 * languages follow the system language unless the user changed them. No cookies.
 */
export const languageRedirectScript = `(function(){var t='';try{t=localStorage.getItem('lang')||''}catch(e){}if(t!=='de'&&t!=='en'){var l=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'en'];t='en';for(var i=0;i<l.length;i++){var c=String(l[i]).toLowerCase().slice(0,2);if(c==='de'||c==='en'){t=c;break}}}location.replace('/'+t+'/')})();`;

export const inlineScripts = [themeInitScript, languageRedirectScript];
