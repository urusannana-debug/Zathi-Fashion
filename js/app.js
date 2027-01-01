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
  let backend=false, shippingRates=[];
  let saveQueue=Promise.resolve();
  function notify(msg){$('toast').textContent=msg;$('toast').classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('visible'),2600);}
  function openDb(){
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB){reject(new Error('Storage unavailable'));return;}
      const req=indexedDB.open('zathi-supabase-ui',1);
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
  const cartItems = () => Object.entries(state.cart).map(([key,qty])=>{
    if(key.startsWith('v:')){
      const id=key.slice(2), p=state.products.find(x=>x.variants?.some(v=>v.id===id));
      return {p,qty,key,variant:p?.variants.find(v=>v.id===id)};
    }
    return {p:find(key),qty,key};
  }).filter(x=>x.p&&x.qty>0);
  const total = () => cartItems().reduce((sum,x)=>sum+x.p.price*x.qty,0);
  const SUPABASE_URL='https://sezcybcpxftqaviyhhzd.supabase.co';
  const SUPABASE_KEY='sb_publishable_c8OFcQGnT2v2dtdGECdyUw_pnK4JdJr';
  let adminToken=sessionStorage.getItem('zathi-admin-token'), adminOrders=null, adminError='';
  const isAdmin = () => !!adminToken;
  function adminLogout(){adminToken=null;adminOrders=null;sessionStorage.removeItem('zathi-admin-token');}
  async function adminApi(method,body){
    const r=await fetch('/api/admin',{method,headers:{Authorization:'Bearer '+adminToken,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
    const data=await r.json().catch(()=>({}));
    if(r.status===401||r.status===403)adminLogout();
    if(!r.ok)throw new Error(data.error||'Server admin bermasalah.');
    return data;
  }
  async function loadAdmin(){
    try{adminOrders=(await adminApi('GET')).orders;adminError='';}
    catch(e){adminOrders=[];adminError=e.message;}
    render();
  }
  let session=null;
  try{session=JSON.parse(localStorage.getItem('zathi-customer-session'));}catch{}
  async function authCall(path,body){
    const r=await fetch(SUPABASE_URL+'/auth/v1/'+path,{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
    const data=await r.json().catch(()=>({}));
    if(!r.ok)throw Object.assign(new Error(data.msg||data.error_description||'Gagal, coba lagi.'),{status:r.status});
    return data;
  }
  function saveSession(data){
    session={access:data.access_token,refresh:data.refresh_token,expires:Date.now()+data.expires_in*1000,id:data.user.id,name:data.user.user_metadata?.name||data.user.email};
    localStorage.setItem('zathi-customer-session',JSON.stringify(session));
  }
  function useAccountData(owner){
    const old=state.cartOwner||'';
    if(old===owner)return;
    state.saved=state.saved||{};
    state.saved[old]={cart:state.cart,favorites:state.favorites};
    const next=state.saved[owner]||(old===''?state.saved['']:{cart:{},favorites:[]});
    if(old==='')delete state.saved[''];
    state.cart=next.cart;state.favorites=next.favorites;state.cartOwner=owner;
    persist();
  }
  function customerLogout(){session=null;localStorage.removeItem('zathi-customer-session');state.profile=null;state.orders=[];useAccountData('');persist();}
  async function customerToken(){
    if(!session)return null;
    if(Date.now()>session.expires-60000){
      try{saveSession(await authCall('token?grant_type=refresh_token',{refresh_token:session.refresh}));}
      catch(e){if(e.status>=400&&e.status<500)customerLogout();return null;}
    }
    return session.access;
  }
  let myContact={phone:'',address:''};
  document.addEventListener('submit',async e=>{
    if(e.target.id!=='profileDataForm')return;
    e.preventDefault();
    const f=new FormData(e.target);
    try{
      const r=await fetch('/api/profile',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await customerToken()},body:JSON.stringify({phone:f.get('phone'),address:f.get('address')})});
      const data=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(data.error||'Data belum tersimpan.');
      myContact=data;render();notify('Data tersimpan.');
    }catch(err){notify(err.message);}
  });
  async function syncCustomer(){
    myContact={phone:'',address:''};
    const token=await customerToken();
    useAccountData(session?session.id:'');
    if(!session){state.profile=null;state.orders=[];return;}
    state.profile={name:session.name,role:'customer',key:session.id};
    if(!token)return;
    const c=await fetch('/api/profile',{headers:{Authorization:'Bearer '+token}}).catch(()=>null);
    if(c?.ok)myContact=await c.json();
    try{
      const r=await fetch('/api/orders',{headers:{Authorization:'Bearer '+token}});
      if(!r.ok)throw new Error();
      state.orders=(await r.json()).orders.map(o=>({id:o.id,owner:session.id,date:new Date(o.created_at).toLocaleDateString('id-ID'),status:o.status,total:o.total,payment:o.payment,items:o.items}));
      persist();
    }catch{notify('Riwayat order belum bisa dimuat.');}
  }
  document.addEventListener('submit',async e=>{
    const id=e.target.id;
    if(id!=='customerLoginForm'&&id!=='registerForm')return;
    e.preventDefault();
    const f=new FormData(e.target), email=f.get('email'), password=f.get('password');
    try{
      const data=id==='registerForm'
        ?await authCall('signup',{email,password,data:{name:String(f.get('name')).trim()}})
        :await authCall('token?grant_type=password',{email,password});
      if(!data.access_token){e.target.reset();notify('Cek email kamu untuk konfirmasi, lalu login.');return;}
      saveSession(data);
      await syncCustomer();persist();
      adminLogout();
      const check=await fetch('/api/admin',{headers:{Authorization:'Bearer '+session.access}}).catch(()=>null);
      if(check?.ok){
        adminToken=session.access;adminOrders=(await check.json()).orders;adminError='';
        sessionStorage.setItem('zathi-admin-token',adminToken);
        go('admin');
      }else render();
      notify('Berhasil masuk.');
    }catch(err){notify(err.message);}
  });
  document.addEventListener('click',e=>{if(e.target.id==='adminSignOut'){adminLogout();customerLogout();go('akun');}});
  document.addEventListener('change',async e=>{
    const id=e.target.dataset.serverStatus;
    if(!id)return;
    try{await adminApi('PATCH',{id,status:e.target.value});notify('Status order disimpan.');}
    catch(err){notify(err.message);}
    loadAdmin();
  });
  const myOrders = () => state.profile?state.orders.filter(o=>o.owner===state.profile.key):[];
  const go = route => {if(location.hash==='#/'+route)render();else location.hash='#/'+route;};
  const btn = (label,route,primary=false) => '<a class="btn '+(primary?'primary':'')+'" href="#/'+route+'">'+label+'</a>';
  const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 9c0 4-5 8-8 11-3-3-8-7-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3Z"/></svg>';
  function card(p){
    const main=p.images[0]||zp(5903), alt=p.images[1];
    const colors=[...new Set((p.variants||[]).map(v=>v.color).filter(Boolean))];
    return '<article class="card"><div class="card-photo"><a href="#/produk/'+esc(p.id)+'"><img src="'+esc(main)+'" alt="'+esc(p.name)+'" loading="lazy">'+(alt?'<img class="alt" src="'+esc(alt)+'" alt="" loading="lazy">':'')+'</a><button class="heart" data-favorite="'+esc(p.id)+'" aria-label="Favorit '+esc(p.name)+'" aria-pressed="'+state.favorites.includes(p.id)+'">'+heart+'</button></div><div class="card-info"><a href="#/produk/'+esc(p.id)+'"><h3>'+esc(p.name)+'</h3></a><p>'+money(p.price)+'</p><p class="tag">'+esc(colors.join(' / ')||p.category)+(p.example?' · Demo':'')+'</p></div></article>';
  }
  function grid(list){return list.length?'<div class="grid">'+list.map(card).join('')+'</div>':'<p class="empty">Belum ada produk yang sesuai.</p>';}
  function heading(title,desc=''){
    const labels={akun:'Your account',order:'Your orders',admin:'Zathi studio',favorit:'Your collection',keranjang:'Your selection',checkout:'Order details',koleksi:'The edit',tentang:'Our story',kontak:'Customer care'};
    return '<div class="page-title"><p class="overline">'+(labels[page]||'Zathi')+'</p><h2>'+title+'</h2>'+(desc?'<p class="page-description">'+desc+'</p>':'')+'</div>';
  }
  const editorialImage = name => 'assets/figma/' + name + '.png';
  const editorial = {
    hero:'6e0b5c4cbcf21cfb', tailoring:'a6d05098f077b8c8',
    everyday:'1303d34b89ab198a', story:'2d840e4c764fa98d'
  };
  function editorialCard(key,title,subtitle,category){
    return '<a class="collection-card" href="#/toko" data-collection="' + esc(category) + '"><div class="collection-photo"><img src="' + editorialImage(editorial[key]) + '" alt="" loading="lazy"></div><div class="collection-caption"><div><h3>' + title + '</h3><p>' + subtitle + '</p></div><span aria-hidden="true">↗</span></div></a>';
  }
  function collections(){
    return '<section class="hero collection-hero"><div class="hero-image"><img src="'+editorialImage(editorial.hero)+'" alt="Editorial Zathi"></div><div class="hero-copy"><p class="overline">Collections / 01</p><h1>The art of<br>getting dressed.</h1><p>Explore the Zathi edit.</p>'+btn('Explore the edit','toko',true)+'</div></section><section class="section editorial-section"><div class="section-head"><h2>Stories in form</h2></div><div class="collection-grid">'+editorialCard('tailoring','The Soft Tailoring Edit','Structured pieces','Outer')+editorialCard('everyday','The Everyday Uniform','Relaxed essentials','Semua')+'</div></section>';
  }
  function story(){
    return '<section class="about-intro"><p class="overline">Our story</p><h1>A quieter kind<br>of statement.</h1><p>Clothes that leave space for the person wearing them.</p></section><section class="story-panel"><img src="'+editorialImage(editorial.story)+'" alt="Editorial Zathi" loading="lazy"><div class="story-copy"><p class="overline">The Zathi philosophy</p><h2>Considered in every detail. Designed to be lived in.</h2><p>ZATHI is a study in the essential.</p>'+btn('Explore collections','koleksi',true)+'</div></section><section class="section editorial-section values">'+['Our philosophy','Our mission','Our vision'].map((v,i)=>'<div><p class="overline">0'+(i+1)+'</p><h3>'+v+'</h3><p>'+['Thoughtful details and enduring pieces.','Make everyday dressing feel effortless.','A wardrobe built with intention.'][i]+'</p></div>').join('')+'</section>';
  }
  function contact(){
    return '<section class="section editorial-section">' + heading('Contact','Need help with your Zathi order?') + '<div class="box stack"><p>Check your order history or account for your purchase details.</p>' + btn('View orders','order',true) + '</div></section>';
  }
  function home(){
    const products=state.products;
    return '<section class="hero"><div class="hero-image"><img src="' + editorialImage(editorial.hero) + '" alt="Editorial fashion Zathi" fetchpriority="high"></div><div class="hero-copy"><p class="overline">THE NEW COLLECTION  /  01</p><h1>Define your<br>own style.</h1><p>Quiet confidence. Pieces made to be lived in, loved, and worn your way.</p>' + btn('Shop now','toko',true) + '</div></section>' +
      '<section class="section editorial-section"><div class="section-head"><h2>A study in ease</h2><a class="text-link" href="#/koleksi">Explore collections ↗</a></div><div class="collection-grid">' + editorialCard('tailoring','The Soft Tailoring Edit','Structured pieces','Outer') + editorialCard('everyday','The Everyday Uniform','Relaxed essentials','Semua') + '</div></section>' +
      '<section class="section editorial-section"><div class="section-head"><h2>New arrivals</h2><a class="text-link" href="#/toko">View all ↗</a></div>' + grid(products.slice(0,4)) + '</section>' +
      '<section class="story-panel"><img src="' + editorialImage(editorial.story) + '" alt="Editorial Zathi" loading="lazy"><div class="story-copy"><p class="overline">The Zathi approach</p><h2>Less, but better.</h2><p>A wardrobe with intention. We create enduring pieces with thoughtful details, beautiful materials, and an effortless point of view.</p>' + '<a class="text-link" href="#/tentang">Our story ↗</a>' + '</div></section>' +
      '<section class="section editorial-section"><div class="section-head"><h2>Best sellers</h2><a class="text-link" href="#/toko">View all ↗</a></div>' + grid(products.slice(3,7)) + '</section>' +
      '<section class="newsletter"><p class="overline">Stay in the know</p><h2>Join the Zathi edit</h2><p>Discover new collections and stories from Zathi.</p><form id="newsletterForm"><label class="sr-only" for="newsletterEmail">Email</label><input id="newsletterEmail" type="email" required placeholder="Your email address"><button class="btn primary" type="submit">Subscribe</button></form><p id="newsletterStatus" role="status"></p></section>';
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
    return '<section class="section">'+'<div class="page-title shop-title"><p class="overline">The Zathi wardrobe</p><h2>Shop all</h2><p>Thoughtful pieces for the way you live.</p></div>'+'<div class="toolbar"><input id="shopSearch" type="search" placeholder="Cari produk" aria-label="Cari produk" value="'+esc(search)+'"><select id="categoryFilter" aria-label="Kategori">'+categories().map(c=>'<option '+(c===filter?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select><select id="sortFilter" aria-label="Urutkan"><option value="baru">Terbaru</option><option value="murah">Harga terendah</option><option value="mahal">Harga tertinggi</option><option value="nama">Nama A sampai Z</option></select></div><div id="shopGrid">'+grid(filtered())+'</div></section>';
  }
  function detail(id){
    const p=find(id);if(!p)return missing();
    selectedImage=0;
    if(backend){
      return '<section class="section"><div class="eyebrow">Toko / '+esc(p.category)+'</div><div class="detail-layout"><div><img id="detailImage" class="detail-main" src="'+esc(p.images[0])+'" alt="'+esc(p.name)+'"><div class="thumbs">'+p.images.map((src,i)=>'<button data-image-index="'+i+'" data-product="'+esc(id)+'" aria-label="Foto '+(i+1)+'" aria-pressed="'+(i===0)+'"><img src="'+esc(src)+'" alt=""></button>').join('')+'</div></div><div class="detail-copy"><p class="tag">'+esc(p.category)+(p.example?' · Data demo':'')+'</p><h2>'+esc(p.name)+'</h2><p>'+money(p.price)+'</p><p class="muted">'+esc(p.description)+'</p><label for="variantSelect">Ukuran dan warna</label><select id="variantSelect">'+p.variants.map(v=>'<option value="'+esc(v.id)+'" '+(v.stock<=0?'disabled':'')+'>'+esc(v.size)+' / '+esc(v.color)+' · Stok '+v.stock+'</option>').join('')+'</select><div class="row"><button class="btn primary" data-add="'+esc(id)+'" '+(p.stock<=0||p.price<=0?'disabled':'')+'>Tambah ke keranjang</button><button class="btn" data-favorite="'+esc(id)+'">'+(state.favorites.includes(id)?'Hapus favorit':'Simpan favorit')+'</button></div></div></div></section>';
    }
    return '<section class="section"><div class="eyebrow">Toko / '+esc(p.category)+'</div><div class="detail-layout"><div><img id="detailImage" class="detail-main" src="'+esc(p.images[0])+'" alt="'+esc(p.name)+'" width="750" height="1000"><div class="thumbs">'+p.images.map((src,i)=>'<button data-image-index="'+i+'" data-product="'+esc(id)+'" aria-label="Foto '+(i+1)+'" aria-pressed="'+(i===0)+'"><img src="'+esc(src)+'" alt="" loading="lazy"></button>').join('')+'</div></div><div class="detail-copy"><p class="tag">'+esc(p.category)+(p.example?' · Produk contoh':'')+'</p><h2>'+esc(p.name)+'</h2><p>'+money(p.price)+'</p><p class="muted">'+esc(p.description)+'</p><p>Stok '+p.stock+'</p><div class="row"><button class="btn primary" data-add="'+esc(id)+'" '+(p.stock<=0||p.price<=0?'disabled':'')+'>Tambah ke keranjang</button><button class="btn" data-favorite="'+esc(id)+'">'+(state.favorites.includes(id)?'Hapus favorit':'Simpan favorit')+'</button></div>'+(p.price<=0?'<p class="notice">Harga dan stok belum diatur oleh admin.</p>':'')+'</div></div></section>';
  }
  function missing(){return '<section class="section">'+heading('Halaman tidak ditemukan')+btn('Kembali ke toko','toko')+'</section>';}
  function favorites(){return '<section class="section">'+heading('Favorit')+grid(state.products.filter(p=>state.favorites.includes(p.id)))+'</section>';}
  function cart(){
    const items=cartItems();
    if(backend && items.length){
      return '<section class="section">'+heading('Keranjang')+'<div class="checkout-layout"><div>'+items.map(({p,qty,key,variant})=>'<div class="list-row"><img src="'+esc(p.images[0])+'" alt=""><div class="grow"><h3>'+esc(p.name)+'</h3><p>'+esc(variant?.size)+' / '+esc(variant?.color)+' · '+money(p.price)+'</p><div class="row"><button class="btn" data-qty="'+esc(key)+'" data-delta="-1">−</button><span>'+qty+'</span><button class="btn" data-qty="'+esc(key)+'" data-delta="1">+</button><button class="small" data-remove="'+esc(key)+'">Hapus</button></div></div></div>').join('')+'</div><div class="box stack"><h3>Subtotal</h3><p>'+money(total())+'</p>'+btn('Checkout','checkout',true)+'</div></div></section>';
    }
    return '<section class="section">'+heading('Keranjang')+(items.length?'<div class="checkout-layout"><div>'+items.map(({p,qty})=>'<div class="list-row"><img src="'+esc(p.images[0])+'" alt=""><div class="grow"><h3>'+esc(p.name)+'</h3><p>'+money(p.price)+'</p><div class="row"><button class="btn" data-qty="'+esc(p.id)+'" data-delta="-1">−</button><span>'+qty+'</span><button class="btn" data-qty="'+esc(p.id)+'" data-delta="1">+</button><button class="small" data-remove="'+esc(p.id)+'">Hapus</button></div></div></div>').join('')+'</div><div class="box stack"><h3>Total</h3><p>'+money(total())+'</p>'+btn('Checkout','checkout',true)+'</div></div>':'<p class="empty">Keranjang masih kosong.</p>'+btn('Buka toko','toko',true))+'</section>';
  }
  let payMethods=null;
  async function loadPayments(){
    try{const r=await fetch('/api/payment');if(!r.ok)throw new Error();payMethods=(await r.json()).methods;}
    catch{payMethods=null;}
    render();
  }
  const payDetail=m=>m.type==='qris'
    ?'<img src="'+esc(m.image)+'" alt="Kode QRIS '+esc(m.label)+'" style="max-width:260px;width:100%;height:auto">'
    :'<p><strong>'+esc(m.account_number)+'</strong><br>a.n. '+esc(m.account_name)+'</p>';
  function paymentFields(){
    const options=(payMethods||[]).map(m=>({value:String(m.id),title:(m.type==='qris'?'QRIS · ':'Transfer bank · ')+m.label,detail:payDetail(m)})).concat({value:'cod',title:'COD (bayar di tempat)',detail:''});
    return '<fieldset class="checkout-preview"><legend>Metode pembayaran</legend><div class="payment-options">'+options.map((o,i)=>'<label><input type="radio" name="payment" value="'+esc(o.value)+'" '+(i?'':'checked')+'> '+esc(o.title)+'</label>').join('')+'</div>'+options.map((o,i)=>'<div data-pay-detail="'+esc(o.value)+'" '+(i?'hidden':'')+'>'+o.detail+'</div>').join('')+'</fieldset>';
  }
  document.addEventListener('change',e=>{
    if(e.target.name!=='payment')return;
    document.querySelectorAll('[data-pay-detail]').forEach(d=>d.hidden=d.dataset.payDetail!==e.target.value);
  });
  function checkout(){
    if(!state.profile||!cartItems().length)return '<section class="section">'+heading('Checkout')+'<p class="notice">Masuk atau daftar dulu untuk membuat pesanan, dan pastikan keranjang tidak kosong.</p>'+btn('Buka akun','akun',true)+'</section>';
    if(!backend)return '<section class="section">'+heading('Checkout')+'<p class="notice">Checkout sedang tidak tersedia. Muat ulang halaman.</p></section>';
    return '<section class="section">'+heading('Checkout')+'<form id="checkoutForm" class="box stack"><label for="shipName">Nama penerima</label><input id="shipName" name="name" required maxlength="100" value="'+esc(state.profile.name)+'"><label for="shipPhone">Nomor telepon</label><input id="shipPhone" name="phone" type="tel" required maxlength="20" placeholder="Contoh: 0812 3456 7890" value="'+esc(myContact.phone||'')+'"><label for="shipAddress">Alamat</label><textarea id="shipAddress" name="address" required maxlength="500">'+esc(myContact.address||'')+'</textarea><label for="shipRegion">Wilayah pengiriman</label><select id="shipRegion" name="region" required>'+shippingRates.map(r=>'<option value="'+esc(r.code)+'">'+esc(r.name)+' · '+money(r.fee)+'</option>').join('')+'</select>'+paymentFields()+'<p>Subtotal <strong>'+money(total())+'</strong></p><p id="shippingTotal"></p><button class="btn primary" type="submit">Buat pesanan</button></form></section>';
  }
  function paymentAdmin(){
    const input=(id,label,name,extra)=>'<label for="'+id+'">'+label+'</label><input id="'+id+'" name="'+name+'" '+extra+'>';
    return '<div class="box stack"><h3>Metode pembayaran</h3>'+(payMethods||[]).map(m=>'<div class="list-row"><div class="grow"><h3>'+(m.type==='qris'?'QRIS':'Transfer bank')+' · '+esc(m.label)+'</h3>'+payDetail(m)+'</div><button type="button" class="btn" data-pay-edit="'+m.id+'">Ubah</button><button type="button" class="btn" data-pay-delete="'+m.id+'">Hapus</button></div>').join('')+'<form id="paymentForm" class="stack"><h3 id="paymentFormTitle">Tambah metode</h3><input type="hidden" name="pay_id" id="payId"><label for="payType">Jenis</label><select id="payType" name="type"><option value="bank">Transfer bank</option><option value="qris">QRIS</option></select>'+input('payLabel','Nama bank atau nama QRIS','label','required maxlength="60"')+input('payNumber','Nomor rekening (untuk transfer bank)','account_number','inputmode="numeric" maxlength="40"')+input('payName','Atas nama (untuk transfer bank)','account_name','maxlength="80"')+input('payImage','Gambar barcode QRIS (maksimal 500 KB)','image','type="file" accept="image/png,image/jpeg"')+'<button type="submit" class="btn primary">Simpan metode</button></form></div>';
  }
  async function paymentApi(method,body){
    const r=await fetch('/api/payment',{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+adminToken},body:JSON.stringify(body)});
    const data=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(data.error||'Gagal menyimpan.');
  }
  document.addEventListener('submit',async e=>{
    if(e.target.id!=='paymentForm')return;
    e.preventDefault();
    const f=new FormData(e.target), file=f.get('image'), body=Object.fromEntries(f);
    delete body.image;body.id=body.pay_id;delete body.pay_id;
    try{
      if(file?.size){
        if(file.size>500000)throw new Error('Gambar terlalu besar, maksimal 500 KB.');
        body.image=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(new Error('Gambar tidak bisa dibaca.'));reader.readAsDataURL(file);});
      }
      await paymentApi('POST',body);await loadPayments();notify('Metode pembayaran disimpan.');
    }catch(err){notify(err.message);}
  });
  document.addEventListener('click',async e=>{
    const edit=e.target.dataset.payEdit, del=e.target.dataset.payDelete;
    if(edit){
      const m=payMethods.find(x=>String(x.id)===edit);
      $('payId').value=m.id;$('payType').value=m.type;$('payLabel').value=m.label;$('payNumber').value=m.account_number||'';$('payName').value=m.account_name||'';
      $('paymentFormTitle').textContent='Ubah metode';$('payLabel').focus();
    }
    if(del){
      if(!e.target.dataset.sure){e.target.dataset.sure='1';e.target.textContent='Yakin hapus?';return;}
      try{await paymentApi('DELETE',{id:del});await loadPayments();notify('Metode dihapus.');}catch(err){notify(err.message);}
    }
  });
  function orders(){
    const list=myOrders();
    return '<section class="section">'+heading('Order','Riwayat pesanan akunmu.')+(!state.profile?'<p class="notice">Masuk untuk melihat riwayat pesanan.</p>'+btn('Buka akun','akun',true):list.length?list.map(orderRow).join(''):'<p class="empty">Belum ada pesanan.</p>'+btn('Belanja di toko','toko',true))+'</section>';
  }
  function orderRow(o){
    return '<div class="list-row"><div class="grow"><h3>'+esc(o.id)+'</h3><p>'+esc(o.date)+' · '+esc(o.status)+'</p><p>'+o.items.map(x=>esc(x.name)+' × '+x.qty).join(', ')+'</p><p>'+money(o.total)+(o.payment?' · '+esc(o.payment):'')+'</p></div></div>';
  }
  function account(){
    if(state.profile)return '<section class="section">'+heading('Akun Zathi')+'<div class="box stack"><h3>'+esc(state.profile.name)+'</h3><div class="row">'+btn('Order saya','order')+(isAdmin()?btn('Dashboard admin','admin',true):'')+'<button class="btn" id="signOut">Keluar</button></div></div><form id="profileDataForm" class="box stack"><h3>Data pengiriman</h3><label for="profilePhone">Nomor telepon</label><input id="profilePhone" name="phone" type="tel" required maxlength="20" autocomplete="tel" value="'+esc(myContact.phone||'')+'"><label for="profileAddress">Alamat</label><textarea id="profileAddress" name="address" required maxlength="300">'+esc(myContact.address||'')+'</textarea><button type="submit" class="btn primary">Simpan</button></form></section>';
    const field=(id,label,name,type,extra)=>'<label for="'+id+'">'+label+'</label><input id="'+id+'" name="'+name+'" type="'+type+'" required '+extra+'>';
    return '<section class="section">'+heading('Akun Zathi')+'<form id="customerLoginForm" class="box stack"><h3>Masuk</h3>'+field('loginEmail','Email','email','email','autocomplete="username"')+field('loginPassword','Password','password','password','autocomplete="current-password"')+'<button type="submit" class="btn primary">Masuk</button></form><form id="registerForm" class="box stack"><h3>Daftar akun baru</h3>'+field('regName','Nama','name','text','maxlength="80"')+field('regEmail','Email','email','email','autocomplete="email"')+field('regPassword','Password (minimal 8 karakter)','password','password','minlength="8" autocomplete="new-password"')+'<button type="submit" class="btn primary">Daftar</button></form></section>';
  }
  function admin(){
    if(!isAdmin())return '<section class="section">'+heading('Dashboard admin')+'<p class="notice">Masuk dengan akun admin di halaman akun.</p>'+btn('Buka akun','akun',true)+'</section>';
    if(adminOrders===null){loadAdmin();return '<section class="section">'+heading('Dashboard admin')+'<p>Memuat…</p></section>';}
    return '<section class="section">'+heading('Dashboard admin')+'<button class="btn" id="adminSignOut">Keluar admin</button>'+(adminError?'<p class="notice">'+esc(adminError)+'</p>':'')+'<div class="box"><h3>Order</h3>'+(adminOrders.length?adminOrders.map(o=>'<div class="list-row"><div class="grow"><h3>'+esc(o.id)+'</h3><p>'+esc(o.recipient)+' · '+esc(o.phone||'-')+' · '+money(o.total)+'</p><p>'+esc(o.address_line)+'</p><p>'+esc(o.payment)+'</p><p>'+o.items.map(x=>esc(x.name)+' × '+x.qty).join(', ')+'</p></div><select aria-label="Status order" data-server-status="'+esc(o.id)+'">'+['Baru','Diproses','Dikirim','Selesai','Dibatalkan'].map(x=>'<option '+(x===o.status?'selected':'')+'>'+x+'</option>').join('')+'</select></div>').join(''):'<p class="empty">Belum ada order.</p>')+'</div>'+paymentAdmin()+'<div class="box"><h3>Produk dan stok</h3>'+state.products.map(p=>'<div class="list-row"><img src="'+esc(p.images[0])+'" alt=""><div class="grow"><h3>'+esc(p.name)+'</h3><p>'+money(p.price)+' · Stok '+p.stock+'</p></div></div>').join('')+'</div></section>';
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
  const pageEditorials={
    toko:{label:'The Zathi wardrobe / 01',title:'Shop the<br>collection.',description:'Thoughtful pieces for the way you live.',image:editorial.tailoring,action:'Explore products'},
    kontak:{label:'Customer care / 01',title:'Here to<br>help.',description:'Find support for your Zathi orders and account.',image:editorial.story,action:'Contact details'},
    order:{label:'Your orders / 01',title:'Order<br>history.',description:'A look at your Zathi purchases and their updates.',image:editorial.everyday,action:'View orders'},
    cari:{label:'Search the edit / 01',title:'Find your<br>style.',description:'Search the Zathi wardrobe for pieces you love.',image:editorial.hero,action:'Search products'},
    akun:{label:'Your account / 01',title:'The Zathi<br>account.',description:'Your profile, orders and personal collection.',image:editorial.story,action:'Account details'},
    keranjang:{label:'Your selection / 01',title:'Shopping<br>bag.',description:'Review the pieces you have selected.',image:editorial.everyday,action:'Review your bag'}
  };
  function pageHero(info){
    return '<section class="hero collection-hero page-hero"><div class="hero-image"><img src="'+editorialImage(info.image)+'" alt="Editorial Zathi" fetchpriority="high"></div><div class="hero-copy"><p class="overline">'+info.label+'</p><h1>'+info.title+'</h1><p>'+info.description+'</p><button class="btn primary" type="button" data-scroll-content="1">'+info.action+' ↗</button></div></section>';
  }
  function render(){
    const parts=location.hash.replace(/^#\/?/,'').split('/');
    page=parts[0]||'beranda';
    document.body.dataset.page=page;
    const pages={beranda:home,koleksi:collections,tentang:story,kontak:contact,cari:shop,toko:shop,order:orders,akun:account,admin,favorit:favorites,keranjang:cart,checkout};
    $('main').innerHTML=page==='produk'?detail(parts[1]):(pages[page]||missing)();
    if(page==='admin' && $('main').querySelector('.admin-grid, .section .box')){
      $('main').querySelector('.section')?.insertAdjacentHTML('afterbegin',
        '<div class="admin-order-preview"><div><p class="overline">Dashboard Admin</p><h2>Rincian pesanan</h2><p>Pratinjau tata letak pesanan pelanggan.</p></div><a class="btn primary" href="/assets/order-detail-preview.html">Lihat pratinjau</a></div>');
    }

    if(pageEditorials[page]){
      const main=$('main');
      main.querySelector('.page-title')?.remove();
      main.insertAdjacentHTML('afterbegin',pageHero(pageEditorials[page]));
    }

    $('adminNav').hidden=!isAdmin();
    $('accountNav').textContent='Account';
    document.querySelectorAll('[data-page]').forEach(a=>{
      if(a.dataset.page===page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    });
    $('cartCount').textContent=Object.values(state.cart).reduce((a,b)=>a+b,0);
    $('nav').classList.remove('open');$('menu').setAttribute('aria-expanded','false');
    if(['toko','cari'].includes(page))$('sortFilter').value=sort;
    if(page==='checkout'&&backend&&$('shipRegion')){
      const rate=shippingRates.find(r=>r.code===$('shipRegion').value);
      if(rate)$('shippingTotal').textContent='Ongkir '+money(rate.fee)+' · Total '+money(total()+rate.fee);
    }
    document.title='ZATHI | '+({beranda:'Beranda',koleksi:'Collections',tentang:'About',kontak:'Contact',cari:'Search',toko:'Toko',order:'Order',akun:'Akun',admin:'Admin',produk:'Detail produk',keranjang:'Keranjang',checkout:'Checkout',favorit:'Favorit'}[page]||'Halaman');
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&window.gsap){
      gsap.from('.hero-copy h1,.page-title h2',{y:10,opacity:0,duration:.4,clearProps:'all'});
      if(window.ScrollTrigger){
        gsap.registerPlugin(ScrollTrigger);
        document.querySelectorAll('.card').forEach((el,i)=>gsap.from(el,{scrollTrigger:{trigger:el,start:'top 98%',once:true},y:10,opacity:0,duration:.4,delay:(i%4)*.035,clearProps:'all'}));
      }
    }
  }
  function refreshShop(){
    if(['toko','cari'].includes(page))$('shopGrid').innerHTML=grid(filtered());
  }
  $('menu').onclick=()=>{const open=$('nav').classList.toggle('open');$('menu').setAttribute('aria-expanded',String(open));};
  $('searchButton').onclick=()=>{search='';filter='Semua';go('cari');};
  $('closeDialog').onclick=()=>$('dialog').close();
  document.addEventListener('click',e=>{
    if(e.target.closest('.skip')){e.preventDefault();$('main').focus();return;}
    const b=e.target.closest('button,a');if(!b)return;
    const d=b.dataset;
    if(d.collection){filter=d.collection;search='';} if(d.mobileSearch){e.preventDefault();search='';filter='Semua';go('cari');}
    if(d.scrollContent){
      const content=$('main').querySelector('.page-hero + section');
      content?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
      if(page==='cari')$('shopSearch')?.focus({preventScroll:true});
      return;
    }
    if(d.favorite){
      const has=state.favorites.includes(d.favorite);
      state.favorites=has?state.favorites.filter(id=>id!==d.favorite):[...state.favorites,d.favorite];
      persist();render();notify(has?'Dihapus dari favorit.':'Disimpan ke favorit.');
    }
    if(d.add){
      const p=find(d.add);if(!p||p.price<=0)return;
      const variant=backend?p.variants.find(v=>v.id===$('variantSelect')?.value):null;
      if(backend&&!variant){notify('Pilih ukuran dan warna.');return;}
      const key=variant?'v:'+variant.id:p.id, stock=variant?variant.stock:p.stock;
      if((state.cart[key]||0)>=stock){notify('Stok tidak mencukupi.');return;}
      state.cart[key]=(state.cart[key]||0)+1;persist();render();notify('Produk masuk keranjang.');
    }
    if(d.qty){
      const item=cartItems().find(x=>x.key===d.qty), qty=(state.cart[d.qty]||0)+Number(d.delta);
      if(item&&qty>(item.variant?.stock??item.p.stock)){notify('Stok tidak mencukupi.');return;}
      if(qty<=0)delete state.cart[d.qty];else state.cart[d.qty]=qty;
      persist();render();
    }
    if(d.remove){delete state.cart[d.remove];persist();render();}
    if(d.imageIndex!==undefined){
      const p=find(d.product);if(!p)return;
      selectedImage=Number(d.imageIndex);$('detailImage').src=p.images[selectedImage];
      document.querySelectorAll('[data-image-index]').forEach(x=>x.setAttribute('aria-pressed',String(Number(x.dataset.imageIndex)===selectedImage)));
    }
    if(b.id==='signOut'){customerLogout();adminLogout();render();notify('Kamu sudah keluar.');}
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
    if(e.target.id==='shipRegion'){
      const rate=shippingRates.find(r=>r.code===e.target.value);
      if(rate)$('shippingTotal').textContent='Ongkir '+money(rate.fee)+' · Total '+money(total()+rate.fee);
    }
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
  document.addEventListener('submit',async e=>{
    const id=e.target.id;
    if(id==='newsletterForm'){
      e.preventDefault();
      $('newsletterStatus').textContent='Newsletter belum diaktifkan. Silakan kunjungi kembali nanti.';
      return;
    }
    if(!['profileForm','productForm','checkoutForm'].includes(id))return;
    e.preventDefault();const form=new FormData(e.target);
    if(id==='profileForm'){
      const name=String(form.get('name')).trim(), role='customer';
      if(!name||!['customer','admin'].includes(role))return;
      state.profile={name,role,key:role+':'+name.toLowerCase()};persist();
      notify('Profil demo aktif.');go('akun');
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
      if(backend){
        const submit=e.target.querySelector('[type="submit"]');submit.disabled=true;
        try{
          const response=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await customerToken()},body:JSON.stringify({
            address:{name:form.get('name'),line:form.get('address'),region:form.get('region')},
            phone:form.get('phone'),payment:form.get('payment'),
            lines:items.map(x=>({variantId:x.variant?.id,quantity:x.qty}))
          })});
          const result=await response.json();
          if(!response.ok)throw new Error(result.error||'Pesanan gagal dibuat.');
          state.orders.unshift({id:result.id,owner:state.profile.key,date:new Date().toLocaleDateString('id-ID'),status:result.status,total:result.total,payment:result.payment,items:result.items.map(x=>({name:x.name,qty:x.quantity}))});
          state.cart={};await persist();
          try{await loadCatalog();}catch{}
          notify('Pesanan tercatat.');go('order');
        }catch(error){notify(error.message||'Pesanan gagal dibuat.');submit.disabled=false;}
        return;
      }
      if(items.some(({p,qty})=>p.stock<qty||p.price<=0)){notify('Periksa kembali harga dan stok.');go('keranjang');return;}
      const order={id:'ZT-'+uid().toUpperCase(),owner:state.profile.key,date:new Date().toLocaleDateString('id-ID'),status:'Baru',total:total(),items:items.map(({p,qty})=>({id:p.id,name:p.name,qty,price:p.price}))};
      items.forEach(({p,qty})=>{p.stock-=qty;});state.orders.unshift(order);state.cart={};persist();notify('Order simulasi tercatat.');go('order');
    }
  });
  window.addEventListener('hashchange',render);
  $('year').textContent=new Date().getFullYear();
  async function loadCatalog(){
    const response=await fetch('/api/catalog');
    if(!response.ok)throw new Error('Katalog database belum tersedia.');
    const data=await response.json();
    if(data.demo){
      backend=false;
      const banner=document.querySelector('.topbar span:nth-child(2)');
      if(banner)banner.textContent='Mode demo lokal';
      return;
    }
    state.products=data.products;shippingRates=data.shippingRates;
  }
  async function init(){
    try{db=await openDb();const stored=await dbRead();if(stored)state=stored;}
    catch{try{const stored=JSON.parse(localStorage.getItem('zathi-market-state'));if(stored)state=stored;}catch{}}
    if(location.protocol==='http:'||location.protocol==='https:'){
      backend=true;
      try{await loadCatalog();}
      catch{state.products=[];notify('Katalog database belum tersedia.');}
    }
    await syncCustomer();
    render();
  }
  init();
  loadPayments();
})();
