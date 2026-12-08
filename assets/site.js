/* nowaki visuals — shared chrome + behaviours */
(function(){
  const page = document.body.dataset.page || '';
  const links = [
    ['about','About','about.html'],
    ['service','Service','services.html'],
    ['album','Album','album.html'],
    ['qa','Q&A','qa.html'],
    ['news','News','news.html'],
  ];

  // ---- nav ----
  const nav = document.createElement('header');
  nav.className = 'nav';
  nav.innerHTML = `
    <div class="nav-in">
      <a class="logo" href="index.html" aria-label="nowaki visuals — home"><img class="logo-mark" src="assets/logo-mark.png" alt=""><img class="logo-word" src="assets/logo-wordmark.png" alt="nowaki visuals"></a>
      <div class="nav-right">
        <nav class="nav-links">
          ${links.map(([k,l,h])=>`<a href="${h}" class="${k===page?'active':''}">${l}</a>`).join('')}
          <a href="contact.html" class="mobile-only ${page==='contact'?'active':''}" style="display:none">Contact</a>
        </nav>
        <a class="btn" href="contact.html">Contact Us</a>
        <button class="burger" aria-label="Menu"><i class='bx bx-menu'></i></button>
      </div>
    </div>`;
  document.body.prepend(nav);
  const burger = nav.querySelector('.burger');
  burger.addEventListener('click',()=>{
    nav.classList.toggle('open');
    burger.innerHTML = nav.classList.contains('open') ? "<i class='bx bx-x'></i>" : "<i class='bx bx-menu'></i>";
  });
  const mq = window.matchMedia('(max-width:980px)');
  const mo = nav.querySelector('.mobile-only');
  const syncMo = ()=> mo.style.display = mq.matches ? '' : 'none';
  mq.addEventListener('change',syncMo); syncMo();
  const onScroll = ()=> nav.classList.toggle('scrolled', window.scrollY > 24);
  window.addEventListener('scroll',onScroll,{passive:true}); onScroll();

  // ---- CTA ----
  if(!document.body.hasAttribute('data-no-cta')){
    const cta = document.createElement('section');
    cta.className = 'cta';
    cta.innerHTML = `
      <div class="ph mid"></div>
      <div class="cta-in rv">
        <h2>You can trust us with capturing some of your best memories!</h2>
        <p class="lede" style="color:var(--fg);max-width:720px">Tell us about your event — we’ll prepare a personal quote after hearing what you need.</p>
        <a class="btn" href="contact.html?src=cta">Contact Us</a>
      </div>`;
    document.body.appendChild(cta);
  }

  // ---- footer ----
  const foot = document.createElement('footer');
  foot.className = 'footer';
  foot.innerHTML = `
    <div class="wrap">
      <div class="foot-top">
        <div>
          <a class="logo-foot" href="index.html" aria-label="nowaki visuals — home"><img src="assets/logo-lockup.png" alt="nowaki visuals"></a>
          <div class="socials">
            <a href="https://www.instagram.com/nowaki_visuals" target="_blank" rel="noopener" aria-label="Instagram"><i class='bx bxl-instagram-alt'></i></a>
            <a href="https://www.linkedin.com/company/nowaki-visuals/" target="_blank" rel="noopener" aria-label="LinkedIn"><i class='bx bxl-linkedin'></i></a>
          </div>
        </div>
        <div class="foot-col">
          <h4>About</h4>
          <a href="services.html">Service</a>
          <a href="album.html">Album</a>
          <a href="qa.html">Q&amp;A</a>
          <a href="news.html">News</a>
        </div>
        <div class="foot-col">
          <h4>Contact</h4>
          <a href="tel:+61490011509">0490 011 509</a>
          <a href="mailto:nowaki.visuals@gmail.com">nowaki.visuals@gmail.com</a>
          <a href="https://www.instagram.com/nowaki_visuals" target="_blank" rel="noopener">@nowaki_visuals</a>
        </div>
      </div>
      <div class="foot-bottom">© 2026 nowaki visuals. All rights reserved.<div style="margin-top:12px;font-size:13px;font-weight:400;color:var(--dim)">Seigo Suzuki trading as nowaki visuals · ABN 97 150 982 932</div></div>
    </div>`;
  document.body.appendChild(foot);

  // ---- enquiry source tracking: any link with data-package fires an analytics event ----
  window.dataLayer = window.dataLayer || [];
  document.addEventListener('click',e=>{
    const a = e.target.closest('[data-package]');
    if(!a) return;
    const ev = {event:'package_enquiry_click', package:a.dataset.package, source_page:page||'home'};
    window.dataLayer.push(ev);
    try{ const s=JSON.parse(localStorage.getItem('nowaki_pkg_clicks')||'{}'); s[a.dataset.package]=(s[a.dataset.package]||0)+1; localStorage.setItem('nowaki_pkg_clicks',JSON.stringify(s)); }catch(_){}
  });

  // ---- reveal on scroll ----
  const io = new IntersectionObserver(es=>{
    es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target);} });
  },{threshold:.12, rootMargin:'0px 0px -40px 0px'});
  document.querySelectorAll('.rv').forEach(el=>io.observe(el));

  // ---- generic horizontal slider: [data-slider] with .track, [data-prev], [data-next] ----
  document.querySelectorAll('[data-slider]').forEach(root=>{
    const track = root.querySelector('.track');
    const prev = root.querySelector('[data-prev]');
    const next = root.querySelector('[data-next]');
    const step = ()=> (track.firstElementChild?.getBoundingClientRect().width || 300) + 30;
    const sync = ()=>{
      if(prev) prev.disabled = track.scrollLeft < 4;
      if(next) next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 4;
    };
    prev && prev.addEventListener('click',()=>track.scrollBy({left:-step(),behavior:'smooth'}));
    next && next.addEventListener('click',()=>track.scrollBy({left:step(),behavior:'smooth'}));
    track.addEventListener('scroll',sync,{passive:true}); window.addEventListener('resize',sync); sync();
  });

  // ---- lightbox: any [data-lightbox] group of .lb-item ----
  const groups = document.querySelectorAll('[data-lightbox]');
  if(groups.length){
    const lb = document.createElement('div');
    lb.className='lb';
    lb.innerHTML = `
      <button class="close" aria-label="Close"><i class='bx bx-x'></i></button>
      <button class="circle-btn prev" aria-label="Previous"><i class='bx bx-chevron-left'></i></button>
      <div class="lb-stage"><div class="ph"></div></div>
      <button class="circle-btn next" aria-label="Next"><i class='bx bx-chevron-right'></i></button>
      <div class="lb-count"></div>`;
    document.body.appendChild(lb);
    let items=[], i=0;
    const stage = lb.querySelector('.lb-stage .ph');
    const show = ()=>{
      const src = items[i];
      stage.className = 'ph ' + (src.querySelector('.ph')?.classList.contains('dark')?'dark':'');
      stage.dataset.label = src.querySelector('.ph')?.dataset.label || '';
      lb.querySelector('.lb-count').textContent = String(i+1).padStart(2,'0') + '  /  ' + String(items.length).padStart(2,'0');
    };
    groups.forEach(g=>{
      g.querySelectorAll('.lb-item').forEach((el,idx)=>{
        el.style.cursor='zoom-in';
        el.addEventListener('click',()=>{ items=[...g.querySelectorAll('.lb-item')]; i=idx; show(); lb.classList.add('open'); document.body.style.overflow='hidden'; });
      });
    });
    const close=()=>{ lb.classList.remove('open'); document.body.style.overflow=''; };
    lb.querySelector('.close').onclick=close;
    lb.querySelector('.prev').onclick=()=>{ i=(i-1+items.length)%items.length; show(); };
    lb.querySelector('.next').onclick=()=>{ i=(i+1)%items.length; show(); };
    lb.addEventListener('click',e=>{ if(e.target===lb) close(); });
    document.addEventListener('keydown',e=>{
      if(!lb.classList.contains('open')) return;
      if(e.key==='Escape') close();
      if(e.key==='ArrowLeft') lb.querySelector('.prev').click();
      if(e.key==='ArrowRight') lb.querySelector('.next').click();
    });
  }
})();
