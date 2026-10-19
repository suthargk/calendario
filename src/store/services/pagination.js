// Follows a paged API until it runs out of pages. `fetchPage(cursor)`
// resolves `{ items, next }` — `cursor` is undefined for the first page, and
// a falsy `next` ends it. Capped, so a provider that keeps handing out
// cursors can't spin forever; what was collected by then is returned.
export const MAX_PAGES = 25;

export const collectPages = async (fetchPage, maxPages = MAX_PAGES) => {
  const items = [];
  let cursor;
  for (let page = 0; page < maxPages; page += 1) {
    const { items: pageItems = [], next } = await fetchPage(cursor);
    items.push(...pageItems);
    if (!next) return items;
    cursor = next;
  }
  console.log(`Stopped after ${maxPages} pages; the rest of this range wasn't loaded.`);
  return items;
};
