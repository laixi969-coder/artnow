import {clamp} from './geometry.js';

const DARK='#11110f', LIGHT='#fffef1';
const rgb=hex=>/^#[a-f\d]{6}$/i.test(hex||'')?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)):null;
const linear=n=>{const v=n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
const luminance=c=>.2126*linear(c[0])+.7152*linear(c[1])+.0722*linear(c[2]);
const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
const hex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const darkL=luminance(rgb(DARK)),lightL=luminance(rgb(LIGHT));

export function inkOnPaper(paper) {
  const c=rgb(paper);
  if(!c) return DARK;
  const l=luminance(c);
  return ratio(darkL,l)>=ratio(lightL,l)?DARK:LIGHT;
}

export function photoReader(background,W,H) {
  const sm=background?.samples;
  if(!sm||!Number.isInteger(sm.width)||!Number.isInteger(sm.height)||sm.width<1||sm.height<1||
      !sm.data||sm.data.length<sm.width*sm.height*4) return null;
  const sourceW=background.width>0?background.width:sm.width,sourceH=background.height>0?background.height:sm.height;
  // The photo layer uses xMidYMid slice. Sample the same portion of the source that appears beneath the text.
  const scale=Math.max(W/sourceW,H/sourceH),visibleW=W/(sourceW*scale),visibleH=H/(sourceH*scale);
  function pixel(x,y) {
    const ix=clamp(Math.floor(((1-visibleW)/2+x/W*visibleW)*sm.width),0,sm.width-1);
    const iy=clamp(Math.floor(((1-visibleH)/2+y/H*visibleH)*sm.height),0,sm.height-1);
    const i=4*(iy*sm.width+ix),a=sm.data[i+3]/255;
    return [0,1,2].map(c=>sm.data[i+c]*a+255*(1-a));
  }
  const bins=new Map();
  for(let y=0;y<12;y++) for(let x=0;x<12;x++) {
    const c=pixel((x+.5)*W/12,(y+.5)*H/12);
    const chroma=(Math.max(...c)-Math.min(...c))/255;
    if(chroma<.28) continue;
    const key=c.map(v=>Math.floor(v/48)).join('-');
    const entry=bins.get(key)||{count:0,score:0,total:[0,0,0]};
    entry.count++; entry.score+=chroma; c.forEach((v,i)=>entry.total[i]+=v);
    bins.set(key,entry);
  }
  const top=[...bins.values()].sort((a,b)=>b.score-a.score)[0];
  const accent=top?hex(top.total.map(v=>v/top.count)):null;
  function read(area) {
    const values=[];
    let texture=0,pairs=0;
    for(let y=0;y<3;y++) for(let x=0;x<9;x++) {
      const lum=luminance(pixel(area.x+area.w*(x+.5)/9,area.y+area.h*(y+.5)/3));
      if(x>0) {texture+=Math.abs(lum-values.at(-1));pairs++;}
      if(y>0) {texture+=Math.abs(lum-values[values.length-9]);pairs++;}
      values.push(lum);
    }
    const score=l=>values.filter(v=>ratio(v,l)>=3).length/values.length;
    const dark=score(darkL),light=score(lightL),avg=values.reduce((a,b)=>a+b,0)/values.length;
    const bestDark=dark>light||(dark===light&&ratio(darkL,avg)>=ratio(lightL,avg));
    return {ink:bestDark?DARK:LIGHT,pass:Math.max(dark,light),texture:texture/Math.max(1,pairs),
      accentPass:accent?score(luminance(rgb(accent))):0,
      contrastPass:value=>{const c=rgb(value);return c?score(luminance(c)):null;}};
  }
  return {read,accent};
}
