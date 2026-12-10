/* ================= CONFIG ================= */
var ADS = { client: "", slots: { top: "", bottom: "" } }; // e.g. client:"ca-pub-1234567890123456"
var CONSENT_REQUIRED = true; // keep true if you have visitors from the EU/UK/California

/* ================= DATA =================
   ADD A STATE: add a key here. Optional lat/lng on a place skips geocoding.
   acc: public | daylight | church | guests | unverified */
var STATES = {
  TN: { name:"Tennessee", center:[35.8,-86.4], zoom:7, places:[
    {n:"Scarritt-Bennett Center Labyrinth",c:"Nashville",a:"1008 19th Ave S, Nashville, TN 37212",acc:"daylight",note:"Garden is open during daylight hours. Plan your visit on their website.",src:"https://doyoumazecom.squarespace.com/blog/7-labyrinths-to-visit-in-tennessee"},
    {n:"UT Gardens Labyrinth",c:"Knoxville",a:"2518 Jacob Dr, Knoxville, TN 37996",acc:"daylight",note:"Open daily during daylight hours. Wheelchair accessible. 47 ft, brick paver, in the lower gardens inside the burgundy arbor.",src:"https://labyrinthlocator.org/labyrinth/ut-gardens/444/"},
    {n:"Episcopal Church of the Ascension",c:"Knoxville",a:"800 S Northshore Dr, Knoxville, TN 37919",acc:"public",note:"Always open. Medieval style on the hill; follow the path. Not wheelchair accessible.",src:"https://labyrinthlocator.org/labyrinth/the-episcopal-church-of-the-ascension/186/"},
    {n:"St. Paul's Episcopal Church Labyrinth",c:"Chattanooga",a:"305 W 7th St, Chattanooga, TN 37402",acc:"church",note:"Seven circuits. Available to walk when the church is open.",src:"https://doyoumazecom.squarespace.com/blog/7-labyrinths-to-visit-in-tennessee"},
    {n:"Rachel's Labyrinth, Buckhorn Inn",c:"Gatlinburg",a:"2140 Tudor Mountain Rd, Gatlinburg, TN 37738",acc:"daylight",note:"Rock garden labyrinth behind the inn, open sunrise to sunset.",src:"https://doyoumazecom.squarespace.com/blog/7-labyrinths-to-visit-in-tennessee"},
    {n:"Ascension Saint Thomas Rutherford Hospital Labyrinth",c:"Murfreesboro",a:"1700 Medical Center Pkwy, Murfreesboro, TN 37129",acc:"unverified",note:"Eight circuits, between the Seton and DePaul buildings. Confirm visitor access with the hospital.",src:"https://doyoumazecom.squarespace.com/blog/7-labyrinths-to-visit-in-tennessee"},
    {n:"Bethel Presbyterian Church Labyrinth",c:"Kingston",a:"203 S Kentucky St, Kingston, TN 37763",acc:"church",note:"42 ft across. Check with the church about walking it.",src:"https://doyoumazecom.squarespace.com/blog/7-labyrinths-to-visit-in-tennessee"},
    {n:"Gold Stone Walking Meditation",c:"Athens",a:"Athens, TN 37303",acc:"unverified",note:"Listed as public and outdoor in the Labyrinth Locator. Phone 423-745-1403 for details.",src:"https://labyrinthlocator.org"},
    {n:"St. Timothy Lutheran Church",c:"Hendersonville",a:"Hendersonville, TN 37075",acc:"unverified",note:"Listed as public and outdoor. Phone 615-824-6244 to confirm access.",src:"https://labyrinthlocator.org"},
    {n:"St. John's Cathedral",c:"Knoxville",a:"Knoxville, TN 37902",acc:"unverified",note:"Listed as public in the Labyrinth Locator. Confirm hours.",src:"https://labyrinthlocator.org"},
    {n:"Glendale United Methodist Church",c:"Nashville",a:"Nashville, TN 37204",acc:"unverified",note:"Outdoor, permanent. Access not listed; contact the church.",src:"https://labyrinthlocator.org"}
  ]}
};
var ACC = {public:"Open to the public",daylight:"Open daylight hours",church:"Church grounds",guests:"Guests only",unverified:"Verify access"};

/* ================= APP ================= */
var $=function(i){return document.getElementById(i)};
var stateSel=$("state"),q=$("q"),chips=$("chips"),list=$("list");
var filter="all",map,layer,markers={},cache={};
try{cache=JSON.parse(localStorage.getItem("geo")||"{}")}catch(e){}
Object.keys(STATES).forEach(function(k){var o=document.createElement("option");o.value=k;o.textContent=STATES[k].name;stateSel.appendChild(o)});
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

map=L.map("map").setView([35.8,-86.4],7);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:"&copy; OpenStreetMap contributors"}).addTo(map);
layer=L.layerGroup().addTo(map);

function buildChips(){
  chips.innerHTML="";
  [["all","All"]].concat(Object.keys(ACC).map(function(k){return [k,ACC[k]]})).forEach(function(p){
    var b=document.createElement("button");b.className="chip";b.textContent=p[1];
    b.setAttribute("aria-pressed",String(filter===p[0]));
    b.onclick=function(){filter=p[0];buildChips();render()};
    chips.appendChild(b);
  });
}
function visible(){
  var s=STATES[stateSel.value],t=q.value.toLowerCase();
  return s.places.filter(function(p){return (filter==="all"||p.acc===filter)&&(p.n+" "+p.c).toLowerCase().indexOf(t)>-1});
}
function render(){
  var items=visible();
  list.innerHTML=items.length?items.map(function(p,i){
    var dir="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.n+" "+p.a);
    return '<div class="card"><h2>'+esc(p.n)+'</h2><p class="city">'+esc(p.a)+'</p><span class="tag">'+ACC[p.acc]+'</span><p class="note">'+esc(p.note)+'</p><div class="links"><button data-k="'+esc(p.n)+'">Show on map</button><a href="'+dir+'" target="_blank" rel="noopener">Directions</a><a href="'+esc(p.src)+'" target="_blank" rel="noopener">Source</a></div></div>';
  }).join(""):'<p class="sub">No matches.</p>';
  list.querySelectorAll("button[data-k]").forEach(function(b){b.onclick=function(){
    var m=markers[b.dataset.k];if(m){$("map").scrollIntoView({behavior:"smooth",block:"center"});map.setView(m.getLatLng(),13);m.openPopup()}}});
  drawMarkers(items);
}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
async function locate(p){
  if(p.lat!=null)return [p.lat,p.lng];
  var key=p.n+"|"+p.a;if(cache[key])return cache[key];
  var tries=[p.a,p.n+", "+p.c];
  for(var i=0;i<tries.length;i++){
    try{
      var r=await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&q="+encodeURIComponent(tries[i]));
      var j=await r.json();await sleep(1100);
      if(j[0]){cache[key]=[+j[0].lat,+j[0].lon];try{localStorage.setItem("geo",JSON.stringify(cache))}catch(e){}return cache[key]}
    }catch(e){}
  }
  return null;
}
var drawId=0;
async function drawMarkers(items){
  var id=++drawId;layer.clearLayers();markers={};var pts=[];
  for(var i=0;i<items.length;i++){
    var ll=await locate(items[i]);if(id!==drawId)return;
    if(!ll)continue;
    var m=L.marker(ll).bindPopup("<b>"+esc(items[i].n)+"</b><br>"+ACC[items[i].acc]).addTo(layer);
    markers[items[i].n]=m;pts.push(ll);
    if(pts.length>1)map.fitBounds(pts,{padding:[30,30],maxZoom:11});else map.setView(ll,10);
  }
}
stateSel.onchange=function(){var s=STATES[stateSel.value];map.setView(s.center,s.zoom);render()};
q.oninput=render;buildChips();render();

/* ================= ADS + CONSENT ================= */
function loadAds(){
  if(!ADS.client)return;
  var s=document.createElement("script");s.async=true;s.crossOrigin="anonymous";
  s.src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client="+ADS.client;
  document.head.appendChild(s);
  document.querySelectorAll("[data-ad]").forEach(function(el){
    var slot=ADS.slots[el.dataset.ad];if(!slot)return;
    el.innerHTML='<ins class="adsbygoogle" style="display:block" data-ad-client="'+ADS.client+'" data-ad-slot="'+slot+'" data-ad-format="auto" data-full-width-responsive="true"></ins>';
    (window.adsbygoogle=window.adsbygoogle||[]).push({});
  });
}
var c=null;try{c=localStorage.getItem("consent")}catch(e){}
if(!CONSENT_REQUIRED||c==="yes")loadAds();
else if(c===null&&ADS.client){
  $("consent").style.display="flex";
  $("yes").onclick=function(){try{localStorage.setItem("consent","yes")}catch(e){}$("consent").style.display="none";loadAds()};
  $("no").onclick=function(){try{localStorage.setItem("consent","no")}catch(e){}$("consent").style.display="none"};
}
