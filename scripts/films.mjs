// The livingPrints template is the only authored film list. Studio and the
// static generator use the same parser, including for older editions.
export const filmListPath='gallery/films.js'
export const template=/<template id="livingPrints">([\s\S]*?)<\/template>/
export function readFilms(index){
  const match=index.match(template)
  if(!match)return
  const films={}
  const remainder=match[1].replace(/<video data-print="([1-9]\d*)" src="(gallery\/motion\/\d+-[a-z0-9-]+\.mp4)"(?: data-auto="([01])" data-viewer="([01])" data-delay="(\d+)")?><\/video>/g,
    (_,n,src,auto,viewer,delay)=>{
      if(films[n]||!src.startsWith('gallery/motion/'+n.padStart(2,'0')+'-'))throw Error('Check film for print '+n)
      films[n]={src,auto:auto!=='0',viewer:viewer!=='0',delay:Number(delay??1400)}
      return ''
    })
  if(remainder.trim())throw Error('Unrecognized film markup. Check the livingPrints template.')
  return films
}

export function filmListScript(index){
  const films=readFilms(index)
  if(!films)throw Error('Missing livingPrints template.')
  const paths=Object.fromEntries(Object.entries(films).map(([n,f])=>[n,f.src]))
  return '// Generated from #livingPrints in index.html.\nwindow.printFilms = '+JSON.stringify(paths,null,2)+';\n'
}
