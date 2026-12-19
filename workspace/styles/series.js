import {formats} from './choices.js';
import {renderStyle} from './render.js';

export function mountSeries(root,read,download){
  const el=id=>root.getElementById(id),sheet=el('size-sheet'),list=el('size-list'),save=el('save-series');
  let session=0;
  sheet.onclose=()=>{session++;list.replaceChildren();save.onclick=null};
  el('sizes-close').onclick=()=>sheet.close();
  const projectFile=project=>download(new Blob([JSON.stringify(project)],{type:'application/json'}),project.title+'.pianke.json');
  el('formats').onclick=async()=>{
    const run=++session,projects=[];
    save.disabled=true;
    sheet.showModal();
    list.textContent='正在按画幅重新排版…';
    let source;
    try{source=await read()}catch(error){list.textContent=error.message;return}
    list.replaceChildren();
    for(const format of formats){
      if(session!==run)return;
      const row=document.createElement('article'),label=document.createElement('strong');
      label.textContent=format.ratio+' · '+format.width+' × '+format.height;
      row.append(label);
      list.append(row);
      try{
        const result=await renderStyle({...source,brief:{...source.brief,...format},placements:null});
        if(session!==run)return;
        const {preview,project,quality}=result;
        project.title=project.title.slice(0,30)+' '+format.width+'×'+format.height;
        projects.push(project);
        row.append(preview);
        const note=document.createElement('small');
        note.textContent=quality.error||quality.warning||'请复核画面';
        row.append(note);
        const add=(text,fn)=>{
          const button=document.createElement('button');
          button.textContent=text;
          button.onclick=fn;
          row.append(button);
        };
        add('免费 PNG',()=>preview.toBlob(blob=>{if(blob)download(blob,project.title+'.png')}));
        add('独立工程',()=>projectFile(project));
      }catch(error){row.append(document.createTextNode(error.message))}
    }
    save.disabled=projects.length<2;
    save.onclick=()=>projectFile({...projects[0],title:'系列 · '+projects[0].title.slice(0,30),
      seriesIndex:0,series:projects.map(p=>p.page)});
  };
}
