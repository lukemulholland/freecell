// Run after changing any game file: node tools/stamp.js
// Gives sw.js a new version so phones that already have the game pick up the change.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), h = require('crypto').createHash('sha256');
const sw = path.join(root, 'sw.js'), src = fs.readFileSync(sw, 'utf8');
for (const f of [...src.match(/FILES = \[(.*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1])) if (f !== './') h.update(f).update(fs.readFileSync(path.join(root, f)));
const v = 'freecell-' + h.digest('hex').slice(0, 10);
fs.writeFileSync(sw, src.replace(/VERSION = '[^']*'/, `VERSION = '${v}'`)); console.log(v);
