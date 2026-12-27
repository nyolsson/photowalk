'use strict';
// The two engravings, Study drawings and doorway lettering share one sheet.
window.drawCameraStencils = function(lettering) {
  const sheet=document.createElement('canvas');
  sheet.width=2048;sheet.height=1888;
  const c=sheet.getContext('2d');
  c.save();
  c.scale(1.024,1.025);
  c.strokeStyle='#778b9d';
  const line=(x,y,X,Y,width)=>{
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(X,Y);
    c.lineWidth=width;
    c.stroke();
  };
  function plate(){
    c.save();
    // Engraver's registration marks and broken construction lines.
    for(const side of [-1,1]){
      const y=400+side*335;
      for(const x of [66,934]){
        line(x-19,y,x+19,y,3.2);line(x,y-19,x,y+19,3.2);
      }
      c.setLineDash([21,14,3,14]);
      line(104,y,292,y,2.6);line(708,y,896,y,2.6);
      c.setLineDash([]);
      line(500,y-17,500,y+17,4);
      for(const x of [484,516])line(x,y-6,x,y+6,2.8);
    }
    c.restore();
  }
  // Draw both elevations at the same scale, centred on the body and barrel.
  const scale=1.4;
  plate();
  c.save();
  c.translate(500,400);
  c.scale(scale,scale);
  c.translate(-300,-210);
  const sensor=window.drawFoyerBody(c);
  c.restore();

  c.translate(1000,0);
  plate();
  // Centre the cutaway on a fine, broken optical axis.
  c.save();
  c.setLineDash([27,9,4,9]);
  line(40,400,960,400,2.6);
  c.restore();
  c.translate(500,400);
  c.scale(scale,scale);
  c.translate(-277.5,-210);
  window.drawFoyerLens(c,false);

  // The two cuts through the red L ring echo the R5 mount index. The band
  // sits just ahead of the diamond knurl, 15 mm behind the filter rim.
  c.fillStyle='#c62726';
  c.strokeStyle='rgba(222,223,211,.94)';
  c.lineWidth=1.4;
  const ring=new Path2D('M59 24 H65 V44 H59 Z M59 376 H65 V396 H59 Z');
  c.fill(ring);
  c.stroke(ring);
  c.restore();
  studyDrawings();
  window.drawFoyerBlueprint(c,lettering);
  return {sheet,sensor};

  function studyDrawings(){
    // One mask per channel in the unused strip between the plates and signs.
    // Keep the ends of each drawing open, with room for the filtered edges.
    c.save();
    c.translate(112,864);
    c.fillStyle='#000';
    c.fillRect(0,0,1824,512);
    c.scale(2.8,2.8);
    c.globalCompositeOperation='lighter';
    c.lineCap=c.lineJoin='round';
    const line=(width,alpha,path)=>{
      c.lineWidth=width;
      c.globalAlpha=alpha;
      c.stroke(new Path2D(path));
    };
    // Half Dome in Violet. The sheer cut, the lit edge and the receding
    // shoulders of the valley are the only marks across the bare granite.
    c.strokeStyle='#f00';
    line(1.6,.96,`M386 91 L393 76 395 65 401 61 407 61 410 58 415 58
      L418 52 422 50 425 28 424 25 438 26 Q449 25 454 22
      C467 20 483 25 489 29 L500 43 505 54 516 68 520 77
      L526 82 532 98 539 110 545 126 553 140`);
    line(1.24,.78,`M79 92 L100 86 118 87 124 86 153 92 174 92
      L184 96 194 95 204 93 214 82 231 85 250 84 264 81
      M270 81 L284 81 300 85 306 80 310 82 315 78 323 85
      Q333 77 346 74 L367 69 Q380 64 392 55 L410 48 419 52
      M524 80 L539 81 550 85 569 88 578 87 584 80 606 81 624 77`);
    line(1.24,.86,`M252 171 L264 156 275 153 289 129 300 121
      L305 112 314 112 322 117 333 117 343 107 346 98 363 94
      L370 90 377 91 384 88 393 96 397 109 406 114 411 127
      M411 131 L418 116 431 107 434 101 441 105 445 102 457 110
      L471 111 484 117 497 116 504 121 515 120 529 127 535 133
      M542 136 L563 144 582 148 593 154 614 162`);
    line(.84,.59,`M19 90 L39 86 51 91 62 90 73 92 M196 96 L208 108 215 137 235 159
      M212 111 L222 125 224 134 244 153 M226 105 L254 131 267 136
      M245 117 L275 107 286 98 M264 118 L308 99 332 93 356 80
      M317 111 L347 91 367 84 397 61 M375 90 L386 72 389 71
      M402 63 L398 85 401 101 M416 60 L413 87 418 102
      M426 32 L424 58 426 73 424 86 427 101 M430 34 L433 58 431 81 434 93
      M438 48 L440 63 437 87 M454 25 L463 27 479 34 497 56
      M485 43 L492 56 503 67 M506 78 L520 106 524 122
      M465 72 L467 90 474 102 M471 76 L474 89
      M361 115 L340 131 321 159 M402 119 L384 151 371 161
      M426 122 L417 145 399 169 M477 127 L463 141 455 157`);

    // Bixby at Dusk. Follow the broken cliff edge, then let the deck
    // sweep round the bluff. The arch is seen obliquely from the turnout.
    c.strokeStyle='#0f0';
    line(1.36,.85,`M105 121 L123 115 126 104 139 96 148 88 161 87
      L173 82 181 82 195 77 209 76 215 78 242 77 259 74
      L270 72 276 67 291 67 299 64 313 64 319 60 337 58
      Q355 52 381 32 L401 21 Q421 13 436 15 L459 21 470 20
      L490 29 511 33 538 37 560 47 582 51 608 53`);
    line(1.6,.98,`M344 68 Q400 68 460 75 C499 80 540 85 562 95
      C582 105 568 127 615 165 M421 129 L424 73 M428 127
      C435 96 444 82 455 82 C465 82 472 93 479 115 M495 103 L498 81`);
    line(1.1,.85,`M351 71 Q413 72 460 78 Q521 85 546 94
      C566 103 528 111 551 156 M434 128 Q444 83 457 85 Q467 86 475 116
      M388 72 L387 85 M400 72 L398 90 M412 73 L410 101
      M431 74 L429 120 M438 75 L437 101 M445 76 L444 89
      M468 79 L467 87 M476 80 L475 99 M485 81 L483 111
      M503 83 L501 99 M512 85 L511 98 M522 87 L521 96`);
    line(1.14,.77,`M356 171 L381 153 399 151 407 145 422 140 442 133 449 124
      L462 123 477 114 489 105 505 102 518 96 529 96
      M390 173 L411 159 445 150 469 139 479 138 490 128
      M581 109 L591 94 605 89 618 77 639 67`);
    line(.83,.58,`M14 99 L66 98 M74 98 L121 97 M31 113 L45 111 61 114 69 114
      M92 129 L116 124 133 126 146 122 164 127 187 126 198 130 222 131
      L247 138 264 139 284 148 307 151 321 161
      M77 144 Q139 134 194 142 M235 145 Q296 151 299 170
      M150 97 L146 108 151 120 M179 85 L165 98 165 117
      M232 83 L211 98 199 117 M269 77 L263 90 275 121 271 132
      M310 75 L296 98 307 113 301 133 M326 80 L318 102 326 131 321 151
      M349 78 L339 103 345 116 342 130 M364 88 L371 103 364 141
      M441 17 Q462 25 481 41 L499 51 M537 36 L560 31 579 30 594 25 615 23
      M549 92 Q561 95 562 106 C562 119 568 137 591 161
      M518 106 L494 116 478 126 M579 92 L580 67 584 65`);
    c.restore();
  }
};
