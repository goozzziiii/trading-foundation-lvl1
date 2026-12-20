import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateCatalog,safeUrl,selectBatch,getResources,getSession,uniqueId,inferResource} from '../assets/catalog.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../data/catalog.json',import.meta.url),'utf8'));
const copy=()=>structuredClone(catalog);
test('katalog awal valid dan 6 week tersedia',()=>{assert.deepEqual(validateCatalog(catalog),[]);assert.equal(catalog.weeks.length,6);});
test('link lama & folder baru aman',()=>{assert.equal(safeUrl('01-market-fundamental.pptx'),'01-market-fundamental.pptx');assert.equal(safeUrl('materials/week-02/Slide 2.pptx'),'materials/week-02/Slide%202.pptx');assert.equal(safeUrl('https://canva.com/design/example?x=1'),'https://canva.com/design/example?x=1');});
test('URL berbahaya dan traversal ditolak',()=>{for(const u of ['javascript:alert(1)','data:text/html,hi','//external.test','../private.pdf','folder/%2e%2e/test.pdf','folder/%2fetc','/root.pdf','https://user:password@test.com','file://test','http://insecure.test','folder\\file.pdf'])assert.equal(safeUrl(u),null,u);});
const initialCatalog=()=>({...copy(),resources:structuredClone(catalog.resources.filter(r=>['w01-ppt-a','w01-ppt-b','b01-w01-recording'].includes(r.id)))});
test('batch baru mendapatkan materi global saja',()=>{const c=initialCatalog();c.batches.push({...structuredClone(c.batches[0]),id:'batch-02',name:'Batch 02',sessions:[]});assert.deepEqual(validateCatalog(c),[]);assert.equal(getResources(c,'batch-01').length,3);assert.equal(getResources(c,'batch-02').length,2);assert.equal(getResources(c,'batch-02',{type:'recording'}).length,0);assert.equal(getSession(c.batches[1],1).status,'upcoming');});
test('filter, draft, dan fallback batch',()=>{const c=initialCatalog();c.resources[0].published=false;assert.equal(getResources(c,'batch-01',{query:'fundamentals'}).length,2);assert.ok(!getResources(c,'batch-01').some(r=>r.id===c.resources[0].id));assert.equal(getResources(c,'batch-01',{week:2}).length,0);assert.equal(selectBatch(c,'not-found').id,'batch-01');});
test('materi terbit tanpa URL, id tidak unik, scope salah, tugas belum valid ditolak',()=>{let c=copy();c.resources[0].url='';assert.ok(validateCatalog(c).length);c=copy();c.resources.push(c.resources[0]);assert.ok(validateCatalog(c).length);c=copy();c.resources[0].batch='missing';assert.ok(validateCatalog(c).length);c=copy();c.batches[0].assignment.status='published';assert.ok(validateCatalog(c).length);});
test('tanggal tidak valid dan batch default tak ditemukan ditolak',()=>{let c=copy();c.batches[0].startDate='2027-02-31';assert.ok(validateCatalog(c).length);c=copy();c.activeBatch='missing';assert.ok(validateCatalog(c).length);});
test('ID unik tanpa collision',()=>assert.equal(uniqueId('Week 2 Slides',['week-2-slides','week-2-slides-2']),'week-2-slides-3'));

test('scan mendeteksi format, nomor week, scope dan mengabaikan file nonmateri',()=>{
  assert.equal(inferResource('02A-support-resistance.pptx',catalog.weeks,'batch-01').week,2);
  assert.equal(inferResource('materials/week-04/book.pdf',catalog.weeks,'batch-01').week,4);
  const r=inferResource('rekaman-02-support.html',catalog.weeks,'batch-01');
  assert.equal(r.type,'recording');assert.equal(r.batch,'batch-01');assert.equal(r.published,false);
  assert.equal(inferResource('index.html',catalog.weeks,'batch-01'),null);
  assert.equal(inferResource('unknown.pdf',catalog.weeks,'batch-01').week,0);
});
