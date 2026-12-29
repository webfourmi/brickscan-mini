const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog.json')));
const expected = [
  ['6652344',1,'Cyber Samurai'], ['6652345',2,'Spring Elf'],
  ['6652346',3,'Champion Knight'], ['6652347',12,'Neo Drifter'],
  ['6652348',4,'Gondola Fan'], ['6652349',5,'Teddy Bear Fan'],
  ['6652350',7,'Kaiju Crab Monster'], ['6652351',6,'Florist'],
  ['6652352',8,'Gameshow Host'], ['6652353',9,'Spa Customer'],
  ['6652354',10,'Treehouse Defender'], ['6652355',11,'Dog Agility Trainer']
];
const CACHE = 'brickscan-code-catalog-cache-v1';
const VERSION = 'brickscan-code-catalog-version-v1';
const storage = values => {
  const map = new Map(Object.entries(values || {}));
  return { getItem:k=>map.get(k)??null, setItem:(k,v)=>map.set(k,String(v)), removeItem:k=>map.delete(k) };
};
const old = structuredClone(catalog);
old.catalogVersion=2;
old.series[0].scannable=false;
old.series[0].provisional=true;
old.series[0].name='Série 30 (préversion)';
old.series[0].figures.forEach(f=>f.codes=[]);
old.series[0].figures.find(f=>f.id==='series-30-12').name='Personnage au mohawk rose';
const saved = {
  'brickscan-owned': JSON.stringify(['series-30-3']),
  'brickscan-counts': JSON.stringify({'series-30-3':2}),
  'brickscan-wishlist': JSON.stringify(['series-30-12']),
  'brickscan-copy-notes': JSON.stringify({'series-30-3':[{text:'Exemplaire 1'}]})
};
function runtime(localStorage, sessionStorage=storage(), offline=false) {
  const nodes=new Map(), timers=[];
  let reloads=0;
  function node(id) {
    if(id==='clearCollection') return null;
    if(!nodes.has(id)) {
      const cls=new Set(id==='unknownCard'||id==='resultCard'?['hidden']:[]);
      nodes.set(id,{textContent:'',value:'',dataset:{},innerHTML:'',handlers:{},
        classList:{add:k=>cls.add(k),remove:k=>cls.delete(k),contains:k=>cls.has(k),toggle:(k,on)=>on?cls.add(k):cls.delete(k)},
        addEventListener(type, cb){this.handlers[type]=cb;},
        querySelector:()=>null,querySelectorAll:()=>[],scrollIntoView(){},click(){this.onclick?.();}
      });
    }
    return nodes.get(id);
  }
  const navCollection=node('navCollection');
  navCollection.dataset.view='collectionView';
  const document={getElementById:node,querySelectorAll:selector=>selector==='.nav-btn'?[navCollection]:[],};
  const context=vm.createContext({window:{addEventListener(){},scrollTo(){}},document,navigator:{},localStorage,sessionStorage,
    fetch:async()=>{if(offline) throw Error('offline');return {ok:true,json:async()=>structuredClone(catalog)};},
    location:{reload(){reloads++;}},console:{warn(){},error:console.error},
    confirm:()=>true, setTimeout:(fn)=>{timers.push(fn);return timers.length;},clearTimeout(){}});
  function run(file){vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});}
  for(const name of ['data.js','archive-data.js','archive-images.js','special-data.js','special-images.js','shrek-data.js','catalog-loader.js'])run(name);
  return {context,node,run,timers,get reloads(){return reloads;},
    identify(raw){this.node('manualInput').value=raw;this.node('manualBtn').onclick();}};
}
async function updated(){
  const local=storage({...saved,[CACHE]:JSON.stringify(old),[VERSION]:'previous'});
  const session=storage();
  const first=runtime(local,session);
  assert.equal(first.context.window.MINIFIG_DATA.find(s=>s.id==='series-30').scannable,false);
  await first.timers.shift()();
  assert.equal(first.reloads,1);
  const next=runtime(local,session);
  await next.timers.shift()();
  assert.equal(next.reloads,0,'reload guard');
  next.run('app.js');
  return {local,session,next};
}
test('source catalogue activates S scans, preserving the 12 preview IDs',()=>{
  const s=catalog.series.find(s=>s.id==='series-30');
  assert.equal(catalog.catalogVersion,4);
  assert.equal(s.scannable,true);
  assert.equal(s.provisional,false);
  assert.equal(s.figures.length,12);
  for(const [code,id,name] of expected) {
    const f=s.figures.find(f=>f.id==='series-30-'+id);
    assert.equal(f.name_en,name);
    assert.deepEqual(f.codes,[code]);
    assert.equal(f.number,id);
  }
});
for(const [code,id,name] of expected) test('manual identification: '+name,async()=>{
  const {next}=await updated();
  const all=next.context.window.MINIFIG_DATA;
  const f=all.find(s=>s.id==='series-30').figures.find(f=>f.id==='series-30-'+id);
  next.identify(code);
  assert.equal(next.node('resultCode').textContent,code);
  assert.equal(next.node('resultName').textContent,f.name);
  assert.equal(next.node('resultCard').classList.contains('hidden'),false);
  assert.equal(all.flatMap(s=>s.figures).filter(f=>f.codes.includes(code)).length,1);
});
test('existing code still works; unknown and unconfirmed R code remain unknown',async()=>{
  const {next}=await updated();
  next.identify('6472866');
  assert.equal(next.node('resultName').textContent,'Détective film noir');
  for(const code of ['9999999','6652391']){
    next.identify(code);
    assert.equal(next.node('unknownCard').classList.contains('hidden'),false);
  }
});
test('cache refresh preserves collection, duplicates, wishlist and notes',async()=>{
  const {local}=await updated();
  for(const [key,value] of Object.entries(saved))assert.equal(local.getItem(key),value);
});
test('backup import preserves old ids and duplicate count',async()=>{
  const {local,next}=await updated();
  next.run('backup.js');
  // Invoke actual file change handler with a synthetic older-format file.
  const collection={owned:['series-30-12','series-25-1'],counts:{'series-30-12':2,'series-25-1':1},wishlist:['series-30-3']};
  await next.node('restoreCollectionInput').handlers.change({target:{files:[{text:async()=>JSON.stringify({format:'brickscan-mini-collection',formatVersion:2,collection})}]}});
  for(const k of ['owned','counts','wishlist'])assert.deepEqual(JSON.parse(local.getItem('brickscan-'+k)),collection[k]);
});
test('offline loader serves the updated cached catalogue',async()=>{
  const {local,session}=await updated();
  const off=runtime(local,session,true);
  await off.timers.shift()();
  off.run('app.js');
  off.identify('6652347');
  assert.equal(off.node('resultCode').textContent,'6652347');
  assert.equal(off.node('resultCard').classList.contains('hidden'),false);
});

test('standard series selector is descending, including new overlays', async()=>{
  const {next}=await updated();
  await next.node('navCollection').handlers.click();
  const filters=[...next.node('seriesFilters').innerHTML.matchAll(/data-filter="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(filters[0],'all');
  const standard=filters.filter(id=>/^series-\d+$/.test(id));
  assert.deepEqual(standard,Array.from({length:30},(_,i)=>'series-'+(30-i)));
  assert.equal(filters[1],'series-30');
  assert.match(next.node('collectionGrid').innerHTML,/data-id="series-30-1"/);
  assert.ok(next.node('collectionGrid').innerHTML.indexOf('data-id="series-30-1"') < next.node('collectionGrid').innerHTML.indexOf('data-id="series-29-1"'));
});
test('ordering keeps every special series in its original order', async()=>{
  const base=runtime(storage()).context.window.MINIFIG_DATA;
  const {next}=await updated();
  const specials=data=>Array.from(data).filter(s=>!/^series-\d+$/.test(s.id)).map(s=>s.id);
  assert.deepEqual(specials(next.context.window.MINIFIG_DATA),specials(base));
});
test('release assets match build and precache without changing catalogue',()=>{
  const version=JSON.parse(fs.readFileSync(path.join(root,'version.json')));
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const sw=fs.readFileSync(path.join(root,'service-worker.js'),'utf8');
  const dynamic=fs.readFileSync(path.join(root,'v22.js'),'utf8');
  assert.match(sw,new RegExp('brickscan-mini-v'+version.version.replace(/\./g,'\\.')));
  const urls=[...html.matchAll(/(?:src|href)="([^"]+\?v=\d+)"/g),...dynamic.matchAll(/\.src = '([^']+\?v=\d+)'/g)].map(m=>m[1]);
  for(const url of urls){
    assert.ok(url.endsWith('?v='+version.build),url);
    assert.ok(sw.includes('"'+url+'"'),url);
    assert.ok(fs.existsSync(path.join(root,url.split('?')[0])),url);
  }
  assert.equal(catalog.catalogVersion,4);
});
test('each Series 30 figure has its source image, keyed by identity', async()=>{
  const {next}=await updated();
  const figures=next.context.window.MINIFIG_DATA.find(s=>s.id==='series-30').figures;
  const prefix='https://raw.githubusercontent.com/le0pard/lego-scanner/main/src/lib/assets/minifigures/series-30/';
  for (const [code,suffix,name] of expected) {
    const f=figures.find(f=>f.id==='series-30-'+suffix);
    const filename=name.toLowerCase().replace(/ /g,'-')+'.jpg';
    assert.equal(f.image,prefix+filename,code);
    assert.equal(f.noRemotePhoto,false);
    assert.equal(f.imageSource,'L-Scan');
  }
  assert.equal(new Set(figures.map(f=>f.image)).size,12);
});
test('upgrade from catalogue v3 activates photos without changing saved identity or counts', async()=>{
  const prior=structuredClone(catalog);
  prior.catalogVersion=3;
  prior.series[0].figures.forEach(f=>{delete f.image;delete f.imageSource;f.noRemotePhoto=true;});
  const local=storage({...saved,[CACHE]:JSON.stringify(prior),[VERSION]:'previous'});
  const session=storage();
  const first=runtime(local,session);
  await first.timers.shift()();
  const next=runtime(local,session);
  const neo=next.context.window.MINIFIG_DATA.find(s=>s.id==='series-30').figures.find(f=>f.id==='series-30-12');
  assert.match(neo.image,/neo-drifter\.jpg$/);
  assert.equal(neo.noRemotePhoto,false);
  for(const [key,value] of Object.entries(saved))assert.equal(local.getItem(key),value);
});
