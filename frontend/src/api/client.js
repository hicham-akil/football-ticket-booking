import axios from 'axios';
const KEY='footpass.session.v2';
export const api=axios.create({baseURL:import.meta.env.VITE_API_URL||'/api',timeout:20000});
export const publicApi=axios.create({baseURL:api.defaults.baseURL,timeout:20000});
let session=null;
try{session=JSON.parse(sessionStorage.getItem(KEY)||'null')}catch{}
let refreshPromise=null,generation=0;
export const currentSession=()=>session;
export function saveSession(value){generation++;session=value;try{value?sessionStorage.setItem(KEY,JSON.stringify(value)):sessionStorage.removeItem(KEY)}catch{}window.dispatchEvent(new Event('footpass-session'))}
export const unwrap=r=>r.status===204?null:r.data?.data;
api.interceptors.request.use(c=>{if(session?.accessToken){c.headers.Authorization='Bearer '+session.accessToken;c._accountId=session.id}return c});
api.interceptors.response.use(r=>r,async e=>{
 const c=e.config;if(e.response?.status!==401||!c||c._accountId!==session?.id||c._retried||c.url?.startsWith('/auth/')||!session?.refreshToken)throw e;
 c._retried=true;
 if(c.headers?.Authorization!=='Bearer '+session.accessToken){return api(c)}
 if(!refreshPromise){const start=generation,token=session.refreshToken;refreshPromise=publicApi.post('/auth/refresh',{refreshToken:token}).then(r=>{if(generation!==start)throw new Error('Session modifiée');const next=unwrap(r);if(!next?.accessToken||!next?.refreshToken)throw new Error('Session invalide');saveSession({...session,...next});return next}).catch(err=>{if(generation===start)saveSession(null);throw err}).finally(()=>{refreshPromise=null})}
 await refreshPromise;if(!session||c._accountId!==session.id)throw e;return api(c);
});
export const get=async(p,c)=>unwrap(await api.get(p,c));
export const getPublic=async(p,c)=>unwrap(await publicApi.get(p,c));
export const post=async(p,d)=>unwrap(await api.post(p,d));
export const patch=async(p,d)=>unwrap(await api.patch(p,d));
export const put=async(p,d)=>unwrap(await api.put(p,d));
export const del=async(p)=>unwrap(await api.delete(p));
export const list=d=>Array.isArray(d)?d:d?.content??[];
export async function allPages(path,{params={},signal,publicOnly=false}={}){
 const rows=[];let page=0;do{const d=await (publicOnly?getPublic:get)(path,{params:{...params,page,size:100},signal});rows.push(...list(d));if(d?.last!==false&&page+1>=(d?.totalPages??1))return rows;page++}while(page<1000);throw new Error('Trop de pages : affinez les filtres.');
}
export function errorText(e){const r=e.response;if(r?.status===429)return 'Trop de tentatives. Réessayez dans '+(r.headers?.['retry-after']||'60')+' secondes.';const fields=r?.data?.fieldErrors;return [r?.data?.message||({401:'Identifiants invalides ou session expirée.',403:'Accès interdit.',404:'Ressource introuvable.',409:'Conflit : réservation expirée, place indisponible ou limite atteinte.',503:'Service temporairement indisponible.'}[r?.status])||e.message||'Erreur réseau.',fields&&Object.values(fields).join(' · ')].filter(Boolean).join(' — ')}
