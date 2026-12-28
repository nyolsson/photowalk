// The Worker route list, request filter and robots.txt must cover the same packs.
export const galleryPhotoPacks = [
  '/gallery/materials.js', '/gallery/light-afterlight.js',
  '/gallery/foyer-art.js', '/gallery/foyer-photos.js', '/gallery/filmstrip.js'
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
