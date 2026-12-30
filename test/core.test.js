const test=require('node:test'),A=require('node:assert'),E=require('../src/core.js');
const E1='Economics and Econometrics (Q1)',MISC='Economics, Econometrics and Finance (miscellaneous) (Q1)';
/* Made-up values in the layout of the Scimago file. */
const J=[['American Economic Review',E1],['Economic Journal',E1,'00130133'],['American Economic Journal: Applied Economics',MISC],['American Economic Journal: Economic Policy',MISC],
['Journal of Economic Behavior and Organization',E1],['Agricultural Economics (United Kingdom)',E1],['Agricultural Economics (Czech Republic)','Economics and Econometrics (Q3)'],
['Journal of Environmental Economics and Management',E1],['Journal of Environmental Economics and Policy','Economics and Econometrics (Q2)'],['Journal of Development Economics',E1],['Journal of Development Studies','Development (Q1)'],
['American Journal of Agricultural Economics',E1],['European Review of Agricultural Economics',E1],['Revista de Historia Economica - Journal of Iberian and Latin American Economic History','History (Q1)'],
['Food Policy','Food Science (Q1); '+E1,'03069192'],['Nature','Multidisciplinary (Q1)']];
const csv='Rank;Sourceid;Title;Type;Issn;SJR;SJR Best Quartile;H index;Total Docs. (2025);Citations / Doc. (2years);Country;Publisher;Categories\n'+J.map((j,i)=>`${i+1};${i+100};"${j[0]}";journal;"${j[2]||''}";${20-i},500;Q1;50;60;3,25;India;Pub;"${j[1]}"`).join('\n');
const ix=E.buildIndex(E.parseScimago(E.parseCSV(csv)),{year:2025,rows:[{t:'The Economic Journal',r:'A*',is:['00130133'],f:'3801'},{t:'Afaq Iqtisadiyyah',r:'C',is:['1024266X']}]});
const L=l=>E.lookup(ix,E.venueFromResult(l)), one=r=>r.hits&&r.hits[0].t;
test('full names',()=>{let r=L('H Hoynes, D Schanzenbach\u00a0- American Economic Review, 2016 - aeaweb.org');A.equal(r.status,'exact');A.equal(r.hits[0].s,20.5);
 r=L('A B - The Economic Journal, 2020 - academic.oup.com');A.equal(one(r),'Economic Journal');A.equal(r.hits[0].ab,'A*');
 A.equal(one(L('A B - American Economic Journal: Applied …, 2012 - aeaweb.org')),'American Economic Journal: Applied Economics');
 A.equal(one(L('A - Journal of Economic Behavior & Organization, 2012 - Elsevier')),'Journal of Economic Behavior and Organization')});
test('shared bare name stays uncertain',()=>{const r=L('A - Agricultural Economics, 2012 - Wiley');A.equal(r.status,'many');A.equal(r.total,2)});
test('shortened names',()=>{A.equal(L('A - Journal of environmental economics and …, 2012 - Elsevier').status==='exact',false);A.equal(L('A - Journal of Development …, 2012 - Elsevier').status,'many');
 A.equal(L('A - … of Agricultural Economics, 2012 - Wiley').status,'many')});
test('no venue / unknown',()=>{A.equal(E.venueFromResult('A Smith - 2009 - books.google.com'),null);A.equal(E.venueFromResult('A Smith - nber.org'),null);A.equal(L('A - Invented Journal of Nothing, 2020 - x.com').status,'none')});
test('hyphenated journal',()=>{A.equal(L('A - Revista de Historia Economica - Journal of Iberian and Latin American Economic History, 2020 - cambridge.org').status,'exact')});
test('profile lines',()=>{for(const s of ['American Economic Review 110 (4), 1-20, 2020','American Economic Review 12, 2020','American Economic Review, 2020','American Economic Review 110 (S1), 20, 2020'])A.equal(E.venueFromProfile(s),'American Economic Review',s)});
test('headline',()=>{const h=t=>E.headline(ix.journals.find(j=>j.t===t));A.equal(h('American Economic Journal: Applied Economics').label,'Econ misc');A.equal(h('Food Policy').label,'Econ');A.equal(h('Nature').label,'Not in Econ')});
test('decimals',()=>{const p=E.parseScimago(E.parseCSV('Sourceid;Title;SJR;Categories\n1;"A; ""B""";"1.234,5";"X, Y (Q1); Z (misc)"\n2;C;"145,004";"E (Q2)"\n3;D;;""'));A.equal(p.rows[0].t,'A; "B"');A.equal(p.rows[1].s,145.004);A.equal(p.rows[2].s,null);A.deepEqual(p.rows[0].ca,[['X, Y','Q1'],['Z (misc)','']])});
test('bad files',()=>{A.throws(()=>E.parseScimago([['a']]));A.throws(()=>E.parseABDC([['a']]))});
test('search',()=>{A.equal(E.search(ix,'food pol')[0].t,'Food Policy');A.equal(E.search(ix,'0306-9192')[0].t,'Food Policy')});
test('position by SJR',()=>{A.deepEqual(ix.journals[0].pos[E.ECON][0],1)});
test('Crossref answers',()=>{const q={venue:'Journal of …',title:'Fertilization under uncertainty: an analysis based on producer yield expectations',year:1990};
 const w=(t,c,y,i)=>({title:[t],'container-title':[c],issued:{'date-parts':[[y]]},ISSN:i||[]});
 const T='Fertilization under Uncertainty: An Analysis Based on Producer Yield Expectations';
 A.equal(E.fromWorks(ix,q,[w('Another paper about fertilizer','Journal of Development Studies',1990),w(T,'Journal of Development Economics',1990)]).j.t,'Journal of Development Economics');
 A.equal(E.fromWorks(ix,q,[w(T,'Journal of Development Economics',1975)]),null);
 A.equal(E.fromWorks(ix,q,[w(T,'Food Policy',1990)]),null);
 A.equal(E.fromWorks(ix,q,[w(T,'Journal of Development Economics',1990),w(T,'Journal of Development Studies',1990)]),null);
 A.equal(E.fromWorks(ix,q,[w(T,'Journal of Obscure Farming',1990)]).name,'Journal of Obscure Farming');
 A.equal(E.fromWorks(ix,{...q,title:'Comment'},[w('Comment','Journal of Development Economics',1990)]),null);
 A.equal(E.fromWorks(ix,{...q,venue:'Agricultural Economics'},[w('Fertilization under uncertainty','Agricultural Economics',1990)]),null);
 A.equal(E.fromWorks(ix,{venue:'… Economic Behavior & …',title:'A long enough title',year:2000},[w('A long enough title','Journal of Economic Behavior &amp; Organization',2000)]).j.t,'Journal of Economic Behavior and Organization')});
test('abbreviations',()=>{const f=v=>{const r=E.lookup(ix,v);return [r.status,(r.hits||[]).map(j=>j.t)[0]]};
 A.deepEqual(f('Am. J. Agric. Econ.'),['likely','American Journal of Agricultural Economics']);
 A.deepEqual(f('J Dev Econ'),['likely','Journal of Development Economics']);A.deepEqual(f('Am Econ Rev'),['likely','American Economic Review']);
 A.equal(f('Journal of Development Economic')[0],'none');A.equal(f('American Journal of Agriculture Economics')[0],'none');
 A.equal(E.search(ix,'AJAE')[0].t,'American Journal of Agricultural Economics');A.equal(E.search(ix,'j dev econ')[0].t,'Journal of Development Economics')});
test('packing keeps everything',()=>{const d=E.parseScimago(E.parseCSV(csv)),u=E.unpack(JSON.parse(JSON.stringify(E.pack(d,5))));A.equal(u.at,5);for(let i=0;i<d.rows.length;i++){const {ty,...r}=d.rows[i];A.deepEqual(u.rows[i],r)}});
test('paper links',()=>{const D=E.doiFromUrl;
 A.equal(D('https://www.pnas.org/doi/abs/10.1073/pnas.1806645115'),'10.1073/pnas.1806645115');A.equal(D('https://www.jstor.org/stable/1242280'),'10.2307/1242280');
 A.equal(D('https://www.aeaweb.org/articles?id=10.1257/aer.20130456'),'10.1257/aer.20130456');A.equal(D('https://onlinelibrary.wiley.com/doi/pdf/10.1111/ajae.12345'),'10.1111/ajae.12345');
 A.equal(D('https://link.springer.com/article/10.1007/s11129-012-9119-6'),'10.1007/s11129-012-9119-6');A.equal(D('https://link.springer.com/content/pdf/10.1007/s11129-012-9119-6.pdf'),'10.1007/s11129-012-9119-6');
 A.equal(D('https://www.tandfonline.com/doi/abs/10.1080%2F00220388.2020.1'),'10.1080/00220388.2020.1');A.equal(D('https://academic.oup.com/ajae/article-abstract/69/2/349/64364'),null);A.equal(D(''),null);
 const r=E.withUrl(E.lookup(ix,'Food …'),'https://www.sciencedirect.com/science/article/pii/S0306919217300076');A.equal(r.hits[0].t,'Food Policy');
 const m=E.lookup(ix,'Journal of …');A.equal(E.withUrl(m,'https://www.sciencedirect.com/science/article/pii/S0306919217300076').status,'many')});
test('titles spelled slightly differently',()=>{const w=t=>[{title:[t],'container-title':['American Journal of Agricultural Economics'],issued:{'date-parts':[[1987,5]]}}];
 const q={venue:'American …',title:'Fertilization under uncertainty: an analysis based on producer yield expectations',year:1987};
 A.equal(E.fromWorks(ix,q,w('Fertilization under Uncertainty: An Analysis Based on Producer Yield Expectation')).j.t,'American Journal of Agricultural Economics');
 A.equal(E.fromWorks(ix,q,w('Fertilization under risk: an experiment based on producer price expectations')),null)});
