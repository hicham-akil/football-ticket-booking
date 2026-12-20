import React,{useState,useEffect,useRef} from 'react';
import {remaining,timestamp} from '../hooks/rules';
import {errorText} from '../api/client';
export const money=n=>n===undefined||n===null?'—':new Intl.NumberFormat('fr-MA',{style:'currency',currency:'MAD'}).format(Number(n));
export const date=d=>Number.isFinite(timestamp(d))?new Date(timestamp(d)).toLocaleString('fr-MA'):'Date à confirmer';
export const matchName=m=>[m?.homeTeamName,m?.awayTeamName].filter(Boolean).join(' — ')||'Match';
export function Status({state}){return state.loading?<p role="status">Chargement…</p>:state.error?<p role="alert" className="error">{state.error} <button className="secondary" onClick={state.refresh}>Réessayer</button></p>:null}
export function useAction(){const lock=useRef(false);const [busy,setBusy]=useState(false),[error,setError]=useState('');async function run(fn){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{return await fn()}catch(e){setError(errorText(e))}finally{lock.current=false;setBusy(false)}}return {busy,error,run,setError}}
export function Countdown({expiry,onExpire}){const [now,setNow]=useState(Date.now());const notified=useRef(false);const n=remaining(expiry,now);useEffect(()=>{notified.current=false},[expiry]);useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(id)},[]);useEffect(()=>{if(n===0&&!notified.current){notified.current=true;onExpire?.()}},[n,onExpire]);return <div className="timer" role="status">{n?'Temps restant':'Réservation expirée'} <strong>{String(Math.floor(n/60)).padStart(2,'0')}:{String(n%60).padStart(2,'0')}</strong></div>}
export function Pagination({data,page,setPage}){return <div className="actions"><button disabled={page===0} onClick={()=>setPage(page-1)}>Précédent</button><span>Page {page+1}{data?.totalPages?' / '+data.totalPages:''}</span><button disabled={data?.last!==false} onClick={()=>setPage(page+1)}>Suivant</button></div>}
export function Crest({src,name}){return src?<img className="crest" src={src} alt={name} loading="lazy" onError={e=>{e.currentTarget.style.visibility='hidden'}}/>:<span className="crest-fallback" aria-label={name}>{name?.slice(0,3).toUpperCase()}</span>}
export function MatchTeams({match}){return <div className="teams"><Crest src={match.homeTeamCrestUrl} name={match.homeTeamName}/><span>VS</span><Crest src={match.awayTeamCrestUrl} name={match.awayTeamName}/></div>}
export function ActionError({action}){return action.error?<p role="alert" className="error">{action.error}</p>:null}
