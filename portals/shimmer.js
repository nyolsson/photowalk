// The mat stays still. The same ripple moves the preview and the full print.
window.printShimmer = `
uniform vec3 wave; // time, fade-in, crossing progress. Zero on other surfaces.
uniform vec2 tileSpan;

// A broad swell carries smaller wavelets across the surface. The steeper
// sections catch skylight, with an expanding ripple as the visitor steps in.
vec2 wetGlass(vec2 uv, vec2 size, float strength, out vec3 glint) {
  float t = wave.x;
  vec2 p = (uv - .5) * size / min(size.x, size.y);
  float border = min(min(uv.x, uv.y), min(1.-uv.x, 1.-uv.y));
  float falloff = smoothstep(0., .082, border);
  float swell = sin(11.0*p.y + 3.8*p.x - 1.85*t + .72*sin(5.7*p.x + t));
  float crossWave = sin(16.0*p.x - 7.2*p.y + 1.42*t + 1.25*swell);
  float ripple = sin(27.*p.y + 4.8*p.x - 2.5*t + 1.9*crossWave);
  vec2 offset = vec2(swell + .44*ripple, .56*crossWave + .28*ripple);
  float r = length(p);
  float front = r - .83*strength;
  float phase = 32.*front;
  float settle = 1. - smoothstep(.78, 1., strength);
  float pulse = smoothstep(0., .28, strength) * exp(-13.*front*front) * settle;
  offset += 3.25*pulse*cos(phase)*p/max(r, .035);
  float glimmer = .55 + .45*sin(4.1*p.x - 4.8*p.y + t);
  float crest = .64*swell + .24*crossWave + .12*ripple;
  float gleam = smoothstep(.36, .998, crest) * (.25 + .75*glimmer);
  glint = mix(vec3(.47,.78,1.),vec3(1.,.89,.66), glimmer)
          * (gleam*.20 + .065*smoothstep(.78,.98,ripple)*glimmer
          + .24*pulse*(.5+.5*sin(phase))) * falloff;
  return falloff * offset * (.0055 + strength*.012*settle) * min(size.x,size.y)/size;
}
`;
