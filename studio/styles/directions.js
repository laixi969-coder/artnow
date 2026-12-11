// Text positions are fractions of the page; image placement lives in direction-art.js.
export const samplePlates = new Set([
  'surreal','brutal','handmade','editorial','collage','type','tactile','retro',
  'oriental','fashion','lifestyle','cinema','clay',
]);

export const compositionOptions = [
  ['native','风格原版'], ['catalog','器物图录'], ['cover','活动封面'], ['detail','单品特写'],
];

export function directionCards(slot, caption) {
  function direction(name, paper, ink, accent, title, zh, placement = {}) {
    return {name, paper, ink, accent, title, zh,
      brand:caption(.055,.035,.88,.045),
      note:caption(.055,.92,.56,.055), date:caption(.64,.92,.305,.055,'right'), ...placement};
  }
  return {
    oriental:direction('当代东方图录','#F5F0E3','#304D41','#8B562C',
      slot(.055,.11,.30,.30,.082,'sourceserif',540),
      slot(.82,.16,.11,.55,.091,'hanserif',520,'center'),{
        note:caption(.055,.62,.23,.23), date:caption(.52,.93,.30,.04,'right')}),
    industrial:direction('工业技术图鉴','#E7E9E4','#18292E','#A54628',
      slot(.05,.077,.72,.12,.103,'archivocond',800),
      slot(.70,.085,.25,.10,.046,'hans',650,'right')),
    digital:direction('复古数码','#202922','#DCE8AE','#FFB247',
      slot(.13,.095,.79,.17,.103,'dmmono',750),
      slot(.13,.77,.78,.095,.065,'hans',720), {brand:caption(.13,.035,.79,.04)}),
    pop:direction('波普商业招贴','#137CB8','#FFEDAF','#FFCE28',
      slot(.045,.085,.91,.245,.174,'archivocond',900),
      slot(.055,.355,.79,.105,.082,'hans',900)),
    fashion:direction('时尚刊物封面','#360E1C','#FFF1DE','#E3B48A',
      slot(.042,.062,.925,.25,.171,'sourceserif',500),
      slot(.053,.73,.71,.105,.071,'hanserif',520)),
    lifestyle:direction('自然生活方式','#F7EBD9','#3A493A','#906349',
      slot(.065,.64,.87,.162,.105,'sourceserif',520),
      slot(.068,.81,.77,.068,.042,'hanserif',540)),
    cinema:direction('电影叙事摄影','#101F26','#FAF1D7','#BBD7D3',
      slot(.065,.645,.87,.172,.102,'sourceserif',550),
      slot(.067,.826,.83,.066,.044,'hanserif',550)),
    geometry:direction('现代几何构成','#F2E9CE','#152B47','#DA4B2F',
      slot(.055,.063,.89,.225,.14,'archivoexp',900),
      slot(.054,.305,.65,.073,.057,'hans',800)),
    atlas:direction('数据地图与科学可视化','#E4EEE7','#123D45','#B64229',
      slot(.055,.077,.9,.155,.107,'hans',750),
      slot(.058,.242,.84,.065,.049,'hans',600)),
    optical:direction('欧普艺术与视觉律动','#FBF7EA','#191928','#6749BD',
      slot(.055,.648,.89,.148,.104,'archivoexp',900),
      slot(.059,.840,.84,.065,.044,'hans',700)),
    deco:direction('装饰艺术 Art Deco','#103E3D','#FFE0A1','#CF9B56',
      slot(.11,.635,.78,.152,.105,'sourceserif',560,'center'),
      slot(.15,.801,.7,.054,.044,'hanserif',570,'center'), {
        brand:caption(.15,.065,.7,.055,'center'), note:caption(.13,.91,.46,.04),
        date:caption(.59,.91,.28,.04,'right')}),
    clay:direction('黏土与微缩定格','#FAE1C9','#563023','#A14331',
      slot(.06,.065,.88,.165,.111,'hans',820),
      slot(.062,.239,.82,.069,.05,'hans',650)),
  };
}

export const compositionFrames = {
  catalog:[.38,.105,.565,.73],
  cover:[.045,.315,.91,.455],
  detail:[0,0,1,.60],
};

export function compositionCard(card, kind, slot, caption) {
  if (!compositionFrames[kind]) return card;
  const positions = {
    catalog:[[.048,.16,.30,.26],[.05,.435,.29,.093],[.05,.62,.29,.20]],
    cover:[[.045,.09,.91,.205],[.05,.792,.88,.07],[.05,.91,.59,.06]],
    detail:[[.05,.674,.65,.177],[.053,.852,.63,.072],[.745,.697,.21,.135]],
  }[kind];
  const [title,zh,note] = positions;
  return {...card,title:{...card.title,x:title[0],y:title[1],w:title[2],h:title[3],align:'left'},
    zh:{...card.zh,x:zh[0],y:zh[1],w:zh[2],h:zh[3],align:'left',color:'ink'},
    brand:caption(.05,kind==='detail'?.62:.035,.85,.04),
    note:caption(...note),date:caption(.67,.926,.28,.04,'right')};
}
