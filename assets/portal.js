import { BATCH_STATUS, SESSION_STATUS, RESOURCE_TYPES, two, safeUrl, selectBatch, getSession, getResources, formatDate, loadCatalog } from './catalog.js';
const $=id=>document.getElementById(id);
const element=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
const status=(label,state)=>element('span','status '+(state==='completed'||state==='active'||state==='live'?'good':'neutral'),label);
const set=(id,value)=>{$(id).textContent=value;};
let catalog,batch,currentWeekId;
const batchFromUrl=()=>new URL(location.href).searchParams.get('batch');
function setBatchUrl(id){const u=new URL(location.href);u.searchParams.set('batch',id);history.replaceState(null,'',u);}
function renderCourse(){
  const c=catalog.course;set('brand',c.brand.toUpperCase());set('footer-brand',c.brand.toUpperCase());set('footer-title',c.title+' · '+c.level);
  set('level',c.level.toUpperCase()+' / '+c.title.toUpperCase());$('course-title').replaceChildren(document.createTextNode(c.title),element('span','','.'));
  set('course-description',c.description);document.title=c.title+' | '+c.brand;
  $('contact').href='https://wa.me/'+c.adminWhatsApp;
  $('batch-select').replaceChildren(...catalog.batches.map(b=>{const o=element('option','',b.name+' — '+BATCH_STATUS[b.status]);o.value=b.id;return o;}));$('batch-select').disabled=false;
  $('week-filter').replaceChildren(new Option('Semua week','0'),...catalog.weeks.slice().sort((a,b)=>a.id-b.id).map(w=>new Option('Week '+two(w.id)+' — '+w.title,String(w.id))));
}
function renderBatch(id){
  batch=selectBatch(catalog,id);$('batch-select').value=batch.id;setBatchUrl(batch.id);
  const b=$('batch-status');b.textContent=BATCH_STATUS[batch.status];b.className='status '+(batch.status==='active'?'good':'neutral');
  set('batch-date',batch.startDate?'Mulai '+formatDate(batch.startDate):'Tanggal belum diumumkan');
  const weeks=catalog.weeks.slice().sort((a,b)=>a.id-b.id),done=weeks.filter(w=>getSession(batch,w.id).status==='completed').length,pct=Math.round(done/weeks.length*100);
  $('progress-bar').style.width=pct+'%';$('progress-bar').parentElement.setAttribute('aria-valuenow',String(pct));set('progress-label',done+' dari '+weeks.length+' sesi kelas selesai');
  const next=weeks.find(w=>getSession(batch,w.id).status==='live')||weeks.find(w=>getSession(batch,w.id).status!=='completed');
  currentWeekId=next?.id;
  $('next-session').replaceChildren();
  if(next){$('next-session').append(element('div','eyebrow','CURRENT MODULE'),element('strong','','Week '+two(next.id)+' — '+next.title),element('p','muted',formatDate(getSession(batch,next.id).date)));const upcoming=weeks.find(w=>w.id>next.id&&getSession(batch,w.id).status!=='completed');if(upcoming)$('next-session').append(element('p','up-next','UP NEXT · Week '+two(upcoming.id)+' — '+upcoming.title));}else $('next-session').append(element('strong','','Course completed — seluruh sesi batch selesai.'));
  $('announcement').hidden=!batch.announcement.trim();set('announcement',batch.announcement);
  renderWeeks();renderResources();renderAssignment();
}
function renderWeeks(){
  const weeks=catalog.weeks.slice().sort((a,b)=>a.id-b.id);
  set('module-count',weeks.filter(w=>w.type==='core').length+' CORE / '+weeks.filter(w=>w.type==='supporting').length+' SUPPORTING');
  $('weeks').replaceChildren(...weeks.map(w=>{
    const sess=getSession(batch,w.id),card=element('article','week-card'),head=element('div','row spread');
    if(w.id===currentWeekId)card.classList.add('current-week');head.append(element('span','week-id','WEEK '+two(w.id)),status(w.id===currentWeekId?'CURRENT MODULE':SESSION_STATUS[sess.status],sess.status));const cover=element('div','module-cover');cover.setAttribute('aria-hidden','true');card.append(cover,head,element('h3','',w.title),element('div','subtitle',w.subtitle),element('div','muted',w.type.toUpperCase()+' · '+formatDate(sess.date)));
    const details=element('details');details.append(element('summary','','Rincian silabus'));const ul=element('ul');for(const topic of w.topics)ul.append(element('li','',topic));details.append(ul,element('p','','Target: '+w.target));card.append(details);
    return card;
  }));
}
const folders={
  'cheat-sheets':'Cheat Sheets','trading-toolkit':'Trading Toolkit',
  'chart-exercises':'Chart Exercises','supplementary-books':'Supplementary Books',
  assessments:'Assessments',encyclopedia:'Encyclopedia',extra:'Materi lainnya'
};
function category(r){
  const parts=r.url.split('/');
  return Object.keys(folders).find(key=>parts.includes(key)) ||
    (parts.includes('books')?'ebook':parts.includes('slides')?'slides':
      ['recording','slides','ebook'].includes(r.type)?r.type:'extra');
}
const weekly=r=>!Object.hasOwn(folders,category(r)) || /week-\d+\//.test(r.url);
const displayTitle=r=>r.title.replace(/^(?:CS|SUP|TK|EX|AS|ENC|ENCY)-\d+[a-z]?[\s•:–—-]+/i,'');
const series=r=>r.url.split('/').pop().match(/^(?:[a-z]+-)?\d+[a-z]?(?:-\d+)?/i)?.[0] || r.url;
function materialCard(r){
  const a=element('a','resource-card');a.href=safeUrl(r.url);a.target='_blank';a.rel='noopener noreferrer';const head=element('div','row spread');
  if(weekly(r))head.append(element('span','week-id muted','WEEK '+two(r.week)));
  head.append(element('span','status neutral',RESOURCE_TYPES[r.type]));a.append(head,element('h4','',displayTitle(r)),element('span','muted',r.batch==='all'?'Materi semua batch':'Materi '+batch.name),element('span','action','Buka materi ↗'));return a;
}
function renderResources(){
  if(!catalog||!batch)return;
  const week=Number($('week-filter').value),query=$('search').value.trim().toLowerCase();
  const rs=getResources(catalog,batch.id).filter(r=>{
    const w=weekly(r) && catalog.weeks.find(w=>w.id===r.week);
    return (!week || w.id===week) && [displayTitle(r),folders[category(r)],RESOURCE_TYPES[r.type],
      w && w.title,w && 'week '+two(r.week)].some(t=>t && t.toLowerCase().includes(query));
  }).sort((a,b)=>series(a).localeCompare(series(b),'en',{numeric:true}));
  set('material-count',rs.length+' materi tersedia');
  const extra=$('extra-material');
  extra.replaceChildren();
  for(const key of ['recording','slides','ebook',...Object.keys(folders)]){
    const items=rs.filter(r=>category(r)===key);
    let grid=$('grid-'+key);
    if(folders[key]){
      if(!items.length)continue;
      const section=element('div','library-section'),heading=element('h3','',folders[key]);
      section.id=key;
      heading.append(element('span','count','('+items.length+')'));
      grid=element('div','resource-grid');
      section.append(heading,grid);extra.append(section);
    }else set('count-'+key,'('+items.length+')');
    grid.replaceChildren(...(items.length?items.map(materialCard):[element('p','empty',week||query?'Tidak ada materi yang sesuai filter.':'Materi belum dirilis.')]));
  }
}
function renderAssignment(){
  const a=batch.assignment;set('assignment-title',a.title);set('assignment-description',a.description);const published=a.status==='published'&&safeUrl(a.url);
  set('assignment-status',published?'TERSEDIA':'LOCKED · BELUM DIRILIS');$('assignment-status').className='status '+(published?'good':'neutral');
  $('assignment-link').hidden=!published;$('assignment-pending').hidden=!!published;
  if(published)$('assignment-link').href=safeUrl(a.url);else $('assignment-link').removeAttribute('href');
  set('booking-copy','Ajukan satu sesi review privat '+catalog.course.bookingMinutes+' menit. Jadwal dikonfirmasi admin berdasarkan ketersediaan mentor.');
  $('booking-form').querySelector('button').disabled=false;
}
function jakartaToday(){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return [parts.year,parts.month,parts.day].join('-');}
$('booking-form').elements.date.min=jakartaToday();
$('booking-form').addEventListener('submit',event=>{
  event.preventDefault();if(!batch||!catalog)return;
  const f=event.currentTarget, name=f.elements.name.value.trim(),date=f.elements.date.value;
  if(!name||date<jakartaToday()){$('booking-status').textContent='Masukkan nama dan tanggal yang tidak lampau.';return;}
  const message=['Halo Admin '+catalog.course.brand+', saya peserta '+catalog.course.title+' ('+batch.name+') ingin mengajukan sesi 1-on-1 ('+catalog.course.bookingMinutes+' menit).','Nama: '+name,'Tanggal usulan: '+formatDate(date),'Mohon konfirmasi ketersediaan jam. Terima kasih.'].join('\n');
  // Let the user review the message in WhatsApp; never send automatically.
  const a=element('a');a.href='https://wa.me/'+catalog.course.adminWhatsApp+'?text='+encodeURIComponent(message);a.target='_blank';a.rel='noopener noreferrer';a.click();set('booking-status','Lanjutkan pengiriman pesan di WhatsApp.');
});
$('batch-select').addEventListener('change',()=>renderBatch($('batch-select').value));
$('search').addEventListener('input',renderResources);$('week-filter').addEventListener('change',renderResources);
$('reset-filter').addEventListener('click',()=>{$('search').value='';$('week-filter').value='0';renderResources();});
async function init(){try{catalog=await loadCatalog();renderCourse();renderBatch(batchFromUrl());}catch(err){$('load-error').hidden=false;set('load-error','Katalog kelas belum dapat dimuat. Silakan refresh atau hubungi admin.');$('weeks').replaceChildren(element('p','empty','Kurikulum tidak tersedia saat ini.'));for(const key of ['recording','slides','ebook'])$('grid-'+key).replaceChildren(element('p','empty','Materi belum dapat dimuat.'));console.error(err);}}
init();
