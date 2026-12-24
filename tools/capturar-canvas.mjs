// Captura QA via canvas (node tools/capturar-canvas.mjs <url com &foto=1> <saida.png>):
// Page.captureScreenshot e canvas.toDataURL travam no SwiftShader sob
// contencao porque a fila de quadros nao drena; o template em modo foto
// renderiza 2 quadros e para, aqui espera drenar e le o canvas direto.
// Sem HUD (canvas puro), mesmo angulo/estado s=210 das capturas anteriores.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
const [url, saida] = process.argv.slice(2);
const chrome = spawn(`${homedir()}/workspace/tools/chrome-headless/chrome-headless-shell-linux64/chrome-headless-shell`,
 ['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=19341','--window-size=854,480','about:blank'],{stdio:'ignore'});
const dormir=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let versao; for(let i=0;i<50;i++){try{versao=await(await fetch('http://127.0.0.1:19341/json/version')).json();break;}catch{await dormir(300);}}
 const ws=new WebSocket(versao.webSocketDebuggerUrl);
 await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 let id=0; const pend=new Map();
 ws.addEventListener('message',ev=>{const m=JSON.parse(ev.data);
   if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}
   if(m.method==='Runtime.exceptionThrown')console.log('[excecao]',m.params.exceptionDetails?.exception?.description);});
 const enviar=(method,params={},sessionId)=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params,...(sessionId?{sessionId}:{})}));});
 const alvo=await enviar('Target.createTarget',{url:'about:blank'});
 const anexo=await enviar('Target.attachToTarget',{targetId:alvo.result.targetId,flatten:true});
 const s=anexo.result.sessionId;
 await enviar('Page.enable',{},s); await enviar('Runtime.enable',{},s);
 await enviar('Emulation.setDeviceMetricsOverride',{width:854,height:480,deviceScaleFactor:1,mobile:false},s);
 await enviar('Page.navigate',{url},s);
 for(let i=0;i<45;i++){
   await dormir(2000);
   const r=await enviar('Runtime.evaluate',{expression:`window.__game?document.getElementById('modo').textContent:null`,returnByValue:true},s);
   const v=r.result?.result?.value||'';
   console.log('[espera]',i,v);
   if(v.includes('WebGL')) break;
 }
 await enviar('Runtime.evaluate',{expression:`__game.estado.s=${process.env.S_QA||210};__game.estado.d=0;__game.estado.v=19;__game.estado.tempo=24.6;__game.estado.pontos=340;__game.estado.descendo=false;'ok'`,returnByValue:true},s);
 await dormir(2000); // camera assenta no angulo da v8
 await enviar('Runtime.evaluate',{expression:`window.requestAnimationFrame=()=>0;'raf-congelado'`,returnByValue:true},s);
 console.log('[raf congelado, drenando fila]');
 await dormir(25000); console.log('[drenou]');
 const foto=await enviar('Runtime.evaluate',{expression:`document.getElementById('c').toDataURL('image/png')`,returnByValue:true},s);
 const v=foto.result?.result?.value||'';
 if(!v.startsWith('data:image/png;base64,')) throw new Error('canvas vazio: '+v.slice(0,80));
 writeFileSync(saida,Buffer.from(v.split(',')[1],'base64'));
 console.log('[ok]',saida);
 ws.close();
} finally { chrome.kill('SIGKILL'); }
