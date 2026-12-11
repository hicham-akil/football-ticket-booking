import React,{useState,useEffect,useRef} from 'react';import {remaining} from '../hooks/rules';import {errorText} from '../api/client';
export const money=n=>`${Number(n||0).toLocaleString('fr-MA')} MAD`;
export const date=d=>d?new Date(d).toLocaleString('fr-MA'): 'Date à confirmer';
export const matchName=m=>m?.titre||`${m?.equipeDomicile?.nom||m?.equipeDomicile||'Équipe domicile'} — ${m?.equipeExterieur?.nom||m?.equipeExterieur||'Équipe extérieure'}`;
export function Status({state}){return state.loading?<p>Chargement…</p>:state.error?<p role="alert" className="error">{state.error}</p>:null}
export function useAction(){const lock=useRef(false);const [busy,setBusy]=useState(false),[error,setError]=useState('');async function run(fn){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{return await fn()}catch(e){setError(errorText(e))}finally{lock.current=false;setBusy(false)}}return {busy,error,run}}
export function Countdown({expiry,onExpire}){const [now,setNow]=useState(Date.now());const n=remaining(expiry,now);useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(id)},[]);useEffect(()=>{if(n===0)onExpire?.()},[n,onExpire]);return <div className="timer" role="status">{n?'Réservation restante':'Réservation expirée'} <strong>{String(Math.floor(n/60)).padStart(2,'0')}:{String(n%60).padStart(2,'0')}</strong></div>}
