// Public addresses only. Scene IDs, Studio folders and analytics stay stable.
export const walks = {
  'the-keyhole': 'keyhole',
  'beyond-the-parapet': 'parapet',
  'around-the-bend': 'bend',
  'the-golden-path': 'goldenpath',
  'spanish-steps': 'spanishsteps',
  'split-decision': 'splitdecision'
};

export function redirectPath(path) {
  const [, group, id, ...rest] = path.split('/');
  if (group === '3d' && Object.hasOwn(walks, id)) {
    const suffix = rest.join('/');
    return '/3d/' + walks[id] + '/' + (suffix === 'index.html' ? '' : suffix);
  }
  if (group === 'films' && /^finding-puglia(?:\.(?:html|mp4|jpg))?$/.test(id) && !rest.length)
    return path.replace('finding-puglia','findingpuglia').replace(/\.html$/,'');
}
