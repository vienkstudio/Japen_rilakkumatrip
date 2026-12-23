/* 產生 APP 圖示（主畫面、分頁、書籤）：node scripts/build-app-icon.mjs
   地圖圖釘裡放富士山與旭日；拉拉熊主題時頁首仍用熊的標誌。 */
import {writeFileSync} from "node:fs";
import sharp from "sharp";
const pin = `<path d="M256 470C230 430 96 330 96 206a160 160 0 0 1 320 0c0 124-134 224-160 264z" fill="#fff8ea"/>
<clipPath id="c"><circle cx="256" cy="206" r="124"/></clipPath>
<g clip-path="url(#c)"><path d="M120 70h272v272H120z" fill="#ffe0bd"/>
<circle cx="256" cy="164" r="66" fill="#e2432f"/>
<path d="M100 340 212 176c8-11 15-16 26-16h36c11 0 18 5 26 16l112 164z" fill="#1d6a86"/>
<path d="M212 176c8-11 15-16 26-16h36c11 0 18 5 26 16l31 46-27 20-24-22-24 26-24-26-24 22-27-20z" fill="#fff"/>
<path d="M100 288c40-18 74-16 110 0s72 18 108 2 62-16 100-2v60H100z" fill="#2f8f63"/></g>`;
const bg = r => `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f7d57"/><stop offset="1" stop-color="#0e4430"/></linearGradient></defs><rect width="512" height="512" rx="${r}" fill="url(#g)"/>`;
const svg = (r, k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="日本旅遊圖鑑">${bg(r)}<g transform="translate(${256 - 256 * k} ${256 - 258 * k}) scale(${k})">${pin}</g></svg>`;
const dir = "public/assets/app-icon";
writeFileSync(dir + ".svg", svg(112, 1.02));
const out = [["-192.png", 192, 112, 1.02], ["-512.png", 512, 112, 1.02], ["-32.png", 32, 112, 1.08], ["-180.png", 180, 0, .92], ["-maskable-192.png", 192, 0, .78], ["-maskable-512.png", 512, 0, .78]];
for (const [n, size, r, k] of out) await sharp(Buffer.from(svg(r, k)), {density: 300}).resize(size, size).png({compressionLevel: 9, palette: size > 100}).toFile(dir + n);
