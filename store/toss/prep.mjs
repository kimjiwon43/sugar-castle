// 토스 미니앱 번들: 웹 버전 파일을 dist 로 복사하고 토스 연결 코드를 붙인다
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
const ROOT = '../..', OUT = 'dist';
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const f of fs.readdirSync(ROOT)) if ((/\.js$/.test(f) && f !== 'sw.js') || ['cottage.jpg','reunion.png','embrace.jpg','homecoming.mp3','dream.jpg','bunny.png','dream.mp3','story.css', 'index.html', 'privacy.html', 'icon-192.png'].includes(f)) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
await build({ define:{ TEST_REWARD: JSON.stringify(process.env.SUGAR_TEST_ADS==="1") }, entryPoints: ['bridge-src.js'], bundle: true, format: 'iife', minify: true, outfile: OUT + '/toss-bridge.js', target: 'es2019' });
fs.copyFileSync('toss-ui.js', OUT + '/toss-ui.js');
let h = fs.readFileSync(OUT + '/index.html', 'utf8');
// 토스 안에서는 서비스 워커와 설치 정보를 쓰지 않는다
const cut = re => { if (!re.test(h)) throw new Error('index.html 에서 못 찾음: ' + re); h = h.replace(re, ''); };
cut(/<script>(?:(?!<\/script>)[\s\S])*serviceWorker[\s\S]*?<\/script>\s*/);
cut(/<link rel="manifest"[^>]*>\s*/);
h = h.replace('</body>', '<script src="toss-ui.js"></script>\n<script src="toss-bridge.js"></script>\n</body>');
fs.writeFileSync(OUT + '/index.html', h);
console.log('prep ok');
