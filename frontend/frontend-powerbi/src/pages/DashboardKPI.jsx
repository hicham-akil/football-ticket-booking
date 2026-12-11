import React,{useEffect,useState} from 'react';
import {PowerBIEmbed} from 'powerbi-client-react';
import {models} from 'powerbi-client';
import {get} from '../api/client';
import {useAuth} from '../context/Auth';
const pages=['Vue d’ensemble','Ventes dans le temps','Matchs et remplissage','Zones et tarifs','Annulations et paiements','Revente officielle','Détail d’un match (drill-through)'];
const metrics=['Chiffre d’affaires','Billets vendus','Taux de remplissage','Taux d’annulation','Billets revendus','Taux de revente'];
export default function DashboardKPI(){
 const {user}=useAuth(); const [config,setConfig]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[attempt,retry]=useState(0);
 useEffect(()=>{let active=true;setLoading(true);setError('');setConfig(null);get('/kpi/powerbi/embed').then(d=>{if(!active)return;const url=new URL(d.embedUrl);if(url.protocol!=='https:'||url.hostname!=='app.powerbi.com'||!d.reportId||!d.embedToken||!Number.isFinite(Date.parse(d.expiration))||Date.parse(d.expiration)<=Date.now())throw new Error('Configuration Power BI invalide ou expirée');setConfig(d)}).catch(()=>{if(active)setError('Rapport indisponible. Vérifiez la publication Power BI et la configuration du serveur.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[attempt,user?.id]);
 useEffect(()=>{if(!config)return;const t=setTimeout(()=>retry(n=>n+1),Math.max(0,Date.parse(config.expiration)-Date.now()-60000));return()=>clearTimeout(t)},[config]);
 return <section className="kpi-page"><p className="kpi-eyebrow">FOOTPASS / BUSINESS INTELLIGENCE</p><h1>Dashboard KPI</h1><p>Rapport Power BI · Pilotage de la billetterie et de la revente officielle</p><div className="kpi-metrics">{metrics.map(m=><div className="panel" key={m}>{m}</div>)}</div><section className="panel"><h2>Rapport interactif</h2>{loading&&<p role="status">Chargement du rapport…</p>}{error&&<><p role="alert" className="error">{error}</p><button onClick={()=>retry(n=>n+1)}>Réessayer</button></>}{config&&<PowerBIEmbed cssClassName="kpi-embed" embedConfig={{type:'report',id:config.reportId,embedUrl:config.embedUrl,accessToken:config.embedToken,tokenType:models.TokenType.Embed,permissions:models.Permissions.Read,viewMode:models.ViewMode.View,settings:{panes:{filters:{visible:true},pageNavigation:{visible:true}}}}} eventHandlers={new Map([['error',()=>setError('Erreur de chargement Power BI. Réessayez.')]])}/>}</section><section className="panel"><h2>Pages du rapport original</h2><ol>{pages.map(p=><li key={p}>{p}</li>)}</ol></section></section>
}
