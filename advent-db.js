/* advent-db.js – online synchronizace přes Firebase Realtime Database (REST + SSE).
   Žádné localStorage / sessionStorage / cookies / IndexedDB. Veškerý progress je jen online.
   1) Vytvoř Firebase Realtime Database a vlož její URL sem:                              */
(function(){
var DB_URL="https://YOUR-PROJECT-default-rtdb.europe-west1.firebasedatabase.app";
/* ------------------------------------------------------------------------------------ */
var NODE=DB_URL+"/advent.json",CLOCK=DB_URL+"/clock.json";
var A={ready:false,error:"",offset:0,state:{hist:{},adj:{coins:0,stars:0},played:null}},listeners=[],listening=false;

function norm(v){v=v||{};var a=v.adj||{};return{hist:v.hist||{},adj:{coins:+a.coins||0,stars:+a.stars||0},played:v.played||null};}
function http(url,opt){return fetch(url,opt).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();});}
function pragueDate(ms){
  var o={};new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Prague",year:"numeric",month:"numeric",day:"numeric"})
    .formatToParts(new Date(ms)).forEach(function(p){o[p.type]=p.value;});
  return (+o.year)+"-"+(+o.month)+"-"+(+o.day);
}
A.today=function(){return pragueDate(Date.now()+A.offset);};          // "dnes" podle času serveru
A.playedToday=function(){var p=A.state.played;return p&&p.date===A.today()?p:null;};
function pull(){return http(NODE,{cache:"no-store"}).then(function(v){A.state=norm(v);});}
function notify(){listeners.forEach(function(f){try{f();}catch(e){}});}
A.onChange=function(f){listeners.push(f);};
A.refresh=function(){return pull().then(notify);};
/* paths: např. {"played":{...}, "hist/2026-12-2":{...}, "adj/coins":5, "played":null} (null = smazat) */
A.update=function(paths){
  return http(NODE,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(paths)})
    .then(pull).then(notify);
};
function listen(){
  if(listening)return;listening=true;
  var t;function deb(){clearTimeout(t);t=setTimeout(function(){A.refresh().catch(function(){});},300);}
  try{if(window.EventSource){var es=new EventSource(NODE);es.addEventListener("put",deb);es.addEventListener("patch",deb);}}catch(e){}
  setInterval(function(){A.refresh().catch(function(){});},20000);            // záloha, kdyby SSE nešlo
  document.addEventListener("visibilitychange",function(){if(!document.hidden)A.refresh().catch(function(){});});
  addEventListener("online",function(){A.refresh().catch(function(){});});
}
A.init=function(){
  if(DB_URL.indexOf("YOUR-PROJECT")>-1){A.error="není nastavená databáze (DB_URL v advent-db.js)";return Promise.reject(new Error(A.error));}
  return http(CLOCK,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({".sv":"timestamp"})})
    .then(function(){return http(CLOCK,{cache:"no-store"});})
    .then(function(ms){A.offset=ms-Date.now();return pull();})
    .then(function(){A.ready=true;A.error="";listen();})
    .catch(function(e){A.error=e.message||"chyba";throw e;});
};
window.AdventDB=A;
})();
