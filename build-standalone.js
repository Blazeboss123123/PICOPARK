// Builds a single self-contained HTML file (local play only) from public/.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'public/index.html'), 'utf8');
const game = fs.readFileSync(path.join(__dirname, 'public/game.js'), 'utf8');
const art = fs.readFileSync(path.join(__dirname, 'public/art.js'), 'utf8');
// inline every local script so the page works as a single file
const out = html.replace('<script src="game.js"></script>', () => '<script>window.HP_STANDALONE=true;\n' + game + '\n</script>').replace('<script src="art.js"></script>', () => '<script>\n' + art + '\n</script>')
  .replace(/<script src="([^"]+\.js)"><\/script>/g, (m, f) => '<script>\n' + fs.readFileSync(path.join(__dirname, 'public', f), 'utf8') + '\n</script>');
// fonts become data URLs
const inlined = out.replace(/url\('(assets\/fonts\/[^']+\.woff)'\)/g, (m, f) => "url('data:font/woff;base64," + fs.readFileSync(path.join(__dirname, 'public', f)).toString('base64') + "')");
const inlined2 = inlined.replace(/'(assets\/ui\/[^']+\.(jpg|png))'/g, (m, f, x) => "'data:image/" + (x === 'png' ? 'png' : 'jpeg') + ";base64," + fs.readFileSync(path.join(__dirname, 'public', f)).toString('base64') + "'");
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/huddle-peak.html'), inlined2);
console.log('wrote dist/huddle-peak.html', inlined2.length, 'bytes');
