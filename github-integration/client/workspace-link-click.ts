/// <reference lib="dom" />

/** Desktop chat can render links in the host or in a different timeline plugin. */
export function installWorkspaceLinkClick(open: (workspaceId: string, url: string) => boolean) {
  if (typeof window === "undefined") return () => {};
  function click(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0) return;
    const element = event.target instanceof Element ? event.target : null;
    const link = element?.closest("a[href], [role='link']");
    if (!link) return;
    const route = [window.location.pathname, window.location.hash.slice(1)]
      .map(path => path.match(/\/h\/[^/]+\/workspace\/([^/?#]+)/)).find(Boolean);
    if (!route) return;
    const href = link.getAttribute("href") ?? link.getAttribute("title") ?? link.textContent?.trim();
    if (!href || !/^https?:\/\/[^\s]+$/i.test(href)) return;
    if (!open(decodeURIComponent(route[1]!), href)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  window.addEventListener("click", click, true);
  return () => window.removeEventListener("click", click, true);
}
