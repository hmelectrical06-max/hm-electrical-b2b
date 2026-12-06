'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const generate=require('../scripts/seo.cjs');
test('staging and production SEO modes preserve public routes and exclude private pages',()=>{
 const output=fs.mkdtempSync(path.join(os.tmpdir(),'hm-seo-'));
 const previous={...process.env};
 try{
  fs.cpSync('public',output,{recursive:true});delete process.env.HM_SITE_MODE;delete process.env.CONTEXT;
  generate(output);
  assert.equal(fs.readdirSync(path.join(output,'products')).length,3541);
  assert.equal(fs.readdirSync(path.join(output,'materials')).length,16);
  assert.match(fs.readFileSync(path.join(output,'robots.txt'),'utf8'),/Disallow: \//);
  assert.match(fs.readFileSync(path.join(output,'index.html'),'utf8'),/noindex,nofollow/);
  const sitemap=fs.readFileSync(path.join(output,'sitemap.xml'),'utf8');
  assert.equal([...sitemap.matchAll(/<loc>/g)].length,3570);
  assert.equal([...sitemap.matchAll(/\/products\//g)].length,3541);
  assert.match(fs.readFileSync(path.join(output,'catalogue.html'),'utf8'),/name="description"/);
  assert.match(fs.readFileSync(path.join(output,'tools.html'),'utf8'),/name="description"/);
  const home=fs.readFileSync(path.join(output,'index.html'),'utf8');
  const business=JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'][0];
  assert.equal(business['@type'],'LocalBusiness');
  assert.equal(business.address.streetAddress,'Ground Floor, A-85, Naik Nagar, Lal Bahadur Shastri Marg, Near Kadri Masjid, Sion West');
  assert.equal(business.address.postalCode,'400022');
  assert.match(home,/<address>[^<]*Sion West/);
  assert.match(require('../public/company.json').address,/Sion West/,'Registered and office addresses remain in Sion');
  assert.ok(!sitemap.includes('/civil-labour/'));
  assert.doesNotMatch(home,/civil work|civil labour/i);
  const plumber=fs.readFileSync(path.join(output,'hire-technicians-labour/plumber/index.html'),'utf8');
  assert.match(plumber,/Leaking taps, pipe joints and water-supply lines/);
  assert.match(plumber,/Charges depend on the fault, access, materials, quantity and work scope/);
  assert.match(plumber,/Share the exact site location, required date and scope/);
  const materials=fs.readFileSync(path.join(output,'materials/index.html'),'utf8');
  assert.match(materials,/How to request material supply/);
  assert.match(materials,/supplier rate, then confirms selling price, GST, delivery and payment terms/);
  for(const route of ['/privacy.html','/asset-policy.html']){
   assert.match(fs.readFileSync(path.join(output,route.slice(1)),'utf8'),/name="robots" content="noindex,nofollow"/);
   assert.ok(!sitemap.includes(`https://hmelectricalb2b.com${route}`),route);
  }
  for(const match of sitemap.matchAll(/<loc>https:\/\/hmelectricalb2b.com([^<]+)<\/loc>/g)){
   const route=match[1],file=path.join(output,route,route.endsWith('/')?'index.html':'');
   assert.ok(fs.existsSync(file),route);
   const html=fs.readFileSync(file,'utf8');assert.equal([...html.matchAll(/rel="canonical"/g)].length,1,route);
   assert.ok(html.includes(`href="https://hmelectricalb2b.com${route}"`),route);
   if(route.startsWith('/products/')){
    assert.match(html,/"@type":"WebPage"/,route);
    assert.match(html,/"about":\{"@type":"Thing"/,route);
    assert.doesNotMatch(html,/"@type":"Product"/,route);
    assert.match(html,/"@type":"BreadcrumbList"/,route);
    assert.doesNotMatch(html,/"(?:offers|aggregateRating|review|price|availability)"/i,route);
    assert.match(html,/MRP on request/,route);
    if(/<img[^>]+src="https:[^"]+\/hm-product-photos\//.test(html)){
     assert.match(html,/Reference image shows this product family/,route);
     assert.match(html,/asset-policy\.html#photo-sources/,route);
     assert.doesNotMatch(html,/Product-specific photograph is not available/,route);
    }else assert.match(html,/Product-specific photograph is not available/,route);
    assert.match(html,/Product code/,route);
    assert.match(html,/Source catalogue code/,route);
    assert.match(html,/WhatsApp/,route);
    assert.match(html,/Related specifications/,route);
   }
   for(const link of html.matchAll(/(?:href|src)="([^"#]+)"/g)){
    if(/^(?:https?:|mailto:|tel:|data:)/.test(link[1]))continue;
    const clean=link[1].split(/[?#]/)[0];if(!clean)continue;
    const base=clean.startsWith('/')?output:path.dirname(file),dest=path.resolve(base,'.'+(clean.startsWith('/')?clean:'/'+clean));
    assert.ok(fs.existsSync(dest),`${route} -> ${clean}`);
   }
  }
  process.env.HM_SITE_MODE='production';delete process.env.HM_LAUNCH_APPROVED;
  assert.throws(()=>generate(output),/HM_LAUNCH_APPROVED/);
  process.env.HM_LAUNCH_APPROVED='true';process.env.CONTEXT='deploy-preview';assert.throws(()=>generate(output),/forbidden/);
  process.env.CONTEXT='production';fs.cpSync('public',output,{recursive:true});generate(output);
  const productionRobots=fs.readFileSync(path.join(output,'robots.txt'),'utf8');
  assert.match(productionRobots,/Allow: \//);
  assert.match(productionRobots,/Disallow: \/admin\//);
  assert.match(productionRobots,/Sitemap: https:\/\/hmelectricalb2b.com\/sitemap.xml/);
  const productionSitemap=fs.readFileSync(path.join(output,'sitemap.xml'),'utf8');
  assert.equal([...productionSitemap.matchAll(/<loc>/g)].length,3570);
  assert.equal([...productionSitemap.matchAll(/\/products\//g)].length,3541);
  assert.doesNotMatch(productionSitemap,/privacy\.html|asset-policy|\/admin\//);
  assert.ok(productionSitemap.includes('/company-profile.html'));
  for(const name of ['company-projects.html','company-team.html']){
   assert.ok(productionSitemap.includes('/'+name));
   assert.match(fs.readFileSync(path.join(output,name),'utf8'),/name="robots" content="index,follow"/);
  }
  const catalogue=fs.readFileSync(path.join(output,'catalogue.html'),'utf8');
  assert.match(catalogue,/3,541 materials \+ 119 services/);
  assert.equal((catalogue.match(/<tr>/g)||[]).length,3541+119+1);
  assert.doesNotMatch(catalogue,/CATALOGUE_ROWS|CATALOGUE_SUMMARY/);
  assert.deepEqual(business.sameAs.sort(),[require('../public/company.json').youtubeChannelUrl,require('../public/company.json').linkedinUrl,require('../public/company.json').instagramUrl,require('../public/company.json').facebookUrl].sort());
  assert.match(fs.readFileSync(path.join(output,'company-profile.html'),'utf8'),/name="robots" content="index,follow"/);
  assert.match(fs.readFileSync(path.join(output,'index.html'),'utf8'),/Choose from 3,541 material specifications/);
  assert.doesNotMatch(fs.readFileSync(path.join(output,'index.html'),'utf8'),/noindex|PRIVATE REVIEW|hmelectricals\.com/);
  assert.match(fs.readFileSync(path.join(output,'catalogue.html'),'utf8'),/name="robots" content="index,follow"/);
  assert.match(fs.readFileSync(path.join(output,'tools.html'),'utf8'),/name="robots" content="index,follow"/);
  assert.match(fs.readFileSync(path.join(output,'catalogue.html'),'utf8'),/name="description"/);
  assert.match(fs.readFileSync(path.join(output,'tools.html'),'utf8'),/name="description"/);
  for(const route of ['/privacy.html','/asset-policy.html']){
   assert.match(fs.readFileSync(path.join(output,route.slice(1)),'utf8'),/name="robots" content="noindex,nofollow"/);
  }
  assert.match(fs.readFileSync(path.join(output,'admin/index.html'),'utf8'),/noindex/);
  const headers=fs.readFileSync(path.join(output,'_headers'),'utf8');
  assert.match(headers,/\/admin\/\*[\s\S]*X-Robots-Tag: noindex, nofollow[\s\S]*Cache-Control: no-store/);
  assert.doesNotMatch(headers,/\n\/\*\n\s+X-Robots-Tag: noindex, nofollow/);
  for(const match of productionSitemap.matchAll(/<loc>https:\/\/hmelectricalb2b.com([^<]+)<\/loc>/g)){
   const route=match[1],file=path.join(output,route,route.endsWith('/')?'index.html':'');
   assert.ok(fs.existsSync(file),route);
   const html=fs.readFileSync(file,'utf8');
   assert.equal([...html.matchAll(/rel="canonical"/g)].length,1,route);
   assert.ok(html.includes(`href="https://hmelectricalb2b.com${route}"`),route);
   assert.match(html,/name="robots" content="index,follow"/,route);
   if(route.startsWith('/products/')){
    assert.match(html,/"@type":"WebPage"/,route);
    assert.match(html,/"about":\{"@type":"Thing"/,route);
    assert.doesNotMatch(html,/"@type":"Product"/,route);
    assert.match(html,/"@type":"BreadcrumbList"/,route);
    assert.doesNotMatch(html,/"(?:offers|aggregateRating|review|price|availability)"/i,route);
    assert.match(html,/MRP on request/,route);
    if(/<img[^>]+src="https:[^"]+\/hm-product-photos\//.test(html)){
     assert.match(html,/Reference image shows this product family/,route);
     assert.match(html,/asset-policy\.html#photo-sources/,route);
     assert.doesNotMatch(html,/Product-specific photograph is not available/,route);
    }else assert.match(html,/Product-specific photograph is not available/,route);
    assert.match(html,/Product code/,route);
    assert.match(html,/Source catalogue code/,route);
    assert.match(html,/WhatsApp/,route);
   }
  }
 }finally{process.env=previous;fs.rmSync(output,{recursive:true,force:true});}
});

