import { rules } from './poster-rules.js';

const { directions, type } = rules;
const han = /[\u3400-\u9fff]/;
export function posterPlan(copy, style, composition, keepType=false) {
  const subject = [copy.title,copy.zh,copy.note,copy.brand].filter(Boolean).join(' ');
  const product = composition==='catalog' || composition==='detail';
  // Swapping the frame in smart proofs must not turn an event into a product.
  const fallback = composition==='cover' || /\d[:：]\d/.test(copy.date) ? 'event' : product ? 'product' : 'title';
  const match = text => directions.find(r=>r.match.some(term=>text.includes(term)));
  const concept = match(String(copy.title||'')) || match(subject) || directions.find(r=>r.focus===fallback);
  const role = copy.title ? 'title' : 'zh';
  const isHan = han.test(copy[role]);
  const original = isHan && !keepType && type.samples[copy[role]];
  const profile = !keepType && isHan && type.profiles[original?.family || type.byStyle[style] || type.byFocus[concept.focus]];
  return {focus:concept.focus, mechanism:concept.name, role, isHan,
    profile:original ? {...profile,...original} : profile || null};
}

export function plannedCard(card, plan) {
  if (!plan?.profile) return card;
  const {role,profile:{face,weight,lines}} = plan;
  return {...card,[role]:{...card[role],face,weight,natural:true,lines}};
}

export function artDirection(fields, style, composition) {
  const {focus}=posterPlan(fields,style,composition);
  return directions.find(r=>r.focus===focus).art;
}
