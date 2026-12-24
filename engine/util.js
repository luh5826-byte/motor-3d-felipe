// Motor 3D do Felipe — utilidades determinísticas (extraídas do Descida do Sol)
export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const noise2=(x,z)=>Math.sin(x*0.055+Math.sin(z*0.043)*2.1)*Math.cos(z*0.061+Math.sin(x*0.037)*1.7);
function hash2(ix,iz){let h=(ix*374761393+iz*668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295}
export function ruidoValor(x,z){
  const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz;
  const ux=fx*fx*(3-2*fx),uz=fz*fz*(3-2*fz);
  return lerp(lerp(hash2(ix,iz),hash2(ix+1,iz),ux),lerp(hash2(ix,iz+1),hash2(ix+1,iz+1),ux),uz);
}
export function fbm2(x,z,oitavas=5){
  let soma=0,amp=0.5,freq=1,norm=0;
  for(let i=0;i<oitavas;i++){soma+=amp*ruidoValor(x*freq,z*freq);norm+=amp;amp*=0.5;freq*=2.03}
  return soma/norm;
}
// cristas: 1-|2n-1| por oitava -> cumes afiados e vales em V, como serra de verdade
export function ridged2(x,z,oitavas=5){
  let soma=0,amp=0.55,freq=1,norm=0;
  for(let i=0;i<oitavas;i++){
    const n=1-Math.abs(2*ruidoValor(x*freq+13.7,z*freq+7.3)-1);
    soma+=amp*n*n;norm+=amp;amp*=0.52;freq*=2.11;
  }
  return soma/norm;
}
