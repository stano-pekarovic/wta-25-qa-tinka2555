import {readFile,mkdir,writeFile,copyFile,appendFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {shippingCents} from './shop.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export function parseCSV(source){
  source=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const rows=[];let row=[],cell='',quoted=false,closed=false;
  for(let i=0;i<source.length;i++){
    const c=source[i];
    if(quoted){if(c==='"'){if(source[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=c;continue}
    if(c==='"'){if(cell||closed)throw Error('Úvodzovky musia obaľovať celú bunku.');quoted=true}
    else if(c===','||c==='\n'){row.push(cell.trim());cell='';closed=false;if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}}
    else {if(closed&&!/\s/.test(c))throw Error('Za uzatváracou úvodzovkou má byť čiarka alebo nový riadok.');cell+=c}
  }
  if(quoted)throw Error('V testy.csv chýba uzatváracia úvodzovka.');
  row.push(cell.trim());if(row.some(Boolean))rows.push(row);
  return rows;
}
function money(value){if(!/^\d{1,5}(\.\d{1,2})?$/.test(value))throw Error('Použi nezáporné čísla s bodkou, napríklad 50.00.');return Math.round(Number(value)*100)}
export function evaluate(source){
 const errors=[],tests=[];
 try{
  const rows=parseCSV(source),header=rows.shift();
  if(!header||header.join(',')!=='scenar,suma,ocakavana_doprava')throw Error('Ponechaj hlavičku scenar,suma,ocakavana_doprava.');
  if(rows.length===0||rows.length>100)throw Error('Doplň 1 až 100 testovacích riadkov.');
  rows.forEach((row,i)=>{
   try{
    if(row.length!==3||!row[0]||row[0].length>120)throw Error('Riadok musí mať názov scenára (do 120 znakov) a dve čísla, oddelené čiarkou.');
    const total=money(row[1]),expected=money(row[2]),specified=total>=5000?0:490,actual=shippingCents(total);
    tests.push({name:row[0],total,expected,actual,valid:expected===specified,pass:expected===actual,line:i+2});
    if(expected!==specified)errors.push(`Riadok ${i+2}: očakávaná doprava nezodpovedá pravidlu (od 50 € vrátane zdarma, inak 4,90 €).`);
   }catch(e){errors.push(`Riadok ${i+2}: ${e.message}`)}
  });
 }catch(e){errors.push(e.message)}
 const passed=tests.filter(t=>t.valid&&t.pass).length,failed=tests.filter(t=>t.valid&&!t.pass).length;
 const found=errors.length===0&&tests.some(t=>t.total===5000&&t.valid&&!t.pass);
 return {tests,errors,passed,failed,found,status:errors.length?'invalid':found?'found':'waiting',ciOk:errors.length===0&&failed===0};
}
export async function build({source,output=resolve(root,'dist'),repository=process.env.GITHUB_REPOSITORY||'stano-pekarovic/wta-25-git-mini-zadanie',sha=process.env.GITHUB_SHA||'local',runId=process.env.GITHUB_RUN_ID||''}={}){
 const report=evaluate(source??await readFile(resolve(root,'testy.csv'),'utf8'));
 report.repository=repository;report.sha=sha;report.runId=runId;report.generatedAt=new Date().toISOString();
 await mkdir(output,{recursive:true});
 await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));
 for(const name of ['index.html','style.css','app.mjs','shop.mjs'])await copyFile(resolve(root,'lab',name),resolve(output,name));
 await writeFile(resolve(output,'.nojekyll'),'');
 const reportUrl=`https://${repository.split('/')[0]}.github.io/${repository.split('/')[1]}/`;
 const heading=report.status==='invalid'?'Skontroluj testovacie dáta':report.found?'Chyba odhalená — dobrá práca!':'Testy prešli. Skús hraničnú hodnotu.';
 if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,`## ${heading}\n\nPrešlo: **${report.passed}** · Nesúlad s aplikáciou: **${report.failed}** · Chyby dát: **${report.errors.length}**\n\n[Otvoriť výsledkovú stránku](${reportUrl}) · commit \`${sha.slice(0,7)}\`\n\n${report.found?'Červený výsledok je očakávaný: nový test odhalil zámernú chybu v modelovej aplikácii. Tvoja misia je splnená.':'Pravidlo: doprava zdarma od 50 € vrátane, inak 4,90 €.'}\n`);
 if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,`ci_ok=${report.ciOk}\n`);
 console.log(`${heading} (${report.passed} prešlo, ${report.failed} nesúladov, ${report.errors.length} chýb dát)`);
 return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build();
