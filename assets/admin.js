import {RESOURCE_TYPES,BATCH_STATUS,SESSION_STATUS,two,slug,uniqueId,validateCatalog,loadCatalog,getSession,inferResource} from './catalog.js';
const $=id=>document.getElementById(id);
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
const KEY='pct-level01-catalog-draft-v1';
let data,base,tab='course',openId='',resourceWeek='0',resourceBatch='',resourceQuery='',dirty=false;
function say(message,err=false){$('admin-info').textContent=message;$('admin-info').classList.toggle('error',err);}
function setState(){
  $('draft-state').textContent=dirty?'Draft lokal / belum dipublikasikan':'Katalog publik / belum diubah';
  $('draft-state').className='status '+(dirty?'':'neutral');
}
function persist(){
  dirty=true;setState();
  try{localStorage.setItem(KEY,JSON.stringify({base,data}));}
  catch{say('Draft tidak bisa disimpan permanen di browser. Unduh katalog sebelum menutup halaman.',true);}
}
function button(label,handler,cls='btn small'){const b=make('button',cls,label);b.type='button';b.addEventListener('click',handler);return b;}
function field(label,value,setter,opt={}){
  const l=make('label',opt.wide?'wide':'',label);let input;
  if(opt.options){input=make('select');for(const [v,t] of opt.options)input.append(new Option(t,String(v)));input.value=String(value??'');}
  else if(opt.textarea){input=make('textarea');input.value=value??'';input.rows=opt.rows||4;}
  else{input=make('input');input.type=opt.type||'text';input.value=value??'';if(opt.placeholder)input.placeholder=opt.placeholder;if(opt.min!==undefined)input.min=opt.min;if(opt.max!==undefined)input.max=opt.max;if(opt.readOnly)input.readOnly=true;}
  if(!opt.readOnly)input.addEventListener(opt.options||opt.type==='date'?'change':'input',()=>{setter(opt.number?Number(input.value):input.value);persist();if(opt.onChange)opt.onChange();});
  l.append(input);return l;
}
function check(label,value,setter){const l=make('label','check-holder wide');const input=make('input');input.type='checkbox';input.checked=value;input.addEventListener('change',()=>{setter(input.checked);persist();});l.append(input,document.createTextNode(label));return l;}
const opts=obj=>Object.entries(obj);
const weekOptions=()=>data.weeks.slice().sort((a,b)=>a.id-b.id).map(w=>[w.id,'Week '+two(w.id)+' — '+w.title]);
const batchOptions=()=>data.batches.map(b=>[b.id,b.name]);
function details(id,label){
  const d=make('details','edit-item');d.open=openId===id;d.append(make('summary','',label));d.addEventListener('toggle',()=>{if(d.open)openId=id;});return d;
}
function grid(){return make('div','form-grid');}
function header(title,help){const p=$('panel');p.replaceChildren(make('h2','',title));if(help)p.append(make('p','help',help));return p;}
function update(o,k,v){o[k]=v;}
function renderCourse(){
  const p=header('Pengaturan kelas','Pengaturan global berlaku untuk semua batch. Batch default menentukan halaman awal ketika peserta tidak memilih batch.');
  const c=data.course,g=grid();g.append(
    field('Brand',c.brand,v=>update(c,'brand',v)),
    field('Nama program',c.title,v=>update(c,'title',v)),
    field('Level',c.level,v=>update(c,'level',v)),
    field('Nomor WhatsApp admin (kode negara, angka saja)',c.adminWhatsApp,v=>update(c,'adminWhatsApp',v)),
    field('Durasi sesi mentoring (menit)',c.bookingMinutes,v=>update(c,'bookingMinutes',v),{type:'number',number:true,min:1,max:240}),
    field('Batch default',data.activeBatch,v=>data.activeBatch=v,{options:batchOptions()}),
    field('Deskripsi kelas',c.description,v=>update(c,'description',v),{textarea:true,wide:true})
  );p.append(g);
}
function addBatch(){
  const id=uniqueId('batch-'+two(data.batches.length+1),data.batches.map(b=>b.id));
  const original=data.batches.find(b=>b.id===data.activeBatch)||data.batches[0];
  data.batches.push({id,name:'Batch '+two(data.batches.length+1),status:'upcoming',startDate:'',announcement:'',sessions:data.weeks.map(w=>({week:w.id,date:'',status:'upcoming'})),assignment:{title:original?.assignment?.title||'Tugas akhir',description:original?.assignment?.description||'',status:'pending',url:''}});
  openId=id;persist();render();
}
function removeBatch(b){
  if(data.batches.length===1||data.activeBatch===b.id){say('Tidak bisa menghapus batch default atau satu-satunya batch. Ganti batch default dahulu.',true);return;}
  if(data.resources.some(r=>r.batch===b.id)){say('Batch masih memiliki materi khusus. Pindahkan atau hapus materi dulu.',true);return;}
  if(confirm('Hapus '+b.name+' dari draft?')){data.batches=data.batches.filter(x=>x!==b);persist();render();}
}
function renderBatches(){
  const p=header('Batch & jadwal','Buat batch baru tanpa menyalin HTML. Materi dengan scope “Semua batch” langsung tersedia; rekaman batch lama tetap terpisah.');p.append(button('+ Buat batch baru',addBatch,'btn primary mb'));
  const list=make('div','edit-list');for(const b of data.batches){
    const d=details(b.id,b.name+' · '+BATCH_STATUS[b.status]+(b.id===data.activeBatch?' · DEFAULT':'')),g=grid();
    g.append(field('ID batch (permalink)',b.id,()=>{},{readOnly:true}),field('Nama batch',b.name,v=>b.name=v),field('Status batch',b.status,v=>b.status=v,{options:opts(BATCH_STATUS)}),field('Tanggal mulai',b.startDate,v=>b.startDate=v,{type:'date'}),field('Pengumuman',b.announcement,v=>b.announcement=v,{textarea:true,wide:true}));d.append(g);
    const acts=make('div','admin-actions');acts.append(button('Jadikan batch default',()=>{data.activeBatch=b.id;persist();render();}),button('Hapus batch',()=>removeBatch(b),'btn small danger'));d.append(acts,make('h3','','Jadwal per week'));
    for(const w of data.weeks.slice().sort((a,b)=>a.id-b.id)){
      const row=make('div','session-row');row.append(make('span','','Week '+two(w.id)+' — '+w.title));
      function setSession(k,v){let s=b.sessions.find(s=>s.week===w.id);if(!s){s={week:w.id,date:'',status:'upcoming'};b.sessions.push(s);}s[k]=v;}
      const s=getSession(b,w.id);
      row.append(field('Tanggal sesi',s.date,v=>setSession('date',v),{type:'date'}),field('Status sesi',s.status,v=>setSession('status',v),{options:opts(SESSION_STATUS)}));d.append(row);
    }
    d.append(make('h3','mb','Tugas akhir'));const a=b.assignment,ag=grid();
    ag.append(field('Status publikasi',a.status,v=>a.status=v,{options:[['pending','Belum dirilis'],['published','Terbit']]}),field('Judul',a.title,v=>a.title=v),field('Deskripsi',a.description,v=>a.description=v,{textarea:true,wide:true}),field('Tautan panduan / form (HTTPS atau path file)',a.url,v=>a.url=v,{wide:true,placeholder:'https://… atau tugas-akhir.html'}));d.append(ag);list.append(d);
  }p.append(list);
}
function addResource(overrides={}){
  const week=Number(resourceWeek)||data.weeks[0].id,type=overrides.type||'slides',id=uniqueId('w'+two(week)+'-'+type,data.resources.map(r=>r.id));
  const r={id,week,type,title:'Materi baru',url:'',batch:resourceBatch||'all',published:false,...overrides};r.id=uniqueId(r.id,data.resources.map(x=>x.id));data.resources.push(r);openId=r.id;resourceWeek=String(r.week);resourceBatch='';resourceQuery='';persist();return r;
}
function fileType(name){const ext=name.split('.').pop().toLowerCase();return ['ppt','pptx'].includes(ext)?'slides':ext==='pdf'?'ebook':['mp4','webm','mov'].includes(ext)?'recording':'other';}
function addFileEntries(files){
  if(!files.length)return;
  let added=0;
  for(const f of files){
    const week=Number(resourceWeek)||data.weeks[0].id,type=fileType(f.name);
    if(data.resources.some(r=>r.url===f.name&&r.week===week)){continue;}
    addResource({week,type,title:f.name.replace(/\.[^.]+$/,'').replace(/[-_]+/g,' '),url:f.name,batch:type==='recording'?data.activeBatch:'all',published:false});added++;
  }
  render();say(added+' entri draft ditambahkan. Upload file dengan nama yang sama ke root repo, cek link, lalu centang Terbitkan sebelum commit katalog.');
}

async function scanRepository(event){
  const btn=event.currentTarget;btn.disabled=true;
  say('Memeriksa file di repository publik. Materi baru akan masuk sebagai draft.');
  try{
    const res=await fetch('https://api.github.com/repos/goozzziiii/trading-foundation-lvl1/git/trees/main?recursive=1',{cache:'no-cache'});
    if(!res.ok)throw Error('GitHub API HTTP '+res.status);
    const obj=await res.json();if(!Array.isArray(obj.tree))throw Error('Daftar file tidak valid.');
    const existing=new Set(data.resources.map(r=>r.url));let n=0,unassigned=0;
    const allowed=obj.tree.filter(e=>e.type==='blob'&&(e.path.split('/').length===1||e.path.startsWith('materials/')));
    for(const e of allowed){
      if(existing.has(e.path))continue;
      const r=inferResource(e.path,data.weeks,data.activeBatch);if(!r)continue;
      if(!r.week){r.week=Number(resourceWeek)||data.weeks[0].id;unassigned++;}
      addResource(r);existing.add(e.path);n++;
    }
    resourceWeek='0';resourceBatch='';resourceQuery='';render();
    say(n+' file baru ditemukan dan ditambahkan sebagai draft. '+(unassigned?unassigned+' file tidak punya nomor week yang dikenali; cek week-nya. ':'')+(obj.truncated?'Daftar GitHub terpotong; gunakan input manual untuk sisanya. ':'')+'Periksa judul, kategori, batch, dan centang Terbitkan.');
  }catch(e){say('Scan tidak tersedia: '+e.message+'. Gunakan Tambah materi atau Tambah dari nama file. Portal peserta tidak bergantung pada API ini.',true);}
  finally{btn.disabled=false;}
}

function renderResources(){
  const p=header('Materi pembelajaran','Masukkan URL HTTPS (Canva, Drive, Zoom, dan lainnya) atau path yang sama persis dengan file di repository. Untuk file baru, upload dahulu, baru terbitkan katalog.');
  const actions=make('div','admin-actions');actions.append(button('+ Tambah materi',()=>{addResource();render();},'btn primary'),button('Scan file GitHub',scanRepository));
  const file=make('input');file.type='file';file.multiple=true;file.hidden=true;file.addEventListener('change',()=>addFileEntries(Array.from(file.files)));actions.append(button('Tambah dari nama file',()=>file.click()),file);p.append(actions);
  const filters=grid();filters.append(field('Filter week',resourceWeek,v=>resourceWeek=v,{options:[['0','Semua week'],...weekOptions()],onChange:render}),field('Filter batch',resourceBatch,v=>resourceBatch=v,{options:[['','Semua scope'],['all','Materi semua batch'],...batchOptions()],onChange:render}));p.append(filters);
  const search=make('input');search.type='search';search.placeholder='Cari judul materi';search.value=resourceQuery;search.className='mb';p.append(search);
  const result=make('div','edit-list');p.append(result);
  function renderList(){
    result.replaceChildren();
    const rs=data.resources.filter(r=>(resourceWeek==='0'||r.week===Number(resourceWeek))&&(!resourceBatch||r.batch===resourceBatch)&&(!resourceQuery||r.title.toLowerCase().includes(resourceQuery.toLowerCase()))).sort((a,b)=>a.week-b.week||a.title.localeCompare(b.title));
    if(!rs.length){result.append(make('p','empty','Belum ada materi pada filter ini.'));return;}
    for(const r of rs){
      const d=details(r.id,'Week '+two(r.week)+' · '+r.title+' · '+(r.published?'TERBIT':'DRAFT')),g=grid();
      g.append(field('Judul',r.title,v=>r.title=v),field('Week',r.week,v=>r.week=v,{options:weekOptions(),number:true}),field('Kategori',r.type,v=>r.type=v,{options:opts(RESOURCE_TYPES)}),field('Scope batch',r.batch,v=>r.batch=v,{options:[['all','Semua batch'],...batchOptions()]}),field('Path file / URL HTTPS',r.url,v=>r.url=v,{wide:true,placeholder:'02-support-resistance.pptx atau https://…'}),check('Terbitkan materi (tampil di portal publik)',r.published,v=>r.published=v));d.append(g);
      const footer=make('div','admin-actions');footer.append(button('Duplikat',()=>{addResource({...r,id:r.id,title:r.title+' (salinan)',published:false});render();}),button('Hapus',()=>{if(confirm('Hapus materi ini dari katalog? File asli di GitHub tidak dihapus.')){data.resources=data.resources.filter(x=>x!==r);persist();render();}},'btn small danger'));d.append(footer);result.append(d);
    }
  }
  search.addEventListener('input',()=>{resourceQuery=search.value;renderList();});renderList();
}
function addWeek(){const id=Math.max(0,...data.weeks.map(w=>w.id))+1;if(id>99){say('Maksimum 99 week.',true);return;}data.weeks.push({id,title:'Modul baru',subtitle:'Subjudul modul',type:'core',topics:['Topik pembelajaran'],target:'Target pembelajaran'});openId='week-'+id;persist();render();}
function removeWeek(w){if(data.weeks.length===1||data.resources.some(r=>r.week===w.id)){say('Week tidak dapat dihapus saat memiliki materi atau merupakan week terakhir.',true);return;}if(confirm('Hapus Week '+two(w.id)+' dan jadwal terkait dari draft?')){data.weeks=data.weeks.filter(x=>x!==w);for(const b of data.batches)b.sessions=b.sessions.filter(s=>s.week!==w.id);persist();render();}}
function renderWeeks(){
  const p=header('Kurikulum','Modul global ini dipakai kembali di seluruh batch. Satu topik per baris; ubah judul, target, atau tambahkan modul baru.');p.append(button('+ Tambah week',addWeek,'btn primary mb'));const list=make('div','edit-list');
  for(const w of data.weeks.slice().sort((a,b)=>a.id-b.id)){const d=details('week-'+w.id,'Week '+two(w.id)+' · '+w.title),g=grid();g.append(field('Judul',w.title,v=>w.title=v),field('Subjudul',w.subtitle,v=>w.subtitle=v),field('Jenis modul',w.type,v=>w.type=v,{options:[['core','Core'],['supporting','Supporting']]}),field('Target',w.target,v=>w.target=v,{wide:true,textarea:true,rows:2}),field('Topik (satu topik per baris)',w.topics.join('\n'),v=>w.topics=v.split('\n').map(x=>x.trim()).filter(Boolean),{wide:true,textarea:true,rows:7}));d.append(g,button('Hapus week',()=>removeWeek(w),'btn small danger'));list.append(d);}p.append(list);
}
function render(){if(!data)return;for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',String(b.dataset.tab===tab));({course:renderCourse,batches:renderBatches,resources:renderResources,weeks:renderWeeks})[tab]();}
function validated(){if(!data)return null;const errors=validateCatalog(data);if(errors.length){say('Perbaiki '+errors.length+' masalah sebelum publikasi:\n• '+errors.join('\n• '),true);return null;}say('Katalog valid. Periksa tautan eksternal dan pastikan file baru sudah di-upload sebelum commit.');return JSON.stringify(data,null,2)+'\n';}
$('validate').addEventListener('click',validated);
$('copy').addEventListener('click',async()=>{const json=validated();if(!json)return;try{await navigator.clipboard.writeText(json);say('JSON tersalin. Buka Edit katalog di GitHub, ganti seluruh isi file, lalu commit.');}catch{say('Clipboard tidak tersedia. Gunakan tombol Unduh catalog.json.',true);}});
$('download').addEventListener('click',()=>{const json=validated();if(!json)return;const url=URL.createObjectURL(new Blob([json],{type:'application/json'})),a=make('a');a.href=url;a.download='catalog.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);say('Katalog diunduh. Upload/ganti data/catalog.json di GitHub agar portal berubah.');});
$('reset-draft').addEventListener('click',async()=>{if(confirm('Buang semua draft lokal dan muat ulang katalog publik?')){try{localStorage.removeItem(KEY);}catch{}location.reload();}});
$('import-json').addEventListener('change',async ev=>{const f=ev.target.files[0];if(!f)return;try{if(f.size>2_000_000)throw Error('File terlalu besar (maksimal 2 MB).');const next=JSON.parse(await f.text()),errors=validateCatalog(next);if(errors.length)throw Error(errors.join('\n'));if(dirty&&!confirm('Ganti draft lokal dengan katalog import?'))return;data=next;persist();openId='';render();say('Katalog berhasil diimport sebagai draft lokal. Belum dipublikasikan.');}catch(e){say('Import gagal: '+e.message,true);}finally{ev.target.value='';}});
for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>{tab=b.dataset.tab;openId='';render();});
async function init(){
  try{
    const live=await loadCatalog();base=JSON.stringify(live);data=live;
    let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY)||'null');}catch{}
    if(saved?.data&&typeof saved.data.course==='object'&&Array.isArray(saved.data.weeks)&&Array.isArray(saved.data.batches)&&Array.isArray(saved.data.resources)){
      if(JSON.stringify(saved.data)===base){try{localStorage.removeItem(KEY);}catch{}}
      else if(saved.base===base){data=saved.data;dirty=true;}
      else if(confirm('Katalog publik berubah sejak draft terakhir. Gunakan draft lama? Pilih Batal untuk memulai dari katalog publik terbaru.')){data=saved.data;dirty=true;say('Draft lama dimuat. Periksa perubahan katalog publik sebelum commit.',true);}else{try{localStorage.removeItem(KEY);}catch{}}
    }
    for(const k of ['validate','copy','download','reset-draft'])$(k).disabled=false;
    setState();render();
  }catch(err){$('admin-error').hidden=false;$('admin-error').textContent='Tidak bisa memuat katalog: '+err.message;console.error(err);}
}
init();
