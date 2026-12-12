export const remaining=(expiry,now=Date.now())=>Math.max(0,Math.ceil((Date.parse(expiry)-now)/1000)||0);
export const before=(date,h,now=Date.now())=>Date.parse(date)-now>h*3600000;
export const priceOK=(p,max)=>String(p).trim()!==''&&Number.isFinite(Number(p))&&Number(p)>0&&Number(p)<=Number(max);
export const qrOK=t=>t.statut==='VALIDE'&&t.qrActif===true&&!!t.qrToken;
