import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Routes,Route,Link,Navigate} from 'react-router-dom';
import {AuthProvider,useAuth} from './context/Auth';
import {BookingProvider} from './context/Booking';
import {Catalogue,LoginRegister} from './pages/Public';
import {DetailMatch} from './pages/Match';
import {Panier,MesBillets,MesCommandes,TicketDetail} from './pages/Supporter';
import {Marketplace,MyListings,ResaleDetail} from './pages/Resale';
import {AdminDashboard} from './pages/Admin';
import Profile from './pages/Profile';
import './style.css';
const DashboardKPI=React.lazy(()=>import('./pages/DashboardKPI'));
const staff=['ADMIN','MANAGEMENT'];
function Protected({roles,children}){const {user}=useAuth();return !user?<Navigate to="/connexion" replace/>:roles&&!roles.includes(user.role)?<section className="panel"><h1>Accès interdit</h1></section>:children}
function App(){const {user,logout}=useAuth();return <><nav><Link className="brand" to="/">Foot<span>Pass</span></Link><div className="navlinks"><Link to="/matchs">Matchs</Link><Link to="/revente">Revente</Link>{user?.role==='SUPPORTER'&&<><Link to="/panier">Panier</Link><Link to="/commandes">Commandes</Link><Link to="/mes-billets">Billets</Link><Link to="/mes-annonces">Annonces</Link></>}{staff.includes(user?.role)&&<><Link to="/admin">Gestion</Link><Link to="/kpi">KPI</Link></>}{user?<><Link to="/profil">Profil</Link><button onClick={()=>logout().catch(()=>{})}>Déconnexion</button></>:<Link className="button" to="/connexion">Connexion</Link>}</div></nav><main><Routes><Route path="/" element={<Catalogue/>}/><Route path="/matchs" element={<Catalogue/>}/><Route path="/matchs/:id" element={<DetailMatch/>}/><Route path="/revente" element={<Marketplace/>}/><Route path="/revente/:id" element={<ResaleDetail/>}/><Route path="/connexion" element={user?<Navigate to={staff.includes(user.role)?'/admin':'/matchs'} replace/>:<LoginRegister/>}/><Route path="/panier" element={<Protected roles={['SUPPORTER']}><Panier/></Protected>}/><Route path="/commandes" element={<Protected roles={['SUPPORTER']}><MesCommandes/></Protected>}/><Route path="/mes-billets" element={<Protected roles={['SUPPORTER']}><MesBillets/></Protected>}/><Route path="/mes-billets/:id" element={<Protected roles={['SUPPORTER']}><TicketDetail/></Protected>}/><Route path="/mes-annonces" element={<Protected roles={['SUPPORTER']}><MyListings/></Protected>}/><Route path="/profil" element={<Protected><Profile/></Protected>}/><Route path="/admin" element={<Protected roles={staff}><AdminDashboard/></Protected>}/><Route path="/kpi" element={<Protected roles={staff}><React.Suspense fallback={<p>Chargement…</p>}><DashboardKPI/></React.Suspense></Protected>}/><Route path="*" element={<h1>Page introuvable</h1>}/></Routes></main><footer>FootPass · Billetterie officielle · Paiement simulé</footer></>}
createRoot(document.getElementById('root')).render(<BrowserRouter><AuthProvider><BookingProvider><App/></BookingProvider></AuthProvider></BrowserRouter>);
