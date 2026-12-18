// Compile only the local decision tables, never the skill prose or the image archive.
const fs = require('node:fs')
const path = require('node:path')
function posterRules() {
  const read = (skill,file='runtime.json') => fs.readFileSync(
    path.join(__dirname,'../.agents/skills/hiccai-'+skill,file),'utf8')
  const load = skill => JSON.parse(read(skill))
  const {directions} = load('poster')
  const taste = load('visual-taste'), type = load('ziti'), layout = load('layout'), review = load('poster-taste')
  const genes = read('poster','references/style-genes.md').split('\n')
  const styles = JSON.parse(read('ziti','references/styles.json')).styles
  for (const route of directions) {
    const row = genes.find(line => line.startsWith('| '+route.gene+' '))
    if (!row || !taste.axes[route.focus] || !taste.gapByFocus[route.focus] || !Array.isArray(route.match) ||
        !route.frames?.length || !route.frames.every(frame=>['head','split','foot','orbit'].includes(frame)))
      throw Error('海报创意和构图规则未配对 '+route.focus)
    route.name = row.split('|')[1].trim().slice(2)
  }
  for (const profile of Object.values(type.profiles)) {
    const source = styles.find(s=>s.id===profile.style)
    if (!source?.cases.length) throw Error('字形案例未找到 '+profile.style)
    profile.example = source.cases[0]
    profile.reference = source.name
  }
  // Keep only the verified spelling and line breaks. The raster glyphs are
  // not fonts and must never silently replace editable text in a project.
  type.samples = {}
  for (const entry of JSON.parse(read('ziti','manifest.json')).cases.filter(c=>c.lettering_reference)) {
    const key = entry.lettering_text.replace(/\n/g,'')
    const family = type.styleFamilies[entry.style]
    const ref = styles.find(s=>s.id===entry.style)
    if (!type.profiles[family] || !ref?.cases.includes(entry.id) || Object.hasOwn(type.samples,key))
      throw Error('字样与风格索引不匹配 '+entry.id)
    type.samples[key] = {family,style:entry.style,example:entry.id,reference:ref.name,lines:entry.lettering_text}
  }
  delete type.styleFamilies
  for (const id of [...Object.values(type.byFocus),...Object.values(type.byStyle)])
    if (!type.profiles[id]) throw Error('字形规则未找到 '+id)
  for (const group of [layout,review,taste.gapByFocus])
    if (!Object.values(group).every(n=>Number.isFinite(n)&&n>0)) throw Error('排版参数必须为正数')
  return 'export const rules = '+JSON.stringify({directions,taste,type,layout,review})+';\n'
}
if (require.main===module) process.stdout.write(posterRules())
module.exports = posterRules
