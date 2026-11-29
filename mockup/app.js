/* app.js: 100% tanpa panggilan jaringan, state di localStorage */
(function(){
"use strict";
var LS="mealqc.mockup.v1";
var S;
try{ S=JSON.parse(localStorage.getItem(LS)||"null")||{} }catch(e){ S={} }
function def(k,v){ if(S[k]===undefined) S[k]=v }
def("audit",[]);
def("revisi",false);
def("menuRencana",null);
def("terima",{});
def("sisa",{});
def("balik",{});
def("queue",[{id:"Q-01",teks:"Foto SDN 05 Q4",status:"Menunggu sinkron",retry:"1/2"},{id:"Q-02",teks:"Pesan suara chef",status:"Menunggu sinkron",retry:"1/2"}]);
def("pantangan",[]);
def("nota",[{nama:"Beras",qty:10,satuan:"kg",harga:120000},{nama:"Ayam",qty:5,satuan:"kg",harga:180000}]);
def("sidak",[false,false,false,false,false,false,false,false]);
def("chain","utuh");
def("eskalasi","jalan");
def("slots",[false,false,false,false]);
def("sppg",null);
def("sekolahBaru",[]);
def("rute",null);
def("jadwal",null);
def("batchKirim",null);
def("lebih",null);
def("qc",null);
def("sinyal",null);
try{ if(S.sinyal===null) S.sinyal=JSON.parse(JSON.stringify(DEMO.sinyal)); }catch(e){}
function save(){ try{ localStorage.setItem(LS,JSON.stringify(S)); }catch(e){} }
function toast(m){ var t=document.getElementById("toast"); t.textContent=m; t.hidden=false; clearTimeout(toast._h); toast._h=setTimeout(function(){t.hidden=true},2500); }
function on(id,ev,fn){ var el=document.getElementById(id); if(el) el.addEventListener(ev,fn); }
function esc(s){ return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]}) }

// nav
var nav=document.getElementById("nav");
var title=document.getElementById("page-title");
var names={"00":"Peta fitur","01":"Audit sisa Q1-Q4","02":"Triase sinyal","03":"Keputusan menu","04":"Terima ompreng","05":"Hitung sisa","06":"Kembalikan ompreng","07":"Antrean kirim","08":"Pantangan siswa","09":"Cek foto ompreng","10":"Foto ulang","11":"Nota supplier","12":"Sidak sekolah","13":"Cek keutuhan catatan","14":"Peringatan & eskalasi","15":"Verifikasi sekolah baru","16":"Pendaftaran SPPG","17":"Pendaftaran sekolah","18":"Rute pasok","19":"Jadwal mingguan","20":"Pemberangkatan kiriman","21":"Dasar keputusan","22":"Pengalihan porsi berlebih","23":"Supplier","24":"Nota tercatat","25":"Rekap & pembayaran","26":"Tanya SOP & halal","27":"Tanya data","28":"Pelatihan dapur","29":"Kinerja analisis","30":"Fitur uji coba","31":"Uji coba: Kitchen Cup","32":"Uji coba: Opt-out & realokasi","33":"Uji coba: Pencairan supplier","34":"Uji coba: Kuota Free / Pro / Max","35":"Uji coba: Cek harga vs porsi","36":"Uji coba: Portal medis","37":"Uji coba: Analisis CCTV","38":"Uji coba: Aplikasi HP","39":"Uji coba: Dapur 3D","40":"Uji coba: Live pantau dapur","41":"Uji coba: Laporan suara","42":"Uji coba: Klip insiden","43":"Uji coba: Masuk dengan sidik jari","44":"Uji coba: Pengenalan wajah","45":"Uji coba: Penyedia AI lain"};
var cur="01";
function show(k, push){
  if(!document.getElementById("screen-"+k)) k="01";
  cur=k;
  document.querySelectorAll(".screen").forEach(function(el){ el.classList.toggle("active", el.id==="screen-"+k) });
  nav.querySelectorAll("a").forEach(function(a){ a.classList.toggle("active", a.dataset.screen===k) });
  var act=nav.querySelector("a.active");
  var grp=act&&act.closest("details"); if(grp) grp.open=true;
  title.textContent=names[k]||k;
  // layar baru selalu mulai dari atas (hash #screen-NN membuat browser menggulir ke section, tertutup topbar)
  window.scrollTo(0,0);
  var hash="#screen-"+k;
  if(push!==false && location.hash!==hash){
    try{ history.pushState({screen:k},"",hash); }catch(e){ location.hash=hash; }
  }else if(push===false && location.hash!==hash){
    try{ history.replaceState({screen:k},"",hash); }catch(e){ location.hash=hash; }
  }
  renderAll();
}
function screenFromHash(){
  var m=(location.hash||"").match(/#screen-(\d{2})/);
  return m? m[1] : null;
}
nav.addEventListener("click",function(e){
  var a=e.target.closest("a[data-screen]"); if(!a) return;
  e.preventDefault(); show(a.dataset.screen, true);
});
window.addEventListener("hashchange", function(){
  var k=screenFromHash(); if(k) show(k, false);
});
window.addEventListener("popstate", function(e){
  var k=(e.state&&e.state.screen) || screenFromHash();
  if(k) show(k, false);
});
on("btn-reset","click",function(){ localStorage.removeItem(LS); localStorage.removeItem("mealqc.flags.v1"); location.reload(); });
function bootFromHash(){
  try{ history.scrollRestoration="manual"; }catch(e){}
  window.addEventListener("load",function(){ setTimeout(function(){ window.scrollTo(0,0); },0); });
  var k=screenFromHash();
  if(k && document.getElementById("screen-"+k)) cur=k; else { cur="01"; try{ history.replaceState({screen:cur},"","#screen-"+cur); }catch(e){} }
  show(cur,false);
}

// audit
function pushAudit(teks){
  var d=new Date(); var t=String(d.getHours()).padStart(2,"0")+"."+String(d.getMinutes()).padStart(2,"0");
  S.audit.unshift({t:t,teks:teks}); save(); renderAudit();
}
function renderAudit(){
  var n=S.audit.length;
  document.getElementById("audit-count").textContent="Riwayat "+n+" catatan";
  ["audit-list-01"].forEach(function(id){
    var el=document.getElementById(id); if(!el) return;
    el.innerHTML=S.audit.slice(0,8).map(function(a){ return "<li><time>"+esc(a.t)+"</time><span>"+esc(a.teks)+"</span></li>" }).join("")||"<li class='hint'>Belum ada catatan.</li>";
  });
}

// sheet (salin pola docs/inspiration/app.js § capture: scrim + sheet + focus trap + Esc)
var sheetEl=document.getElementById("sheet");
var scrimEl=document.getElementById("scrim");
var sheetContent=document.getElementById("sheet-content");
var lastFocus=null;
function openSheet(html, label){
  lastFocus=document.activeElement;
  sheetContent.innerHTML=html;
  if(label) sheetEl.setAttribute("aria-label", label);
  scrimEl.hidden=false; sheetEl.hidden=false;
  document.body.classList.add("sheet-open");
  requestAnimationFrame(function(){ sheetEl.classList.add("open"); });
  var first=sheetEl.querySelector("[data-autofocus]") || sheetEl.querySelector("button, input, select, textarea");
  if(first) first.focus();
}
function closeSheet(){
  if(sheetEl.hidden) return;
  sheetEl.classList.remove("open");
  scrimEl.hidden=true;
  document.body.classList.remove("sheet-open");
  setTimeout(function(){ sheetEl.hidden=true; }, 220);
  if(lastFocus) try{ lastFocus.focus(); }catch(e){}
}
scrimEl.addEventListener("click", closeSheet);
sheetEl.addEventListener("click", function(e){ if(e.target.closest("[data-close]")) closeSheet(); });
document.addEventListener("keydown", function(e){
  if(e.key==="Escape" && !sheetEl.hidden) closeSheet();
  if(e.key==="Tab" && !sheetEl.hidden){
    var f=Array.from(sheetEl.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')).filter(function(el){ return !el.disabled && el.offsetParent!==null; });
    if(!f.length) return;
    var first=f[0], last=f[f.length-1];
    if(e.shiftKey && document.activeElement===first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first.focus(); }
  }
});

// decisions: salin pola docs/inspiration/app.js § decisions (eyebrow + opsi kartu + advisory)
var DECISIONS={
 menu:{kicker:"Saran AI · keyakinan 0.72",title:"Revisi menu",meta:"Q3 58% · Q4 31% · catatan chef “terlalu asin” · 3 hari data. Keyakinan sedang: pengamatan konsisten, belum uji rasa.",options:[["Kurangi porsi nasi 10%, ganti lauk asin","Berlaku besok untuk SDN 05, SMPN 41, SDN 09",true],["Uji kecil di satu sekolah selama 2 hari","Lebih lambat, risiko menu tidak cocok lebih kecil",false],["Tunda keputusan, minta bukti tambahan","Minta 1 foto + 1 pesan suara dari tiap sekolah",false]],confirm:"Catat keputusan revisi menu"},
 redistribute:{kicker:"Saran AI · keyakinan 0.64",title:"Alihkan sisa",meta:"40 ompreng · suhu 48 °C dicatat 09.40 · belum diverifikasi petugas. Sisa piring bukan otomatis layak donasi.",options:[["Minta verifikasi petugas gizi sebelum alihkan","Wajib: cek suhu, waktu, dan kondisi fisik",true],["Alihkan langsung ke Yayasan Al-Hikmah","Hanya bila verifikasi sudah ada di catatan",false],["Batalkan pengalihan, catat sebagai sisa","Aman, tetapi kesempatan menyalurkan makanan hilang",false]],confirm:"Catat keputusan pengalihan"},
 incident:{kicker:"Saran AI · keyakinan 0.81",title:"Insiden: laporan mual",meta:"3 siswa SDN 05 melaporkan mual · laporan guru 12.10 · belum ada konfirmasi medis. Jangan menyebut keracunan.",options:[["Buka insiden & hubungi puskesmas","Catat waktu, jumlah, dan makanan yang dikonsumsi",true],["Kumpulkan laporan tambahan dulu","Cek siswa lain dan sisa makanan",false],["Tutup sebagai laporan tanpa tindak lanjut","Hanya bila sudah diverifikasi bukan insiden",false]],confirm:"Buka insiden"}
};
function openDecisionSheet(key){
 var d=DECISIONS[key]; if(!d) return;
 var opts=d.options.map(function(o,i){ return '<label class="option"><input type="radio" name="s01dec" value="'+i+'"'+(o[2]?' checked':'')+'><span><strong>'+esc(o[0])+'</strong><span>'+esc(o[1])+'</span></span></label>'; }).join("");
 openSheet('<div class="sheet-grab" aria-hidden="true"></div><button class="btn ghost" data-close aria-label="Tutup">Tutup</button><p class="eyebrow">'+esc(d.kicker)+'</p><h2>'+esc(d.title)+'</h2><p class="hint">'+esc(d.meta)+'</p><div class="decision-options">'+opts+'</div><p class="hint">Hasil AI hanya saran. Petugas tetap yang memutuskan.</p><div class="sheet-actions"><button class="btn primary" id="sheet-confirm-s01" data-autofocus>'+esc(d.confirm)+'</button><button class="btn ghost" data-close>Batal</button></div>', d.title);
 on("sheet-confirm-s01","click", function(){
   var chosen=document.querySelector('input[name="s01dec"]:checked');
   var label=chosen ? d.options[Number(chosen.value)][0] : d.title;
   closeSheet(); markDecisionDone(key); pushAudit("Keputusan dicatat ("+key+"): "+label); toast("Keputusan tercatat di riwayat");
 });
}
function markDecisionDone(key){
 var n=Number(document.getElementById("kpi-pending").textContent)||3;
 document.getElementById("kpi-pending").textContent=String(Math.max(0,n-1));
 document.querySelectorAll('[data-sheet-decision]').forEach(function(b){
   if(b.dataset.sheetDecision!==key||b.disabled) return;
   if(b.classList.contains("link")){ b.textContent="Tercatat"; }
   else { b.disabled=true; b.textContent="Tercatat"; }
 });
 var c=document.getElementById("decision-count"); if(c) c.textContent=Math.max(0,n-1)+" item";
}
on("screen-01","click",function(e){
 var b=e.target.closest("[data-sheet-decision]"); if(!b||b.disabled) return;
 e.preventDefault(); openDecisionSheet(b.dataset.sheetDecision);
});
on("decision-cta","click",function(){ openDecisionSheet("menu"); });

// 01
var selQ="Q1";
on("q-grid","click",function(e){
  var b=e.target.closest(".q"); if(!b) return;
  selQ=b.dataset.q;
  this.querySelectorAll(".q").forEach(function(x){ var on=x===b; x.classList.toggle("sel",on); x.setAttribute("aria-checked",String(on)) });
  var pct={Q1:"94%",Q2:"81%",Q3:"58%",Q4:"31%"}[selQ];
  document.getElementById("q-detail").textContent=selQ+" dipilih: "+pct+" habis. Sisa Q4 rendah 3 hari berturut.";
});
function doRevisi(){
  S.revisi=true; save(); document.getElementById("revisi-chip").hidden=false;
  pushAudit("Audit sisa: tandai perlu revisi ("+selQ+")"); toast("Perlu revisi tercatat");
}
on("btn-revisi","click",function(){
  openSheet('<div class="sheet-grab" aria-hidden="true"></div><button class="btn ghost" data-close aria-label="Tutup">Tutup</button><p class="hint">Konfirmasi</p><h2>Tandai perlu revisi?</h2><p class="hint">Kuadran '+esc(selQ)+'. Ini saran, petugas tetap memeriksa.</p><div class="sheet-actions"><button class="btn primary" id="sheet-confirm-revisi" data-autofocus>Ya, tandai revisi</button><button class="btn ghost" data-close>Batal</button></div>', 'Konfirmasi revisi');
  on("sheet-confirm-revisi","click", function(){ closeSheet(); doRevisi(); });
});
on("btn-batal-revisi","click",function(){ S.revisi=false; save(); document.getElementById("revisi-chip").hidden=true; pushAudit("Audit sisa: batalkan tanda revisi"); });

// 02: triase 2-tap + filter urgensi (AC O02: CRITICAL → WARN → INFO)
var sinyalFilter="all";
function renderSinyal(){
  var c=document.getElementById("sinyal-list");
  var order={critical:0,warn:1,info:2};
  var map={critical:"danger",warn:"warn",info:"info"};
  var list=S.sinyal.slice().sort(function(a,b){ return (order[a.urgensi]-order[b.urgensi]) || (a.jam<b.jam?1:-1); });
  if(sinyalFilter!=="all") list=list.filter(function(s){ return s.urgensi===sinyalFilter; });
  c.innerHTML=list.map(function(s){
    if(s.status==="selesai") return '<div class="sinyal is-done"><span class="chip ok">Selesai</span> <strong>'+esc(s.judul)+'</strong> <span class="hint">'+esc(s.sumber)+' · '+esc(s.jam)+'</span></div>';
    var badge=map[s.urgensi]||"info";
    return '<div class="sinyal"><span class="badge '+badge+'">'+esc({critical:"Kritis",warn:"Pantau",info:"Info"}[s.urgensi]||s.urgensi)+'</span><div style="flex:1"><strong>'+esc(s.judul)+'</strong><br><span class="hint">'+esc(s.sumber)+' · '+esc(s.jam)+'</span></div><button class="btn '+(s.confirm?'primary':'ghost')+'" data-sinyal="'+esc(s.id)+'">'+(s.confirm?'Tap lagi untuk konfirmasi':'Tindak lanjut')+'</button></div>';
  }).join("")||'<p class="hint">Tidak ada sinyal pada filter ini.</p>';
  var empty=S.sinyal.every(function(s){return s.status==="selesai"});
  document.getElementById("sinyal-empty").hidden=!empty || sinyalFilter!=="all";
  var kritis=S.sinyal.filter(function(s){return s.urgensi==="critical"&&s.status!=="selesai"}).length;
  document.getElementById("sinyal-count").textContent=kritis? kritis+" kritis":"Kritis dulu";
}
document.querySelectorAll("[data-filter]").forEach(function(b){
  b.addEventListener("click",function(){
    sinyalFilter=b.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(function(x){ x.setAttribute("aria-pressed",String(x===b)); });
    renderSinyal();
  });
});
function doFollowUp(id){
  var s=S.sinyal.find(function(x){return x.id===id});
  if(!s||s.status==="selesai") return;
  s.status="selesai"; s.confirm=false; save(); renderSinyal();
  pushAudit("Sinyal ditindaklanjuti: "+s.judul); toast("Sinyal ditutup");
}
document.addEventListener("click",function(e){
  var h=e.target.closest("[data-hp-sinyal]"); if(h){ pushAudit("Lapangan: "+h.dataset.hpSinyal); toast("Tercatat, menunggu dikirim"); return; }
  if(e.target.closest("#hp-new-signal")){ pushAudit("Lapangan: sinyal baru dicatat"); toast("Sinyal baru masuk antrean"); return; }
});
on("sinyal-list","click",function(e){
  var b=e.target.closest("[data-sinyal]"); if(!b) return;
  var s=S.sinyal.find(function(x){return x.id===b.dataset.sinyal});
  if(!s||s.status==="selesai") return;
  if(!s.confirm){ s.confirm=true; save(); renderSinyal(); toast("Tap lagi untuk konfirmasi"); return; }
  openSheet('<div class="sheet-grab" aria-hidden="true"></div><button class="btn ghost" data-close aria-label="Tutup">Tutup</button><p class="hint">Konfirmasi</p><h2>Konfirmasi tindak lanjut?</h2><p class="hint">'+esc(s.judul)+' · '+esc(s.sumber)+'</p><div class="sheet-actions"><button class="btn primary" id="sheet-confirm-sinyal" data-autofocus>Ya, tutup sinyal</button><button class="btn ghost" data-close>Batal</button></div>', 'Konfirmasi tindak lanjut');
  on("sheet-confirm-sinyal","click", function(){ var id=b.dataset.sinyal; closeSheet(); doFollowUp(id); });
});

// 03
function renderMenuBars(){
  if(!document.getElementById("menu-bars")) return;
  if(!DEMO.menuUsulan||!DEMO.menuUsulan.length) return;
  try{
    var rows=DEMO.menuUsulan.map(function(m){ var avg=m.sisa7.reduce(function(x,y){return x+y},0)/m.sisa7.length; return {nama:m.nama,avg:avg}; }).sort(function(x,y){return y.avg-x.avg});
    var max=rows.length?rows[0].avg:1;
    document.getElementById("menu-bars").innerHTML=rows.map(function(r){
      var w=Math.round(r.avg/max*100);
      return '<div style="display:flex;gap:8px;align-items:center;margin-top:6px"><span style="flex:0 0 40%;min-width:0;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(r.nama)+'">'+esc(r.nama)+'</span><span class="qbar" style="flex:1"><i style="width:'+w+'%"></i></span><span class="mono">'+r.avg.toFixed(1)+'%</span></div>';
    }).join("");
  }catch(e){}
}
function renderMenu(){
  renderMenuBars();
  if(!DEMO.menuUsulan||!DEMO.menuUsulan.length) return;
  if(document.getElementById("menu-revisi-note")) document.getElementById("menu-revisi-note").hidden=!S.revisi;
  try{
    document.getElementById("menu-a-name").textContent=DEMO.menuUsulan[0].nama;
    document.getElementById("menu-a-meta").textContent=DEMO.menuUsulan[0].biaya+" · sisa 7 hari "+DEMO.menuUsulan[0].sisa7.join(", ");
    document.getElementById("menu-b-name").textContent=DEMO.menuUsulan[1].nama;
    document.getElementById("menu-b-meta").textContent=DEMO.menuUsulan[1].biaya+" · sisa 7 hari "+DEMO.menuUsulan[1].sisa7.join(", ");
    document.getElementById("foodbank").textContent=DEMO.foodBank.nama+" · kuota "+DEMO.foodBank.kuota+" · "+DEMO.foodBank.syarat;
  }catch(e){}
  renderMenuBars();
  if(S.menuRencana) document.getElementById("menu-chip").hidden=false;
  document.getElementById("menu-revisi-note").hidden=!S.revisi;
}
function doTetapkan(v){
  S.menuRencana=v; save(); document.getElementById("menu-chip").hidden=false;
  pushAudit("Keputusan menu ditetapkan: "+v); toast("Rencana ditetapkan");
}
on("btn-tetapkan","click",function(){
  var v=document.querySelector('input[name="menu"]:checked'); if(!v) return;
  var val=v.value;
  openSheet('<div class="sheet-grab" aria-hidden="true"></div><button class="btn ghost" data-close aria-label="Tutup">Tutup</button><p class="hint">Konfirmasi</p><h2>Tetapkan rencana?</h2><p class="hint">Rencana '+esc(val)+'. Ini saran, petugas tetap memeriksa.</p><div class="sheet-actions"><button class="btn primary" id="sheet-confirm-menu" data-autofocus>Ya, tetapkan</button><button class="btn ghost" data-close>Batal</button></div>', 'Konfirmasi rencana');
  on("sheet-confirm-menu","click", function(){ closeSheet(); doTetapkan(val); });
});

// 04
function renderTerima(){
  if(!DEMO.batch||!DEMO.batch.length) return;
  var sel=document.getElementById("terima-batch"); if(!sel) return; sel.innerHTML="";
  DEMO.sekolah.forEach(function(sc,idx){
    var b=DEMO.batch[idx]||DEMO.batch[0];
    var o=document.createElement("option"); o.value=b.id; o.textContent=b.id+" · "+sc.nama; sel.appendChild(o);
  });
  var b=DEMO.batch[0];
  document.getElementById("terima-dikirim").value=b.dikirim;
  if(S.terima.diterima!=null) document.getElementById("terima-diterima").value=S.terima.diterima;
  updTerima();
}
function updTerima(){
  var dikirim=Number(document.getElementById("terima-dikirim").value)||0;
  var diterima=Number(document.getElementById("terima-diterima").value);
  if(!document.getElementById("terima-diterima").value){ document.getElementById("terima-selisih").textContent="-"; document.getElementById("terima-temuan").hidden=true; document.getElementById("terima-status2").hidden=true; return; }
  var selisih=diterima-dikirim;
  document.getElementById("terima-selisih").textContent=(selisih>=0?"+":"")+selisih;
  document.getElementById("terima-temuan").hidden=selisih===0;
  document.getElementById("terima-temuan").textContent=selisih===0?"Selisih 0":"Temuan: selisih "+selisih;
  document.getElementById("terima-status").textContent="dikirim";
  document.getElementById("terima-status2").hidden=false;
}
on("terima-minus","click",function(){ var el=document.getElementById("terima-diterima"); el.value=Math.max(0,(Number(el.value)||0)-1); updTerima(); });
on("terima-plus","click",function(){ var el=document.getElementById("terima-diterima"); el.value=(Number(el.value)||0)+1; updTerima(); });
on("terima-batch","change",renderTerima);
on("terima-diterima","input",updTerima);
on("btn-terima","click",function(){
  var v=document.getElementById("terima-diterima").value; if(!v) { toast("Isi jumlah diterima"); return; }
  S.terima.diterima=Number(v); S.terima.status="diterima"; save();
  var kond=document.querySelector('input[name="terima-kondisi"]:checked'); kond=kond?kond.value:"utuh";
  S.queue.unshift({id:"Q-"+Date.now()%1000,teks:"Terima ompreng "+v+" ("+kond+")", status:"Menunggu sinkron", retry:"1/2"});
  save(); pushAudit("Terima ompreng: diterima "+v); toast("Diterima. Selisih dicatat sebagai temuan bila ada");
});

// 05
function updSisa(){
  var vals=["sisa-q1","sisa-q2","sisa-q3","sisa-q4"].map(function(id){ return Number(document.getElementById(id).value)||0 });
  var filled=["sisa-q1","sisa-q2","sisa-q3","sisa-q4"].filter(function(id){ return document.getElementById(id).value!==""; }).length;
  var tot=vals.reduce(function(a,b){return a+b},0);
  document.getElementById("sisa-sampel").hidden=!(filled>0&&filled<4);
  document.getElementById("sisa-total").textContent=String(tot);
  var diterima=S.terima.diterima||DEMO.batch[0].dikirim;
  document.getElementById("sisa-diterima").textContent=String(diterima);
}
["sisa-q1","sisa-q2","sisa-q3","sisa-q4"].forEach(function(id){ document.getElementById(id).addEventListener("input",updSisa) });
on("btn-sisa-parsial","click",function(){
  S.sisa={ q1:document.getElementById("sisa-q1").value, q2:document.getElementById("sisa-q2").value, q3:document.getElementById("sisa-q3").value, q4:document.getElementById("sisa-q4").value, parsial:true };
  save(); pushAudit("Hitung sisa: simpan sebagian"); toast("Sebagian tersimpan");
  S.queue.unshift({id:"Q-"+Date.now()%1000,teks:"Hitung sisa parsial", status:"Menunggu sinkron", retry:"1/2"}); save();
});
on("btn-sisa-lengkap","click",function(){
  S.sisa={ q1:document.getElementById("sisa-q1").value, q2:document.getElementById("sisa-q2").value, q3:document.getElementById("sisa-q3").value, q4:document.getElementById("sisa-q4").value, parsial:false };
  save(); pushAudit("Hitung sisa: simpan lengkap, total "+document.getElementById("sisa-total").textContent); toast("Tersimpan");
  S.queue.unshift({id:"Q-"+Date.now()%1000,teks:"Hitung sisa lengkap", status:"Menunggu sinkron", retry:"1/2"}); save();
});

// 06
function updBalik(){
  var diterima=S.terima.diterima||310;
  document.getElementById("balik-diterima").textContent=String(diterima);
  var v=Number(document.getElementById("balik-jumlah").value);
  if(!document.getElementById("balik-jumlah").value){ document.getElementById("balik-nilai").textContent="-"; document.getElementById("balik-selisih").textContent="-"; document.getElementById("balik-temuan").hidden=true; return; }
  document.getElementById("balik-nilai").textContent=String(v);
  var selisih=diterima - v;
  // sisa yang tidak kembali = selisih habis/dibuang: tampil sebagai temuan
  document.getElementById("balik-selisih").textContent=String(selisih);
  document.getElementById("balik-temuan").hidden=false;
  document.getElementById("balik-temuan").textContent=selisih===0?"Temuan: semua kembali":"Temuan: selisih "+selisih+" (habis/sisa)";
}
on("balik-jumlah","input",updBalik);
on("btn-balik","click",function(){
  var v=document.getElementById("balik-jumlah").value; if(!v) return toast("Isi jumlah");
  S.balik.jumlah=Number(v); save(); pushAudit("Kembalikan ompreng: "+v+" kembali"); toast("Tercatat. Selisih dicatat sebagai temuan");
  S.queue.unshift({id:"Q-"+Date.now()%1000,teks:"Balikin ompreng "+v, status:"Menunggu sinkron", retry:"1/2"}); save();
});

// 07
function renderQueue(){
  var c=document.getElementById("queue-list");
  c.innerHTML=S.queue.map(function(q){
    var chip=q.status==="Sinkron"?"ok":(q.status==="Gagal"?"danger":"warn");
    return '<div class="offline-row"><span class="chip '+chip+'">'+esc(q.status==="Sinkron"?"Terkirim":(q.status==="Menunggu sinkron"?"Menunggu dikirim":q.status))+'</span><span>'+esc(q.teks)+'</span><span class="hint">percobaan '+esc(String(q.retry).replace("/"," dari "))+'</span></div>';
  }).join("")||'<p class="hint">Antrean kosong.</p>';
  var menunggu=S.queue.filter(function(q){return q.status!=="Sinkron"}).length;
  document.getElementById("queue-chip").textContent=menunggu? menunggu+" menunggu":"semua terkirim";
}
on("btn-sync","click",function(){
  var btn=this; btn.disabled=true; btn.textContent="Mengirim…";
  setTimeout(function(){
    S.queue.forEach(function(q){ if(q.status!=="Sinkron"){ q.status="Sinkron"; q.retry="2/2"; } });
    save(); renderQueue(); pushAudit("Kirim semua: "+S.queue.length+" bukti"); toast("Semua terkirim");
    document.getElementById("sync-msg").hidden=false;
    btn.disabled=false; btn.textContent="Kirim semua";
  },700);
});

// 08
function renderPant(){
  var tb=document.getElementById("pant-body");
  tb.innerHTML=S.pantangan.map(function(p,i){
    return "<tr><td class='mono'>"+esc(p.ref)+"</td><td>"+esc(p.kat)+"</td><td><button class='btn ghost' data-pant-del='"+i+"'>Hapus</button></td></tr>";
  }).join("");
  document.getElementById("pant-empty").hidden=S.pantangan.length>0;
}
on("btn-pant-tambah","click",function(){
  var ref=document.getElementById("pant-ref").value.trim().toUpperCase();
  var kat=document.getElementById("pant-kat").value;
  if(!/^[A-Z0-9]{4,6}$/.test(ref)){ document.getElementById("pant-msg").textContent="Kode siswa harus 4-6 huruf atau angka (contoh A7F2)"; return; }
  S.pantangan.push({ref:ref,kat:kat}); save(); renderPant(); pushAudit("Pantangan tambah: "+ref+" · "+kat);
  document.getElementById("pant-ref").value=""; document.getElementById("pant-msg").textContent="Tersimpan";
});
on("pant-body","click",function(e){
  var b=e.target.closest("[data-pant-del]"); if(!b) return;
  S.pantangan.splice(Number(b.dataset.pantDel),1); save(); renderPant();
});

// Sambungan API (F01/F03 nyata): konfigurasi localStorage via MealQC (api-client.js).
// Kosong = simulasi. Key tidak pernah masuk repo.
function apiConfigured(){ return !!(window.MealQC && window.MealQC.isConfigured()); }
function qcErrText(e){
  var m=String((e&&e.message)||e);
  if(m==="api_key_kosong") return "Belum tersambung, memakai contoh";
  if(m.indexOf("http_401")>=0||m==="invalid_api_key") return "Kunci akses tidak valid";
  if(m.indexOf("413")>=0||m.indexOf("file_too_large")>=0||m.indexOf("max_120s")>=0) return "Berkas terlalu besar (maks. 8 MB atau 2 menit)";
  if(m.indexOf("415")>=0||m.indexOf("format_tidak_didukung")>=0) return "Jenis berkas tidak didukung";
  if(m.indexOf("422")>=0||m.indexOf("piksel")>=0) return "Foto kurang jelas, coba ambil ulang";
  if(m.indexOf("502")>=0||m.indexOf("stt_gagal")>=0) return "Layanan sedang bermasalah, coba lagi nanti";
  if(m.indexOf("AbortError")>=0) return "Waktu habis, coba lagi";
  if(m.indexOf("Failed to fetch")>=0||m.indexOf("NetworkError")>=0) return "Tidak tersambung. Foto tetap disimpan di HP";
  return m;
}
function renderVerdict(badge,conf,model,prompt,evidence,note){
  var v=document.getElementById("qc-verdict");
  document.getElementById("qc-loading").hidden=true;
  v.hidden=false;
  document.getElementById("qc-badge").textContent=badge;
  document.getElementById("qc-conf").textContent=String(conf);
  document.getElementById("qc-model").textContent=model||"";
  document.getElementById("qc-prompt").textContent=prompt||"";
  document.getElementById("qc-evidence").innerHTML=(evidence||[]).map(function(x){return "<li>"+esc(x)+"</li>";}).join("");
  var err=document.getElementById("qc-error");
  if(err){ err.textContent=note||""; err.hidden=!note; }
}
function simVerdict(f){
  renderVerdict("PERLU PERHATIAN","0.72","provider-vision-qc-v2 (simulasi)","qc-prompt-id-v4",["sisa Q4 tampak lebih dari 60%","cahaya cukup"],"");
  pushAudit("Cek foto: perlu perhatian (contoh)");
}

// 09: foto ompreng → F01 nyata bila API dikonfigurasi, simulasi bila tidak.
on("qc-shot","click",function(){
  document.getElementById("qc-file").click();
});
on("qc-file","change",function(){
  var f=this.files&&this.files[0]; if(!f) return;
  var url=URL.createObjectURL(f);
  var img=document.getElementById("qc-preview"); img.src=url; img.hidden=false;
  document.getElementById("qc-empty").hidden=true;
  document.getElementById("qc-overlay").hidden=false;
  document.getElementById("qc-shot").setAttribute("aria-pressed","true");
  document.getElementById("qc-loading").hidden=false;
  document.getElementById("qc-verdict").hidden=true;
  // local-fallback: selalu masuk antrean lokal dulu, API sukses tidak menghapusnya.
  S.queue.unshift({id:"Q-"+Date.now()%1000,teks:"QC foto "+f.name,status:"Menunggu sinkron",retry:"1/2"}); save();
  if(!apiConfigured()){
    document.getElementById("qc-loading").textContent="Menilai foto…";
    setTimeout(function(){ simVerdict(f); },900);
    return;
  }
  document.getElementById("qc-loading").textContent="Mengirim foto…";
  window.MealQC.postPhoto(f).then(function(r){
    var ev=(r.evidence||[]).slice();
    if(!ev.length) ev=["Tidak ada alasan dari AI, hasil perlu ditinjau petugas"];
    var vlabel={PASS:"AMAN",WARN:"PERLU PERHATIAN",FAIL:"TIDAK LOLOS"}[String(r.verdict||"").toUpperCase()]||"PERLU DITINJAU";
    renderVerdict(vlabel,Number(r.confidence||0).toFixed(2),
      (r.model||"-")+" · gate "+(r.gate||"-")+" · id "+(r.id||"-"),String(r.prompt_version||"-"),ev,
      (r.reasons||[]).length?"Catatan foto: "+r.reasons.join("; "):"");
    pushAudit("Cek foto: "+vlabel.toLowerCase()+" (keyakinan "+r.confidence+")");
    toast("Hasil cek foto: "+vlabel.toLowerCase());
  }).catch(function(e){
    simVerdict(f);
    var err=document.getElementById("qc-error");
    if(err){ err.textContent="Gagal mengirim. "+qcErrText(e); err.hidden=false; }
    pushAudit("Cek foto gagal dikirim: "+qcErrText(e));
    toast("Gagal mengirim, disimpan di HP");
  });
});
// Panel "Sambungkan API" (base URL + key, localStorage saja).
(function(){
  var btn=document.createElement("button");
  btn.className="btn ghost"; btn.id="api-conn-btn"; btn.style.marginTop="8px";
  btn.textContent="Pengaturan koneksi";
  var host=document.getElementById("qc-file");
  if(host&&host.parentNode) host.parentNode.appendChild(btn);
  btn.addEventListener("click",function(){
    if(!window.MealQC){ toast("Pengaturan koneksi belum tersedia"); return; }
    openSheet("<p class='eyebrow'>Pengaturan koneksi</p><h2>Sambungkan ke layanan Meal QC</h2><p class='hint'>Kosongkan kunci akses untuk kembali ke mode contoh.</p><div class='field'><label for='cfg-base'>Alamat layanan</label><input id='cfg-base' value='"+esc(window.MealQC.apiBase())+"'></div><div class='field'><label for='cfg-key'>Kunci akses</label><input id='cfg-key' type='password' value='"+esc(window.MealQC.apiKey())+"'></div><div class='sheet-actions'><button class='btn primary' id='cfg-save' data-autofocus>Simpan</button><button class='btn ghost' data-close>Batal</button></div>","Pengaturan koneksi");
    on("cfg-save","click",function(){
      window.MealQC.setCfg("apiBase",document.getElementById("cfg-base").value.trim());
      window.MealQC.setCfg("apiKey",document.getElementById("cfg-key").value.trim());
      window.MealQC.ping().then(function(ok){
        if(!window.MealQC.isConfigured()) toast("Belum tersambung, memakai contoh");
        else if(!ok) toast("Layanan tidak merespons, memakai contoh");
        else toast("Tersambung");
        closeSheet();
      });
    });
  });
})();

// 10: select alasan + 1 tindakan konkret (vision.calls == 0)
var RETAKE_GUIDE={blur:"Dekatkan kamera 30 cm, ketuk layar pada sisa makanan agar fokus, lalu ambil ulang.",gelap:"Nyalakan lampu ruangan, hindari bayangan di atas ompreng, lalu ambil ulang.",resolusi:"Mundur 50 cm agar seluruh ompreng masuk bingkai, lalu ambil ulang."};
function updRetake(){
  var v=document.getElementById("retake-alasan-sel").value;
  document.getElementById("retake-alasan").textContent={blur:"buram",gelap:"gelap",resolusi:"terlalu kecil"}[v]||v;
  document.getElementById("retake-guide").textContent=RETAKE_GUIDE[v];
}
on("retake-alasan-sel","change",updRetake);
on("btn-retake","click",function(){ var v=document.getElementById("retake-alasan-sel").value; pushAudit("Foto ulang: "+v); toast("Siap ambil ulang. Ikuti panduan di atas"); });

// 11
function renderNotaTotal(){
  var tot=S.nota.reduce(function(s,r){ return s+(Number(r.harga)||0)*(Number(r.qty)||0); },0);
  var el=document.getElementById("nota-total"); if(el) el.textContent=String(tot);
}
function renderNota(){
  renderNotaTotal();
  var tb=document.getElementById("nota-body");
  tb.innerHTML=S.nota.map(function(r,i){
    return "<tr><td><input aria-label='Nama bahan baris "+(i+1)+"' value='"+esc(r.nama)+"' data-nota='"+i+"' data-k='nama' style='width:100%'></td><td><input aria-label='Qty baris "+(i+1)+"' type='number' value='"+r.qty+"' data-nota='"+i+"' data-k='qty' style='width:70px'></td><td><input aria-label='Satuan baris "+(i+1)+"' value='"+esc(r.satuan)+"' data-nota='"+i+"' data-k='satuan' style='width:60px'></td><td><input aria-label='Harga baris "+(i+1)+"' type='number' value='"+r.harga+"' data-nota='"+i+"' data-k='harga' style='width:90px'></td><td><button class='btn ghost' data-nota-del='"+i+"'>Hapus</button></td></tr>";
  }).join("");
}
on("nota-body","input",function(e){
  var el=e.target.closest("[data-nota]"); if(!el) return;
  S.nota[Number(el.dataset.nota)][el.dataset.k]= el.type==="number"? Number(el.value): el.value;
  save(); renderNotaTotal();
});
on("nota-body","click",function(e){
  var b=e.target.closest("[data-nota-del]"); if(!b) return;
  S.nota.splice(Number(b.dataset.notaDel),1); save(); renderNota();
});
on("btn-nota-tambah","click",function(){ S.nota.push({nama:"",qty:1,satuan:"kg",harga:0}); save(); renderNota(); });
on("btn-nota-simpan","click",function(){ pushAudit("Nota supplier: simpan koreksi "+S.nota.length+" baris"); toast("Koreksi nota tersimpan"); });
on("nota-file","change",function(){
  var f=this.files&&this.files[0]; if(!f) return;
  // simulasi OCR: tambah 1 baris contoh
  setTimeout(function(){ S.nota.push({nama:"Telur",qty:2,satuan:"kg",harga:56000}); save(); renderNota(); toast("Nota terbaca (contoh). Periksa tiap baris"); },600);
});

// 12: 3 strata + alasan eksplisit (AC A01)
var SIDAK_ALASAN={"SDN 05":"SDN 05 dipilih karena Q4 di bawah 35% tiga hari berturut.","SDN 02":"SDN 02 dipilih karena skor konsisten tinggi 14 hari (kelompok terlalu bagus).","SMPN 41":"SMPN 41 dipilih sebagai kontrol acak minggu ini."};
document.querySelectorAll('input[name="sidak-sekolah"]').forEach(function(r){
  r.addEventListener("change",function(){ document.getElementById("sidak-alasan").textContent=SIDAK_ALASAN[r.value]||r.value; });
});
var SIDAK_LABELS=["Kebersihan area","Suhu simpan","APD kru","Label kedaluwarsa","Alur masuk-keluar","Catatan harian","Sampel simpan","Dokumentasi foto"];
function renderSidak(){
  if(!Array.isArray(S.sidak)) S.sidak=[false,false,false,false,false,false,false,false];
  var c=document.getElementById("sidak-list"); if(!c) return;
  c.innerHTML=SIDAK_LABELS.map(function(label,i){
    return '<label style="display:flex;gap:8px;align-items:center;padding:6px 0"><input type="checkbox" data-sidak="'+i+'" '+(S.sidak[i]?"checked":"")+' style="width:18px;height:18px"> '+esc(label)+'</label>';
  }).join("");
  document.getElementById("sidak-chip").hidden= S.sidak.every(Boolean) ? false : true;
}
on("sidak-list","change",function(e){
  var el=e.target.closest("[data-sidak]"); if(!el) return;
  S.sidak[Number(el.dataset.sidak)]=el.checked; save();
  document.getElementById("sidak-chip").hidden= S.sidak.every(Boolean) ? false : true;
});
on("btn-sidak-tutup","click",function(){
  pushAudit("Sidak: tutup inspeksi, "+S.sidak.filter(Boolean).length+"/8 poin");
  document.getElementById("sidak-chip").hidden=false; toast("Inspeksi ditutup");
});

// 13
var chainData=null;
function renderChain(){
  var arr= S.chain==="utuh" ? DEMO.rantaiUtuh : DEMO.rantaiPutus;
  if(!arr||!arr.length) return;
  chainData=arr;
  var tb=document.getElementById("chain-body");
  var failBar=null;
  for(var i=1;i<arr.length;i++){ if(arr[i].prev_hash!==arr[i-1].hash){ failBar=arr[i].baris; break; } }
  tb.innerHTML=arr.map(function(r){
    var mark=(failBar!==null&&r.baris===failBar)?' style="background:var(--danger-bg)"':"";
    return "<tr"+mark+"><td>"+r.baris+"</td><td class='mono'>"+esc(r.record_id)+"</td><td class='mono'>"+esc(r.hash)+"</td><td class='mono'>"+esc(r.prev_hash)+"</td><td>"+(failBar!==null&&r.baris===failBar?'<span class="badge danger">PUTUS</span>':'')+"</td></tr>";
  }).join("");
  document.getElementById("verify-result").textContent="Belum diperiksa. Tekan Periksa ulang.";
  document.getElementById("verify-result").className="hint";
}
on("btn-chain-utuh","click",function(){ S.chain="utuh"; save(); renderChain(); });
on("btn-chain-putus","click",function(){ S.chain="putus"; save(); renderChain(); });
on("btn-verify","click",function(){
  var arr=chainData; var putus=null;
  for(var i=1;i<arr.length;i++){ if(arr[i].prev_hash!==arr[i-1].hash){ putus=arr[i].baris; break; } }
  var el=document.getElementById("verify-result");
  if(putus){ el.textContent="Tidak utuh: catatan nomor "+putus+" telah diubah"; el.className="chip danger"; pushAudit("Cek catatan: tidak utuh di nomor "+putus); }
  else { el.textContent="Utuh: 8 catatan tidak berubah"; el.className="chip ok"; pushAudit("Cek catatan: utuh"); }
});

// 14: countdown asumsi 8 mnt (Q-UX1 OPEN, bukan keputusan) + hentikan stepper
var eskalasiTimer=null, eskalasiSisa=8*60;
function tickEskalasi(){
  var el=document.getElementById("eskalasi-count"); if(!el) return;
  if(S.eskalasi==="henti"){ el.textContent="dihentikan"; return; }
  var m=Math.floor(eskalasiSisa/60), s=eskalasiSisa%60;
  el.textContent=m+":"+(s<10?"0":"")+s;
  if(eskalasiSisa>0) eskalasiSisa--;
}
function renderAlert(){
  var ul=document.getElementById("alert-laporan");
  try{ ul.innerHTML=DEMO.batchFail.laporanSekolah.map(function(r){ return "<li>"+esc(r.sekolah)+" · "+esc(r.jam)+": "+esc(r.teks)+"</li>" }).join(""); }catch(e){}
  var steps=document.querySelectorAll("#stepper .step");
  if(S.eskalasi==="henti"){ steps[0].className="step done"; steps[1].className="step done"; steps[2].className="step"; document.getElementById("eskalasi-chip").hidden=false; document.getElementById("btn-eskalasi").disabled=true; }
  else { steps[0].className="step on"; steps[1].className="step"; steps[2].className="step"; document.getElementById("eskalasi-chip").hidden=true; document.getElementById("btn-eskalasi").disabled=false; }
}
on("btn-eskalasi","click",function(){
  S.eskalasi="henti"; save(); renderAlert(); tickEskalasi(); pushAudit("Peringatan: eskalasi dihentikan"); toast("Eskalasi dihentikan dan tercatat");
});
if(!eskalasiTimer){ eskalasiTimer=setInterval(tickEskalasi,1000); }

// 15
function renderSlots(){
  document.querySelectorAll("[data-slot]").forEach(function(b){
    var i=Number(b.dataset.slot); var on=S.slots[i];
    b.classList.toggle("filled",on);
    b.textContent= ["Bangunan","Depan","Kantin","Operator"][i] + (on?" ✓":"");
  });
  var ok=S.slots.every(Boolean);
  var names=["Bangunan","Depan","Kantin","Operator"];
  var missing=names.filter(function(_,i){ return !S.slots[i]; });
  document.getElementById("verif-alasan").textContent= ok?"Semua foto lengkap, siap diverifikasi.":"Lengkapi 4 foto. Foto "+missing.join(", ").toLowerCase()+" belum ada.";
  document.getElementById("btn-verif-sekolah").disabled=!ok;
  document.getElementById("verif-chip").hidden=!ok || S.slots._verified!==true;
}
on("slots","click",function(e){
  var b=e.target.closest("[data-slot]"); if(!b) return;
  var i=Number(b.dataset.slot); S.slots[i]=!S.slots[i]; save(); renderSlots();
});
on("btn-verif-sekolah","click",function(){
  S.slots._verified=true; save(); renderSlots(); pushAudit("Sekolah baru terverifikasi (4 foto)"); toast("Sekolah terverifikasi");
});

function applyHashToScreen(){
  var k=screenFromHash();
  if(k && document.getElementById("screen-"+k)){
    cur=k;
    document.querySelectorAll(".screen").forEach(function(el){ el.classList.toggle("active", el.id==="screen-"+k) });
    nav.querySelectorAll("a").forEach(function(a){ a.classList.toggle("active", a.dataset.screen===k) });
    title.textContent=names[k]||k;
  }
}
function renderAll(){
  var steps=[renderFlags,applyHashToScreen,renderAudit,
    function(){ document.getElementById("revisi-chip").hidden=!S.revisi; },
    renderSinyal,renderMenu,renderTerima,updSisa,updBalik,renderQueue,renderPant,renderNota,renderSidak,renderChain,renderAlert,renderSlots,
    render16,render17,render18,render19,render20,render21,render22,render23,render24,render25,
    function(){ if(S.terima.diterima!=null){ document.getElementById("terima-diterima").value=S.terima.diterima; updTerima(); } },
    function(){ if(S.sisa.q1!=null){ document.getElementById("sisa-q1").value=S.sisa.q1; document.getElementById("sisa-q2").value=S.sisa.q2; document.getElementById("sisa-q3").value=S.sisa.q3; document.getElementById("sisa-q4").value=S.sisa.q4; updSisa(); } },
    function(){ if(S.balik.jumlah!=null){ document.getElementById("balik-jumlah").value=S.balik.jumlah; updBalik(); } }];
  steps.forEach(function(fn){ try{ fn(); }catch(e){} });
}
// 16: pendaftaran SPPG
function render16(){
  try{ if(!S.sppg){ document.getElementById("sppg-nama").value=DEMO.sppg.nama; document.getElementById("sppg-alamat").value=DEMO.sppg.alamat; document.getElementById("sppg-kapasitas").value=String(DEMO.sppg.kapasitas); } }catch(e){}
  if(S.sppg) document.getElementById("sppg-chip").hidden=false;
}
on("btn-sppg-daftar","click",function(){
  var nama=document.getElementById("sppg-nama").value.trim()||"SPPG-001";
  S.sppg={ nama:nama, alamat:document.getElementById("sppg-alamat").value.trim(), kapasitas:Number(document.getElementById("sppg-kapasitas").value)||500, status:"terdaftar" };
  save(); document.getElementById("sppg-chip").hidden=false; pushAudit("SPPG terdaftar: "+nama); toast("SPPG terdaftar");
});

// 17: pendaftaran sekolah
function render17(){
  if(!DEMO.sppg) return;
  var sel=document.getElementById("sek-sppg"); sel.innerHTML="";
  var opts=[(DEMO.sppg && DEMO.sppg.nama)||"SPPG-001"]; if(S.sppg) opts=[S.sppg.nama];
  opts.forEach(function(n){ var o=document.createElement("option"); o.textContent=n; sel.appendChild(o); });
  if(S.sekolahBaru && S.sekolahBaru.length) document.getElementById("sek-chip").hidden=false;
}
on("btn-sek-daftar","click",function(){
  var nama=document.getElementById("sek-nama").value.trim(); if(!nama) return toast("Isi nama sekolah");
  var kuota=Number(document.getElementById("sek-kuota").value)||180;
  S.sekolahBaru.push({ nama:nama, kuota:kuota, sppg:document.getElementById("sek-sppg").value, status:"terdaftar" });
  save(); document.getElementById("sek-chip").hidden=false; pushAudit("Sekolah terdaftar: "+nama+" kuota "+kuota); toast("Sekolah terdaftar");
});

// 18: rute pasok
function render18(){
  if(!DEMO.supplierList) return;
  var sel=document.getElementById("rute-supplier"); sel.innerHTML="";
  (DEMO.supplierList||[]).forEach(function(s){ var o=document.createElement("option"); o.value=s.id; o.textContent=s.nama+" · "+s.bahan; sel.appendChild(o); });
  var list=document.getElementById("rute-sekolah-list");
  var schools=[].concat(DEMO.sekolah||[]).concat(DEMO.sekolahTambahan||[]).concat((S.sekolahBaru||[]).map(function(x){return {id:x.nama, nama:x.nama}}));
  list.innerHTML=schools.map(function(sc){ var chk=S.rute && S.rute.sekolahIds && S.rute.sekolahIds.indexOf(sc.id)>=0 ? "checked":""; return '<label style="display:flex;gap:6px;padding:4px 0"><input type="checkbox" data-rute="'+esc(sc.id)+'" '+chk+'> '+esc(sc.nama)+'</label>'; }).join("");
  if(S.rute) document.getElementById("rute-chip").hidden=false;
}
on("rute-sekolah-list","change",function(e){
  var el=e.target.closest("[data-rute]"); if(!el) return;
  if(!S.rute) S.rute={ supplierId: document.getElementById("rute-supplier").value, sekolahIds: [] };
  var id=el.dataset.rute;
  if(el.checked){ if(S.rute.sekolahIds.indexOf(id)<0) S.rute.sekolahIds.push(id); } else { S.rute.sekolahIds=S.rute.sekolahIds.filter(function(x){return x!==id}); }
  save();
});
on("btn-rute-simpan","click",function(){
  if(!S.rute || !S.rute.sekolahIds || !S.rute.sekolahIds.length) return toast("Pilih minimal 1 sekolah");
  S.rute.supplierId=document.getElementById("rute-supplier").value;
  save(); document.getElementById("rute-chip").hidden=false; pushAudit("Rute pasok disimpan: "+S.rute.sekolahIds.length+" sekolah"); toast("Rute tersimpan");
});

// 19: jadwal mingguan
function render19(){
  if(!DEMO.jadwalMingguan) return;
  try{ document.getElementById("baseline-menu").textContent=DEMO.menuBaseline.menu+" · "+DEMO.menuBaseline.bulan; }catch(e){}
  var data=S.jadwal || DEMO.jadwalMingguan;
  var tb=document.getElementById("jadwal-body");
  tb.innerHTML=data.map(function(r){
    var badge=r.status==="terjadwal"?"ok":"warn";
    var menu=r.menu||"Belum diisi";
    return "<tr><td>"+esc(r.hari)+"</td><td class='mono'>"+esc(r.tgl)+"</td><td>"+esc(menu)+"</td><td class='mono'>"+(r.porsi||"-")+"</td><td><span class='badge "+badge+"'>"+esc(r.status)+"</span></td></tr>";
  }).join("");
  // Strip minggu (pola Date Picker week strip, docs/research/REFERENSI-UI-UX-BANNER.md §3).
  // Jam antar/jemput tidak ditampilkan: tenggat T1/T2 masih OPEN (riset 13 §9 butir 4).
  var strip=document.getElementById("jadwal-strip"); if(!strip) return;
  var pilih=(document.getElementById("jadwal-hari")||{}).value;
  strip.innerHTML=data.map(function(r){
    var isi=r.status==="terjadwal";
    var tgl=String(r.tgl||"").slice(8,10)||"-";
    return "<button type='button' role='listitem' class='day"+(isi?" filled":" empty")+(r.hari===pilih?" sel":"")+"' data-hari='"+esc(r.hari)+"' aria-pressed='"+(r.hari===pilih)+"'>"+
      "<span class='dow'>"+esc(r.hari.slice(0,3))+"</span><span class='dnum mono'>"+esc(tgl)+"</span>"+
      (isi
        ? "<span class='wslot antar'><b>Antar</b>"+esc(r.menu)+"<em class='mono'>"+esc(r.porsi)+" porsi</em></span>"+
          "<span class='wslot jemput'><b>Jemput</b>ompreng setelah dihitung</span>"
        : "<span class='wslot kosong'>Belum dijadwalkan<em>Pilih untuk mengisi</em></span>")+
      "</button>";
  }).join("");
}
document.addEventListener("click",function(e){
  var d=e.target.closest && e.target.closest("#jadwal-strip .day"); if(!d) return;
  var sel=document.getElementById("jadwal-hari"); if(sel){ sel.value=d.dataset.hari; }
  var r=(S.jadwal||DEMO.jadwalMingguan||[]).find(function(x){return x.hari===d.dataset.hari});
  var m=document.getElementById("jadwal-menu"), p=document.getElementById("jadwal-porsi");
  if(m) m.value=(r&&r.menu)||""; if(p) p.value=(r&&r.porsi)||"";
  render19(); if(m) m.focus();
});
on("jadwal-hari","change",function(){ render19(); });
on("btn-jadwal-simpan","click",function(){
  var hari=document.getElementById("jadwal-hari").value;
  var menu=document.getElementById("jadwal-menu").value.trim(); if(!menu) return toast("Isi menu");
  var porsi=Number(document.getElementById("jadwal-porsi").value)||310;
  if(!S.jadwal) { try{ S.jadwal=JSON.parse(JSON.stringify(DEMO.jadwalMingguan)); }catch(e){ S.jadwal=[]; } }
  var row=S.jadwal.find(function(r){return r.hari===hari});
  if(row){ row.menu=menu; row.porsi=porsi; row.status="terjadwal"; }
  else { S.jadwal.push({ hari:hari, tgl:"2026-11-"+hari, menu:menu, porsi:porsi, status:"terjadwal" }); }
  save(); render19(); pushAudit("Jadwal "+hari+": "+menu+", "+porsi+" porsi"); toast("Jadwal tersimpan");
});

// 20: pemberangkatan batch
function render20(){
  if(!DEMO.batchKirim) return;
  try{ document.getElementById("batch-id").textContent=DEMO.batchKirim.id; document.getElementById("batch-sekolah").textContent=DEMO.batchKirim.sekolahId; }catch(e){}
  var st=(S.batchKirim && S.batchKirim.status)|| (DEMO.batchKirim && DEMO.batchKirim.status) || "siap-kirim";
  document.getElementById("batch-status").textContent=st;
  document.getElementById("batch-status").className="badge "+(st==="dikirim"?"ok":"info");
  if(st==="dikirim") document.getElementById("batch-chip").hidden=false;
}
on("btn-berangkat","click",function(){
  S.batchKirim={ id: DEMO.batchKirim.id, status:"dikirim" };
  save(); render20(); pushAudit("Kiriman berangkat: "+DEMO.batchKirim.id); toast("Kiriman berangkat dan tercatat");
  S.queue.unshift({id:"Q-"+Date.now()%1000, teks:"Batch "+DEMO.batchKirim.id+" dikirim", status:"Menunggu sinkron", retry:"1/2"}); save();
});

// 21: dasar keputusan
function render21(){
  if(!DEMO.menuUsulan||DEMO.menuUsulan.length<2) return;
  try{
    document.getElementById("dasar-a").textContent=DEMO.menuUsulan[0].nama+" · "+DEMO.menuUsulan[0].sisa7.join(", ");
    document.getElementById("dasar-b").textContent=DEMO.menuUsulan[1].nama+" · "+DEMO.menuUsulan[1].sisa7.join(", ");
  }catch(e){}
}

// 22: pengalihan berlebih
function render22(){
  if(!DEMO.porsiBerlebih) return;
  var data=S.lebih || DEMO.porsiBerlebih;
  var c=document.getElementById("lebih-list");
  c.innerHTML=data.map(function(r){
    var badge=r.status==="dialihkan"?"ok":"warn";
    return '<label style="display:flex;gap:8px;padding:6px 0"><input type="radio" name="lebih" value="'+esc(r.id)+'" '+(r.status==="dialihkan"?"disabled":"")+' checked> '+esc(r.id)+": "+r.jumlah+" porsi dari "+esc(r.sumber)+' <span class="badge '+badge+'">'+esc(r.status)+'</span></label>';
  }).join("");
}
on("btn-lebih","click",function(){
  var sel=document.querySelector('input[name="lebih"]:checked'); if(!sel) return toast("Pilih porsi");
  var penerima=document.getElementById("lebih-penerima").value;
  if(!S.lebih) { try{ S.lebih=JSON.parse(JSON.stringify(DEMO.porsiBerlebih)); }catch(e){ S.lebih=[]; } }
  var row=S.lebih.find(function(r){return r.id===sel.value});
  if(row && row.status!=="dialihkan"){ row.status="dialihkan"; row.penerima=penerima; save(); pushAudit("Pengalihan: "+row.jumlah+" porsi ke "+penerima); toast("Dialihkan ke "+penerima); render22(); }
});

// 23: supplier
function render23(){
  if(!DEMO.supplierList) return;
  var tb=document.getElementById("supplier-body");
  tb.innerHTML=(DEMO.supplierList||[]).map(function(s){
    return "<tr><td>"+esc(s.nama)+"</td><td>"+esc(s.bahan)+"</td><td class='mono'>"+esc(s.notaTerakhir)+"</td><td><button class='btn ghost' data-supplier-eval='"+esc(s.id)+"'>Evaluasi</button></td></tr>";
  }).join("");
}
on("supplier-body","click",function(e){
  var b=e.target.closest("[data-supplier-eval]"); if(!b) return;
  document.getElementById("supplier-eval").textContent="Evaluasi "+b.dataset.supplierEval+": bahan bersih, tidak ada temuan. Ini catatan pengamatan, bukan penilaian akhir.";
  pushAudit("Supplier evaluasi: "+b.dataset.supplierEval);
});

// 24: nota tercatat
function render24(){
  var tb=document.getElementById("nota24-body");
  var rows=S.nota24 || [];
  tb.innerHTML=rows.map(function(r){ return "<tr><td>"+esc(r.nama)+"</td><td>"+r.qty+"</td><td>"+esc(r.satuan)+"</td><td class='mono'>"+r.harga+"</td></tr>"; }).join("")||"<tr><td colspan='4' class='hint'>Belum ada baris. Tambah di atas atau pakai foto nota.</td></tr>";
  var total=rows.reduce(function(a,r){return a+Number(r.harga)||0},0);
  document.getElementById("nota24-total").textContent=String(total);
}
on("btn-nota24-add","click",function(){
  var nama=document.getElementById("nota24-nama").value.trim(); if(!nama) return toast("Isi nama bahan");
  if(!S.nota24) S.nota24=[];
  S.nota24.push({ nama:nama, qty:Number(document.getElementById("nota24-qty").value)||1, satuan:document.getElementById("nota24-satuan").value, harga:Number(document.getElementById("nota24-harga").value)||0 });
  save(); render24(); pushAudit("Nota tercatat tambah: "+nama); toast("Baris ditambah ke nota");
});
on("nota24-file","change",function(){
  var f=this.files&&this.files[0]; if(!f) return;
  setTimeout(function(){
    if(!S.nota24) S.nota24=[];
    S.nota24.push({ nama:"(OCR) Gula", qty:5, satuan:"kg", harga:75000 });
    save(); render24(); toast("Nota terbaca (contoh). Periksa tiap baris");
  },500);
});

// 25: rekap & pembayaran
function render25(){
  if(!DEMO.notaSupplier) return;
  var list=S.rekap || DEMO.notaSupplier;
  var c=document.getElementById("rekap-list");
  c.innerHTML=list.map(function(n){
    var badge=n.status==="dibayar"?"ok":"warn";
    var total=n.baris.reduce(function(a,b){return a+b.harga},0);
    return '<div style="display:flex;gap:8px;align-items:center;border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:6px"><span class="mono">'+esc(n.id)+'</span><span>'+esc(n.tgl)+'</span><span class="mono">'+total+'</span><span class="badge '+badge+'">'+esc(n.status)+'</span>'+(n.status!=="dibayar" ? ' <button class="btn primary" data-bayar="'+esc(n.id)+'">Tandai dibayar</button>' : '')+'</div>';
  }).join("");
}
on("rekap-list","click",function(e){
  var b=e.target.closest("[data-bayar]"); if(!b) return;
  if(!S.rekap) { try{ S.rekap=JSON.parse(JSON.stringify(DEMO.notaSupplier)); }catch(e){ return; } }
  var row=S.rekap.find(function(n){return n.id===b.dataset.bayar});
  if(row && row.status!=="dibayar"){ row.status="dibayar"; save(); render25(); pushAudit("Pembayaran: "+row.id+" dibayar"); toast("Ditandai dibayar"); }
});

// 26: SOP F02 (PARTIAL, D3 belum ada)
on("btn-sop-cari","click",function(){
  var q=document.getElementById("sop-q").value.trim(); if(!q) return toast("Isi pertanyaan");
  document.getElementById("sop-hasil").textContent="Contoh jawaban untuk \""+q+"\": dokumen SOP belum dimuat, jadi jawaban ini belum punya rujukan.";
  pushAudit("Tanya SOP (contoh): "+q);
});

// 27: NL-to-SQL F07
on("btn-nlq","click",function(){
  var q=document.getElementById("nlq").value.trim(); if(!q) return toast("Isi pertanyaan");
  var tb=document.getElementById("nlq-body");
  tb.innerHTML="<tr><td>Rata-rata sisa Q4, 27 Nov 2026</td><td>31% (contoh)</td></tr>";
  pushAudit("Tanya data (contoh): "+q);
});

// 28: training F09
on("btn-training-play","click",function(){ pushAudit("Pelatihan: putar video simulasi"); toast("Materi pelatihan belum tersedia"); });

// 30: labs flags (salin pola inspiration: FLAG_DEFAULTS + mealqc.flags.v1, OFF default)
var FLAG_KEY="mealqc.flags.v1";
var FLAG_DEFAULTS={kitchen_cup:false,opt_out_realokasi:false,supplier_payout:false,quota_plans:false,fraud_detection:false,medical_portal:false,cctv_analytics:false,native_apps:false,kitchen3d:false,live_monitor:false,passkey_login:false,voice_note:false,incident_clip:false};
var flags={}; try{ flags=Object.assign({},FLAG_DEFAULTS,JSON.parse(localStorage.getItem(FLAG_KEY)||"{}")); }catch(e){ flags=Object.assign({},FLAG_DEFAULTS); }
function saveFlags(){ try{ localStorage.setItem(FLAG_KEY,JSON.stringify(flags)); }catch(e){} }
function renderFlags(){
  try{ flags=Object.assign({},FLAG_DEFAULTS,JSON.parse(localStorage.getItem(FLAG_KEY)||"{}")); }catch(e){}
  document.querySelectorAll("[data-flag-toggle]").forEach(function(i){ i.checked=!!flags[i.dataset.flagToggle]; });
  document.querySelectorAll("[data-flag-demo]").forEach(function(d){ d.hidden=!flags[d.dataset.flagDemo]; });
  document.querySelectorAll("[data-flag-demo-always]").forEach(function(d){ if(d.hasAttribute("hidden")) d.hidden=!flags[d.dataset.flagDemoAlways]; });
  var locked={face_login_server:1};
  document.querySelectorAll("[data-flag-state]").forEach(function(el){
    if(locked[el.dataset.flagState]){ el.textContent="Dikunci"; el.className="chip danger"; return; }
    var on=!!flags[el.dataset.flagState]; el.textContent=on?"Nyala":"Mati"; el.className="chip"+(on?" ok":"");
  });
}
document.querySelectorAll("[data-flag-toggle]").forEach(function(i){
  i.addEventListener("change",function(){
    flags[i.dataset.flagToggle]=i.checked; saveFlags(); renderFlags();
    pushAudit("Uji coba "+(i.getAttribute("aria-label")||"").replace("Aktifkan ","")+": "+(i.checked?"nyala":"mati"));
    if(i.checked) toast("Uji coba menyala · data contoh");
  });
});
// voice/clip perekam lokal (tanpa model): timer + simpan ke antrean (S2 terbukti ada)
// F03 nyata: bila API dikonfigurasi + flag voice_note ON + audio WAV nyata, kirim
// POST /v1/kitchen-logs/voice via MealQC.postVoice; gagal → tampilkan kode
// 413/415/422/502 eksplisit per qcErrText, antrean lokal tetap tersimpan.
var labRec={mode:null,t:0,timer:null,stream:null,chunks:[],mime:""};
function labRecAC(){ try{ return new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ return null; } }
function labRecStopTracks(){ if(labRec.stream){ labRec.stream.getTracks().forEach(function(t){ t.stop(); }); labRec.stream=null; } }
function labRecStart(mode){
  labRec.mode=mode; labRec.t=0; labRec.chunks=[];
  var mm=document.getElementById("lab-rec-time"); if(mm) mm.textContent="0:00";
  var st=document.getElementById("lab-rec-state"); if(st) st.textContent="Merekam "+mode+" (contoh). Mikrofon dan kamera tidak benar-benar dipakai.";
  var b=document.getElementById("lab-rec-start"); if(b){ b.disabled=true; b.textContent="Merekam…"; }
  var s=document.getElementById("lab-rec-save"); if(s) s.disabled=true;
  labRec.timer=setInterval(function(){ labRec.t++; var el=document.getElementById("lab-rec-time"); if(el) el.textContent=Math.floor(labRec.t/60)+":"+("0"+(labRec.t%60)).slice(-2); },1000);
  // Coba mic nyata untuk mode suara; tanpa izin/perangkat tetap timer simulasi.
  if(mode==="suara" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia){
    navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
      labRec.stream=stream;
      try{
        var mr=(window.MediaRecorder)?new MediaRecorder(stream):null;
        if(mr){ labRec.mime=mr.mimeType||""; mr.ondataavailable=function(e){ if(e.data&&e.data.size) labRec.chunks.push(e.data); }; mr.start(500); labRec.rec=mr; }
      }catch(e){ /* simulasi */ }
      if(st) st.textContent="Merekam suara… (maks. 2 menit)";
    }).catch(function(){ if(st) st.textContent="Merekam "+mode+" (contoh). Mikrofon tidak tersedia atau tidak diizinkan."; });
  }
}
function labRecStop(save){
  if(labRec.timer){ clearInterval(labRec.timer); labRec.timer=null; }
  var b=document.getElementById("lab-rec-start"); if(b){ b.disabled=false; b.textContent="Mulai rekam"; }
  var s=document.getElementById("lab-rec-save"); if(s) s.disabled=false;
  if(!save){ labRecStopTracks(); return; }
  var audioBlob=null;
  if(labRec.rec && labRec.chunks.length){ try{ audioBlob=new Blob(labRec.chunks,{type:labRec.mime||"audio/webm"}); }catch(e){} }
  labRecStopTracks(); labRec.rec=null; labRec.chunks=[];
  // local-fallback selalu disimpan, nyata hanya menambah hasil.
  S.queue.unshift({id:"Q-"+Date.now()%1000,teks:(labRec.mode==="klip"?"Klip insiden ":"Pesan suara ")+"(contoh)",status:"Menunggu sinkron",retry:"1/2"}); save(); pushAudit("Rekaman "+labRec.mode+" disimpan, menunggu dikirim"); toast(labRec.mode==="klip"?"Klip disimpan di HP":"Pesan suara disimpan di HP");
  if(labRec.mode==="suara" && audioBlob && apiConfigured()){
    var st=document.getElementById("lab-rec-state"); if(st) st.textContent="Mengirim rekaman…";
    window.MealQC.postVoice(audioBlob,"SPPG-001").then(function(r){
      if(st) st.textContent="Terkirim. Kategori: "+(r.kategori||"-")+" · isi: "+String(r.transcript||"").slice(0,120);
      pushAudit("Laporan suara terkirim: "+r.kategori);
      toast("Laporan suara terkirim");
    }).catch(function(e){
      if(st) st.textContent="Gagal mengirim. "+qcErrText(e)+" Rekaman tetap disimpan di HP.";
      pushAudit("Laporan suara gagal dikirim");
      toast("Gagal mengirim, disimpan di HP");
    });
    return;
  }
  closeSheet();
}
function openLabRec(mode){
  openSheet('<div class="sheet-grab" aria-hidden="true"></div><button class="btn ghost" data-close aria-label="Tutup">Tutup</button><p class="eyebrow">Eksperimen · data simulasi</p><h2>'+(mode==="klip"?"Perekam klip":"Perekam suara")+'</h2><p class="hint">'+(mode==="klip"?"Rekam video bukti maks. 30 detik, tanpa analisis AI.":"Rekam laporan lisan, maks. 2 menit.")+'</p><p class="mono" id="lab-rec-time" style="font-size:28px">0:00</p><div class="sheet-actions"><button class="btn accent" id="lab-rec-start" data-autofocus>Mulai rekam</button><button class="btn primary" id="lab-rec-save" disabled>Simpan</button></div><p class="hint" id="lab-rec-state">Belum ada rekaman. Mikrofon hanya aktif saat menekan tombol.</p>', 'Perekam');
  on("lab-rec-start","click",function(){ labRecStart(mode); });
  on("lab-rec-save","click",function(){ labRecStop(true); });
}
document.addEventListener("click",function(e){
  if(e.target.closest("#lab-voice-open")) openLabRec("suara");
  if(e.target.closest("#lab-clip-open")) openLabRec("klip");
  if(e.target.closest("#lab-cup-draw")){ var el=document.getElementById("lab-cup-result"); if(el) el.textContent="Pemenang (contoh): SDN 01, 980 poin."; }
  if(e.target.closest("#lab-opt-save")){ var n=(document.getElementById("lab-opt-1")&&document.getElementById("lab-opt-1").checked?1:0)+(document.getElementById("lab-opt-2")&&document.getElementById("lab-opt-2").checked?1:0); var m=document.getElementById("lab-opt-msg"); if(m) m.textContent=n? n+" pengalihan tercatat (contoh). Perlu keputusan dinas sebelum dipakai sungguhan." : "Pilih minimal 1 pengalihan."; }
  if(e.target.closest("#lab-k3d-open")){ var m2=document.getElementById("lab-k3d-msg"); if(m2) m2.textContent="Denah 3D contoh dibuka. Baru zona Pengiriman yang punya data."; }
  if(e.target.closest("#lab-pass-tap")){ var m3=document.getElementById("lab-pass-msg"); if(m3){ m3.textContent="Membuka kunci…"; setTimeout(function(){ m3.textContent="Terbuka (contoh)."; },900); } }
  var t=e.target.closest("[data-lab-toast]"); if(t){ pushAudit("Uji coba: "+t.dataset.labToast); toast(t.dataset.labToast); }
});

// nama berkas terpilih (input file bawaan disembunyikan, label jadi tombol)
document.addEventListener("change",function(e){
  var i=e.target; if(!i||i.type!=="file") return;
  var f=i.parentNode; if(!f) return;
  var n=f.querySelector(".file-name"); if(!n){ n=document.createElement("span"); n.className="file-name"; f.appendChild(n); }
  n.textContent=i.files&&i.files[0]? "Terpilih: "+i.files[0].name : "";
});
// navbar: jam realtime sesuai zona waktu perangkat (WIB/WITA/WIT untuk Indonesia, selain itu UTC±n)
(function(){
  var tEl=document.getElementById("clock-time"), dEl=document.getElementById("clock-date"), zEl=document.getElementById("clock-tz"), box=document.getElementById("clock");
  if(!tEl||!dEl||!zEl||!box) return;
  var lang="en"; try{ if(localStorage.getItem("mealqc.lang")==="id") lang="id"; }catch(e){}
  var loc=lang==="en"?"en-GB":"id-ID";
  var tz=""; try{ tz=Intl.DateTimeFormat().resolvedOptions().timeZone||""; }catch(e){}
  var ZONES={"Asia/Jakarta":"WIB","Asia/Pontianak":"WIB","Asia/Makassar":"WITA","Asia/Jayapura":"WIT"};
  function zone(d){
    if(ZONES[tz]) return ZONES[tz];
    var off=-d.getTimezoneOffset(), h=Math.floor(Math.abs(off)/60), m=Math.abs(off)%60;
    return "UTC"+(off>=0?"+":"-")+h+(m?":"+String(m).padStart(2,"0"):"");
  }
  var fT=new Intl.DateTimeFormat(loc,{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});
  var fD=new Intl.DateTimeFormat(loc,{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  function tick(){
    var d=new Date(), z=zone(d), date=fD.format(d), time=fT.format(d);
    tEl.textContent=time; tEl.setAttribute("datetime",d.toISOString());
    dEl.textContent=date; zEl.textContent=z;
    box.title=date+" · "+time+" "+z+(tz?" ("+tz+")":"");
  }
  tick();
  setTimeout(function(){ tick(); setInterval(tick,1000); },1000-(Date.now()%1000));
})();

// HP/tablet (<= 980px): menu sebagai laci dari kiri, dibuka lewat tombol hamburger di navbar
(function(){
  var sb=document.getElementById("sidebar"), btn=document.getElementById("menu-btn"), scrim=document.getElementById("nav-scrim"), cls=document.getElementById("drawer-close");
  if(!sb||!btn||!scrim||!cls) return;
  var mq=window.matchMedia("(max-width:980px)");
  function isOpen(){ return sb.classList.contains("open"); }
  function setOpen(o){
    sb.classList.toggle("open",o); scrim.hidden=!o;
    document.body.classList.toggle("drawer-open",o);
    btn.setAttribute("aria-expanded",String(o));
    if(o){
      var a=sb.querySelector(".nav a.active");
      if(a) sb.scrollTop=Math.max(0,a.offsetTop-sb.clientHeight/2);
      setTimeout(function(){ (a||cls).focus({preventScroll:true}); },60);
    } else if(document.activeElement && sb.contains(document.activeElement)){ btn.focus(); }
  }
  btn.addEventListener("click",function(){ setOpen(!isOpen()); });
  cls.addEventListener("click",function(){ setOpen(false); });
  scrim.addEventListener("click",function(){ setOpen(false); });
  document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&isOpen()) setOpen(false); });
  sb.addEventListener("click",function(e){ if(mq.matches && e.target.closest(".nav a[data-screen]")) setOpen(false); });
  sb.addEventListener("keydown",function(e){
    if(e.key!=="Tab"||!isOpen()) return;
    var f=Array.prototype.filter.call(sb.querySelectorAll("a[href],button,summary"),function(x){ return x.offsetParent!==null; });
    if(!f.length) return;
    if(e.shiftKey && document.activeElement===f[0]){ e.preventDefault(); f[f.length-1].focus(); }
    else if(!e.shiftKey && document.activeElement===f[f.length-1]){ e.preventDefault(); f[0].focus(); }
  });
  var onChange=function(){ if(!mq.matches && isOpen()) setOpen(false); };
  if(mq.addEventListener) mq.addEventListener("change",onChange); else if(mq.addListener) mq.addListener(onChange);
})();

try{ renderFlags(); }catch(e){}
bootFromHash();
})();
