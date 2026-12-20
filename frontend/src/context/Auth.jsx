import React,{createContext,useContext,useState,useEffect} from 'react';
import {api,publicApi,unwrap,currentSession,saveSession} from '../api/client';
const C=createContext();export const useAuth=()=>useContext(C);
export function AuthProvider({children}){
 const [user,setUser]=useState(currentSession);
 useEffect(()=>{const update=()=>setUser(currentSession());window.addEventListener('footpass-session',update);return()=>window.removeEventListener('footpass-session',update)},[]);
 async function authenticate(path,data){const result=unwrap(await publicApi.post(path,data));if(!result?.accessToken||!result?.refreshToken)throw new Error('Réponse de connexion invalide');saveSession(result);return result}
 async function logout(){const s=currentSession();try{if(s)await api.post('/auth/logout',null,{headers:{'X-Refresh-Token':s.refreshToken}})}finally{saveSession(null)}}
 return <C.Provider value={{user,login:d=>authenticate('/auth/login',d),register:d=>authenticate('/auth/register',d),logout}}>{children}</C.Provider>
}
