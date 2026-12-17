// node checks/type-proof.mjs brief.json   OR   node checks/type-proof.mjs layout.json new.svg copy.json
import fs from 'node:fs';
import { proof, typesetLines } from '../site/styles/editable-type.js';
const [input, output, source] = process.argv.slice(2);
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
try {
  if (!input) throw Error('请提供画幅与逐条原文 JSON。');
  if (!output) {
    console.log(JSON.stringify(typesetLines(read(input)).doc, null, 2));
  } else {
    if (!output.endsWith('.svg') || !source) throw Error('请提供图层 JSON、新 SVG 路径与原文 JSON 数组。');
    fs.writeFileSync(output, proof(read(input), read(source)), { flag: 'wx' });
    console.log('原文与文字框校验通过。字宽为估算，请在目标字体和投放尺寸复核。');
  }
} catch (error) {
  console.log(JSON.stringify({ error: error.message }));
  process.exitCode = 1;
}
