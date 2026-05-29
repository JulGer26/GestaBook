/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Reference, TeacherRequest, Student } from './types.js';
import { 
  BookOpen, Users, FolderCheck, Printer, Upload, ShieldAlert, 
  BarChart3, Settings, User, Library, CalendarDays, Check, X,
  GraduationCap, RefreshCw, Smartphone, BookMarked, LogOut, Lock, LogIn
} from 'lucide-react';

// Subcomponents
import LoanReturnDesk from './components/LoanReturnDesk.tsx';
import InventoryView from './components/InventoryView.tsx';
import BarcodeGenerator from './components/BarcodeGenerator.tsx';
import CharlemagneImporter from './components/CharlemagneImporter.tsx';
import TeacherPortal from './components/TeacherPortal.tsx';
import TeacherSettings from './components/TeacherSettings.tsx';

interface AuthUser {
  id: string;
  name: string;
  role: 'admin' | 'teacher';
}

export default function App() {
  // Authentication states
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('biblio_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loginRole, setLoginRole] = useState<'admin' | 'teacher'>('teacher');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Role derived directly from active login session
  const userRole = currentUser ? currentUser.role : 'teacher';

  // Sub-tabs in Admin role: 'stats' | 'scanner' | 'inventory' | 'labels' | 'importer' | 'teacher-demands' | 'teachers'
  const [adminTab, setAdminTab] = useState<'stats' | 'scanner' | 'inventory' | 'labels' | 'importer' | 'teacher-demands' | 'teachers'>('stats');

  // Data arrays
  const [references, setReferences] = useState<Reference[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [teacherRequests, setTeacherRequests] = useState<TeacherRequest[]>([]);
  
  // Loading states
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [resRef, resSt, resReq] = await Promise.all([
        fetch('/api/ref'),
        fetch('/api/students'),
        fetch('/api/teachers/requests')
      ]);

      if (resRef.ok) setReferences(await resRef.json());
      if (resSt.ok) setStudents(await resSt.json());
      if (resReq.ok) setTeacherRequests(await resReq.json());
    } catch (e) {
      console.error("Failed to load initial data", e);
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername,
          password: loginPassword,
          role: loginRole
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        localStorage.setItem('biblio_user', JSON.stringify(data.user));
        setCurrentUser(data.user);
        fetchAllData();
      } else {
        setLoginError(data.error || "Identifiant ou mot de passe incorrect.");
      }
    } catch (e) {
      setLoginError("Échec de connexion au serveur d'authentification.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('biblio_user');
    setCurrentUser(null);
    setAdminTab('stats');
  };

  // Process teacher request status validation (admin side)
  const handleUpdateRequestStatus = async (id: string, nextStatus: 'approved' | 'rejected') => {
    try {
      const res = await fetch(`/api/teachers/requests/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });

      if (res.ok) {
        fetchAllData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Helper stats definitions for admin dashboard views
  const totalReferences = references.length;
  const totalStudents = students.length;
  const totalConsumables = references.filter(r => r.type === 'consumable').reduce((acc, r) => acc + r.stockCount, 0);
  const totalDistributedConsumables = references.filter(r => r.type === 'consumable').reduce((acc, r) => acc + r.distributedCount, 0);

  // Let's compute actual loaned textbooks count via checking active requests on public server API
  const [totalPhysicalCopies, setTotalPhysicalCopies] = useState(0);
  const [totalLoanedTextbooks, setTotalLoanedTextbooks] = useState(0);

  useEffect(() => {
    const fetchCopiesTelemetry = async () => {
      try {
        const res = await fetch('/api/copies');
        if (res.ok) {
          const copies = await res.json() as any[];
          setTotalPhysicalCopies(copies.length);
          setTotalLoanedTextbooks(copies.filter(c => c.status === 'loaned').length);
        }
      } catch (e) {
        console.error(e);
      }
    };
    fetchCopiesTelemetry();
  }, [adminTab, userRole, references]);

  // Count items per division level
  const levelsCount = {
    "6ème": references.filter(r => r.grade === '6ème').length,
    "5ème": references.filter(r => r.grade === '5ème').length,
    "4ème": references.filter(r => r.grade === '4ème').length,
    "3ème": references.filter(r => r.grade === '3ème').length,
    "Lycée": references.filter(r => r.grade === 'Lycée').length
  };

  if (!currentUser) {
    return (
      <div className="h-screen w-full flex items-center justify-center p-4 bg-slate-950 font-sans relative overflow-hidden">
        {/* Abstract design elements to express precision and craft */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none animate-pulse animate-duration-10000"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none"></div>

        <div className="w-full max-w-md bg-white border border-slate-100/80 rounded-3xl shadow-2xl overflow-hidden relative z-10 p-6 md:p-8 space-y-6">
          <div className="text-center space-y-1">
            <div className="mx-auto w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white font-black text-xl shadow-lg shadow-indigo-600/30">
              B
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight mt-3">BIBLIOTECH <span className="text-indigo-650">PRO</span></h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Collège Saint-Étienne — Accès Sécurisé</p>
          </div>

          {/* Login tab select */}
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setLoginRole('admin');
                setLoginUsername('admin');
                setLoginPassword('');
                setLoginError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                loginRole === 'admin'
                  ? 'bg-white text-slate-900 shadow-xs animate-fade-in'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              Espace Admin
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginRole('teacher');
                setLoginUsername('');
                setLoginPassword('');
                setLoginError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                loginRole === 'teacher'
                  ? 'bg-white text-slate-900 shadow-xs animate-fade-in'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Espace Professeur
            </button>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {loginError && (
              <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-medium">
                <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
                {loginError}
              </div>
            )}

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Identifiant unique (login)</label>
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  disabled={loginRole === 'admin'}
                  placeholder={loginRole === 'admin' ? "admin" : "ex: p.martineau"}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-650/10 focus:border-indigo-600/70 text-slate-800 font-mono transition-all"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Mot de passe</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Saisissez votre mot de passe"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-650/10 focus:border-indigo-600/70 text-slate-800 font-mono transition-all"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full flex items-center justify-center gap-2 py-3 bg-indigo-650 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/10 hover:shadow-indigo-600/20 active:scale-98 transition-all cursor-pointer select-none"
            >
              {loginLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              {loginLoading ? "Vérification..." : "Se connecter pour accéder"}
            </button>
          </form>

          <p className="text-[9px] text-slate-400 text-center uppercase tracking-widest">
            Collège Saint-Étienne — Accès Sécurisé Enseignants & Administration
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden text-slate-900 bg-slate-50 font-sans">
      
      {/* HIGH DENSITY CORPORATE SCHOOL HEADER */}
      <header className="bg-slate-900 text-white shadow-lg no-print py-2 px-5 flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 w-8 h-8 rounded flex items-center justify-center text-white font-extrabold text-sm select-none">
            B
          </div>
          <div>
            <h1 className="text-sm md:text-base font-black leading-none italic uppercase tracking-wider">
              BIBLIOTECH <span className="text-indigo-400">PRO</span>
            </h1>
            <p className="text-[9px] text-slate-400 uppercase tracking-widest mt-0.5">Gestion Établissement v2.4</p>
          </div>
        </div>

        {/* Global Access Profile & Logout control */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 pl-3 h-7">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold leading-none text-indigo-100">{currentUser?.name}</p>
              <p className="text-[8px] text-indigo-400 font-mono uppercase tracking-none mt-1">
                {userRole === 'admin' ? 'Administrateur' : 'Portail Professeur'}
              </p>
            </div>
            <div className="w-7 h-7 bg-slate-800 rounded-full border border-indigo-500 overflow-hidden flex items-center justify-center font-extrabold text-[10px] text-indigo-300 select-none">
              {userRole === 'admin' ? 'AD' : 'EN'}
            </div>
          </div>

          <button
            onClick={handleLogout}
            title="Se déconnecter de la session"
            className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-rose-950/45 text-rose-500 hover:border-rose-900 transition-all cursor-pointer select-none"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Déconnexion</span>
          </button>
        </div>
      </header>

      {/* PRIMARY DESKTOP SIDEBAR + SCROLLABLE VIEW WORKSPACE */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* SIDEBAR FOR DESKTOP (Only for admin) */}
        {!loading && userRole === 'admin' && (
          <aside className="w-60 bg-white border-r border-slate-200 flex flex-col shrink-0 no-print hidden md:flex shadow-sm">
            <nav className="flex-1 p-3 space-y-1">
              <div className="text-[10px] font-bold text-slate-400 uppercase mb-2 px-3 tracking-wider">Navigation</div>
              
              <button
                onClick={() => setAdminTab('stats')}
                className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  adminTab === 'stats' 
                    ? 'bg-indigo-50 text-indigo-700 font-bold' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>📊</span> Tableau de bord
              </button>

              <button
                onClick={() => setAdminTab('inventory')}
                className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  adminTab === 'inventory' 
                    ? 'bg-indigo-50 text-indigo-700 font-bold' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>📚</span> Inventaire Manuels
              </button>

              <button
                onClick={() => setAdminTab('scanner')}
                className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border-y border-slate-100 my-2 py-2.5 ${
                  adminTab === 'scanner' 
                    ? 'bg-indigo-50 text-indigo-700 font-bold' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="text-rose-500 animate-pulse font-bold">📸</span> Prêt / Retour Mobile
              </button>

              <button
                onClick={() => setAdminTab('labels')}
                className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  adminTab === 'labels' 
                    ? 'bg-indigo-50 text-indigo-700 font-bold' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>🏷️</span> Édition Étiquettes
              </button>

              <div className="text-[10px] font-bold text-slate-400 uppercase mt-4 mb-2 px-3 tracking-wider">Administration</div>
              
              <button
                onClick={() => setAdminTab('importer')}
                className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  adminTab === 'importer' 
                    ? 'bg-indigo-50 text-indigo-700 font-bold' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>📥</span> Import Charlemagne
              </button>

              <button
                onClick={() => setAdminTab('teacher-demands')}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  adminTab === 'teacher-demands' 
                    ? 'bg-indigo-50 text-indigo-700 font-bold' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span>📩</span> Demandes Profs
                </span>
                {teacherRequests.filter(r => r.status === 'pending').length > 0 && (
                  <span className="bg-rose-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                    {teacherRequests.filter(r => r.status === 'pending').length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setAdminTab('teachers')}
                className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  adminTab === 'teachers' 
                    ? 'bg-indigo-50 text-indigo-700 font-bold' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>🔑</span> Comptes & Sécurités
              </button>
            </nav>
            
            <div className="p-3 bg-slate-50 border-t border-slate-200">
              <div className="flex items-center justify-between text-[9px] text-slate-500 mb-1 font-bold">
                <span>PRÊTS EN COURS</span>
                <span>{totalPhysicalCopies > 0 ? ((totalLoanedTextbooks / totalPhysicalCopies) * 100).toFixed(0) : 0}%</span>
              </div>
              <div className="w-full bg-slate-200 h-1 rounded-full overflow-hidden">
                <div className="bg-indigo-600 h-full" style={{ width: `${totalPhysicalCopies > 0 ? (totalLoanedTextbooks / totalPhysicalCopies) * 100 : 0}%` }}></div>
              </div>
            </div>
          </aside>
        )}

        {/* WORKSPACE CONTENT BODY */}
        <div className="flex-1 flex flex-col overflow-y-auto p-3 md:p-5 min-w-0 bg-slate-50">
          
          {loading && (
            <div className="text-center p-12 text-xs font-medium text-slate-400 flex flex-col items-center gap-2 m-auto">
              <RefreshCw className="w-6 h-6 text-indigo-500 animate-spin" />
              Séchurisation de la base de données de l'établissement...
            </div>
          )}

          {!loading && userRole === 'admin' && (
            <div className="space-y-4">
              
              {/* Responsive compact navigation pill tabs visible only on mobile screens */}
              <div className="flex md:hidden overflow-x-auto pb-1 bg-white border border-slate-200 no-print rounded-lg gap-1 p-1">
                <button
                  onClick={() => setAdminTab('stats')}
                  className={`px-3 py-1 font-bold text-[10px] tracking-wide transition-all rounded shrink-0 ${
                    adminTab === 'stats' 
                      ? 'bg-indigo-600 text-white' 
                      : 'text-slate-500 hover:text-slate-850'
                  }`}
                >
                  Stats
                </button>
                <button
                  onClick={() => setAdminTab('inventory')}
                  className={`px-3 py-1 font-bold text-[10px] tracking-wide transition-all rounded shrink-0 ${
                    adminTab === 'inventory' 
                      ? 'bg-indigo-600 text-white' 
                      : 'text-slate-500 hover:text-slate-850'
                  }`}
                >
                  Catalogue
                </button>
                <button
                  onClick={() => setAdminTab('scanner')}
                  className={`px-3 py-1 font-bold text-[10px] tracking-wide transition-all rounded shrink-0 ${
                    adminTab === 'scanner' 
                      ? 'bg-indigo-600 text-white' 
                      : 'text-slate-500 hover:text-slate-850'
                  }`}
                >
                  Prêt/Retour
                </button>
                <button
                  onClick={() => setAdminTab('labels')}
                  className={`px-3 py-1 font-bold text-[10px] tracking-wide transition-all rounded shrink-0 ${
                    adminTab === 'labels' 
                      ? 'bg-indigo-600 text-white' 
                      : 'text-slate-500 hover:text-slate-850'
                  }`}
                >
                  Étiquettes
                </button>
                <button
                  onClick={() => setAdminTab('importer')}
                  className={`px-3 py-1 font-bold text-[10px] tracking-wide transition-all rounded shrink-0 ${
                    adminTab === 'importer' 
                      ? 'bg-indigo-600 text-white' 
                      : 'text-slate-500 hover:text-slate-855'
                  }`}
                >
                  Import ({totalStudents})
                </button>
                <button
                  onClick={() => setAdminTab('teacher-demands')}
                  className={`px-3 py-1 font-bold text-[10px] tracking-wide transition-all rounded shrink-0 relative ${
                    adminTab === 'teacher-demands' 
                      ? 'bg-indigo-600 text-white' 
                      : 'text-slate-500 hover:text-slate-850'
                  }`}
                >
                  Demandes
                </button>
                <button
                  onClick={() => setAdminTab('teachers')}
                  className={`px-3 py-1 font-bold text-[10px] tracking-wide transition-all rounded shrink-0 ${
                    adminTab === 'teachers' 
                      ? 'bg-indigo-600 text-white' 
                      : 'text-slate-500 hover:text-slate-850'
                  }`}
                >
                  Sécurité
                </button>
              </div>

              {/* STATS VIEW */}
              {adminTab === 'stats' && (
                <div className="space-y-4">
                  
                  {/* Top KPI Row */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Ouvrages Référencés</p>
                      <div className="flex items-end justify-between mt-2.5">
                        <span className="text-2xl font-black text-slate-800 font-mono leading-none tracking-tight">{totalReferences}</span>
                        <span className="text-slate-400 text-[10px] font-semibold leading-none">Matériels</span>
                      </div>
                    </div>

                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Exemplaires Manuels</p>
                      <div className="flex items-end justify-between mt-2.5">
                        <span className="text-2xl font-black text-indigo-600 font-mono leading-none tracking-tight">{totalPhysicalCopies}</span>
                        <span className="text-indigo-500 text-[10px] font-bold leading-none">Suivis</span>
                      </div>
                    </div>

                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Exemplaires Prêtés</p>
                      <div className="flex items-end justify-between mt-2.5">
                        <span className="text-2xl font-black text-amber-500 font-mono leading-none tracking-tight">{totalLoanedTextbooks}</span>
                        <span className="text-[9px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded font-bold leading-none font-mono">
                          {totalPhysicalCopies > 0 ? ((totalLoanedTextbooks / totalPhysicalCopies) * 105).toFixed(0) : 0}% du stock
                        </span>
                      </div>
                    </div>

                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between border-l-4 border-l-indigo-505 border-l-indigo-500">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Élèves enregistrés</p>
                      <div className="flex items-end justify-between mt-2.5">
                        <span className="text-2xl font-black text-emerald-600 font-mono leading-none tracking-tight">{totalStudents}</span>
                        <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded leading-none">Charlemagne OK</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Left Column: pending requests */}
                    <div className="lg:col-span-2 space-y-4">
                      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex justify-between items-center pb-2 border-b border-slate-100 mb-2">
                          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-700 flex items-center gap-1.5">
                            📚 Demandes d'ouvrages enseignants en attente
                          </h2>
                          <button
                            onClick={() => setAdminTab('teacher-demands')}
                            className="text-[10px] font-bold text-indigo-600 hover:underline"
                          >
                            Tout examiner &rarr;
                          </button>
                        </div>

                        <div className="divide-y divide-slate-100">
                          {teacherRequests.filter(r => r.status === 'pending').length === 0 ? (
                            <div className="py-8 text-center text-slate-400 text-xs italic">
                              Aucune nouvelle proposition d'enseignant en attente de traitement.
                            </div>
                          ) : (
                            teacherRequests.filter(r => r.status === 'pending').map(req => (
                              <div key={req.id} className="py-2.5 flex items-center gap-3 justify-between">
                                <div className="flex gap-2.5 min-w-0">
                                  <img
                                    src={req.coverUrl}
                                    alt={req.title}
                                    referrerPolicy="no-referrer"
                                    className="w-8 h-11 object-cover rounded border border-slate-200 flex-shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <h4 className="text-xs font-bold text-slate-800 truncate">{req.title}</h4>
                                    <p className="text-[10px] text-slate-450 truncate">Pour {req.teacherName} | Niveau {req.grade}</p>
                                    <p className="text-[10px] text-indigo-600 font-bold font-mono">Effectif : {req.estimatedStudents} élèves</p>
                                  </div>
                                </div>
                                <div className="flex gap-1.5 shrink-0">
                                  <button
                                    onClick={() => handleUpdateRequestStatus(req.id, 'approved')}
                                    className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-100 text-[10px] font-bold rounded transition-all"
                                  >
                                    Créer
                                  </button>
                                  <button
                                    onClick={() => handleUpdateRequestStatus(req.id, 'rejected')}
                                    className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-100 text-[10px] font-bold rounded transition-all"
                                  >
                                    Rejeter
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right column: metrics / divisions */}
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-widest text-slate-705 pb-1.5 border-b border-slate-100">
                        📈 Distribution par Niveau
                      </h3>

                      <div className="space-y-2 text-xs">
                        {Object.entries(levelsCount).map(([level, count]) => {
                          const percent = totalReferences > 0 ? (count / totalReferences) * 100 : 0;
                          return (
                            <div key={level} className="space-y-1">
                              <div className="flex justify-between items-center text-slate-700">
                                <span className="font-semibold text-xs">{level}</span>
                                <span className="font-mono text-[10px] text-slate-500 font-bold">{count} manuels</span>
                              </div>
                              <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-indigo-500 rounded-full transition-all duration-500" 
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* OTHER RENDERERS */}
              {adminTab === 'scanner' && (
                <div className="animate-fade-in">
                  <LoanReturnDesk students={students} onRefreshAll={fetchAllData} />
                </div>
              )}

              {adminTab === 'inventory' && (
                <div className="animate-fade-in">
                  <InventoryView 
                    references={references} 
                    onRefresh={fetchAllData}
                    onSelectTab={(tab) => {
                      if (tab === 'scanner') setAdminTab('scanner');
                      else if (tab === 'labels') setAdminTab('labels');
                      else if (tab === 'importer') setAdminTab('importer');
                    }}
                  />
                </div>
              )}

              {adminTab === 'labels' && (
                <div className="animate-fade-in">
                  <BarcodeGenerator references={references} onGenerationComplete={fetchAllData} />
                </div>
              )}

              {adminTab === 'importer' && (
                <div className="animate-fade-in">
                  <CharlemagneImporter onImportComplete={fetchAllData} />
                </div>
              )}

               {adminTab === 'teacher-demands' && (
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm animate-fade-in">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Demandes d'achats enseignants</h3>
                    <p className="text-slate-450 text-xs mt-0.5">Approuvez les propositions pour créer automatiquement l'ouvrage au catalogue général.</p>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs bg-white text-slate-700">
                      <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="p-2.5 text-[9px] uppercase tracking-wider">Ouvrage demandé</th>
                          <th className="p-2.5 text-[9px] uppercase tracking-wider">Enseignant</th>
                          <th className="p-2.5 text-[9px] uppercase tracking-wider">Niveau / Type</th>
                          <th className="p-2.5 text-[9px] uppercase tracking-wider">Est. Effectif</th>
                          <th className="p-2.5 text-[9px] uppercase tracking-wider">État actuel</th>
                          <th className="p-2.5 text-right text-[9px] uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {teacherRequests.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-5 text-center text-slate-400 italic">
                              Aucune validation disponible.
                            </td>
                          </tr>
                        ) : (
                          teacherRequests.map(req => (
                            <tr key={req.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="p-2.5 flex gap-2.5 items-center">
                                <img
                                  src={req.coverUrl}
                                  alt={req.title}
                                  referrerPolicy="no-referrer"
                                  className="w-8 h-10 object-cover rounded border border-slate-200 flex-shrink-0"
                                />
                                <div className="min-w-0">
                                  <h4 className="font-bold text-slate-900 truncate max-w-xs">{req.title}</h4>
                                  <span className="text-[9px] text-slate-400 font-mono">ISBN : {req.isbn} | Éditeur : {req.publisher}</span>
                                  {req.comment && <p className="text-[9px] text-indigo-650 mt-0.5 italic">"{req.comment}"</p>}
                                </div>
                              </td>
                              <td className="p-2.5 font-semibold text-slate-700">{req.teacherName}</td>
                              <td className="p-2.5 uppercase text-[10px]">
                                <span className="font-extrabold text-[9px] text-slate-600 bg-slate-100 py-0.5 px-1.5 rounded mr-2">{req.grade}</span>
                                <span className="text-slate-400">{req.type === 'manuel' ? 'Manuel' : 'Cahier TD'}</span>
                              </td>
                              <td className="p-2.5 font-mono font-bold text-indigo-700">{req.estimatedStudents} élèves</td>
                              <td className="p-2.5">
                                {req.status === 'approved' ? (
                                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded-full font-bold text-[9px] uppercase">Accepté</span>
                                ) : req.status === 'rejected' ? (
                                  <span className="px-2 py-0.5 bg-rose-50 text-rose-800 rounded-full font-bold text-[9px] uppercase">Réfusé</span>
                                ) : (
                                  <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full font-bold text-[9px] uppercase animate-pulse">En attente</span>
                                )}
                              </td>
                              <td className="p-2.5 text-right">
                                {req.status === 'pending' ? (
                                  <div className="flex justify-end gap-1">
                                    <button
                                      onClick={() => handleUpdateRequestStatus(req.id, 'approved')}
                                      className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded transition-all shadow-xs"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleUpdateRequestStatus(req.id, 'rejected')}
                                      className="p-1 bg-rose-600 hover:bg-rose-700 text-white rounded transition-all shadow-xs"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-400 font-semibold">Décision enregistrée</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === 'teachers' && (
                <div className="animate-fade-in">
                  <TeacherSettings />
                </div>
              )}

            </div>
          )}

          {!loading && userRole === 'teacher' && (
            <div className="animate-fade-in max-w-4xl mx-auto w-full">
              <TeacherPortal references={references} onRefresh={fetchAllData} teacherName={currentUser?.name || 'Enseignant'} />
            </div>
          )}

        </div>

      </div>

      {/* FOOTER STATUS BAR */}
      <footer className="bg-white border-t border-slate-200 px-6 py-2.5 flex items-center justify-between text-[10px] text-slate-505 text-slate-500 font-medium shrink-0 no-print z-10 shadow-md">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 text-emerald-600 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Connecté
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Google Books OK
          </span>
          <span className="hidden sm:inline text-slate-400 font-normal">Dernier Import : Synchro active</span>
        </div>
        <div className="flex items-center gap-2 text-slate-400">
          <span>Session Sécurisée</span>
          <div className="h-3 w-px bg-slate-300"></div>
          <span className="text-slate-500 font-bold font-mono tracking-tight uppercase">BIBLIOTECH PRO &copy; {new Date().getFullYear()}</span>
        </div>
      </footer>

    </div>
  );
}
