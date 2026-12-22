# Rearrange an exhibition

For routine moves in the three main halls, use Studio’s **Hang here** or drag a print before another print. For a room swap or a repository edit, change [the catalogue](../content/catalog.json). Keep every photograph’s `id`, asset and tile.

| Change | Edit |
| --- | --- |
| Main wall order | Reorder `ids` within one wall. To move across walls, remove the ID from its old list and insert it once in its destination. |
| Through the Frame order | Exchange the two walks’ `slot` numbers. The slots run from 1 on the left to 6 on the right. Keep the registry array order unless the separate directory should change. |
| Replace a room walk | Start with two registered walks. Replace the incoming print’s main-wall ID with the outgoing print’s ID. Move the outgoing `slot` to the incoming walk. Neither print can occupy two walls. |
| Change the featured shortcut | Use `featured: true` on one main-wall walk. Clear the previous flag. Update named guide copy in `index.html` if the featured title changes. |
| Add a seventh room bay | This requires a new floor plan, wall planes, lighting, map, routing, labels and responsive layout. Additional walks can stay on ordinary main walls. |

Rows 2, 1 and 0 correspond to Human Geometry, In Passing and Land and Tide. A wall has two endpoints. A freestanding panel has two faces with opposite `s` values. Keep the pair together. Changing geometry affects shadows and baked lighting.

```sh
node scripts/catalog.mjs --write
node scripts/validate.mjs
git diff --stat
```

Review the generated block and files, then walk the route. Check neighboring frames, labels, illumination, map access, Index rows, the six cards, arrow keys and slideshow wrap. Test a moved doorway and return. Keep analytics areas and existing public URLs stable through reordering.
