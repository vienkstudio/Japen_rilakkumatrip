import {loadCatalog} from './load-catalog.mjs';
const w=loadCatalog();const C=w.ATLAS_CATALOG;
const ps=C.places;const no=ps.filter(p=>!p.coords),ap=ps.filter(p=>p.coords&&p.approx);
console.log(ps.length,'no',no.length,'approx',ap.length,'exact',ps.length-no.length-ap.length);
console.log(Object.keys(C));
const kinds={};ps.forEach(p=>kinds[p.kind]=(kinds[p.kind]||0)+1);console.log(kinds);
console.log(JSON.stringify(no.slice(0,5).map(p=>({id:p.id,t:p.title,pref:p.pref,q:p.query,a:p.address}))));
