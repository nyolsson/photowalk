# Rearrange an exhibition

For routine moves in the main halls, use Studio’s **Hang here** or drag a print before another print. For a room swap or a repository edit, change [the catalogue](../content/catalog.json). Keep every photograph’s `id`, asset and tile.

| Change | Edit |
| --- | --- |
| Main wall order | Reorder `ids` within one wall. To move across walls, remove the ID from its old list and insert it once in its destination. |
| Move a walk | Move its permanent print ID with the same wall tools. The walk and its Index card follow the photograph. Keep The Keyhole on its dedicated wall. |
| Change the featured shortcut | Use `featured: true` on one main-wall walk. Clear the previous flag. Update named guide copy in `index.html` if the featured title changes. |
| Reorder the directory | The Index shows the featured walk first and then the others in exhibition order. The separate directory uses registry order. |

Rows 2, 5, 1 and 0 correspond to Human Geometry, The Moving City, In Passing and Land and Tide. The Big Sur wall belongs to row 1 in Studio. Its only print is The Keyhole (66) on the projecting wall in Through the Frame. The 58-unit offset in a wall midpoint centres a single photograph after allowing for a label.

A wall has two endpoints. Traditional freestanding panels have two faces with opposite `s` values. Keep the pair together. The diagonal walls use `mount` and endpoints on the hanging plane. A `turn` has a finished back unless paired with a `reverse` face. Both planes must share a centre after offsetting them inward by 60 units. In Passing pairs 22 with 39 and 46 with 69 and 70. The Moving City pairs 18 with 71. Print 30 sits between the Moving City openings in Human Geometry. The `camera` and `cutaway` panels in Human Geometry carry the R5 and RF engravings on their backs.

The `niche` and `verso` share a single fixture in `gallery/afterlight.js`. Align Half Dome with the recessed front and the two Bixby prints with the flat back. Keep the two `clock` positions with their Rome prints in the vault. Changing any fixture also requires checking its lighting, collision, map and visitor routes.

One physical wall can have several consecutive catalogue entries. Studio lists these groups separately in viewing order and sets the maximum print size for each group. In the museum, `stillSizes` in [museum.js](../gallery/museum.js) follows the photograph when it moves. In **In Good Company**, for example, *Sit for the Camera* (35) has a 135 cm long edge between two 90 cm portraits. Within a group of resized stills, the museum spaces the frames and captions together. Keep group intervals clear of each other, allow at least 420 units per print and check the captions at the joins.

The main halls use [shared frame geometry](../gallery/frames.js). The renderer compares the physical frames with the original lightmap footprints in `gallery/light-afterlight.js`. It replaces the light and shadow tiles for changed walls, including empty walls and new panels. Keep the footprints tied to the original bake when rearranging prints. Recheck alignment and vertex counts after architectural changes.

```sh
node scripts/catalog.mjs --write
node scripts/validate.mjs
git diff --stat
```

Review the generated block and files, then walk the route. Check neighboring frames, labels, illumination, map access, Index rows, walk cards, arrow keys and slideshow wrap. Check the room names and featured walk in the Index. Test a moved doorway and return. Keep analytics areas and existing public URLs stable through reordering.
