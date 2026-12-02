/**
 * Runs in <head> before React hydrates, so deep links land on the right static route:
 *   /#/app  /?app=1  ->  <base>/app/
 * (GitHub Pages and the Android WebView both serve a pure static export; there is no server-side router.)
 */
export function routeScript(base: string): string {
  return `(function(){var b=${JSON.stringify(base)};function go(){try{var l=location;var p=l.pathname;var h=l.hash||"";var q=new URLSearchParams(l.search);
var onApp=/\\/app\\/?$/.test(p);
var wantApp=h.indexOf("#/app")===0||q.get("app")==="1";
if(wantApp&&!onApp){l.replace(b+"/app/")}
}catch(e){}}go();addEventListener("hashchange",go)})()`;
}
