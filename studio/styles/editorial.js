// All coordinates are fractions of the sheet. Type and image share the same layout.
const layouts = [
  { name:'完整图版', image:[.055,.27,.89,.53], detail:false,
    title:[.055,.074,.89,.123], zh:[.056,.207,.89,.055], brand:[.056,.022,.72,.045],
    note:[.056,.827,.64,.105], date:[.735,.861,.21,.065] },
  { name:'特写与图注', image:[0,0,1,.64], detail:true,
    title:[.055,.712,.62,.15], zh:[.06,.887,.60,.077], brand:[.056,.659,.70,.048],
    note:[.713,.718,.24,.14], date:[.714,.90,.24,.06] },
  { name:'目录对页', image:[.432,.043,.54,.91], detail:false,
    title:[.047,.185,.355,.29], zh:[.049,.512,.345,.104], brand:[.049,.058,.35,.075],
    note:[.049,.716,.34,.139], date:[.049,.905,.35,.05] },
  { name:'侧栏特写', image:[0,0,.57,1], detail:true,
    title:[.606,.18,.35,.29], zh:[.608,.515,.34,.09], brand:[.608,.056,.34,.08],
    note:[.608,.727,.34,.14], date:[.608,.91,.34,.05] }
];

export function editorialLayout(draw = 0) {
  return layouts[Math.abs(Math.trunc(draw)) % layouts.length] || layouts[0];
}

export function editorialFrame(layout, width, height, sourceWidth, sourceHeight, focus = 'center') {
  const [x,y,w,h] = layout.image;
  const box = {x:x*width,y:y*height,w:w*width,h:h*height};
  if (!layout.detail) {
    const scale = Math.min(box.w/sourceWidth,box.h/sourceHeight);
    const imageWidth = sourceWidth*scale, imageHeight = sourceHeight*scale;
    return [0,0,sourceWidth,sourceHeight,box.x+(box.w-imageWidth)/2,
      box.y+(box.h-imageHeight)/2,imageWidth,imageHeight];
  }
  const scale = Math.max(box.w/sourceWidth,box.h/sourceHeight)*1.65;
  const sw = box.w/scale, sh = box.h/scale;
  const positions = {left:[.25,.5],right:[.75,.5],top:[.5,.25],bottom:[.5,.75],center:[.5,.5]};
  const [fx,fy] = positions[focus] || positions.center;
  const sx = Math.max(0,Math.min(sourceWidth-sw,sourceWidth*fx-sw/2));
  const sy = Math.max(0,Math.min(sourceHeight-sh,sourceHeight*fy-sh/2));
  return [sx,sy,sw,sh,box.x,box.y,box.w,box.h];
}
