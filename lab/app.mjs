import {shippingCents} from './shop.mjs';
const $=id=>document.getElementById(id),eur=cents=>new Intl.NumberFormat('sk-SK',{style:'currency',currency:'EUR'}).format(cents/100);
function cell(tag,text,cls){const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node}
function render(report){
 document.body.dataset.status=report.status;
 const states={waiting:['Zelená ešte neznamená\nbez chyby.','E-shop sľubuje dopravu zadarmo od 50 €. Existujúce testy prechádzajú. Čo sa stane presne na hranici?','?','Misia čaká','Skús hraničný test'],found:['Našla si chybu.\nPresne na hranici.','Tvoj test odhalil rozdiel medzi sľubom e-shopu a skutočným výsledkom. Takto testovanie chráni zákazníkov.','✓','Misia splnená','Chyba v aplikácii odhalená'],invalid:['Najprv skontroluj\ntestovacie dáta.','Niektorý riadok sa nedá vyhodnotiť alebo očakávanie nezodpovedá zadaniu. Podrobnosti nájdeš pod výsledkami.','!','Uprav dáta','Oprav súbor a pushni znova']};
 const state=states[report.status];$('headline').replaceChildren(...state[0].split('\n').flatMap((t,i)=>i?[document.createElement('br'),document.createTextNode(t)]:[document.createTextNode(t)]));
 $('intro').textContent=state[1];$('stateIcon').textContent=state[2];$('stateTitle').textContent=state[3];$('stateDetail').textContent=state[4];
 const url='https://github.com/'+report.repository.split('/').map(encodeURIComponent).join('/');
 $('repo').href=url;$('repo').hidden=false;$('commit').textContent=report.sha.slice(0,7);$('commit').href=url+'/commit/'+encodeURIComponent(report.sha);$('time').textContent=new Date(report.generatedAt).toLocaleString('sk-SK');$('meta').hidden=false;
 if(report.runId){$('run').href=url+'/actions/runs/'+encodeURIComponent(report.runId);$('run').hidden=false}
 $('passed').textContent=report.passed;$('failed').textContent=report.failed;$('total').textContent=report.tests.length;
 $('results').replaceChildren(...report.tests.map(t=>{const tr=document.createElement('tr');tr.className=!t.valid?'invalid':t.pass?'passed':'failed';const name=cell('td','');name.append(cell('strong',t.name),cell('small','Nákup '+eur(t.total)));const status=cell('td','');status.append(cell('span',!t.valid?'Oprav dáta':t.pass?'✓ Prešlo':'! Nesúlad','result-tag'));tr.append(name,cell('td',eur(t.expected),'number'),cell('td',eur(t.actual),'number actual'),status);return tr}));
 $('dataErrors').hidden=!report.errors.length;$('dataErrors').replaceChildren(...report.errors.map(e=>cell('p',e)));
 $('interpretation').className='interpretation'+(report.found?' found':'');
 $('interpretation').textContent=report.found?'Pri 50 € aplikácia účtuje 4,90 €, hoci má byť doprava zdarma. Červený test je v tejto misii dôkazom odhalenej chyby. Nemusíš meniť očakávanie, aby test zozelenel.':report.errors.length?'Najprv oprav uvedené riadky. Očakávaný výsledok odvodzuj z pravidla e-shopu, nie z chyby aplikácie.':'Zelené testy dokazujú iba to, čo sme naozaj otestovali. Skús sumu presne 50 € a pridaj ju do testy.csv.';
}
$('calculator').addEventListener('submit',e=>{e.preventDefault();const n=Number($('amount').value);if(!Number.isFinite(n)||n<0)return;const total=Math.round(n*100),actual=shippingCents(total),expected=total>=5000?0:490;$('manualActual').textContent=eur(actual);$('manualExpected').textContent=eur(expected);$('manualVerdict').textContent=actual===expected?'Pri tejto sume je výsledok správny.':'Nesúlad! E-shop účtuje dopravu, ktorá má byť podľa zadania zadarmo.';$('manualVerdict').classList.toggle('mismatch',actual!==expected)});
let currentReport=null,loading=false;
async function loadReport(manual=false){
 if(loading)return;loading=true;$('refresh').disabled=true;
 if(manual)$('refreshStatus').textContent='Kontrolujem nové výsledky…';
 try{
  const r=await fetch('report.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('Report missing');
  const report=await r.json();
  if(!currentReport||new Date(report.generatedAt)>=new Date(currentReport.generatedAt)){
   if(!currentReport||report.sha!==currentReport.sha||report.generatedAt!==currentReport.generatedAt)render(report);
   currentReport=report;
  }
  $('loadError').hidden=true;
  $('refreshStatus').textContent=manual?'Zobrazené sú najnovšie dostupné výsledky. Ak nový scenár ešte chýba, kontrola sa môže stále spracúvať.':'Výsledky sa obnovujú automaticky. Keď v tabuľke uvidíš svoj nový scenár, kontrola je hotová.';
 }catch{
  $('refreshStatus').textContent='Nové výsledky sa teraz nepodarilo načítať. Skús Obnoviť výsledky o chvíľu.';
  if(!currentReport){$('loadError').hidden=false;$('headline').textContent='Report zatiaľ nie je dostupný.';$('stateTitle').textContent='Skús obnoviť výsledky';$('stateIcon').textContent='!'}
 }finally{loading=false;$('refresh').disabled=false}
}
$('refresh').addEventListener('click',()=>loadReport(true));
await loadReport();
setInterval(()=>{if(!document.hidden)loadReport()},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadReport()});
