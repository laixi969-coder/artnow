import { rules } from './poster-rules.js';

const { directions, type } = rules;
const han = /[\u3400-\u9fff]/;
// Preserve explicit breaks first. Repeated parallel clauses also work for unseen titles.
export function titleLines(title) {
  if (!title) return;
  if (title.includes('\n')) return title;
  const sample=type.samples[title]?.lines;
  if (sample?.includes('\n')) return sample;
  if (!/^[\u3400-\u9fff]+$/.test(title)) return;
  for (const word of type.parallelJoiners) {
    const count=title.split(word).length-1, length=title.length/count;
    if (count<2 || !Number.isInteger(length) || length<3 || length>6) continue;
    const lines=Array.from({length:count},(_,i)=>title.slice(i*length,(i+1)*length));
    const join=lines[0].indexOf(word);
    if (join>0 && join<length-1 && lines.every(l=>l.indexOf(word)===join)) return lines.join('\n');
  }
}

export function posterPlan(copy, style, composition, keepType=false) {
  const subject = [copy.title,copy.zh,copy.note,copy.brand].filter(Boolean).join(' ');
  // Swapping the frame in smart proofs must not turn an event into a product.
  const fallback = /\d[:：]\d/.test(copy.date) ? 'event' : 'title';
  const match = text => directions.find(r=>r.match.some(term=>text.includes(term)));
  const concept = match(String(copy.title||'')) || match(subject) || directions.find(r=>r.focus===fallback);
  const role = copy.title ? 'title' : 'zh';
  const isHan = han.test(copy[role]);
  const original = isHan && !keepType && type.samples[copy[role]];
  const profile = !keepType && isHan && type.profiles[original?.family || type.byStyle[style] || type.byFocus[concept.focus]];
  return {focus:concept.focus, mechanism:concept.name, role, isHan, lines:titleLines(copy[role]),
    profile:original ? {...profile,...original} : profile || null};
}

export function plannedCard(card, plan) {
  if (!plan?.profile) return plan?.lines ? {...card,[plan.role]:{...card[plan.role],lines:plan.lines}} : card;
  const {role,lines,profile:{face,weight}} = plan;
  return {...card,[role]:{...card[role],face,weight,natural:true,lines}};
}

export function artDirection(fields, style, composition) {
  const {focus}=posterPlan(fields,style,composition);
  return directions.find(r=>r.focus===focus).art;
}
