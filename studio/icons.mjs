const paths={
 music:'M9 17.5V6l11-3v12M9 9l11-3M9 17.5a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0M20 15a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0',
 play:'M6 3 21 12 6 21Z',
 mute:'M4 9h4l5-5v16l-5-5H4zM17 10l5 5m0-5-5 5',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
 lab:'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 14q3-2 5 0t5 0',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 paper:'M3 6h13v15H3zM7 3h13v14',
 brush:'M9 14 19 3q3-2 2 1l-9 13M9 14c-5-1-3 6-7 7q9 1 10-4z',
 drop:'M12 2Q5 11 5 14a7 7 0 0 0 14 0Q19 11 12 2ZM9 14q0 2 2 3',
 pipette:'M14 7l4-4a2 2 0 1 1 3 3l-4 4m-5-5 7 7M13 7 4 16l-1 5 5-1 9-9',
 wind:'M3 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-2-5m-13 9h9a3 3 0 1 1-3 3',
 pause:'M8 5v14M16 5v14',
 clear:'M3 6h18M9 3h6M6 6l1 15h10l1-15M10 10v7m4-7v7',
 close:'M5 5l14 14M19 5 5 19',
 link:'M10 7l2-2a5 5 0 0 1 7 7l-3 3M8 9l-3 3a5 5 0 0 0 7 7l2-2M8 16l8-8'
}
export function icon(el,name){
 if(el.firstElementChild?.localName==='svg'){
  if(el.dataset.icon===name)return
  el.firstElementChild.remove()
 }
 el.dataset.icon=name
 el.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>')
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon))
