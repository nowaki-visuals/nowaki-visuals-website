/* nowaki visuals — packages (source: Service Agreement, clause 3.1A Fixed Packages)
   Order: Event Story → Event Essentials → Custom. Event Story = Most popular.
   Each Enquire button carries ?package=<id> so the contact form records the source. */
(function(){
  const P = [
    { id:'event-story', name:'Event Story', sub:'Photography + short-form video', price:'1,490', pop:true,
      items:[
        'Edited event photographs (approx. 40–60)',
        'One short-form highlight video (typically 30–45 seconds)',
        'One video revision round included',
        '15 edited preview photos — by the next business day',
        'Full photo gallery in 4 business days · video first cut in 6',
        'Private online gallery (90-day download access)',
        'Use on your website, organic social & internal comms'
      ],
      note:'Coverage duration agreed in your quote. One operator alternates between photo and video.'},
    { id:'event-essentials', name:'Event Essentials', sub:'Photography · up to 2 hours', price:'590',
      items:[
        'Up to 2 hours of on-site coverage',
        'Edited event photographs (approx. 30–50)',
        '15 edited preview photos — by the next business day',
        'Full photo gallery in 4 business days',
        'Private online gallery (90-day download access)',
        'Use on your website, organic social & internal comms'
      ],
      note:'Video not included.'},
    { id:'custom', name:'Custom', sub:'Weddings, private events & tailored coverage', price:null,
      items:[
        'Photography and / or videography by the hour',
        'Second shooter for simultaneous angles',
        'Rush delivery',
        'High-resolution formats',
        'Longer edits & additional exports'
      ]}
  ];
  document.querySelectorAll('[data-packages]').forEach(root=>{
    root.classList.add('pkgs');
    root.innerHTML = P.map((p,i)=>`
      <article class="pkg rv d${i} ${p.pop?'pop':''}" id="pkg-${p.id}">
        ${p.pop?`<span class="pkg-badge"><i class='bx bxs-star'></i>Most popular</span>`:''}
        <h3 class="pkg-name">${p.name}</h3>
        <div class="pkg-sub">${p.sub}</div>
        ${p.price
          ? `<div class="pkg-price"><span class="cur">AUD$</span><b>${p.price}</b></div>`
          : `<div class="pkg-price"><b style="font-size:clamp(30px,2.4vw,44px)">On enquiry</b></div>`}
        <div class="pkg-was"></div>
        <ul class="pkg-list">${p.items.map(t=>`<li><i class='bx bx-check'></i><span>${t}</span></li>`).join('')}</ul>
        ${p.note?`<p class="pkg-note">${p.note}</p>`:''}
        <a class="btn ${p.pop?'':'light'}" href="contact.html?package=${p.id}" data-package="${p.id}">${p.price?'Enquire about '+p.name:'Request a quote'}</a>
      </article>`).join('');
  });
})();
