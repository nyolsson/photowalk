'use strict'

// Keep the lightweight page independent of WebGL, including on file:.
// A visit already in progress can lend the page its camera and walk controls.
const host=window.frameElement?.museumDirectory
const museumLink=document.querySelector('.museum')
if(host){
 museumLink.querySelector('.extra').textContent='Return to '
 museumLink.setAttribute('aria-label','Return to museum')
}
const activity=host?.activity||window.PortfolioActivity
const escapeHTML=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

function collate(collection,entries,edition,editorial=window.printEditorial,films=window.printFilms){
 const {photoTitles,displaySizes,offDisplay=[],captions={}}=collection
 const P={}
 const walkByPrint=new Map()
 for(const entry of entries){
  // Only title-only registries need this fallback. Never guess on a tie.
  let n=entry.print
  if(n===undefined){
   const i=photoTitles.indexOf(entry.photo)
   if(i<0||i!==photoTitles.lastIndexOf(entry.photo))continue
   n=i+1
  }
  walkByPrint.set(n,entry)
 }
 for(const [i,title] of photoTitles.entries()){
  const n=i+1
  if(offDisplay.includes(n))continue
  const [w,h]=displaySizes[i],label=edition.labels[n]||{}
  const fallback=editorial.captions[n]||''
  const caption=captions[n]??fallback
  const parts=caption.match(/^(?:(.+) )?((?:18|19|20)\d{2})$/)
  const location=escapeHTML(parts?parts[1]||'':caption)
  const year=parts?.[2]||''
  const defaultPlace=fallback.replace(/ (?:18|19|20)\d{2}$/,'')||label.place?.split(',')[0]
  const place=location===defaultPlace&&label.place||location
  const entry=walkByPrint.get(n)
  P[n]={...label,title,w,h,location,place,year,note:editorial.notes[n],film:films[n],walk:entry?.id,tone:label.tone||'#16171a'}
 }
 // Imported prints remain available before they are sequenced by hand.
 const groups=edition.groups.map(([name,ids])=>[name,ids.filter(n=>P[n])]).filter(([,ids])=>ids.length)
 const assigned=new Set(groups.flatMap(([,ids])=>ids))
 const added=Object.keys(P).map(Number).filter(n=>!assigned.has(n))
 if(added.length)groups.push(['New prints',added])
 const walks=groups.flatMap(([,ids])=>ids.filter(n=>P[n].walk))
 const pairs=edition.pairs.filter(pair=>pair.ids.every(n=>P[n]))
 for(const n of walks){
  const walk=entries.find(e=>e.id===P[n].walk)
  if(!walk.partner)continue
  const partner=entries.find(e=>e.id===walk.partner&&e.partner===walk.id)
  const to=partner&&walks.find(id=>P[id].walk===partner.id)
  if(to)P[n].partner=to
 }
 return {P,groups,walks,pairs}
}
const {P,groups,walks,pairs}=collate(window.museumCollection,window.exhibits,window.printDirectoryData)
const pages=document.querySelector('#pages'), home=document.querySelector('#home'), walksTab=document.querySelector('#walks')
const dialog=id=>document.querySelector('#'+id)
const icon={
 arrow:'M1 12h30m-9-9 9 9-9 9',back:'M31 12H1m9-9-9 9 9 9',up:'M6 21 25 3M7 3h18v17',
 down:'M16 1v22m-8-8 8 8 8-8',menu:'M1 4h5m5 0h20M1 12h5m5 0h20M1 20h5m5 0h20',
 close:'M6 2l20 20M6 22 26 2', more:'M6 12h20M16 2v20', expand:'M2 9V1h9m10 0h9v8M2 15v8h9m10 0h9v-8',
 play:'M9 2l16 10L9 22z',pause:'M10 3v18M22 3v18',cube:'M16 1 28 6v12l-12 5-12-5V6zM4 6l12 5 12-5M16 11v12',
 path:'M9 12h14M1 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0m22 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 compare:'M1 3h12v18H1zM19 3h12v18H19z',
}
const svg=(name,w=23)=>`<svg aria-hidden="true" width="${w}" viewBox="0 0 32 24"><path d="${icon[name]}"/></svg>`
const pad=n=>String(n).padStart(3,'0')
const order=groups.flatMap(g=>g[1])
const groupOf=n=>groups.findIndex(g=>g[1].includes(n))
const selected=groups.map(g=>g[1][0])
const title=n=>escapeHTML(P[n].title)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const mobile=matchMedia('(max-width: 559px), (max-width:760px) and (min-height:561px), (max-width:1050px) and (orientation:portrait)')
const contained=n=>P[n].w/P[n].h<1.11
const btn=(cmd,label,content,extra='')=>`<button type="button" data-act="${cmd}" aria-label="${label}" ${extra}>${content}</button>`
const printLink=(n,content,cls='')=>`<a class="${cls}" href="#print-${n}" aria-label="View the print · ${title(n)}">${content}</a>`
const roomLink=(n,text='Explore in 3D',cls='')=>{
 const slug=window.walkPaths?.[P[n].walk]||P[n].walk
 const url='../3d/'+slug+'/'+(location.protocol==='file:'?'index.html':'')
 return `<a class="walkLink ${cls}" href="${url}" target="_blank" rel="noopener" data-walk="${n}" aria-label="${text} · ${title(n)}${host?'':' in a new tab'}">${svg('cube',22)}<span>${text}</span>${svg('up',17)}</a>`
}
const pairOf=n=>pairs.find(pair=>pair.ids.includes(n))
const other=n=>pairOf(n)?.ids.find(k=>k!==n)
const available=n=>(P[n].walk?' · Explore in 3D':'')+(P[n].partner?' · Walk to '+title(P[n].partner):'')
const scene={
 42:'Cross the wet cobblestones of Piazza della Rotonda at dawn.',
 18:'Walk past the fountain at the foot of the Spanish Steps.',
 23:'Take either street at the fork in Orvieto.',
 46:'Follow the late light through El Retiro in Madrid.',
 66:'Walk along the tide line toward the light in Keyhole Rock.'
}
const pairText={
 2:['Two photographs, one walk','Five and a half minutes separate these views of the Colosseum. Start in either photograph, then choose “Walk to” to follow the pavement around the corner in 3D.','5:55:30 am · 46 mm','6:01:00 am · 23 mm'],
 22:['Seven minutes apart','A street at 24 mm becomes a single figure at 56 mm. Each photograph opens its own 3D scene.','6:42 am · 24 mm','6:49 am · 56 mm'],
 53:['The road after dark','At dusk, the coast traces the road beyond Bixby Bridge. After dark, passing headlights draw the same curve.','Dusk','Night'],
 17:['Following the curve','The street curves around the Colosseum in Rome and along Gran Vía in Madrid. Look for what stays sharp as the traffic moves.','Rome, Italy','Madrid, Spain']
}
const compareBtn=(n,label,cls='')=>{
 const compact=cls==='inCinema'&&P[n].walk?(P[n].partner?'See the route':'Compare prints'):''
 const action=compact?label+' · '+compact:label
 return btn('pair',action+' · '+pairOf(n).ids.map(title).join(' and '),svg(P[n].partner?'path':'compare',24)+`<span>${label}</span>`+(compact?`<span class="shortLabel">${compact}</span>`:'')+svg('arrow',22),`class="compare ${cls}" data-id="${n}" aria-haspopup="dialog"`)
}
function compare(n){
 const match=pairOf(n)
 if(!match)return
 play(false)
 const {ids,place}=match,[heading,story,...times]=pairText[ids[0]], el=dialog('pair')
 const date=P[ids[0]].note?.date
 el.classList.toggle('crossing',!!P[n].partner)
 el.innerHTML=`<header><span>${place}${date?' &nbsp; / &nbsp; '+date:''}</span>${closeButton}</header>
  <h2 id="pairTitle">${heading}</h2><p id="pairStory">${story}</p>
  <div class="pairViews">${ids.map((k,i)=>`<div class="exposure">
   <label class="pairArt" for="pairPrint-${k}"><img alt="" data-index-print="${k}" src="${source(k)}" width="${P[k].w}" height="${P[k].h}"></label>
   <div class="pairText"><small>${pad(k)} &nbsp; / &nbsp; ${times[i].replace(/ · .+$/,'<span class="lens">$&</span>')}</small>
    ${btn('viewPair','View the print · '+title(k),title(k)+svg('arrow',22),`id="pairPrint-${k}" class="pairName" data-id="${k}"`)}
    ${P[k].walk?roomLink(k,P[k].partner?'Start here in 3D':'Explore in 3D'):''}
   </div></div>`).join('')}</div>`
 el.showModal()
}
function viewPair(n){
 dialog('pair').close()
 if(mode==='cinema'){change(n);focus(dialog('name'));return}
 entering=true
 location.hash='print-'+n
}
const related={
 1:'Look down the double spiral. In the next photograph, look straight up.',
 3:'The dome above David echoes the curve of the Vatican staircase.',
 2:'Next, the same arches through a wider lens, five and a half minutes later.',
 41:'A change from 46 mm to 23 mm brings the dawn sky into view.',
 22:'Seven minutes later, the view narrows from this street to a single figure.',
 30:'Seven minutes after Around the Bend, the lens shifts from 24 mm to 56 mm.',
 53:'In the next photograph, headlights trace this bend after dark.',
 67:'The same bridge as in Bixby at Dusk, now lit by passing cars.',
 66:'The next photograph moves in on the beam of light beneath this arch.',
 61:'A closer look at the opening in The Keyhole.',
 69:'Watch the light on the ears as the setting changes from grass to gravel.',
 70:'The warm grass of At Ease gives way to blue sky and a pale road.',
 26:'Look past the beak. In the next photograph, a second bird enters the frame.'
}
let mode='',current=0,fromWalks=false,walking=walks[0],slideTimer=0
let posBefore=0, winBefore=0, focusBefore=null, entering=false
const announce=text=>dialog('announcement').textContent=text
const base='../'
function request(n) {
 // Index numbers start at one, just like the catalogue. The loader is zero-based.
 return host?.available?.(n-1) ?? window.MuseumArt.url(n-1)
}
const source=n=>'splash/'+String(n).padStart(2,'0')+'.avif'
// One small pack for the entire strip. Never fetch 71 display files for thumbnails.
let thumbnailLoad
async function fillStrip(track){
 if(!thumbnailLoad)thumbnailLoad=new Promise(resolve=>{
  const script=document.createElement('script')
  script.onload=script.onerror=()=>{script.remove();resolve()}
  script.src='filmstrip.js?v=1'
  document.head.append(script)
 })
 await thumbnailLoad
 if(!track.isConnected)return
 track.querySelectorAll('[data-thumb]').forEach(el=>{
  const n=+el.dataset.thumb,img=new Image()
  img.alt='';img.draggable=false;img.loading='lazy'
  img.dataset.indexPrint=n
  img.src=window.printThumbnails?.[n]||source(n)
  el.append(img)
 })
}
async function paint(box,n,original=false){
 box.dataset.show=n
 const stillHere=()=>box.isConnected&&+box.dataset.show===n
 const load=async src=>{
  const img=new Image()
  img.alt=P[n].title
  img.dataset.indexPrint=n
  img.draggable=false
  img.src=src
  await img.decode()
  if(!stillHere())return
  if(box.firstElementChild&&box.dataset.painted!=n)img.className='develop'
  box.dataset.painted=n
  box.append(img)
  while(box.childElementCount>2)box.firstElementChild.remove()
  const removeLast=()=>{if(img===box.lastElementChild)while(img.previousElementSibling)img.previousElementSibling.remove()}
  img.className&&!reduced.matches?setTimeout(removeLast,340):removeLast()
 }
 const preview=source(n)
 try{
  await load(original?await request(n):preview)
  // Sharpen a large, settled still, keeping the preview during rapid navigation.
  if(!original&&box.classList.contains('layer')&&!navigator.connection?.saveData&&
     Math.max(box.clientWidth,box.clientHeight)*devicePixelRatio>1440){
   setTimeout(async()=>{
    if(!stillHere()||slideTimer)return
    try{await load(await request(n))}catch{/* Keep the preview. */}
   },550)
  }
 }
 catch{
  if(!stillHere())return
  try{await load(original?preview:await request(n))}
  catch{if(stillHere()){box.replaceChildren();announce('Unable to load '+P[n].title+'.')}}
 }
}
const pending=new WeakMap()
const watching=new IntersectionObserver(entries=>{
 for(const e of entries){
  const box=e.target
  clearTimeout(pending.get(box))
  if(e.isIntersecting)pending.set(box,setTimeout(()=>{
   if(!box.isConnected)return
   watching.unobserve(box)
   paint(box,+box.dataset.show)
  },95))
 }
},{rootMargin:'60px 0px 60px 0px'})
function clear(){
 watching.disconnect()
 play(false)
 pages.replaceChildren()
}
function focus(el){el?.focus({preventScroll:true})}
function setMode(next){
 document.body.className=mode=next
 home.innerHTML=mode==='cinema'?svg('back',19)+'Index':'Index'
 home.href=mode==='cinema'&&fromWalks?'#walks':'#index'
 home.setAttribute('aria-label',mode==='cinema'?(fromWalks?'Back to photo walks':'Back to index'):'Index')
 if(mode==='cinema'&&fromWalks)home.innerHTML=svg('back',19)+'Walks'
 walksTab.hidden=mode==='cinema'&&fromWalks
 home.removeAttribute('aria-current')
 walksTab.removeAttribute('aria-current')
 ;(mode==='walks'?walksTab:home).setAttribute('aria-current','page')
}
function directory(asWalks=false,restore=false){
 const wasCinema=mode==='cinema'
 const existing=asWalks?'walks':'index'
 const enteringBefore=entering
 entering=false
 if(mode===existing){scrollTo({top:0,behavior:'instant'});return}
 clear()
 setMode(existing)
 document.title=(asWalks?'Photo Walks':'Photograph Index')+' · Nathan Olsson'
 pages.innerHTML=`<h1 class="reader">${asWalks?'Photo Walks':'Photograph Index'}</h1>`+(asWalks?[['Photo Walks',walks]]:groups).map(([name,ids],i)=>{
  const n=asWalks?walking:selected[i]
  const list=ids.map((k,j)=>{
   const join=P[k].partner&&ids[j+1]===P[k].partner
   const mark=P[k].walk?`<span class="mark" aria-hidden="true">${svg('cube',20)}3D</span>`:svg('arrow',26)
   const side=join?'firstStop':P[k].partner&&ids[j-1]===P[k].partner?'lastStop':''
   return `<li class="${side}">${btn('choose',title(k)+available(k),`<span>${pad(k)}</span><span>${title(k)}</span>${mark}`,`data-id="${k}" aria-pressed="${n===k}"`)}</li>${join?'<li class="routeHint">'+compareBtn(k,'Walk between these prints')+'</li>':''}`
  }).join('')
  const jump=btn('contents','All collections',svg('menu',20)+'All collections','aria-haspopup="dialog"')
  return `<section id="set-${i}" class="set" data-set="${i}" aria-labelledby="tag-${i}">
  <div class="spread">
   <div class="setname"><h2 id="tag-${i}" tabindex="-1">${name}</h2>
    ${asWalks?'':`<span>${ids.length} prints</span>${jump}`}
   </div>
   ${asWalks?`<p class="walkIntro">Step inside any of these ${walks.length} photographs and explore the recreated scene in 3D.</p>`:''}
   <ol>${list}</ol>
   <div class="turn">${asWalks?`<a href="#index">${svg('back',22)}All ${order.length} prints</a>`:jump+(i+1<groups.length?btn('turn','Next collection · '+groups[i+1][0],groups[i+1][0]+svg('down',21),`data-to="${i+1}"`):'<span>End of collection</span>')}</div>
   <figure aria-label="Selected photograph"></figure>
  </div>
  </section>`
 }).join('')
 pages.querySelectorAll('.set').forEach((el,i)=>{
  const n=asWalks?walking:selected[i]
  const shouldLoad=restore&&wasCinema?current===n:i===0
  preview(el,n,shouldLoad)
 })
 if(restore&&wasCinema&&groupOf(current)>=0){
  const box=pages.querySelector('#set-'+(asWalks?0:groupOf(current)))
  const groupEl=box.querySelector('figure')
  if(enteringBefore&&focusBefore===current&&winBefore===innerWidth)scrollTo({top:posBefore,behavior:'instant'})
  else box.scrollIntoView({block:'start',behavior:'instant'})
  if(groupEl.getBoundingClientRect().bottom<110||groupEl.getBoundingClientRect().top>innerHeight)box.scrollIntoView({block:'start',behavior:'instant'})
  focus(box.querySelector('.view'))
 }else{
  scrollTo({top:0,behavior:'instant'})
  if(current)focus(pages.querySelector('h2'))
 }
}
function preview(section,n,full=true){
 const p=P[n], fig=section.querySelector('figure'), asWalks=mode==='walks'
 let box=fig.querySelector('.picture')
 if(!box){
  fig.innerHTML='<a class="picture" href=""></a><figcaption></figcaption>'
  box=fig.firstElementChild
 }
 watching.unobserve(box)
 clearTimeout(pending.get(box))
 box.href='#print-'+n
 box.setAttribute('aria-label','Open '+p.title)
 box.classList.toggle('portrait',contained(n))
 const view=printLink(n,'View the print '+svg('arrow',28),'view')
 const compareLink=pairOf(n)?compareBtn(n,p.partner?'3D route':'Compare prints','byPrint'):''
 const location=`<span class="where">${p.place||'Print '+pad(n)}</span>`
 const label=compareLink||location
 const actions=asWalks?printLink(n,'View the print','also')+roomLink(n,'Explore in 3D','view'):(p.walk?roomLink(n):'')+view
 fig.lastElementChild.innerHTML=label+actions
 if(full)paint(box,n)
 else {box.dataset.show=n;watching.observe(box)}
}
function choose(el,openSelected=true){
 const section=el.closest('.set'),i=+section.dataset.set,n=+el.dataset.id
 if(mode==='walks')walking=n
 else selected[i]=n
 if(el.getAttribute('aria-pressed')==='true'){
  if(openSelected){entering=true;location.hash='print-'+n}
  return
 }
 section.querySelector('[aria-pressed=true]').setAttribute('aria-pressed','false')
 el.setAttribute('aria-pressed','true')
 preview(section,n)
 announce(P[n].title+' selected. '+(P[n].walk?'Explore in 3D or view the print.':'View the print for a larger image.'))
 const pic=section.querySelector('.picture')
 const mast=document.querySelector('.mast').getBoundingClientRect().bottom
 if(mobile.matches&&pic.getBoundingClientRect().bottom<mast+Math.min(145,pic.offsetHeight*.7)){
  const y=Math.max(0,scrollY+el.getBoundingClientRect().top-mast-section.querySelector('figure').offsetHeight-6)
  scrollTo({top:y,behavior:reduced.matches?'instant':'smooth'})
 }
}
function goSection(i){
 const viaContents=dialog('contents').open
 dialog('contents').close()
 const el=dialog('set-'+i)
 if(!el)return
 el.scrollIntoView({block:'start',behavior:viaContents||reduced.matches?'instant':'smooth'})
 focus(el.querySelector('h2'))
 const box=el.querySelector('.picture')
 if(+box.dataset.painted!==selected[i]){
  watching.unobserve(box)
  clearTimeout(pending.get(box))
  paint(box,selected[i])
 }
}
const closeButton=btn('close','Close',svg('close',24),'autofocus')
function contents(){
 const el=dialog('contents')
 el.innerHTML=`<header><h2 id="contentsTitle">All collections</h2>${closeButton}</header>
 <p>${order.length} prints</p><ul>${groups.map(([name,ids],i)=>`<li>${btn('turn',name,`<span>${name}</span><small>${ids.length} prints</small>${svg('arrow',22)}`,`data-to="${i}"`)}</li>`).join('')}</ul>
 ${host?btn('rooms','Browse by museum room','Browse by museum room '+svg('arrow',22),'class="visitRoom"'):''}`
 el.showModal()
}

const sequence=()=>fromWalks?walks:order
function play(start){
 clearTimeout(slideTimer)
 const button=pages.querySelector('[data-act=play]')
 if(!button)return
 if(start&&sequence().at(-1)===current)start=false
 button.innerHTML=svg(start?'pause':'play',23)
 button.setAttribute('aria-label',start?'Pause slideshow':'Play slideshow')
 button.title=button.getAttribute('aria-label')
 slideTimer=start?setTimeout(()=>step(1,true),5000):0
}
function step(direction,auto=false){
 const seq=sequence(), i=seq.indexOf(current)
 if(seq[i+direction])change(seq[i+direction],auto)
}
function change(n,auto=false){
 if(!sequence().includes(n)||mode!=='cinema')return
 if(n!==current)history.replaceState(history.state,'','#print-'+n)
 showFrame(n,auto)
}
function openCinema(n){
 const prev=mode
 if(prev!=='cinema'){
  fromWalks=prev==='walks'
  focusBefore=n
  posBefore=scrollY
  winBefore=innerWidth
  clear()
  setMode('cinema')
  scrollTo(0,0)
  pages.innerHTML=`<article class="screen" aria-label="Print viewer">
   <button class="backdrop" data-act="show" aria-label="See the full frame without captions"><span class="layer"></span></button>
   <div class="bottom">
    <div class="titleRow"><div class="caption">
     <div class="line"><span id="legend"></span><span id="extra"></span></div>
     <h1 id="name" tabindex="-1"></h1>
    </div>
    <div class="arrows">${btn('prev','Previous photograph',svg('back',38),'aria-keyshortcuts="ArrowLeft"')}${btn('next','Next photograph',svg('arrow',38),'aria-keyshortcuts="ArrowRight"')}</div></div>
    <div id="credit"></div>
    <div id="context"></div>
    <nav class="track" aria-label="Filmstrip">
     ${sequence().map(k=>btn('thumb',title(k)+available(k),`<span data-thumb="${k}"></span>`+(P[k].walk&&!fromWalks?'<b aria-hidden="true">3D</b>':''),`data-id="${k}" tabindex="-1"`)).join('')}
    </nav>
    <div class="tools">
     <span id="position"></span>
     ${btn('details','Print notes','Print notes'+svg('more',17),'aria-haspopup="dialog"')}
     ${btn('play','Play slideshow',svg('play',23),'title="Play slideshow"')}
     ${btn('show','See the full frame',svg('expand',22),'title="See the full frame" aria-haspopup="dialog"')}
    </div>
    </div>
   </article>`
  fillStrip(pages.querySelector('.track'))
 }
 showFrame(n,false,true)
 if(prev!=='cinema')focus(dialog('name'))
}
function centerThumb(animated){
 const track=pages.querySelector('.track'), chosen=track?.querySelector('[aria-current]')
 if(!chosen||track.children.length<2)return
 const first=track.firstElementChild.getBoundingClientRect()
 const interval=track.children[1].getBoundingClientRect().left-first.left
 const slots=Number(getComputedStyle(track).getPropertyValue('--count'))
 const offset=chosen.getBoundingClientRect().left-first.left-interval*Math.floor((slots-1)/2)
 track.scrollTo({left:Math.max(0,offset),behavior:animated&&!reduced.matches?'smooth':'instant'})
}
function showFrame(n,auto=false,initial=false){
 const p=P[n],seq=sequence(),i=seq.indexOf(n)
 if(i<0)return
 current=n
 if(fromWalks)walking=n
 selected[groupOf(n)]=n
 document.title=p.title+' · Nathan Olsson'
 const screen=pages.querySelector('.screen')
 screen.classList.toggle('tall',contained(n))
 screen.classList.toggle('wide',p.w/p.h>1.64)
 screen.style.setProperty('--ratio',p.w/p.h)
 screen.style.setProperty('--tone',p.tone)
 screen.classList.toggle('hasWalk',!!p.walk)
 screen.classList.toggle('paired',!!pairOf(n))
 screen.style.setProperty('--focus',({52:73,53:67,66:50,2:54,41:38,42:59,67:44,11:48,22:49,39:67,18:56,61:54,30:50}[n]??50)+'%')
 dialog('legend').innerHTML=(p.location||p.year?`<span class="legendPlace">${p.location}</span><span class="legendDate">${p.year}</span> <span class="divider">/</span> `:'')+'Print '+pad(n)
 const film=btn('film','Watch the film',svg('play',18)+'Watch the film','aria-haspopup="dialog"')
 dialog('extra').innerHTML=p.walk?roomLink(n):p.film?film:''
 dialog('name').textContent=p.title
 dialog('credit').innerHTML=p.place||''
 dialog('position').textContent=(i+1)+' of '+seq.length
 const context=dialog('context')
 if(pairOf(n)){
  const to=other(n)
  const link=p.partner?`<span class="connected">Connected in 3D to print ${pad(to)}</span>`:''
  context.innerHTML=link+`<span class="pairCaption">${related[n]||'The curve of the street links two cities.'}</span>`+compareBtn(n,p.partner?'Walk between these prints':'Compare with '+pad(to),'inCinema')
 }else context.textContent=scene[n]||related[n]||''
 context.hidden=!context.textContent
 paint(pages.querySelector('.layer'),n)
 for(const key of ['prev','next']){
  const el=pages.querySelector('[data-act='+key+']')
  const adjacent=seq[i+(key==='next'?1:-1)]
  el.setAttribute('aria-disabled',String(!adjacent))
  el.title=adjacent?P[adjacent].title:key==='next'?'End of collection':'First photograph'
 }
 pages.querySelector('[data-act=play]').setAttribute('aria-disabled',String(i===seq.length-1))
 const old=pages.querySelector('.track [aria-current]')
 if(old){old.tabIndex=-1;old.removeAttribute('aria-current')}
 const thumb=pages.querySelector('.track [data-id="'+n+'"]')
 thumb.tabIndex=0;thumb.setAttribute('aria-current','true')
 if(old&&document.activeElement===old)focus(thumb)
 centerThumb(!initial)
 play(auto)
 activity?.photo(n-1,auto)
 announce(p.title+', '+(i+1)+' of '+seq.length+available(n))
}
function details(){
 play(false)
 const el=dialog('details'),p=P[current],note=p.note||{}
 // These two Index blurbs avoid left/right directions that only apply on the museum wall.
 const text=({53:'At dusk the coast is still visible. In Headlights Under Stars, the same road becomes a line of light.',67:'Passing headlights trace the road that follows the coast in Bixby at Dusk.'})[current]||note.story||related[current]
 el.innerHTML=`<header><span>Print ${pad(current)}</span>${closeButton}</header><h2 id="detailsTitle">${title(current)}</h2>
 <p>${[note.place||p.place,note.date||p.year].filter(Boolean).join(' · ')}</p>
 ${text?'<p>'+text+'</p>':''}${note.capture?'<p>'+note.capture+'</p>':''}
 <a class="hanging" data-wall="${current}" href="../index.html#print=${current}"><span>Visit this print in the museum →</span>${p.room||''}${p.wall!==p.room?' &nbsp;/&nbsp; '+p.wall:''}</a>
 ${p.walk?roomLink(current,'Explore in 3D','view'):''}`
 el.showModal()
}
function fullFrame(){
 play(false)
 const el=dialog('still')
 el.innerHTML=`<div class="full"><button data-act="zoom" aria-label="Zoom in"><span></span></button></div><div class="stillTools">${btn('zoom','Actual size','Actual size')}${closeButton}</div>`
 el.showModal()
 paint(el.querySelector('.full span'),current,true)
}
function zoom(){
 const el=dialog('still'),frame=el.querySelector('.full')
 const on=frame.classList.toggle('zoom')
 if(on)activity?.zoom(current-1)
 frame.querySelector('button').setAttribute('aria-label',on?'Fit':'Zoom in')
 const b=el.querySelector('.stillTools button')
 b.textContent=on?'Fit':'Actual size';b.setAttribute('aria-label',b.textContent)
 frame.scrollLeft=(frame.scrollWidth-frame.clientWidth)/2
 frame.scrollTop=(frame.scrollHeight-frame.clientHeight)/2
}
function film(){
 play(false)
 const el=dialog('film')
 el.innerHTML=`<header><h2 id="filmTitle">${title(current)}</h2>${closeButton}</header>
 <video muted controls playsinline autoplay src="${base+P[current].film}"></video>`
 el.showModal()
 el.onclose=()=>el.replaceChildren()
}
function route(){
 const hash=location.hash
 const id=Number(hash.match(/^#print-(\d+)$/)?.[1])
 const returning=mode==='cinema'
 for(const el of document.querySelectorAll('dialog[open]'))el.close()
 if(P[id]&&order.includes(id)){
  if(!walks.includes(id)&&(mode==='walks'||(mode==='cinema'&&fromWalks)))directory(false)
  openCinema(id)
 }else directory(hash==='#walks',returning)
}
function back(){
 if(mode==='cinema'){
  if(entering)history.back()
  else {history.replaceState(null,'',fromWalks?'#walks':'#index');route()}
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a,dialog')
 if(!el||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
 if(host&&(el===museumLink||el.dataset.wall||el.dataset.walk)){
  e.preventDefault()
  host.resume(+(el.dataset.wall||el.dataset.walk),!!el.dataset.walk)
  return
 }
 if(el.nodeName==='DIALOG'){
  const r=el.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()
  return
 }
 if(el===home&&mode==='cinema'){e.preventDefault();back();return}
 if(el===walksTab&&mode==='walks'||el===home&&mode==='index'){e.preventDefault();scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});return}
 if(el.hash?.startsWith('#print-'))entering=true
 if(el.getAttribute('aria-disabled')==='true')return
 switch(el.dataset.act){
  case 'choose':choose(el);break
  case 'pair':compare(+el.dataset.id);break
  case 'viewPair':viewPair(+el.dataset.id);break
  case 'close':el.closest('dialog').close();break
  case 'turn':goSection(+el.dataset.to);break
  case 'contents':contents();break
  case 'rooms':host.rooms();break
  case 'next':step(1);break
  case 'prev':step(-1);break
  case 'thumb':change(+el.dataset.id);break
  case 'details':details();break
  case 'play':play(!slideTimer);break
  case 'show':fullFrame();break
  case 'zoom':zoom();break
  case 'film':film();break
 }
})
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return
 if(mode==='cinema'){
  const key=e.key.toLowerCase()
  if(key==='arrowleft'||key==='a')step(-1)
  else if(key==='arrowright'||key==='d')step(1)
  else if(key==='home')change(sequence()[0])
  else if(key==='end')change(sequence().at(-1))
  else if(key==='escape')back()
  else return
 }else if(e.key==='Escape'&&mode==='walks'){
  location.hash='index'
 }else if(e.key==='Escape'&&host){
  host.resume()
 }else if(e.target.dataset.act==='choose'&&['ArrowUp','ArrowDown'].includes(e.key)){
  const choices=[...e.target.closest('ol').querySelectorAll('[data-act=choose]')]
  const next=choices[choices.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)]
  if(next){next.focus();choose(next,false)}
 }else return
 e.preventDefault()
})
let finger=null,lastSwipe=0
pages.addEventListener('pointerdown',e=>{
 if(e.target.closest('.backdrop')&&e.pointerType==='touch')finger=e
})
pages.addEventListener('pointercancel',()=>finger=null)
pages.addEventListener('pointerup',e=>{
 if(!finger||finger.pointerId!==e.pointerId)return
 const dx=e.clientX-finger.clientX,dy=e.clientY-finger.clientY
 finger=null
 if(Math.abs(dx)>54&&Math.abs(dx)>Math.abs(dy)*1.3){
  step(dx<0?1:-1);lastSwipe=Date.now()
 }
})
pages.addEventListener('click',e=>{if(Date.now()-lastSwipe<350&&e.target.closest('.backdrop')){e.preventDefault();e.stopPropagation()}},true)
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})
window.addEventListener('hashchange',route)
window.addEventListener('resize',()=>{if(mode==='cinema')centerThumb(false)})
history.scrollRestoration='manual'
const state=()=>mode==='cinema'?{area:6,read:slideTimer?0:current}:{area:5}
const hit=target=>+target.dataset.indexPrint*10+(mode==='cinema'?1:2)
if(host){
 host.state=state
 if(activity)for(const event of ['pointerdown','keydown','wheel'])document.addEventListener(event,activity.wake,{passive:true,capture:true})
}else activity?.museum(state,hit)
route()
