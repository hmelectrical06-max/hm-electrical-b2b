'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const search=require('../public/catalogue-search.js');

const browser={window:{}};
vm.runInNewContext(fs.readFileSync('public/data.js','utf8'),browser);
const products=browser.window.HM_DATA.materials;

test('all source catalogue products are searchable by name, category, size, and both codes',()=>{
 assert.equal(products.length,3541);
 assert.equal(new Set(products.map(product=>product.id)).size,products.length);
 for(const product of products){
  for(const field of ['name','category','size','id','sourceCode']){
   assert.ok(search.matchesProduct(product,product[field]),`${product.id} should match ${field}: ${product[field]}`);
  }
 }
});

test('search includes source specifications, optional HSN, and non-destructive synonyms',()=>{
 const item={id:'X-1',sourceCode:'SRC-1',requestedCode:'REQ-1',name:'MCB SP',category:'Electrical Protection',group:'MCB',size:'6A',unit:'Nos',specification:'verified specification zinc plated',description:'documented example description',hsn:'8536'};
 for(const term of ['MCB','miniature circuit breaker','single pole','1 pole','circuit breaker','switchgear','8536','REQ-1','6 a','zinc plated','documented example']){
  assert.ok(search.matchesProduct(item,term),`Expected match for "${term}"`);
 }
 assert.equal(search.matchesProduct(item,'fire fighting'),false);
 assert.equal(item.name,'MCB SP');
 assert.equal(item.hsn,'8536');
 assert.equal(search.matches('running project status','project'),true);
 assert.equal(search.matches('running project status','team'),false);
});

test('known catalogue category aliases find materials from the intended category',()=>{
 const cases=[
  ['Fire Fighting','firefighting'],
  ['Plumbing and PHE','public health engineering'],
  ['Fasteners and Hardware','fixings'],
  ['Tools and Machinery','equipment'],
  ['Wires and Cables','electrical cable'],
  ['Switches and Sockets','outlet'],
  ['Cable Management','trunking'],
  ['Electrical Protection','circuit breaker']
 ];
 for(const [category,query] of cases){
  const product=products.find(item=>item.category===category);
  assert.ok(product,`Missing source category ${category}`);
  assert.ok(search.matchesProduct(product,query),`${category} should match "${query}"`);
 }
});

test('catalogue photo and technical metadata gaps remain explicit and source files resolve',()=>{
 assert.equal(products.filter(product=>product.image&&!/placeholder|illustration/i.test(product.image)).length,0);
 assert.equal(products.filter(product=>product.imageVerified===true||product.photoRightsVerified===true).length,0);
 assert.equal(products.filter(product=>product.hsn).length,2646);
 assert.ok(products.filter(product=>product.hsn).every(p=>p.hsnStatus.includes('Owner-supplied reference')));
 assert.equal(products.filter(product=>product.description||product.specification||product.specifications).length,2557);
 for(const product of products){
  assert.ok(product.image,`${product.id} should retain its source image field`);
  assert.ok(fs.existsSync(`public/${product.image}`),`${product.id} image reference should resolve`);
  assert.ok(product.size,`${product.id} should retain its source specification/size`);
  assert.ok(product.unit,`${product.id} should retain its source unit`);
 }
});

test('individual product routes preserve the existing SEO slug format and remain unique',()=>{
 const routes=products.map(search.productPath);
 assert.equal(new Set(routes).size,products.length);
 assert.ok(routes.every(route=>/^\/products\/[a-z0-9-]+\/$/.test(route)));
 for(const product of products){
  const expected=`/products/${`${product.id} ${product.name} ${product.size}`.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}/`;
  assert.equal(search.productPath(product),expected);
 }
});

test('cable gland search excludes other termination products and partial-word aliases',()=>{
 const gland={id:'G1',name:'Brass cable gland',category:'Cable Termination',size:'M20'};
 const lug={id:'L1',name:'Copper cable lug',category:'Cable Termination',size:'16 sqmm'};
 const ferrule={id:'F1',name:'SS sanitary ferrule',category:'Cable Termination',size:'25 mm'};
 for(const q of ['cable gland','cable gland M20','I need cable gland Mumbai'])assert.ok(search.matchesProduct(gland,q),q);
 for(const p of [lug,ferrule])assert.equal(search.matchesProduct(p,'cable gland'),false,p.name);
 assert.equal(search.matchesProduct({name:'Inspection cover',size:'Standard'},'single pole'),false);
 const matches=products.filter(p=>search.matchesProduct(p,'cable gland'));
 assert.ok(matches.length>0);
 assert.ok(matches.every(p=>/gland/i.test([p.name,p.group,p.description,p.specification,p.specifications].filter(Boolean).join(' '))));
});
