// Front elevation of the R5. The optical centre is (376, 232) on a 600 × 420 sheet.
window.drawFoyerBody = function(ctx) {
  ctx.save();
  ctx.translate(376,232);
  // Coordinates follow the 750 px front reference (1594282826_1547009.jpg).
  // Preserve the circular mount and the aspect ratio of the original body.
  ctx.scale(.777,.777);
  ctx.translate(-472,-384);
  ctx.lineCap = ctx.lineJoin = 'round';
  const silver = a => 'rgba(222,223,211,'+a+')';
  const dark = a => 'rgba(10,18,16,'+a+')';
  const rad = a => a*Math.PI/180;
  function wash(x,y,u,v,...stops) {
    const g = ctx.createLinearGradient(x,y,u,v);
    for (const [p,a] of stops) g.addColorStop(p,a<0 ? dark(-a) : silver(a));
    return g;
  }
  function draw(path,w=2.2,a=.73,fill) {
    if (typeof path === 'string') path = new Path2D(path);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (w) {
      ctx.strokeStyle = silver(a);
      ctx.lineWidth = w;
      ctx.stroke(path);
    }
  }
  function oval(x,y,r,w,a,fill,h=r,tilt=0) {
    const p = new Path2D();
    p.ellipse(x,y,r,h,rad(tilt),0,2*Math.PI);
    draw(p,w,a,fill);
  }
  function curve(x,y,r,start,end,w,a) {
    const p = new Path2D();
    p.arc(x,y,r,rad(start),rad(end));
    draw(p,w,a);
  }
  // A cast shadow under the knurled wheel, shoe rails and upper buttons.
  draw('M75 173 Q87 153 112 153 Q134 153 148 167 L145 167 Q106 166 75 173 Z',3,.89,dark(.44));
  curve(113,197,37,220,308,2,.7);
  for (let i=-9;i<=8;i++) {
    const t = rad(i*5.6);
    draw('M'+(113+39*Math.sin(t))+' '+(197-39*Math.cos(t))+
      'l'+(6*Math.sin(t))+' '+(-6*Math.cos(t)),1.9,.81);
  }
  draw('M152 169 V165 Q153 161 157 161 H169 Q173 161 173 165 V169 M178 168 V163 H186 Q190 163 191 168',2.8,.84,dark(.38));
  draw('M410 103 V92 H420 Q420 88 423 88 H435 Q438 88 438 92 H506 Q506 89 509 89 '+
    'H521 Q524 89 524 92 H534 V103 Z',3.2,.96,dark(.35));
  draw('M416 97 H528 M420 92 H438 M506 92 H524',1.8,.82);

  const body = new Path2D('M9 247 Q9 237 35 197 Q47 178 76 173 Q119 164 177 165 '+
    'C206 163 207 179 216 179 L331 168 Q351 166 357 155 Q373 112 388 106 '+
    'Q395 103 410 103 H534 Q553 103 559 107 Q572 114 587 157 Q595 167 605 169 '+
    'Q659 179 717 196 Q723 197 725 203 L734 224 Q739 224 742 245 Q744 249 744 267 '+
    'L742 574 Q742 587 731 608 Q728 618 711 619 H167 Q157 623 142 623 H23 '+
    'Q4 623 4 606 L5 319 Q6 277 9 247 Z');
  draw(body,4.4,.98,dark(.24));
  // The open flange masks the leather and the seams beneath it.
  const panels = new Path2D(body);
  panels.moveTo(656,384);
  panels.arc(472,384,184,0,2*Math.PI);
  ctx.save();
  ctx.clip(panels,'evenodd');
  const leather = new Path2D('M6 246 H326 Q331 246 341 258 H604 L617 247 H745 V608 H560 '+
    'Q553 608 549 599 L529 543 H412 L392 597 Q388 607 380 607 L172 610 H5 Z '+
    'M586 266 L616 247 H713 L707 276 Q703 290 691 290 H586 Z');
  draw(leather,2.7,.8,wash(8,0,742,0,[0,-.18],[.11,.074],[.2,-.08],[.221,-.56],[.27,-.15],[.31,.04],[.44,-.14],[.8,-.12],[.93,.05],[1,-.17]));

  // Short, broken crescents follow the grain of the rubber. Batch by ink density.
  ctx.save();
  ctx.clip(leather,'evenodd');
  let seed = 1249;
  const random = () => (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const flecks = [new Path2D(),new Path2D(),new Path2D()];
  for (let y=248;y<612;y+=5.6) {
    for (let x=7+random()*7;x<745;x+=5+random()*4) {
      if ((x-472)**2+(y-384)**2<179**2) continue;
      const u=x+random()*3, v=y+random()*4;
      const p=flecks[Math.floor(random()*3)], d=random()*2;
      p.moveTo(u-1,v+d);
      p.quadraticCurveTo(u,v-2,u+2+random()*1.8,v+1-d);
    }
  }
  flecks.forEach((p,i)=>draw(p,1.36,.15+.105*i));
  ctx.restore();

  // Swept grip, rolled front edge, and the deep channel below the shutter.
  draw('M10 245 Q14 234 37 198 Q54 176 80 174 Q133 163 173 166 Q189 168 185 200 '+
    'Q176 245 165 245 Z',0,0,wash(24,172,174,238,[0,-.04],[.45,.13],[.84,.015],[1,-.35]));
  draw('M184 168 Q207 168 213 181 Q224 194 223 245 Q223 261 206 270 '+
    'Q178 280 178 319 L170 606 Q169 615 159 619',2.9,.79);
  draw('M9 261 Q80 267 169 265 Q187 264 181 274 '+
    'Q161 291 160 338 L154 595 Q154 609 145 610',1.6,.42);
  draw('M21 236 Q33 210 48 194 Q65 179 97 177 L158 172 M222 183 L336 172 '+
    'M603 175 Q679 192 712 201 Q719 202 724 218',1.8,.7);
  draw('M350 165 Q383 185 372 216 L339 245 M595 165 Q565 199 573 215 L604 243',0,0,dark(.24));
  draw('M347 163 L383 225 H562 L598 164 M372 207 Q391 182 472 184 Q548 182 574 207',2.8,.79);
  draw('M354 166 Q364 159 375 131 Q385 108 400 110 H545 Q562 110 570 133 Q581 161 590 166 '+
    'M387 127 Q389 116 405 116 H541 Q557 116 559 127 M384 198 C411 172 532 172 560 198',1.7,.56);
  draw('M363 174 Q375 156 381 133 Q384 119 403 119 H541 Q558 119 563 136 L579 179 '+
    'Q544 167 472 167 Q405 167 363 174 Z',0,0,wash(0,119,0,174,[0,.115],[.45,.03],[1,0]));
  // Replica markings, measured in the same coordinates as the body.
  ctx.save();
  ctx.translate(404,144);
  window.paintFoyerCanon(ctx,136,25.5,silver(.94));
  ctx.restore();
  draw('M656 221.5 H649 Q644 221.5 645 228 L646 235 Q646 239.5 650 239.5 H658 '+
    'M645 230.5 H656 M668 221.5 H671 Q676 221.5 677 227 L678 235 Q678 239.5 673 239.5 '+
    'H669 Q664 239.5 663 235 L662 227 Q661 221.5 668 221.5 Z '+
    'M694 222 Q690 221 686 222 C681 222 681 229 686 230 L693 232 '+
    'C699 234 696 242 684 239',3.35,.98);
  draw('M656 278 V259 H663 C670 259 670 269 663 269 H656 M662 269 Q668 269 669 278 '+
    'M686 259 H677 L676 267 Q686 265 687 272 Q687 280 676 277',3.55,.98);
  draw('M649 339 L699 352 Q718 357 719 375 V395 Q719 414 701 419 L647 431 Z',3.6,.93,dark(.44));
  draw('M653 347 L697 359 Q711 363 711 374 V396 Q711 409 697 413 L654 424 Z',2.4,.87,silver(.086));
  draw('M659 353 L695 363 Q705 366 705 376 M661 418 L697 408',1.6,.62);
  draw('M573 608 V581 Q573 565 586 557 L621 530 Q640 515 663 527 Q685 538 685 566 V608 Z',3,.78,dark(.42));
  draw('M580 601 V579 Q580 568 592 560 L624 536 Q646 520 666 538 Q675 545 676 562 V601 Z',1.9,.64,silver(.055));
  draw('M600 598 Q610 594 619 596 Q637 601 651 589 Q661 580 661 568 '+
    'Q660 562 674 555',2,.59);
  ctx.restore();

  oval(126,204,35,2.1,.73,dark(.4),27,-14);
  oval(126,202,28,3.5,.97,wash(103,202,151,191,[0,.09],[.35,-.33],[.74,-.13],[1,.33]),21,-14);
  draw('M103 205 C108 185 138 176 149 194 M110 216 Q133 227 149 205',1.8,.69);
  oval(269,206,13.5,2.6,.9,dark(.52));
  oval(269,206,9.5,1.6,.8,silver(.17));
  oval(267,204,4,0,0,silver(.62));
  draw('M316 193 H320',4,.8);
  oval(102,418,19,2.6,.86,wash(92,400,113,437,[0,.13],[1,-.22]));
  oval(278,542,34,3,.87,dark(.68));
  oval(278,542,25,2.2,.83,wash(278,508,290,576,[0,.22],[1,-.1]));
  curve(278,542,31,196,303,1.7,.61);

  // Silver flange, the recessed bayonet and the exposed full-frame sensor.
  ctx.translate(472,384);
  oval(0,0,184,4,.97,dark(.31));
  oval(0,0,178,2.5,.85);
  oval(0,0,174,2.5,.94,wash(-173,-57,163,87,[0,.24],[.16,.055],[.5,.24],[.68,.04],[1,.175]));
  oval(0,0,169,1.45,.68);
  oval(0,0,146,3.6,.96,dark(.77));
  oval(0,0,144,1.7,.74);
  for (const [a,b] of [[-111,-20],[46,87],[144,191]]) {
    curve(0,0,141,a,b,6.4,.52);
    curve(0,0,137,a,b,1.9,.9);
  }
  for (const [a,b] of [[10,29],[65,113],[154,190],[235,257],[283,302]]) {
    curve(0,0,181,a,b,2.6,.74);
    curve(0,0,150,a,b,1.4,.58);
  }
  for (const a of [51,129,213,270,327]) {
    ctx.save();
    ctx.rotate(rad(-a));
    ctx.translate(160,0);
    oval(0,0,9,1.7,.9,dark(.78));
    oval(0,0,6.5,1.2,.69,silver(.08));
    draw('M-3.8 0 H3.8 M0 -3.8 V3.8',2.1,.92);
    ctx.restore();
  }
  oval(160,0,6.5,2,.97,dark(.6));
  oval(160,0,4.6,1.3,.71,silver(.31));
  draw('M-3.4 -164 Q-3.4 -169 0 -169 Q3.4 -169 3.4 -164 V-154 Q3.4 -149 0 -149 Q-3.4 -149 -3.4 -154 Z',1.6,.98,'#c62726');
  draw('M-107 -76 H106 V77 H68 Q47 98 0 98 Q-47 98 -68 77 H-107 Z',2.3,.74,dark(.32));
  draw('M-101 -68 H102 V69 H-101 Z',1.8,.65);
  // The sensor sits one unit above the optical axis. Capture the caller's
  // scale and placement here so the wall coating follows the silver frame.
  const sensor=new Path2D(), w=192, h=128;
  sensor.rect(-w/2,-h/2-1,w,h);
  draw(sensor,3,.95,wash(-97,-65,92,53,[0,.23],[.42,.124],[1,.029]));
  const {a,d,e,f}=ctx.getTransform();
  draw('M-103 85 H-70 Q0 142 70 85 H103 M-27 138 L-21 115 M-87 110 L-78 94',2,.68);
  // The twelve pads have uneven pitch on the lower contact board.
  for (const [x,y] of [[-68,99],[-55,106],[-44,112],[-31,116],[-13,119],[0,120],
    [12,119],[23,117],[35,114],[47,110],[57,105],[68,99]]) {
    oval(x,y,3,1.35,.95,silver(.82));
  }
  ctx.restore();
  return [e,f-d,a*w/2,d*h/2]; // centre and half-size in canvas pixels
};
