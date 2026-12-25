// Generated from content/catalog.json. Load after registry.js.
{
  const partners = new Map([["arches-after-dark","colosseum-at-blue-hour"],["colosseum-at-blue-hour","arches-after-dark"]]);
  for (const entry of window.exhibits) {
    if (partners.has(entry.id)) entry.partner = partners.get(entry.id);
  }
}
