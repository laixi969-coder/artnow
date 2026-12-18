// Describe the uncropped picture once per job. A silhouette is made of many
// Vision bands, so count occupied space, never use the zone count as headcount.
export function photoIntent({ratio,box}, zones, copy, pixels, size) {
  const [x,y,w,h]=box, span=w*ratio/h;
  const people=zones.length>0;
  const text=[copy.title,copy.zh,copy.note,copy.brand].join(' ');
  const top=[0,0,0],bottom=[0,0,0];
  let colorful=0, outside=0, edges=0, energy=0;
  const quadrants=[0,0,0,0];
  for (let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const k=(j*size+i)*4, r=pixels[k],g=pixels[k+1],b=pixels[k+2];
    for(let c=0;c<3;c++) {
      if (j<3) top[c]+=pixels[k+c];
      if (j>=size-3) bottom[c]+=pixels[k+c];
    }
    const u=((i+.5)/size-x)/w-.5, v=((j+.5)/size-y)/h-.5;
    if (Math.max(r,g,b)-Math.min(r,g,b)>60) {
      colorful++;
      const radius=Math.hypot(u,v);
      if (radius>.5) outside++;
      else if (radius>.23) quadrants[Number(u>0)+2*Number(v>0)]++;
    }
    if (i && j) {
      const dx=Math.abs(g-pixels[k-3]),dy=Math.abs(g-pixels[k+1-4*size]);
      energy+=dx+dy;
      if (Math.max(dx,dy)>3*Math.min(dx,dy)) edges+=dx+dy;
    }
  }
  const hex=values=>'#'+values.map(v=>Math.round(v/(3*size)).toString(16).padStart(2,'0')).join('');
  const centered=Math.abs(x+w/2-.5)<.13 && Math.abs(y+h/2-.5)<.16;
  // Each direction needs both a reason in the brief and compatible geometry.
  // With insufficient evidence leave the standard set of proofs intact.
  if (people && ratio<.9 && h>.64 && /^[\u3400-\u9fff]{2,5}$/.test(copy.title) &&
      /人物|肖像|人像|杂志|时尚|专访|\b(portraits?|fashion|interview)\b/i.test(text))
    return {kind:'spine',reason:'人物纵向占幅大，短标题沿人物侧边竖排'};
  if (!people && ratio>1.1 && w<.88 && h>.62 &&
      /自然|观察|野生|生态|动物|野外|博物|\b(wild|wildlife|nature)\b/i.test(text))
    return {kind:'folio',reason:'主体集中在画内，留出边缘作自然观察图版'};
  if (span>1.6 && w>.72 && y>.1 && y+h<.92 &&
      /赛事|比赛|决赛|公开赛|运动|竞技|冲刺|游泳|田径|骑行|竞速|马拉松|\b(race|swim|sport|league|run)\b/i.test(text))
    return {kind:'velocity',reason:'横向动作两侧伸展，斜切边缘避开动作区'};
  if (span>1.55 && w>.76 && y>.15 &&
      /电影|影像|影院|放映|剧场|聚会|合影|毕业|露天|\b(film|cinema|reunion|festival)\b/i.test(text))
    return {kind:'panorama',reason:'横幅上方有留白，沿天际展开标题',sky:hex(top)};
  if (!people && centered && span>.83 && span<1.24 && colorful>size*size*.09 && outside<colorful*.035 &&
      quadrants.every(n=>n>colorful*.024) &&
      /轻食|餐|菜|厨房|美食|沙拉|料理|烘焙|果蔬|甜品|咖啡|花艺|\b(food|bowl|brunch|salad|cafe)\b/i.test(text))
    return {kind:'platter',reason:'色彩集中在中央，沿圆形轮廓组织图文'};
  const edgeDrift=Math.max(...top.map((v,c)=>Math.abs(v-bottom[c])))/(size*3);
  if (!people && centered && w<.88 && edgeDrift<55 && colorful>size*size*.72 &&
      /产品|新品|系列|鞋|单品|限量|上新|\b(product|collection|edition)\b/i.test(text))
    return {kind:'field',reason:'主体四周色调连续，延展背景色突出轮廓',sky:hex(top),floor:hex(bottom)};
  if (!people && w>.76 && energy && edges/energy>.3 &&
      /建筑|城市|空间|立面|设计展|结构|\b(architecture|urban|structure)\b/i.test(text))
    return {kind:'grid',reason:'画面横竖边缘明显，沿图窗网格排展讯'};
}
