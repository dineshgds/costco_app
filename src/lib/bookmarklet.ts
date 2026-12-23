export const MAX_FRAGMENT_CHARS = 1_500_000;

export function bytesToBase64Url(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let bin = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlToBytes(b64u: string): Uint8Array<ArrayBuffer> {
  const clean = b64u.trim().replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (clean.length % 4)) % 4;
  const padded = clean + "=".repeat(padLen);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function encodeCompressedPayload(jsonText: string): Promise<string> {
  if (typeof CompressionStream === "undefined") {
    throw new Error("CompressionStream('gzip') is not supported in this browser.");
  }
  const stream = new Blob([jsonText])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const ab = await new Response(stream).arrayBuffer();
  return bytesToBase64Url(new Uint8Array(ab));
}

export async function decodeCompressedPayload(encoded: string): Promise<string> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("DecompressionStream('gzip') is not supported in this browser.");
  }
  const bytes = base64UrlToBytes(encoded);
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return await new Response(stream).text();
}

export function buildBookmarkletSource(targetUrl: string): string {
  const safeTarget = JSON.stringify(targetUrl)
    .slice(1, -1)
    .replace(/'/g, "\\'");

  // Hand-compacted pure-ASCII single-quoted JS so the full javascript: URL stays < 2,000 chars.
  // Avoids double quotes, raw newlines, and non-ASCII characters for Android Chrome compatibility.
  const parts = [
    "void((async()=>{",
    "const D='", safeTarget, "',",
    "d=document,",
    "f=x=>String(x.getMonth()+1).padStart(2,0)+'/'+String(x.getDate()).padStart(2,0)+'/'+x.getFullYear(),",
    "el=d.getElementById('__cs__')||d.body.appendChild(d.createElement('div'));",
    "el.id='__cs__';",
    "el.style.cssText='position:fixed;top:10px;left:10px;right:10px;z-index:9999999;background:#111;color:#fff;padding:12px;border-radius:8px;font:14px sans-serif';",
    "const ui=(m,u)=>{el.textContent=m;if(u){const k=el.appendChild(d.createElement('a'));k.href=u;k.target='_blank';k.rel='noopener';k.textContent='Open';k.style.cssText='color:#38bdf8;font-weight:700;margin:0 12px'}const b=el.appendChild(d.createElement('button'));b.textContent='X';b.onclick=()=>el.remove()};",
    "const t=localStorage.idToken,c=localStorage.clientID;",
    "if(!t||!c){el.remove();return alert('Sign in to costco.com')}",
    "let tab=/Android|iPhone|iPad/i.test(navigator.userAgent)?0:window.open('','_blank');",
    "const cl=()=>{try{tab&&!tab.closed&&tab.close()}catch{}};",
    "ui('Starting...');",
    "try{",
    "const q='query($s:String!,$e:String!,$t:String!,$u:String!){receiptsWithCounts(startDate:$s,endDate:$e,documentType:$t,documentSubType:$u){receipts{warehouseName warehouseShortName documentType transactionDateTime transactionDate warehouseNumber transactionType transactionBarcode total subTotal taxes instantSavings totalItemCount itemArray{itemNumber itemDescription01 itemDescription02 unit amount taxFlag}tenderArray{tenderDescription amountTender}}}}',",
    "N=Date.now(),S=new Set(),a=[];",
    "let z=0;",
    "for(let y=0;y<10;y++){",
    "const E=f(new Date(N-y*31536e6)),B=f(new Date(N-(y*365+364)*864e5));",
    "ui(B+'-'+E+' ('+a.length+')');",
    "const r=await fetch('https://ecom-api.costco.com/ebusiness/order/v1/orders/graphql',{method:'POST',headers:{'Content-Type':'application/json','costco-x-authorization':'Bearer '+t,'costco-x-wcs-clientid':c,'client-identifier':'481b1aec-aa3b-454b-b81b-48187e28f205','costco.env':'ecom','costco.service':'restOrders'},body:JSON.stringify({query:q,variables:{s:B,e:E,t:'all',u:'all'}})});",
    "if(!r.ok)throw Error('HTTP '+r.status);",
    "const j=await r.json();",
    "if(j.errors)throw Error(j.errors[0].message);",
    "const L=j.data?.receiptsWithCounts?.receipts||[];",
    "for(const x of L){const k=x.transactionBarcode;S.has(k)||(k&&S.add(k),a.push(x))}",
    "if(L.length)z=0;else if(++z>1)break",
    "}",
    "const g=new Uint8Array(await new Response(new Blob([JSON.stringify(a)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());",
    "let s='';for(let i=0;i<g.length;i+=32768)s+=String.fromCharCode(...g.subarray(i,i+32768));",
    "const u=D+'#import='+btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');",
    "if(tab&&!tab.closed){tab.location.href=u;tab.focus();ui('Synced '+a.length,u)}",
    "else{const w=window.open(u,'_blank');try{w&&(w.opener=null)}catch{};ui(a.length+' receipts ready',u)}",
    "}catch(e){cl();ui('Err: '+e.message)}",
    "})())",
  ];
  return parts.join("");
}

export function buildBookmarkletUrl(targetUrl: string): string {
  return "javascript:" + encodeURI(buildBookmarkletSource(targetUrl)).replace(/#/g, "%23");
}
