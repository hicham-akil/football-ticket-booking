import axios from 'axios';
export const api=axios.create({baseURL:import.meta.env.VITE_API_URL||'/api',timeout:15000});
let token=null;
export const setToken=t=>{token=t};
api.interceptors.request.use(c=>{if(token)c.headers.Authorization=`Bearer ${token}`;return c});
api.interceptors.response.use(r=>r,e=>{if(e.response?.status===401&&token)window.dispatchEvent(new Event('session-expired'));return Promise.reject(e)});
export const get=async(p,config)=> (await api.get(p,config)).data;
export const post=async(p,d)=> (await api.post(p,d)).data;
export const del=async(p)=> (await api.delete(p)).data;
export const list=d=>Array.isArray(d)?d:d?.content??[];
export function errorText(e){return e.response?.data?.message || ({409:'Conflit : place indisponible, réservation expirée ou limite atteinte.',403:'Accès interdit.',401:'Connexion requise.',400:'Données ou règle métier invalides.'}[e.response?.status]) || e.message || 'Requête non confirmée. Vérifiez votre connexion et actualisez avant de réessayer.'}
