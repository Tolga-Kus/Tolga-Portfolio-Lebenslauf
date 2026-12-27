// Public curated Two Buckets copies only. The licensed source and private
// full-native proof remain byte-identical. Progressive enhancement: if the
// script cannot initialize, preserve the original CSS-only display.
const style = '<style data-mos-price-semantics>#prices[data-mos-price-semantic] .prices__price{font-size:clamp(2rem, 3.4vw, 3rem)}#prices[data-mos-price-semantic] .prices__price::after{content:none}</style>';
const script = '<script data-mos-price-semantics>(()=>{const box=document.getElementById("prices");if(!box)return;const radios=[...box.querySelectorAll(\'input[type="radio"][name="size"]\')];const rows=[...box.querySelectorAll("data.prices__price")];const keys=["small","family","large"];if(radios.length!==3||!keys.every(k=>radios.filter(r=>r.value===k).length===1)||rows.length!==6)return;const sync=()=>{const chosen=radios.filter(r=>r.checked);if(chosen.length!==1||!keys.includes(chosen[0].value))return;const prices=rows.map(row=>row.dataset[chosen[0].value]);if(!prices.every(p=>/^£[0-9]{1,4}$/.test(p||"")))return;rows.forEach((row,i)=>{row.textContent=prices[i];row.value=prices[i].slice(1)});box.setAttribute("data-mos-price-semantic","");};box.addEventListener("change",e=>{if(radios.includes(e.target))sync()});box.addEventListener("input",e=>{if(radios.includes(e.target))sync()});window.addEventListener("pageshow",sync);sync()})();</script>';
export function publicPriceSemantics(id,html){
 if(id!=='two-buckets')return html;
 if(html.split('</head>').length!==2||html.split('</body>').length!==2||html.includes('data-mos-price-semantics'))throw Error('Two Buckets public price markup changed');
 return html.replace('</head>',style+'</head>').replace('</body>',script+'</body>');
}
