// Describe actual geometry, including changes after a local redraw.
export function describeProof(page) {
  const {design, width, height}=page;
  const group=design.groups.find(g=>!g.hidden && g.roles?.includes('title'))
    || design.groups.find(g=>!g.hidden && g.items?.some(item=>item.kind==='text'));
  if (!group) return design.signature?.artFrame?.name || '保留图版';
  const {x,y,w,h}=group.bounds;
  const vertical=(y+h/2)/height, horizontal=(x+w/2)/width;
  const row=vertical<.35?'上':vertical>.65?'下':'中';
  const col=horizontal<.38?'左':horizontal>.62?'右':'居中';
  if(h>1.5*w) return '竖题靠'+(horizontal<.5?'左':'右');
  return (w/width>.74?'宽标题':'标题')+' · '+(col==='居中'?row+'部':col+row);
}

export const formats = [
  {id:'portrait',ratio:'3:4',width:1080,height:1440},
  {id:'square',ratio:'1:1',width:1080,height:1080},
  {id:'wall',ratio:'9:16',width:1080,height:1920},
  {id:'print',ratio:'4:5',width:1080,height:1350},
];
