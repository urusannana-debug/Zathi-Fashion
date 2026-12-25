(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const photoIds=[5864,5871,5872,5873,5874,5889,5890,5891,5892,5894,5895,5896,5897,5898,5899,5900,5901,5902,5903,5904,5906,5907,5909,5910,5911,5912,5922,5927,5928,5933,5941,5942,5943,5944,5945,5947,5950,5953,5954,5955,5961,5969,5970,5972,5975,5977,5978,5980,5983,5984];
  const zp = n => 'assets/zathi/IMG_'+n+'.jpg';
  const seed = () => ({
    products:[
      {id:'zathi-outer',name:'Outer Hitam Zathi',category:'Outer',price:0,stock:0,images:[5903,5970,5953,5961,5897,5944].map(zp),description:'Outer hitam panjang dengan detail tekstur pada lengan dan bagian bawah.',example:false},
      {id:'sample-jacket',name:'City Jacket',category:'Jaket',price:895000,stock:8,images:['assets/blazer.jpg'],description:'Contoh produk jaket untuk demonstrasi katalog.',example:true},
      {id:'sample-shirt',name:'Classic Shirt',category:'Kemeja',price:475000,stock:12,images:['assets/shirt.jpg'],description:'Contoh produk kemeja untuk demonstrasi katalog.',example:true},
      {id:'sample-bag',name:'Everyday Bag',category:'Aksesori',price:1250000,stock:5,images:['assets/bag.jpg'],description:'Contoh produk tas untuk demonstrasi katalog.',example:true},
      {id:'sample-coat',name:'Tailored Coat',category:'Outer',price:1490000,stock:6,images:['assets/dress.jpg'],description:'Contoh produk mantel untuk demonstrasi katalog.',example:true},
      {id:'sample-studio',name:'Studio Jacket',category:'Jaket',price:975000,stock:7,images:['assets/coat.jpg'],description:'Contoh produk jaket untuk demonstrasi katalog.',example:true},
      {id:'sample-shoes',name:'Pointed Heels',category:'Aksesori',price:790000,stock:4,images:['assets/shoes.jpg'],description:'Contoh produk sepatu untuk demonstrasi katalog.',example:true}
    ],
    favorites:[],cart:{},orders:[],profile:null
  });
  const money = n => n>0?new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n):'Harga belum ditentukan';
  const uid = () => Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
  let state=seed(), db, page='', search='', filter='Semua', sort='baru', selectedImage=0, editing=null, draftImages=[], timer;
  let saveQueue=Promise.resolve();
  function notify(msg){$('toast').textContent=msg;$('toast').classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('visible'),2600);}
  function openDb(){
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB){reject(new Error('Storage unavailable'));return;}
      const req=indexedDB.open('zathi-market',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('data');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  function dbRead(){
    return new Promise((resolve,reject)=>{
      const req=db.transaction('data','readonly').objectStore('data').get('state');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  function persist(){
    const snapshot=structuredClone(state);
    saveQueue=saveQueue.then(()=>new Promise((resolve,reject)=>{
      if(!db){try{localStorage.setItem('zathi-market-state',JSON.stringify(snapshot));resolve();}catch(e){reject(e);}return;}
      const tx=db.transaction('data','readwrite');
      tx.objectStore('data').put(snapshot,'state');
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    })).catch(()=>notify('Penyimpanan gagal. Perubahan mungkin hilang saat halaman ditutup.'));
    return saveQueue;
  }
  const find = id => state.products.find(p=>p.id===id);
  const cartItems = () => Object.entries(state.cart).map(([id,qty])=>({p:find(id),qty})).filter(x=>x.p&&x.qty>0);
  const total = () => cartItems().reduce((sum,x)=>sum+x.p.price*x.qty,0);
  const isAdmin = () => state.profile?.role==='admin';
  const myOrders = () => state.profile?state.orders.filter(o=>o.owner===state.profile.key):[];
  const go = route => {if(location.hash==='#/'+route)render();else location.hash='#/'+route;};
  const btn = (label,route,primary=false) => '<a class="btn '+(primary?'primary':'')+'" href="#/'+route+'">'+label+'</a>';
  const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 9c0 4-5 8-8 11-3-3-8-7-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3Z"/></svg>';
  function card(p){
    const main=p.images[0]||zp(5903), alt=p.images[1];
    return '<article class="card"><div class="card-photo"><a href="#/produk/'+esc(p.id)+'"><img src="'+esc(main)+'" alt="'+esc(p.name)+'" loading="lazy" width="750" height="1000">'+(alt?'<img class="alt" src="'+esc(alt)+'" alt="" loading="lazy" width="750" height="1000">':'')+'</a><button class="heart" data-favorite="'+esc(p.id)+'" aria-label="Favorit '+esc(p.name)+'" aria-pressed="'+state.favorites.includes(p.id)+'">'+heart+'</button></div><div class="card-info"><p class="tag">'+esc(p.category)+(p.example?' · Produk contoh':'')+'</p><a href="#/produk/'+esc(p.id)+'"><h3>'+esc(p.name)+'</h3></a><p>'+money(p.price)+'</p></div></article>';
  }
  function grid(list){return list.length?'<div class="grid">'+list.map(card).join('')+'</div>':'<p class="empty">Belum ada produk yang sesuai.</p>';}
  function heading(title,desc=''){return '<div class="page-title"><h2>'+title+'</h2>'+(desc?'<p>'+desc+'</p>':'')+'</div>';}
  function home(){
    return '<section class="hero"><div class="hero-copy"><div class="eyebrow">Koleksi Ramadhan 2027</div><h1>Ramadhan<br>Edit</h1><p>Siluet hitam dan detail bertekstur dalam koleksi Ramadhan Zathi.</p>'+btn('Belanja koleksi','toko',true)+'</div><div class="hero-image"><img src="'+zp(5897)+'" alt="Editorial koleksi Ramadhan Zathi" fetchpriority="high" width="1400" height="1050"><div class="hero-caption"><span>Zathi</span><span>Ramadhan Collection</span></div></div></section><section class="section"><div class="section-head"><h2>Koleksi pilihan</h2>'+btn('Lihat semua di toko','toko')+'</div>'+grid(state.products.slice(0,4))+'</section><section class="section editorial"><img src="'+zp(5953)+'" alt="Detail tekstur koleksi Zathi" loading="lazy" width="1050" height="1400"><div><div class="eyebrow">Editorial Zathi</div><h2>Detail dalam<br>setiap tekstur.</h2><p>Kenali garis dan tekstur koleksi Ramadhan.</p>'+btn('Lihat koleksi','toko')+'</div></section>';
  }
  function categories(){return ['Semua',...new Set(state.products.map(p=>p.category))];}
  function filtered(){
    let list=state.products.filter(p=>(filter==='Semua'||p.category===filter)&&p.name.toLowerCase().includes(search.toLowerCase()));
    if(sort==='murah')list.sort((a,b)=>a.price-b.price);
    if(sort==='mahal')list.sort((a,b)=>b.price-a.price);
    if(sort==='nama')list.sort((a,b)=>a.name.localeCompare(b.name));
    return list;
  }
  function shop(){
    return '<section class="section">'+heading('Toko Zathi','Katalog busana dan aksesori.')+'<div class="toolbar"><input id="shopSearch" type="search" placeholder="Cari produk" aria-label="Cari produk" value="'+esc(search)+'"><select id="categoryFilter" aria-label="Kategori">'+categories().map(c=>'<option '+(c===filter?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select><select id="sortFilter" aria-label="Urutkan"><option value="baru">Terbaru</option><option value="murah">Harga terendah</option><option value="mahal">Harga tertinggi</option><option value="nama">Nama A sampai Z</option></select></div><div id="shopGrid">'+grid(filtered())+'</div></section>';
  }
  function detail(id){
    const p=find(id);if(!p)return missing();
    selectedImage=0;
    return '<section class="section"><div class="eyebrow">Toko / '+esc(p.category)+'</div><div class="detail-layout"><div><img id="detailImage" class="detail-main" src="'+esc(p.images[0])+'" alt="'+esc(p.name)+'" width="750" height="1000"><div class="thumbs">'+p.images.map((src,i)=>'<button data-image-index="'+i+'" data-product="'+esc(id)+'" aria-label="Foto '+(i+1)+'" aria-pressed="'+(i===0)+'"><img src="'+esc(src)+'" alt="" loading="lazy"></button>').join('')+'</div></div><div class="detail-copy"><p class="tag">'+esc(p.category)+(p.example?' · Produk contoh':'')+'</p><h2>'+esc(p.name)+'</h2><p>'+money(p.price)+'</p><p class="muted">'+esc(p.description)+'</p><p>Stok '+p.stock+'</p><div class="row"><button class="btn primary" data-add="'+esc(id)+'" '+(p.stock<=0||p.price<=0?'disabled':'')+'>Tambah ke keranjang</button><button class="btn" data-favorite="'+esc(id)+'">'+(state.favorites.includes(id)?'Hapus favorit':'Simpan favorit')+'</button></div>'+(p.price<=0?'<p class="notice">Harga dan stok belum diatur oleh admin.</p>':'')+'</div></div></section>';
  }
  function missing(){return '<section class="section">'+heading('Halaman tidak ditemukan')+btn('Kembali ke toko','toko')+'</section>';}
  function favorites(){return '<section class="section">'+heading('Favorit')+grid(state.products.filter(p=>state.favorites.includes(p.id)))+'</section>';}
  function cart(){
    const items=cartItems();
    return '<section class="section">'+heading('Keranjang')+(items.length?'<div class="checkout-layout"><div>'+items.map(({p,qty})=>'<div class="list-row"><img src="'+esc(p.images[0])+'" alt=""><div class="grow"><h3>'+esc(p.name)+'</h3><p>'+money(p.price)+'</p><div class="row"><button class="btn" data-qty="'+esc(p.id)+'" data-delta="-1">−</button><span>'+qty+'</span><button class="btn" data-qty="'+esc(p.id)+'" data-delta="1">+</button><button class="small" data-remove="'+esc(p.id)+'">Hapus</button></div></div></div>').join('')+'</div><div class="box stack"><h3>Total</h3><p>'+money(total())+'</p>'+btn('Checkout','checkout',true)+'</div></div>':'<p class="empty">Keranjang masih kosong.</p>'+btn('Buka toko','toko',true))+'</section>';
  }
  function checkout(){
    if(!cartItems().length)return cart();
    if(!state.profile)return '<section class="section">'+heading('Checkout')+'<p class="notice">Masuk ke profil demo pelanggan untuk membuat pesanan lokal.</p>'+btn('Buka akun','akun',true)+'</section>';
    return '<section class="section">'+heading('Checkout','Simulasi pesanan lokal tanpa pembayaran.')+'<form id="checkoutForm" class="box stack"><label for="shipName">Nama penerima</label><input id="shipName" name="name" required maxlength="100" value="'+esc(state.profile.name)+'"><label for="shipAddress">Alamat contoh</label><textarea id="shipAddress" name="address" required maxlength="300"></textarea><p>Total <strong>'+money(total())+'</strong></p><button class="btn primary" type="submit">Buat pesanan simulasi</button></form></section>';
  }
  function orders(){
    const list=myOrders();
    return '<section class="section">'+heading('Order','Riwayat pesanan profil pada perangkat ini.')+(!state.profile?'<p class="notice">Masuk ke profil demo untuk melihat riwayat.</p>'+btn('Buka akun','akun',true):list.length?list.map(orderRow).join(''):'<p class="empty">Belum ada pesanan.</p>'+btn('Belanja di toko','toko',true))+'</section>';
  }
  function orderRow(o){
    return '<div class="list-row"><div class="grow"><h3>'+esc(o.id)+'</h3><p>'+esc(o.date)+' · '+esc(o.status)+'</p><p>'+o.items.map(x=>esc(x.name)+' × '+x.qty).join(', ')+'</p><p>'+money(o.total)+'</p></div></div>';
  }
  function account(){
    return '<section class="section">'+heading('Akun Zathi')+'<div class="box stack"><p class="notice">Mode demo lokal. Pilihan profil tidak memverifikasi identitas dan hanya berlaku di browser ini.</p>'+(state.profile?'<h3>'+esc(state.profile.name)+'</h3><p>Profil '+(isAdmin()?'admin':'pelanggan')+'</p><div class="row">'+btn('Order saya','order')+(isAdmin()?btn('Dashboard admin','admin',true):'')+'<button class="btn" id="signOut">Keluar profil</button></div>':'')+'<form id="profileForm" class="stack"><h3>Masuk profil demo</h3><label for="profileName">Nama profil</label><input id="profileName" name="name" required maxlength="80" placeholder="Nama pelanggan atau admin"><label for="profileRole">Jenis profil</label><select id="profileRole" name="role"><option value="customer">Pelanggan</option><option value="admin">Admin</option></select><button type="submit" class="btn primary">Masuk demo</button></form></div></section>';
  }
  function admin(){
    if(!isAdmin())return '<section class="section">'+heading('Dashboard admin')+'<p class="notice">Pilih profil admin demo di halaman akun.</p>'+btn('Buka akun','akun',true)+'</section>';
    return '<section class="section">'+heading('Dashboard admin','Kelola katalog dan pesanan lokal.')+'<div class="admin-grid"><div class="box"><div class="section-head"><h3>Produk</h3><button class="btn primary" data-new="1">Tambah produk</button></div>'+state.products.map(p=>'<div class="list-row"><img src="'+esc(p.images[0])+'" alt=""><div class="grow"><h3>'+esc(p.name)+'</h3><p>'+money(p.price)+' · Stok '+p.stock+'</p><div class="row"><button class="small" data-edit="'+esc(p.id)+'">Edit</button><button class="small" data-delete="'+esc(p.id)+'">Hapus</button></div></div></div>').join('')+'</div><div id="adminFormArea" class="box"><h3>Pengelolaan produk</h3><p class="muted">Tambah produk atau pilih Edit untuk mengubah data.</p></div></div><div class="box" style="margin-top:24px"><h3>Semua order</h3>'+(state.orders.length?state.orders.map(o=>orderRow(o)+'<label>Status '+esc(o.id)+' <select data-status="'+esc(o.id)+'">'+['Baru','Diproses','Dikirim','Selesai','Dibatalkan'].map(s=>'<option '+(s===o.status?'selected':'')+'>'+s+'</option>').join('')+'</select></label>').join(''):'<p class="empty">Belum ada order.</p>')+'</div></section>';
  }
  function imageChoices(){
    return '<div class="thumbs">'+draftImages.map((src,i)=>'<button type="button" data-drop-image="'+i+'" aria-label="Hapus foto '+(i+1)+'"><img src="'+esc(src)+'" alt=""><span class="small">Hapus</span></button>').join('')+'</div>';
  }
  function editForm(id){
    if(!isAdmin())return;
    const p=id?find(id):null;
    editing=p?.id||null;draftImages=p?[...p.images]:[];
    $('adminFormArea').innerHTML='<h3>'+(p?'Edit produk':'Tambah produk')+'</h3><form id="productForm" class="stack"><label for="editName">Nama produk</label><input id="editName" name="name" required maxlength="80" value="'+esc(p?.name||'')+'"><label for="editCategory">Kategori</label><input id="editCategory" name="category" required maxlength="40" value="'+esc(p?.category||'')+'"><label for="editPrice">Harga (IDR)</label><input id="editPrice" name="price" type="number" min="0" step="1" required value="'+(p?.price||0)+'"><label for="editStock">Stok</label><input id="editStock" name="stock" type="number" min="0" step="1" required value="'+(p?.stock||0)+'"><label for="editDescription">Deskripsi</label><textarea id="editDescription" name="description" maxlength="1000">'+esc(p?.description||'')+'</textarea><label for="uploadImages">Unggah foto produk</label><input id="uploadImages" type="file" accept="image/*" multiple><p class="tag">Foto pertama menjadi foto utama. Pilih foto dari koleksi Zathi atau unggah foto baru.</p><div id="chosenImages">'+imageChoices()+'</div><details><summary>Pilih dari foto Zathi</summary><div class="sample-photos">'+photoIds.map(n=>'<button type="button" data-pick-photo="'+n+'" aria-label="Pilih foto '+n+'" aria-pressed="'+draftImages.includes(zp(n))+'"><img src="'+zp(n)+'" alt="" loading="lazy"></button>').join('')+'</div></details><label class="row"><input name="example" type="checkbox" '+(p?.example?'checked':'')+'> Tandai sebagai produk contoh</label><button class="btn primary" type="submit">Simpan produk</button><button type="button" class="btn" data-cancel="1">Batal</button></form>';
    $('adminFormArea').scrollIntoView({block:'nearest',behavior:'auto'});
  }
  function refreshChoices(){
    $('chosenImages').innerHTML=imageChoices();
    document.querySelectorAll('[data-pick-photo]').forEach(b=>b.setAttribute('aria-pressed',String(draftImages.includes(zp(b.dataset.pickPhoto)))));
  }
  function resizeImage(file){
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(file), img=new Image();
      img.onload=()=>{
        try{
          const scale=Math.min(1,1400/Math.max(img.width,img.height));
          const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
          canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
          resolve(canvas.toDataURL('image/jpeg',.85));
        }catch(e){reject(e);}finally{URL.revokeObjectURL(url);}
      };
      img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Foto tidak dapat dibaca.'));};
      img.src=url;
    });
  }
  function render(){
    const parts=location.hash.replace(/^#\/?/,'').split('/');
    page=parts[0]||'beranda';
    const pages={beranda:home,toko:shop,order:orders,akun:account,admin,favorit:favorites,keranjang:cart,checkout};
    $('main').innerHTML=page==='produk'?detail(parts[1]):(pages[page]||missing)();
    $('adminNav').hidden=!isAdmin();
    $('accountNav').textContent=state.profile?'Akun':'Login / Akun';
    document.querySelectorAll('[data-page]').forEach(a=>{
      if(a.dataset.page===page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    });
    $('cartCount').textContent=Object.values(state.cart).reduce((a,b)=>a+b,0);
    $('nav').classList.remove('open');$('menu').setAttribute('aria-expanded','false');
    if(page==='toko')$('sortFilter').value=sort;
    document.title='ZATHI | '+({beranda:'Beranda',toko:'Toko',order:'Order',akun:'Akun',admin:'Admin',produk:'Detail produk',keranjang:'Keranjang',checkout:'Checkout',favorit:'Favorit'}[page]||'Halaman');
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&window.gsap){
      gsap.from('.hero-copy h1,.page-title h2',{y:10,opacity:0,duration:.4,clearProps:'all'});
      if(window.ScrollTrigger){
        gsap.registerPlugin(ScrollTrigger);
        document.querySelectorAll('.card').forEach((el,i)=>gsap.from(el,{scrollTrigger:{trigger:el,start:'top 98%',once:true},y:10,opacity:0,duration:.4,delay:(i%4)*.035,clearProps:'all'}));
      }
    }
  }
  function refreshShop(){
    if(page==='toko')$('shopGrid').innerHTML=grid(filtered());
  }
  $('menu').onclick=()=>{const open=$('nav').classList.toggle('open');$('menu').setAttribute('aria-expanded',String(open));};
  $('searchButton').onclick=()=>{search='';filter='Semua';go('toko');setTimeout(()=>$('shopSearch')?.focus(),0);};
  $('closeDialog').onclick=()=>$('dialog').close();
  document.addEventListener('click',e=>{
    if(e.target.closest('.skip')){e.preventDefault();$('main').focus();return;}
    const b=e.target.closest('button,a');if(!b)return;
    const d=b.dataset;
    if(d.favorite){
      const has=state.favorites.includes(d.favorite);
      state.favorites=has?state.favorites.filter(id=>id!==d.favorite):[...state.favorites,d.favorite];
      persist();render();notify(has?'Dihapus dari favorit.':'Disimpan ke favorit.');
    }
    if(d.add){
      const p=find(d.add);if(!p||p.price<=0)return;
      if((state.cart[p.id]||0)>=p.stock){notify('Stok tidak mencukupi.');return;}
      state.cart[p.id]=(state.cart[p.id]||0)+1;persist();render();notify('Produk masuk keranjang.');
    }
    if(d.qty){
      const p=find(d.qty), qty=(state.cart[d.qty]||0)+Number(d.delta);
      if(p&&qty>p.stock){notify('Stok tidak mencukupi.');return;}
      if(qty<=0)delete state.cart[d.qty];else state.cart[d.qty]=qty;
      persist();render();
    }
    if(d.remove){delete state.cart[d.remove];persist();render();}
    if(d.imageIndex!==undefined){
      const p=find(d.product);if(!p)return;
      selectedImage=Number(d.imageIndex);$('detailImage').src=p.images[selectedImage];
      document.querySelectorAll('[data-image-index]').forEach(x=>x.setAttribute('aria-pressed',String(Number(x.dataset.imageIndex)===selectedImage)));
    }
    if(b.id==='signOut'){state.profile=null;persist();render();notify('Profil ditutup.');}
    if(d.new)editForm(null);
    if(d.edit)editForm(d.edit);
    if(d.cancel){editing=null;draftImages=[];render();}
    if(d.pickPhoto){
      const src=zp(d.pickPhoto);
      draftImages=draftImages.includes(src)?draftImages.filter(x=>x!==src):[...draftImages,src];
      refreshChoices();
    }
    if(d.dropImage!==undefined){draftImages.splice(Number(d.dropImage),1);refreshChoices();}
    if(d.delete&&isAdmin()){
      const p=find(d.delete);if(!p)return;
      if(!confirm('Hapus produk '+p.name+' dari katalog lokal?'))return;
      state.products=state.products.filter(x=>x.id!==p.id);state.favorites=state.favorites.filter(id=>id!==p.id);
      delete state.cart[p.id];persist();render();notify('Produk dihapus.');
    }
  });
  document.addEventListener('input',e=>{
    if(e.target.id==='shopSearch'){search=e.target.value;refreshShop();}
  });
  document.addEventListener('change',async e=>{
    if(e.target.id==='categoryFilter'){filter=e.target.value;refreshShop();}
    if(e.target.id==='sortFilter'){sort=e.target.value;refreshShop();}
    if(e.target.id==='uploadImages'){
      const files=[...e.target.files];if(!files.length)return;
      try{
        const images=await Promise.all(files.map(resizeImage));
        if(!$('chosenImages'))return;
        draftImages.push(...images);refreshChoices();notify('Foto ditambahkan.');
      }catch{notify('Foto gagal dibaca. Gunakan JPEG, PNG, atau WebP.');}
      e.target.value='';
    }
    if(e.target.dataset.status&&isAdmin()){
      const order=state.orders.find(o=>o.id===e.target.dataset.status);
      if(order){order.status=e.target.value;persist();notify('Status order diperbarui.');}
    }
  });
  document.addEventListener('submit',e=>{
    const id=e.target.id;
    if(!['profileForm','productForm','checkoutForm'].includes(id))return;
    e.preventDefault();const form=new FormData(e.target);
    if(id==='profileForm'){
      const name=String(form.get('name')).trim(), role=String(form.get('role'));
      if(!name||!['customer','admin'].includes(role))return;
      state.profile={name,role,key:role+':'+name.toLowerCase()};persist();
      notify('Profil demo aktif.');go(role==='admin'?'admin':'akun');
    }
    if(id==='productForm'&&isAdmin()){
      if(!draftImages.length){notify('Tambahkan minimal satu foto produk.');return;}
      const name=String(form.get('name')).trim(), category=String(form.get('category')).trim();
      if(!name||!category)return;
      const p={id:editing||uid(),name,category,price:Math.max(0,Math.floor(Number(form.get('price'))||0)),stock:Math.max(0,Math.floor(Number(form.get('stock'))||0)),description:String(form.get('description')).trim(),images:[...draftImages],example:form.has('example')};
      if(editing)state.products=state.products.map(x=>x.id===editing?p:x);else state.products.unshift(p);
      editing=null;draftImages=[];persist();render();notify('Produk disimpan.');
    }
    if(id==='checkoutForm'){
      const items=cartItems();
      if(!state.profile||!items.length)return;
      if(items.some(({p,qty})=>p.stock<qty||p.price<=0)){notify('Periksa kembali harga dan stok.');go('keranjang');return;}
      const order={id:'ZT-'+uid().toUpperCase(),owner:state.profile.key,date:new Date().toLocaleDateString('id-ID'),status:'Baru',total:total(),items:items.map(({p,qty})=>({id:p.id,name:p.name,qty,price:p.price}))};
      items.forEach(({p,qty})=>{p.stock-=qty;});state.orders.unshift(order);state.cart={};persist();notify('Order simulasi tercatat.');go('order');
    }
  });
  window.addEventListener('hashchange',render);
  $('year').textContent=new Date().getFullYear();
  async function init(){
    try{db=await openDb();const stored=await dbRead();if(stored)state=stored;}
    catch{try{const stored=JSON.parse(localStorage.getItem('zathi-market-state'));if(stored)state=stored;}catch{}}
    render();
  }
  init();
})();
