// Studio reads the unversioned script and verifies its exact Git bytes.
// The visitor's versioned URL selects the smaller, build-only file.
export const materials = '/gallery/materials.js';
export const visitorMaterials = '/gallery/wall-materials.js';
export const wallDetail = '/gallery/wall-detail.json';
export const muralDetail = '/gallery/mural-detail.json';

// The Worker route list, request filter and robots.txt must cover the same packs.
export const galleryPhotoPacks = [
  materials, visitorMaterials, wallDetail, '/gallery/light-afterlight.js',
  '/gallery/foyer-art.js', muralDetail, '/gallery/foyer-photos.js', '/gallery/filmstrip.js'
];

// Public addresses only. Scene IDs, Studio folders and analytics stay stable.
export const walks = {
  'the-keyhole': 'keyhole',
  'beyond-the-parapet': 'parapet',
  'around-the-bend': 'bend',
  'the-golden-path': 'goldenpath',
  'spanish-steps': 'spanishsteps',
  'split-decision': 'splitdecision',
  'arches-after-dark': 'archesafterdark',
  'colosseum-at-blue-hour': 'colosseumatbluehour'
};

export function redirectPath(path) {
  const [, group, id, ...rest] = path.split('/');
  if (group === '3d' && Object.hasOwn(walks, id)) {
    const suffix = rest.join('/');
    return '/3d/' + walks[id] + '/' + (suffix === 'index.html' ? '' : suffix);
  }
}
