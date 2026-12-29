'use strict';
// Optional glow for Afterlight. The museum still renders a single scene, including
// its existing floor reflections. Only the two glow surfaces are filtered.
window.bloomPass = function bloomPass(gl) {
  const vertex = `#version 300 es
  precision highp float;
  out vec2 uv;
  void main(){
    uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(uv * 2. - 1., 0., 1.);
  }`;
  const prelude = `#version 300 es
  precision highp float;
  precision highp int;
  in vec2 uv;
  uniform highp sampler2D source;
  out vec4 outColor;
  `;
  // Gate each pixel before averaging. A one-pixel lit edge otherwise vanishes
  // whenever it straddles two dark texels. Opaque photographs write a=0.
  const threshold = prelude + `
  uniform ivec2 extent;
  void main(){
    ivec2 base=ivec2(gl_FragCoord.xy)*4;
    ivec2 last=extent-ivec2(1);
    vec3 sum=vec3(0.);
    for(int y=0;y<4;y++)for(int x=0;x<4;x++){
      vec4 c=texelFetch(source,min(base+ivec2(x,y),last),0);
      float peak=max(max(c.r,c.g),c.b);
      float luma=dot(c.rgb,vec3(.30,.625,.075));
      float gate=smoothstep(.91,.998,mix(luma,peak,.64));
      sum+=c.rgb*(gate*c.a);
    }
    outColor=vec4(sum*(1./16.),1.);
  }`;
  // Pair adjacent taps with linear filtering. The two axes together use eighteen
  // samples per quarter-size pixel, less than 1.13 per full-resolution pixel.
  const blur = prelude + `
  uniform vec2 axis;
  uniform vec2 last;
  uniform vec2 pairs[4];
  uniform float weight0;
  void main(){
    vec2 pos=gl_FragCoord.xy/vec2(textureSize(source,0));
    vec3 sum=texture(source,pos).rgb*weight0;
    for(int i=0;i<4;i++){
      vec2 delta=axis*pairs[i].x;
      sum+=pairs[i].y*(texture(source,min(pos+delta,last)).rgb+texture(source,pos-delta).rgb);
    }
    outColor=vec4(sum,1.);
  }`;
  const composite = prelude + `
  uniform highp sampler2D glow;
  uniform vec2 extent;
  void main(){
    vec2 size=vec2(textureSize(source,0));
    vec2 pos=min(uv*extent,extent-.5);
    vec4 c=extent==size ? texelFetch(source,ivec2(gl_FragCoord.xy),0) : texture(source,pos/size);
    vec2 p=min(.25*pos,ceil(.25*extent)-.5)/vec2(textureSize(glow,0));
    vec3 halo=texture(glow,p).rgb;
    // Screen blend leaves white points unchanged. Print pixels are protected
    // both here and in the highlight selection.
    outColor=vec4(c.rgb+(1.-c.rgb)*halo*(.36*c.a),1.);
  }`;

  const T=gl.TEXTURE_2D,F=gl.FRAMEBUFFER,R=gl.RENDERBUFFER;
  const programs=[],targets=[];
  let vao,depth,bright,soft,finish,dirs,taps,weight,brightSize,blurEdge,sceneSize;
  let w=0,h=0,qw=0,qh=0,active=false,disposed=false;
  const unit=gl.TEXTURE0+10;
  function compile(type,code) {
    const sh=gl.createShader(type);
    if(!sh)throw Error('Shader allocation failed');
    gl.shaderSource(sh,code);
    gl.compileShader(sh);
    return sh;
  }
  function link(frag) {
    const p=gl.createProgram();
    if(!p)throw Error('Program allocation failed');
    programs.push(p);
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
      const sh=compile(type,code);
      gl.attachShader(p,sh);
      gl.deleteShader(sh);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p,'source'),10);
    return p;
  }
  function dispose() {
    if(disposed)return;
    disposed=true;
    active=false;
    for(const {tex,fb} of targets){
      gl.deleteFramebuffer(fb);
      gl.deleteTexture(tex);
    }
    for(const p of programs)gl.deleteProgram(p);
    if(depth)gl.deleteRenderbuffer(depth);
    if(vao)gl.deleteVertexArray(vao);
  }
  function fail(err) {
    dispose();
    if(!gl.isContextLost())console.warn('Using direct gallery rendering.',err);
  }

  // These two texture units are reserved for the pass. No museum texture,
  // sampler, or default-VAO attribute is mutated.
  const previousProgram=gl.getParameter(gl.CURRENT_PROGRAM);
  const previousUnit=gl.getParameter(gl.ACTIVE_TEXTURE);
  const previousTextures=[];
  for(let i=0;i<2;i++){
    gl.activeTexture(unit+i);
    previousTextures.push(gl.getParameter(gl.TEXTURE_BINDING_2D));
  }
  let previousSamplers=[];
  for(let i=0;i<2;i++){
    gl.activeTexture(unit+i);
    previousSamplers.push(gl.getParameter(gl.SAMPLER_BINDING));
  }
  gl.activeTexture(previousUnit);
  try {
    vao=gl.createVertexArray();
    depth=gl.createRenderbuffer();
    if(!vao||!depth)throw Error('Glow surface allocation failed');
    bright=link(threshold);
    brightSize=gl.getUniformLocation(bright,'extent');
    soft=link(blur);
    blurEdge=gl.getUniformLocation(soft,'last');
    dirs=gl.getUniformLocation(soft,'axis');
    taps=gl.getUniformLocation(soft,'pairs[0]');
    weight=gl.getUniformLocation(soft,'weight0');
    finish=link(composite);
    sceneSize=gl.getUniformLocation(finish,'extent');
    gl.uniform1i(gl.getUniformLocation(finish,'glow'),11);
    for(let i=0;i<3;i++){
      const target={tex:gl.createTexture(),fb:gl.createFramebuffer()};
      targets.push(target);
      if(!target.tex||!target.fb)throw Error('Glow attachment allocation failed');
    }
  } catch(err) { fail(err); }
  finally { gl.useProgram(previousProgram); }

  function resize(width,height) {
    w=width;h=height;
    qw=Math.ceil(w/4);qh=Math.ceil(h/4);
    const oldUnit=gl.getParameter(gl.ACTIVE_TEXTURE);
    const program=gl.getParameter(gl.CURRENT_PROGRAM);
    const rb=gl.getParameter(gl.RENDERBUFFER_BINDING);
    const read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    const draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    gl.activeTexture(unit);
    try {
      gl.bindRenderbuffer(R,depth);
      gl.renderbufferStorage(R,gl.DEPTH_COMPONENT24,w,h);
      for(const [i,{tex,fb}] of targets.entries()){
        gl.bindTexture(T,tex);
        gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texImage2D(T,0,gl.RGBA8,i?qw:w,i?qh:h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.bindFramebuffer(F,fb);
        gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0,T,tex,0);
        if(!i)gl.framebufferRenderbuffer(F,gl.DEPTH_ATTACHMENT,R,depth);
        if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete glow surface');
      }
      // Sigma in quarter-size texels. Seventeen taps, normalized after truncation.
      const sigma=Math.min(4.1,Math.max(1.55,Math.min(w,h)/310));
      const g=i=>Math.exp(-.5*(i/sigma)**2),pairs=[];
      let normal=1;
      for(let j=1;j<9;j+=2){
        const sum=g(j)+g(j+1);
        normal+=2*sum;
        pairs.push(j+g(j+1)/sum,sum);
      }
      for(let i=1;i<pairs.length;i+=2)pairs[i]/=normal;
      gl.useProgram(soft);
      gl.uniform1f(weight,1/normal);
      gl.uniform2fv(taps,new Float32Array(pairs));
    } finally {
      gl.bindTexture(T,previousTextures[0]);
      gl.activeTexture(oldUnit);
      gl.bindRenderbuffer(R,rb);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);
      gl.useProgram(program);
    }
  }
  function begin(width,height) {
    if(disposed||width<1||height<1)return null;
    if(width!==w||height!==h){
      try {resize(width,height);}
      catch(err){fail(err);return null;}
    }
    active=true;
    gl.bindFramebuffer(F,targets[0].fb);
    return targets[0].fb;
  }
  function end(sceneProgram,width=w,height=h) {
    if(!active||disposed)return;
    active=false;
    const scene=targets[0],a=targets[1],b=targets[2];
    // The gallery uses the default VAO and explicitly selects a unit on
    // every texture bind. Avoid synchronous state queries on moving frames.
    // The scene finishes with a full viewport, LEQUAL, CCW culling and no
    // blending. Its depth attachment has no subsequent consumer this frame.
    gl.bindFramebuffer(F,scene.fb);
    gl.invalidateFramebuffer(F,[gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(vao);
    gl.activeTexture(unit);
    gl.bindSampler(10,null);
    gl.bindSampler(11,null);
    function pass(fb,tex) {
      gl.bindFramebuffer(F,fb);
      gl.bindTexture(T,tex);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    try {
      // The scene may occupy only part of the existing surfaces in motion.
      // Clamp every filter to that region and resolve once to the full canvas.
      const bw=Math.ceil(width/4),bh=Math.ceil(height/4);
      gl.viewport(0,0,bw,bh);
      gl.useProgram(bright);
      gl.uniform2i(brightSize,width,height);
      pass(a.fb,scene.tex);
      gl.useProgram(soft);
      gl.uniform2f(blurEdge,(bw-.5)/qw,(bh-.5)/qh);
      gl.uniform2f(dirs,1/qw,0);
      pass(b.fb,a.tex);
      gl.uniform2f(dirs,0,1/qh);
      pass(a.fb,b.tex);
      gl.viewport(0,0,w,h);
      gl.useProgram(finish);
      gl.uniform2f(sceneSize,width,height);
      gl.activeTexture(unit+1);
      gl.bindTexture(T,a.tex);
      gl.activeTexture(unit);
      pass(null,scene.tex);
    } finally {
      for(let i=0;i<2;i++) {
        gl.activeTexture(unit+i);
        gl.bindTexture(T,previousTextures[i]);
        gl.bindSampler(10+i,previousSamplers[i]);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(null);
      gl.useProgram(sceneProgram);
      gl.enable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.bindFramebuffer(F,null);
      gl.viewport(0,0,w,h);
    }
  }
  return {begin,end,dispose};
};
