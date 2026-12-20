import {useEffect,useState,useCallback,useRef} from 'react';
import {get,getPublic,allPages,errorText} from '../api/client';
export function useData(path,{poll=0,all=false,publicOnly=false}={}){
 const [state,set]=useState({key:null,data:null,error:'',loading:!!path});const [version,bump]=useState(0);const refresh=useCallback(()=>bump(v=>v+1),[]);
 const key=path+'|'+version+'|'+all+'|'+publicOnly;
 useEffect(()=>{if(!path)return;let active=true,controller=null;async function load(){if(controller)return;controller=new AbortController();try{const url=new URL(path,'http://local');const data=all?await allPages(url.pathname,{params:Object.fromEntries(url.searchParams),signal:controller.signal,publicOnly}):await (publicOnly?getPublic:get)(path,{signal:controller.signal});if(active)set({key,data,error:'',loading:false})}catch(e){if(active)set({key,data:null,error:errorText(e),loading:false})}finally{controller=null}}
 load();const id=poll?setInterval(load,poll):null;window.addEventListener('focus',load);return()=>{active=false;controller?.abort();clearInterval(id);window.removeEventListener('focus',load)}},[key,poll]);
 return {...(path&&state.key===key?state:{data:null,error:'',loading:!!path}),refresh};
}
export function useNow(){const [now,setNow]=useState(Date.now());useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[]);return now}
