// EF 16–35mm f/4L IS USM at the 35mm index. The rear cap, narrow
// waist and distance window distinguish it from the two RF zooms.
window.buildFoyerEF=function(b){
  'use strict';
  const black='#202025',seam='#09090d',rubber='#1b1b1f',ink='#eeeef1',red='#df1825';
  const rib=(ribs,color=rubber)=>({color,finish:'rubber',ribs});
  const steel={color:'#8c8c90',finish:'metal'},lacquer={color:red,finish:'gloss'};
  const turn=(a)=>b.group([0,0,0],[0,a,0]);
  const band=(lo,hi,r,c)=>b.lathe([[lo,r],[hi,r]],c);

  b.lathe([[0,0],[0,27],[.38,27.65],[1,27.9],[12.1,28.95]],rib(86,'#141417'));
  b.lathe([[12,28.95],[14,29.18],[14.5,28.9],[14.5,0]],black);
  b.lathe([[14.5,0],[14.5,27.6],[15.2,28.6],[15.8,28.6],[15.8,0]],steel);
  b.lathe([[15.4,0],[15.4,33.5],[16.2,33.8],[16.4,34.45],[20.4,34.65],[20.8,35],
    [23.8,35],[24,34.7],[24.15,34.7],[24.35,35.92],[28.1,35.92],[28.6,36.32]],black);
  band(23.89,24.21,35,seam);
  const mark=turn(-1.02);
  mark.group([0,22.3,34.82],[Math.PI/2,0,0]).lathe([[0,1.46],[.55,1.34],[.86,.95],[.96,0]],lacquer,24);
  b.text([0,22.7,35.15],.46,2.42,'I',ink);
  for(const [angle,f] of [[-1.02,16],[-.73,20],[-.52,24],[-.31,28],[0,35]]){
    turn(angle).text([0,26.2,36.04],3.3,2.67,String(f),ink,'500 10px Arial',36.04);
  }

  b.lathe([[28.56,36.27],[29.27,36.51],[46.94,36.51],[47.8,36.22]],rib(144));
  b.lathe([[47.8,36.22],[49.54,36.05],[49.76,35.6],[50.26,35.6],[50.48,36.17],
    [52.1,37.55],[52.9,37.78],[71.97,37.78],[73.1,38.02],[74.9,39.1],
    [75.65,39.31],[75.9,38.62],[76.16,38.62],[76.5,39.4],[80.2,39.4]],black);
  band(49.68,50.29,35.86,seam);band(75.79,76.28,39.12,seam);

  // A curved inset, its glass and its printed scale are independent of the
  // rough paint. The small index lines sit in front of the smoked glass.
  const radius=37.94;
  b.label([0,61.8,radius],37.3,17.4,(c,w,h)=>{
    c.fillStyle='rgba(10,10,15,.63)';c.strokeStyle='#343439';c.lineWidth=.28;
    c.beginPath();c.roundRect(.16,.16,w-.32,h-.32,1.45);c.fill();c.stroke();
    c.save();c.translate(10.8,1.5);window.paintFoyerCanon(c,15.7,3.3);c.restore();
    const g=c.createLinearGradient(5,0,32,0);
    for(const [at,col] of [[0,'#0d0e13'],[.08,'#2b2d33'],[.36,'#16161b'],[.7,'#27282b'],[.91,'#3f4248'],[1,'#14151a']])g.addColorStop(at,col);
    c.fillStyle=g;c.strokeStyle='#77777a';c.lineWidth=.18;
    c.beginPath();c.roundRect(5.8,6.25,25.8,6.4,.84);c.fill();c.stroke();
    c.font='2.35px Arial';c.textAlign='center';
    for(const [x,feet,metres] of [[8,'1','0.28'],[19.4,'1.5','0.5'],[25.7,'3','1'],[33.8,'ft','m']]){
      c.fillStyle='#34ba8c';c.fillText(feet,x,8.96);c.fillStyle=ink;c.fillText(metres,x,11.65);
    }
    c.fillRect(18.45,12.75,.37,3.09);
    c.fillStyle='#ef3136';c.font='1.65px Arial';c.fillText('16',20.46,16.36);
    c.rotate(-.43);c.fillRect(12.16,19.86,.3,1.55);
  },radius);
  const spec=turn(.84);
  spec.text([0,65.7,38],18.9,4.16,'16-35mm',ink,'500 10px Arial',38);
  turn(.852).text([0,60.44,38],20.1,2.06,'IMAGE STABILIZER',ink,'bold 10px Arial',38);
  turn(.797).text([0,57.58,38],15.2,2.06,'ULTRASONIC',ink,'bold 10px Arial',38);

  const ctrl=turn(-1.318);
  ctrl.lathe([[52.6,37.7],[54.3,39.6],[55.5,40.15],[69.98,40.15],
    [71.3,39.68],[72.28,37.7]],'#29292e',28,-.5,.99);
  for(const angle of [-.5,.49])ctrl.group([0,0,0],[0,angle,0]).box([0,62.65,38.78],[1.7,17.4,2.72],.8,black);
  for(const [angle,label,offset] of [[.245,'AF   MF',1.4],[-.194,'ON   OFF',2.6]]){
    const p=turn(-1.318+angle).group([0,62.57,39.52],[0,0,-Math.PI/2]);
    p.box([0,0,0],[17,14.64,2.95],1.45,black);
    p.box([0,-1.33,1.25],[14.65,8.54,1.95],.95,'#343439');
    p.box([0,-1.33,1.98],[13.73,7.68,1.34],.66,seam);
    p.box([-offset,-1.33,2.94],[8.28,6.65,1.68],.8,black);
    for(let i=0;i<5;i++)p.box([.13+i*.72-offset,-1.33,3.78],[.36,5.3,.38],.16,'#303035',1);
    p.box([-offset-2.16,-1.46,3.81],[.77,4.94,.21],.1,ink,1);
    p.text([0,4.37,1.56],11.75,1.82,label,ink);
    p.text([0,4.4,1.59],.52,1.16,'I');
    if(angle<0)p.text([0,6.3,1.59],13.6,1.52,'STABILIZER',ink);
  }
  const back=turn(Math.PI);
  back.text([0,61,38],24,1.63,'CANON INC.  MADE IN JAPAN','#b1b1b4','10px Arial',38);
  back.text([0,56.8,38],9,2.03,'CE','#9f9fa4','10px Arial',38);

  b.lathe([[80.16,39.39],[80.83,39.96],[108.72,39.96],[109.53,39.41]],rib(184));
  b.lathe([[109.5,39.41],[111.22,39.41],[111.48,38.7],[111.88,38.7],
    [112.13,39.51],[116.84,41.25],[118.78,41.28],[119,41.12]],black);
  band(111.38,111.96,39.22,seam);
  b.lathe([[118.9,41.14],[119.12,41.36],[120.33,41.36],[120.5,41.19]],lacquer);
  b.lathe([[120.47,41.19],[120.6,41.27],[123,41.27],[123.3,40.04],[125.34,40.04],
    [125.6,39.67],[126,39.67],[126.4,40.04],[128.36,39.68],[129,39.28]],black);
  for(let i=0;i<4;i++)b.lathe([[124.41,40],[124.7,40.81],[125.78,40.81],[126.01,39.74]],
    '#151519',22,i*Math.PI/2+.13,1.14);
  turn(-1.54).group([0,121.76,41.21],[Math.PI/2,0,0]).lathe([[0,.79],[.2,.75],[.23,0]],red,16);
  b.optics(129,39.28,24.6,'CANON ZOOM LENS EF 16-35mm 1:4 L IS USM',77);
};
