/* advent-db.js – online synchronizace přes Firebase Realtime Database (REST + SSE).
   Žádné localStorage / sessionStorage / cookies / IndexedDB. Veškerý progress je jen online. */
(function(){
var DB_URL="https://mydatabase-37b49-default-rtdb.europe-west1.firebasedatabase.app";
var NODE=DB_URL+"/advent.json",CLOCK=DB_URL+"/clock.json";
var A={ready:false,online:false,error:"",offset:0,state:{hist:{},adj:{coins:0,stars:0},played:null,gift:null,quiz:{}}};
var listeners=[],listening=false,seq=0,applied=0;

function norm(v){v=v||{};var a=v.adj||{};return{hist:v.hist||{},adj:{coins:+a.coins||0,stars:+a.stars||0},played:v.played||null,gift:v.gift||null,quiz:v.quiz||{}};}
function http(url,opt){
  return fetch(url,opt).then(function(r){
    if(!r.ok){var e=new Error("HTTP "+r.status);e.status=r.status;throw e;}
    return r.json();
  },function(){var e=new Error("síť");e.net=true;throw e;});
}
function explain(e){
  if(e.net)return "spojení se nepodařilo (offline, VPN/blokování reklam nebo špatná adresa databáze)";
  switch(e.status){
    case 401:case 403:return "databáze odmítla přístup – zkontroluj Rules ve Firebase (HTTP "+e.status+")";
    case 404:return "databáze na této adrese neexistuje – zkontroluj DB_URL (HTTP 404)";
    case 423:return "databáze je zamčená nebo vypnutá (HTTP 423) – zkontroluj Firebase konzoli";
    case 429:return "příliš mnoho požadavků (HTTP 429)";
  }
  return e.message||"neznámá chyba";
}
function pragueDate(ms){
  var o={};new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Prague",year:"numeric",month:"numeric",day:"numeric"})
    .formatToParts(new Date(ms)).forEach(function(p){o[p.type]=p.value;});
  return (+o.year)+"-"+(+o.month)+"-"+(+o.day);
}
A.today=function(){return pragueDate(Date.now()+A.offset);};          // "dnes" podle času serveru Firebase
A.playedToday=function(){var p=A.state.played;return p&&p.date===A.today()?p:null;};
A.onChange=function(f){listeners.push(f);};
function notify(){listeners.forEach(function(f){try{f();}catch(e){}});}

/* načtení stavu; pomalejší (starší) odpověď nikdy nepřepíše novější */
function pull(){
  var my=++seq;
  return http(NODE,{cache:"no-store"}).then(function(v){if(my>=applied){applied=my;A.state=norm(v);}});
}
A.refresh=function(){
  return pull().then(function(){A.online=true;A.error="";notify();},function(e){A.error=explain(e);if(A.online){A.online=false;notify();}throw e;});
};
/* zápis jednotlivých položek (multi-path PATCH): {"hist/2026-12-2":{…}, "played":null, "adj/coins":5}
   Hodnota {".sv":{"increment":N}} je atomické přičtení na serveru (bezpečné při více zařízeních). */
A.update=function(paths){
  return http(NODE,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(paths)})
    .then(function(){return A.refresh().catch(function(){});});
};
function listen(){
  if(listening)return;listening=true;
  var t;function deb(){clearTimeout(t);t=setTimeout(function(){A.refresh().catch(function(){});},250);}
  try{if(window.EventSource){var es=new EventSource(NODE);es.addEventListener("put",deb);es.addEventListener("patch",deb);}}catch(e){}
  setInterval(function(){A.refresh().catch(function(){});},15000);   // záloha, kdyby živé spojení nešlo
  document.addEventListener("visibilitychange",function(){if(!document.hidden)A.refresh().catch(function(){});});
  addEventListener("online",function(){A.refresh().catch(function(){});});
}
A.init=function(){
  return http(CLOCK,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({".sv":"timestamp"})})
    .then(function(){return http(CLOCK,{cache:"no-store"});})
    .then(function(ms){if(typeof ms!=="number")throw new Error("neplatný čas serveru");A.offset=ms-Date.now();return pull();})
    .then(function(){A.ready=true;A.online=true;A.error="";listen();})
    .catch(function(e){A.error=explain(e);throw e;});
};
window.AdventDB=A;
})();
