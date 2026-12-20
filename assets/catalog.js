// Shared data model: no dependencies, no secrets, no GitHub API.
export const RESOURCE_TYPES = {slides:'PPT / Slide',recording:'Rekaman',ebook:'PDF / E-book',exercise:'Latihan',other:'Tautan pendukung'};
export const BATCH_STATUS = {active:'Aktif',upcoming:'Akan datang',completed:'Selesai'};
export const SESSION_STATUS = {completed:'Selesai',upcoming:'Akan datang',live:'Sedang berlangsung'};
export const two = n => String(n).padStart(2,'0');
export const slug = value => String(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const isText = x => typeof x === 'string';
const filled = x => isText(x) && x.trim().length > 0;
const validId = x => isText(x) && /^[a-z0-9][a-z0-9-]*$/.test(x);
const date = x => x === '' || (isText(x) && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0,10)===x);
export function safeUrl(value) {
  if (!filled(value)) return null;
  const v=value.trim();
  if (/[\u0000-\u001f\u007f\\]/.test(v) || v.startsWith('/') || v.startsWith('#')) return null;
  if (/^https:\/\//i.test(v)) {
    try {const u=new URL(v); return u.protocol==='https:' && u.hostname && !u.username && !u.password ? u.href : null;} catch{return null;}
  }
  // Files must stay inside the deployed project, including on GitHub Pages.
  if (/^[a-z][a-z\d+.-]*:/i.test(v) || v.includes('?') || v.includes('#')) return null;
  try {
    const parts=v.split('/').map(decodeURIComponent);
    if(parts.some(p=>!p || p==='.' || p==='..' || /[\/:\\\u0000-\u001f\u007f]/.test(p))) return null;
    return parts.map(encodeURIComponent).join('/');
  } catch {return null;}
}
export function validateCatalog(c) {
  const errors=[], check=(ok,msg)=>{if(!ok) errors.push(msg);};
  if(!c || typeof c!=='object' || Array.isArray(c)) return ['Katalog harus berupa object JSON.'];
  check(c.schemaVersion===1,'schemaVersion harus 1.');
  const course=c.course || {};
  for(const k of ['brand','title','level','description']) check(filled(course[k]),'Course: '+k+' wajib diisi.');
  check(/^\d{8,15}$/.test(course.adminWhatsApp || '') && !String(course.adminWhatsApp).startsWith('0'),'WhatsApp harus format internasional angka saja (contoh 628...).');
  check(Number.isInteger(course.bookingMinutes)&&course.bookingMinutes>0&&course.bookingMinutes<=240,'Durasi booking harus 1–240 menit.');
  const weeks=Array.isArray(c.weeks)?c.weeks:[], batches=Array.isArray(c.batches)?c.batches:[], resources=Array.isArray(c.resources)?c.resources:[];
  check(weeks.length>0,'Minimal satu minggu.');check(batches.length>0,'Minimal satu batch.');check(Array.isArray(c.resources),'resources harus array.');
  const weekIds=new Set(),batchIds=new Set(),resourceIds=new Set();
  for(const w of weeks){
    if(!w || typeof w!=='object'){errors.push('Modul tidak valid.');continue;}
    const t='Week '+w.id+': ';
    check(Number.isInteger(w.id)&&w.id>0&&w.id<=99&&!weekIds.has(w.id),t+'ID unik 1–99.');weekIds.add(w.id);
    for(const k of ['title','subtitle','target']) check(filled(w[k]),t+k+' wajib diisi.');
    check(['core','supporting'].includes(w.type),t+'tipe tidak valid.');
    check(Array.isArray(w.topics)&&w.topics.length>0&&w.topics.every(filled),t+'minimal satu topik.');
  }
  for(const b of batches){
    if(!b || typeof b!=='object'){errors.push('Batch tidak valid.');continue;}
    const t='Batch '+b.id+': ';
    check(validId(b.id)&&b.id!=='all'&&!batchIds.has(b.id),t+'ID unik (huruf kecil, angka, strip).');batchIds.add(b.id);
    check(filled(b.name),t+'nama wajib diisi.');check(Object.hasOwn(BATCH_STATUS,b.status),t+'status tidak valid.');
    check(date(b.startDate),t+'tanggal mulai tidak valid.');check(isText(b.announcement),t+'pengumuman harus teks.');
    const seen=new Set();check(Array.isArray(b.sessions),t+'sessions harus array.');
    for(const s of Array.isArray(b.sessions)?b.sessions:[]){
      if(!s || typeof s!=='object'){errors.push(t+'sesi tidak valid.');continue;}
      check(weekIds.has(s.week)&&!seen.has(s.week),t+'week sesi salah/duplikat.');seen.add(s.week);
      check(date(s.date),t+'tanggal sesi tidak valid.');check(Object.hasOwn(SESSION_STATUS,s.status),t+'status sesi tidak valid.');
    }
    const a=b.assignment || {};
    check(['pending','published'].includes(a.status),t+'status tugas akhir tidak valid.');
    check(filled(a.title)&&isText(a.description),t+'judul tugas akhir wajib diisi.');
    check(isText(a.url)&&(a.url===''||safeUrl(a.url)!==null),t+'URL tugas akhir tidak valid.');
    if(a.status==='published') check(safeUrl(a.url)!==null,t+'tugas terbit butuh link.');
  }
  check(batchIds.has(c.activeBatch),'Batch default tidak ditemukan.');
  for(const r of resources){
    if(!r || typeof r!=='object'){errors.push('Materi tidak valid.');continue;}
    const t='Materi '+r.id+': ';
    check(validId(r.id)&&!resourceIds.has(r.id),t+'ID unik diperlukan.');resourceIds.add(r.id);
    check(weekIds.has(r.week),t+'week tidak ditemukan.');
    check(Object.hasOwn(RESOURCE_TYPES,r.type),t+'kategori tidak valid.');
    check(filled(r.title),t+'judul wajib diisi.');
    check(typeof r.published==='boolean',t+'status published harus boolean.');
    check(r.batch==='all'||batchIds.has(r.batch),t+'batch tidak ditemukan.');
    check(isText(r.url)&&(r.url===''||safeUrl(r.url)!==null),t+'link harus HTTPS atau path repo.');
    if(r.published) check(safeUrl(r.url)!==null,t+'link wajib untuk materi terbit.');
  }
  return errors;
}
export function selectBatch(c,id){return c.batches.find(b=>b.id===id)||c.batches.find(b=>b.id===c.activeBatch)||c.batches[0];}
export function getResources(c,batchId,{week=0,type='',query=''}={}){
  const q=query.trim().toLowerCase();
  return c.resources.filter(r=>r.published&&(r.batch==='all'||r.batch===batchId)&&(!week||r.week===Number(week))&&(!type||r.type===type)&&(!q||[r.title,RESOURCE_TYPES[r.type],c.weeks.find(w=>w.id===r.week)?.title,'week '+two(r.week)].join(' ').toLowerCase().includes(q))).sort((a,b)=>a.week-b.week||a.title.localeCompare(b.title,'id'));
}
export function getSession(batch,week){return batch.sessions.find(s=>s.week===week)||{week,date:'',status:'upcoming'};}
export function formatDate(value){return value?new Intl.DateTimeFormat('id-ID',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z')):'Belum dijadwalkan';}
export async function loadCatalog(url='./data/catalog.json'){
  const res=await fetch(url,{cache:'no-cache'});if(!res.ok) throw Error('Katalog tidak dapat dimuat (HTTP '+res.status+').');
  const catalog=await res.json(), errors=validateCatalog(catalog);if(errors.length)throw Error(errors.join('\n'));return catalog;
}
export function uniqueId(seed,used){const root=slug(seed)||'item';let id=root,n=2;while(used.includes(id))id=root+'-'+n++;return id;}

// Only known material formats; infer the week from a week folder or leading number.
export function inferResource(path,weeks,activeBatch) {
  if (typeof path !== 'string' || !safeUrl(path) || path.startsWith('https:')) return null;
  const name=path.split('/').at(-1), ext=name.split('.').at(-1).toLowerCase();
  let type=['ppt','pptx'].includes(ext)?'slides':ext==='pdf'?'ebook':['mp4','webm','mov'].includes(ext)||(/^(rekaman|recording)[-_]/i.test(name)&&ext==='html')?'recording':null;
  if(!type)return null;
  const folder=path.match(/(?:^|\/)week[-_ ]?(\d{1,2})(?:\/|$)/i);
  const prefix=name.match(/^(?:(?:rekaman|recording|week)[-_ ]*)?(\d{1,2})(?:[ab])?(?:[-_ .]|$)/i);
  const inferred=Number(folder?.[1]||prefix?.[1]||0);
  const week=weeks.some(w=>w.id===inferred)?inferred:0;
  return {week,type,title:name.replace(/\.[^.]+$/,'').replace(/^(?:(?:rekaman|recording|week)[-_ ]*)?\d{1,2}[ab]?[-_ ]*/i,'').replace(/[-_]+/g,' ').trim()||name,url:path,batch:type==='recording'?activeBatch:'all',published:false};
}
