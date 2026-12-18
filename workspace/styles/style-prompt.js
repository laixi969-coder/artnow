import {artDirection} from './poster-plan.js';
import {layoutCard} from './cards.js';

// Only describe the artwork. ArtNow adds the editable type after generation.
const treatments = {
  surreal:'让主体与一片深色镜面以一道细亮的接触线相接。主体受光清晰，倒影暗一档，仅一处被涟漪横向错开，向远处渐隐。薄雾里只留一线冷光。',
  brutal:'沿原图最有力的轮廓硬切出高反差影像，让它从一侧切入一整块亮色。用一条粗黑硬影托住受力边，只在暗面留下粗粝复印颗粒。',
  handmade:'在暖白棉纸上用软铅笔写生。转折处压深，受光边断线露纸，保留两三道轻浅的试笔。沿原图色彩铺薄水彩，以一笔偏出轮廓的干刷收尾。',
  editorial:'按独立摄影刊物的整页图版取景，沿主体的一条自然轴线安排偏心构图。大窗侧光从亮面缓缓过渡到浅灰阴影，只在焦点处看清细小纹理，背景保留细腻的色阶。',
  collage:'前层沿主体外缘手剪，后层只放大原图的一小块纹理，裁到近乎抽象。一条手绘色带从剪影后穿出，再压住一处次要边缘。撕口露白，纸层投下同向短影。',
  type:'借用活字的粗细和负形关系，把主体压成醒目的实色剪影，保住最独特的凹口和转折。一块宽矩形与一道错位细线沿剪影切线排列，形状保持抽象，不拼成字形。',
  tactile:'把主体最有辨识度的纹理转译成厚纸浮雕。斜掠光照亮凸起的纤维，凹处积下柔暗短影。沿一段边缘散开少量纸屑，其余纸面平静细密。',
  retro:'制作一张旧刊彩色图版。用一块偏心、深蓝绿的浓墨色面衬出主体，主体一侧越过墨色边缘露在纸上。缩小图版以露出宽阔纸面，主体和墨色都不能跨入排版区，不添加道具。保留原物的暖冷色差，暗部网点密、亮部露纸白，仅在背光边缘轻微错版。纸张有细纤维，避免泛黄污渍。',
  oriental:'以工笔图录的游丝线勾形，转折处略加笔压。矿物色分层薄染，受光处透出纸色。取原图的一条走势，用一笔由浓入淡的墨色引向空处，不添印章。',
  industrial:'借用工业设计图鉴的平行投影视感，沿可见结构刻出清晰边线。用窄亮边和宽灰面区分材质，只在一个转折处加一组等距细刻线，不虚构内部零件或尺寸。',
  digital:'模拟早期彩色显示器。以少量阶梯色塑形，轮廓保留清晰的像素台阶，中间调靠双色交错抖动过渡。微弱扫描线藏在暗部，最亮的像素集中在焦点。',
  pop:'把原图分成高饱和丝网套色，保留主体最醒目的局部色。用粗细变化的深色轮廓和一簇从主体背后展开的放射色块制造冲击，波点只落在阴影里。',
  fashion:'用时装刊物的近景和略偏轴的视角取景，裁去次要环境。窄束侧光沿主体边缘滑过，保留自然纹理，浓郁的哑光背景衬出一处柔亮高光，暗处仍有层次。',
  lifestyle:'捕捉晨光刚移过主体的瞬间。侧面透入的暖光在原有表面形成一片有软边的光斑，阴影微凉。保留真实的使用痕迹，远景轻柔虚化，不添摆拍道具。',
  cinema:'拍成一帧有叙事感的电影剧照。借原景边缘形成轻虚的前景，焦点落在中景，远处逐层降反差。一道低角度逆光勾出暖边，冷色暗部保留细节和细微胶片颗粒，不加黑边。',
  geometry:'从原图找出主弧线和支撑轴，用三到五块大小悬殊的平涂几何形重新拼合主体。让圆弧与斜切面在关键轮廓处相切，以一小块跳色平衡大色面，边缘利落。',
  atlas:'把可见形态画成科学图谱。细等高线随表面起伏收紧或展开，点描密度交代转折，焦点处保留一小片原色细节。背景如干净的制图纸，不添加虚构数据和标注。',
  optical:'从主体轮廓向外扩散黑白曲线，线距渐变，只在一处转折错开半个周期形成纵深。主体内部用安静色面保住辨识特征，曲线向留白处逐渐收尽。',
  deco:'提取主体的轴线，在其后展开对称的阶梯扇面。深色漆面吸光，细金属嵌线仅在转角闪亮。重复主体的一处弧度，控制装饰密度，不画外围边框。',
  clay:'将原图搭成手捏黏土定格片场。主体保留原有比例和特征色，转角圆润，近看有细小指腹压痕。柔和顶侧光在接缝和落地处形成短影，浅景深只虚化远处布景。',
};

function format(width, height) {
  let a = width, b = height;
  while (b) [a,b] = [b,a%b];
  const shape = width === height ? '方形' : width > height ? '横幅' : '竖幅';
  return shape + ' ' + width/a + ':' + height/a;
}

// Extend the quiet area to the page edge so the model doesn't draw a blank box.
function band({x,y,w,h}) {
  const percent = n => Math.round(100*n)+'%';
  if (x+w <= .5) return {area:'左侧'+percent(x+w)+'宽度', focus:'右侧'};
  if (x >= .5) return {area:'右侧'+percent(1-x)+'宽度', focus:'左侧'};
  // Give a tall masthead breathing room and a simple midline the model can follow.
  if (y+h >= .42 && y+h <= .5) {
    return {area:'上半幅（从顶边到水平中线）', masthead:true};
  }
  if (y+h/2 < .5) return {area:'顶部'+percent(y+h)+'高度', focus:'下方'};
  return {area:'底部'+percent(1-y)+'高度', focus:'上方'};
}

function titleBand({title,zh}, copy) {
  if (!copy.zh) return band(title);
  if (!copy.title) return band(zh);
  // Combine adjacent lines. Separate columns and distant subtitles leave room between them.
  const x = Math.min(title.x,zh.x), y = Math.min(title.y,zh.y);
  const w = Math.max(title.x+title.w,zh.x+zh.w)-x;
  const h = Math.max(title.y+title.h,zh.y+zh.h)-y;
  const verticalGap = h - title.h - zh.h;
  const oppositeRails = w - title.w - zh.w > .2 && Math.max(title.h,zh.h) > .4;
  if (verticalGap < .2 && !oppositeRails) return band({x,y,w,h});
  return {area:band(title).area+'及'+band(zh).area, focus:'中间'};
}

function placement(card, copy) {
  const {area,focus,masthead} = titleBand(card,copy);
  if (masthead) {
    return '构图如上部空白的大幅海报。'+area+'全部留给后期排版，仅保留均匀底色与细微质感。主体连同装饰作为紧凑的一组放在画面底部，整组高度约占全图四成，最高点低于画面中线，与中线留出空隙。';
  }
  return '画面'+area+'整片留给后期排版，只延续背景的色调和细微质感。主体、强反差边缘与装饰集中在剩余的'+focus+'空间，关键轮廓不进入留白，不画占位框。';
}

function backdrop(ink) {
  const [r,g,b] = ink.slice(1).match(/../g).map(v=>parseInt(v,16));
  return .21*r+.72*g+.07*b > 140 ? '偏暗' : '偏亮';
}

export function stylePrompt(id, {colors={}, summary='', width, height, layoutStyle, draw=0, composition='native', fields={}, layoutMethods=[]}) {
  const same = id === 'original';
  const style = same ? layoutStyle : id;
  const copy = {title:fields.title?.trim(), zh:fields.zh?.trim()};
  const card = style && {...layoutCard(style, style===layoutStyle ? draw : 0, copy, composition), ...colors};
  const clue = summary.replace(/\s+/g,' ').trim().slice(0,140);
  return [
    '以参考图创作一张'+format(width,height)+' 的无字底图。保留主体数量、相对位置和独特轮廓，改变画幅时延展环境，不拉伸主体。',
    clue && '仅供辨认的画面线索「'+clue+'」，以原图可见内容为准。',
    '人物保留五官、年龄感、姿态与视线，物品保留比例、结构和特征色，场景保留地平线与前后关系。把最清晰的边缘和最强明暗对比留给焦点，简化周围杂物。',
    same ? '沿用原图风格，匹配媒介、笔触、色调和主光方向。只微调取景与光影层次，让亮部有过渡、暗部有细节。' :
      card.name+'。'+treatments[id],
    artDirection(fields,style,composition),
    card ? placement(card,copy) : '顺着原图的视线或形态走向，在主体外侧留出一片连续、低细节的背景供后期排版。',
    style===layoutStyle && layoutMethods.some(m=>m==='局部遮挡'||m==='缩小图片') &&
      '将边缘的高频纹理移出标题区，保留完整主体，后期再决定是否加底色。',
    style===layoutStyle && layoutMethods.includes('产品文字整合') &&
      '沿产品外缘留出连续的同色空间，保持包装正面和产品边界清晰。',
    style===layoutStyle && layoutMethods.includes('色彩') &&
      '收敛排字区域的明暗变化，保留主体本色，让标题区只有一种明度倾向。',
    card && (same ? '' : '环境底色参考 '+card.paper+'，用 '+card.accent+' 少量点睛，避免全图统一染色。')+
      '排版区保持'+backdrop(card.ink)+'，方便后期叠加 '+card.ink+' 色文字。',
    '画面铺满四边，不生成任何文字、数字、标志、水印或展示样机。',
  ].filter(Boolean).join('\n');
}
