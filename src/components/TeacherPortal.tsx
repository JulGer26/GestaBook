/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Reference, TeacherRequest, Student, PhysicalCopy, BookType } from '../types.js';
import { 
  PlusCircle, BookOpen, Clock, CheckCircle2, XCircle, Search, 
  Send, ListPlus, GraduationCap, ShieldAlert, AlertCircle, RefreshCw, Eye
} from 'lucide-react';

interface TeacherPortalProps {
  references: Reference[];
  onRefresh: () => void;
  teacherName: string;
}

export default function TeacherPortal({ references, onRefresh, teacherName }: TeacherPortalProps) {
  const [activeTab, setActiveTab] = useState<'request' | 'my-requests' | 'loans-lookup'>('request');
  const activeTeacher = teacherName;

  // Request form fields
  const [isbnInput, setIsbnInput] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formPublisher, setFormPublisher] = useState('');
  const [formCover, setFormCover] = useState('');
  const [formQty, setFormQty] = useState(30);
  const [formGrade, setFormGrade] = useState('6ème');
  const [formType, setFormType] = useState<BookType>('manuel');
  const [formComment, setFormComment] = useState('');
  
  const [isbnLoading, setIsbnLoading] = useState(false);
  const [isbnError, setIsbnError] = useState<string | null>(null);
  const [requestSuccess, setRequestSuccess] = useState(false);

  // Lists state
  const [allRequests, setAllRequests] = useState<TeacherRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [allCopies, setAllCopies] = useState<PhysicalCopy[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  
  // Search parameters for student borrowing lookup
  const [studentSearch, setStudentSearch] = useState('');

  useEffect(() => {
    fetchRequests();
    fetchStudentsAndCopies();
  }, [activeTeacher]);

  const fetchRequests = async () => {
    setRequestsLoading(true);
    try {
      const res = await fetch('/api/teachers/requests');
      if (res.ok) {
        const data = await res.json();
        setAllRequests(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setRequestsLoading(false);
    }
  };

  const fetchStudentsAndCopies = async () => {
    try {
      const respSt = await fetch('/api/students');
      if (respSt.ok) {
        const dataSt = await respSt.json();
        setStudents(dataSt);
      }
      const respCp = await fetch('/api/copies');
      if (respCp.ok) {
        const dataCp = await respCp.json();
        setAllCopies(dataCp);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleIsbnLookup = async () => {
    const cleanIsbn = isbnInput.trim().replace(/-/g, '');
    if (!cleanIsbn) return;
    setIsbnLoading(true);
    setIsbnError(null);
    try {
      const res = await fetch(`/api/isbn/${cleanIsbn}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data.success) {
        setFormTitle(data.title);
        setFormPublisher(data.publisher);
        setFormCover(data.coverUrl || 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=200');
      } else {
        setIsbnError("Aucun ouvrage détecté automatiquement pour cet ISBN. Vous pouvez remplir les champs librement.");
      }
    } catch (e) {
      setIsbnError("Une erreur est survenue de la recherche de l'ISBN.");
    } finally {
      setIsbnLoading(false);
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle || !isbnInput) return;

    try {
      const res = await fetch('/api/teachers/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherName: activeTeacher,
          isbn: isbnInput.trim().replace(/-/g, ''),
          title: formTitle,
          publisher: formPublisher || 'Inconnu',
          coverUrl: formCover || 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=200',
          estimatedStudents: Number(formQty),
          grade: formGrade,
          type: formType,
          comment: formComment
        })
      });

      if (res.ok) {
        setRequestSuccess(true);
        setTimeout(() => setRequestSuccess(false), 4000);
        // Clear forms
        setIsbnInput('');
        setFormTitle('');
        setFormPublisher('');
        setFormCover('');
        setFormComment('');
        fetchRequests();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const myRequests = allRequests.filter(r => r.teacherName === activeTeacher);

  // Group copies currently borrowed by students for lookup
  const loanedCopies = allCopies.filter(c => c.status === 'loaned');

  // Filter books loaned list based on searched student or book title
  const filteredBorrows = loanedCopies.filter(c => {
    const book = references.find(r => r.isbn === c.isbn);
    const q = studentSearch.toLowerCase();
    const studentNameMatches = c.loanedToStudentName?.toLowerCase().includes(q);
    const bookTitleMatches = book?.title?.toLowerCase().includes(q);
    const classMatches = c.loanedToStudentClass?.toLowerCase().includes(q);
    return studentNameMatches || bookTitleMatches || classMatches;
  });

  return (
    <div className="space-y-6">
       {/* Teacher profile context banner */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">Portail Pédagogique</span>
          <h2 className="text-sm font-semibold text-slate-800">
            Enseignant actuellement connecté : <strong className="text-slate-900 bg-indigo-50 px-2 py-0.5 rounded-lg">{activeTeacher}</strong>
          </h2>
        </div>
      </div>

      {/* Tabs navigation */}
      <div className="flex bg-slate-150 p-1 rounded-xl text-xs max-w-lg">
        <button
          onClick={() => setActiveTab('request')}
          className={`flex-1 py-2 text-center font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'request' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <PlusCircle className="w-4 h-4 text-indigo-500" />
          Faire une demande (Demande Rentrée)
        </button>
        <button
          onClick={() => setActiveTab('my-requests')}
          className={`flex-1 py-2 text-center font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'my-requests' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Clock className="w-4 h-4 text-slate-500" />
          Suivre mes demandes ({myRequests.length})
        </button>
        <button
          onClick={() => setActiveTab('loans-lookup')}
          className={`flex-1 py-2 text-center font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'loans-lookup' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Eye className="w-4 h-4 text-emerald-500" />
          Suivre les prêts élèves
        </button>
      </div>

      {/* TAB 1: FORMULATE REQUEST */}
      {activeTab === 'request' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form */}
          <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-1.5">
                <PlusCircle className="w-5 h-5 text-indigo-500" />
                Soumettre un nouvel ouvrage pour commande
              </h3>
              <p className="text-slate-400 text-xs mt-0.5 leading-relaxed">
                Remplissez la fiche ci-dessous. Si vous disposez de l'ISBN, le système pré-remplira les visuels et l'éditeur automatiquement.
              </p>
            </div>

            {requestSuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100 text-xs flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Demande de renouvellement d'ouvrage enregistrée avec succès auprès de l'administration !
              </div>
            )}

            <form onSubmit={handleSubmitRequest} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Code ISBN / EAN (Requis)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={isbnInput}
                      onChange={(e) => setIsbnInput(e.target.value)}
                      placeholder="Ex: 9782017150428"
                      className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleIsbnLookup}
                      disabled={isbnLoading || !isbnInput.trim()}
                      className="px-3 bg-slate-800 text-white font-semibold text-xs rounded-lg hover:bg-slate-900 transition-all cursor-pointer disabled:bg-slate-200"
                    >
                      {isbnLoading ? 'Recup...' : 'Vérifier'}
                    </button>
                  </div>
                  {isbnError && <span className="text-[10px] text-amber-600 mt-1 block font-medium">{isbnError}</span>}
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Titre de l'ouvrage</label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Saisissez le titre du manuel ou TD"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-205 rounded-lg text-slate-850 font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Éditeur</label>
                  <input
                    type="text"
                    value={formPublisher}
                    onChange={(e) => setFormPublisher(e.target.value)}
                    placeholder="Ex: Hatier"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-205 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Classe / Niveau</label>
                    <select
                      value={formGrade}
                      onChange={(e) => setFormGrade(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-205 rounded-lg"
                    >
                      <option value="6ème">6ème</option>
                      <option value="5ème">5ème</option>
                      <option value="4ème">4ème</option>
                      <option value="3ème">3ème</option>
                      <option value="Lycée">Lycée</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Type d'ouvrage</label>
                    <select
                      value={formType}
                      onChange={(e) => setFormType(e.target.value as BookType)}
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-205 rounded-lg"
                    >
                      <option value="manuel">Manuel (Sera prêté-rendu)</option>
                      <option value="consumable">Workbook TD (Consommable)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Nombre d'élèves estimés</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formQty}
                    onChange={(e) => setFormQty(parseInt(e.target.value, 10) || 30)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-205 rounded-lg font-mono font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Image Couverture (URL)</label>
                  <input
                    type="text"
                    value={formCover}
                    onChange={(e) => setFormCover(e.target.value)}
                    placeholder="Sera générée sinon"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-205 rounded-lg font-mono text-slate-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Commentaires et justifications</label>
                <textarea
                  rows={3}
                  value={formComment}
                  onChange={(e) => setFormComment(e.target.value)}
                  placeholder="Expliquez à l'administration le besoin de cet ouvrage de cours..."
                  className="w-full p-2.5 text-xs bg-slate-50 border border-slate-202 rounded-lg"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={!formTitle || !isbnInput}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:bg-slate-200 text-white rounded-xl font-bold flex items-center gap-1.5 transition-all text-xs select-none shadow-xs cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Soumettre au Chef d'Établissement
                </button>
              </div>
            </form>
          </div>

          {/* Book cover fast-preview */}
          <div className="bg-gradient-to-br from-indigo-50 to-indigo-100/30 p-5 rounded-2xl border border-indigo-100 flex flex-col justify-center items-center text-center">
            {formCover ? (
              <img
                src={formCover}
                alt="Aperçu couverture"
                className="w-24 h-32 object-cover rounded-md shadow-md border border-white mb-3"
              />
            ) : (
              <div className="w-24 h-32 bg-indigo-100 border-2 border-dashed border-indigo-200 rounded-md mb-3 flex items-center justify-center text-indigo-400">
                <BookOpen className="w-8 h-8" />
              </div>
            )}
            <h4 className="text-xs font-bold text-slate-850 truncate max-w-[200px]">
              {formTitle || "Aperçu de l'Ouvrage"}
            </h4>
            <span className="text-[9px] text-indigo-700 font-mono font-bold uppercase mt-1">
              {isbnInput ? `ISBN : ${isbnInput}` : "Aucun ISBN renseigné"}
            </span>
          </div>
        </div>
      )}

      {/* TAB 2: MY SUBMITTED REQUESTS STATUS */}
      {activeTab === 'my-requests' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-800">Suivi et historique de mes demandes</h3>
            <p className="text-slate-400 text-xs mt-0.5">Retrouvez les acceptations ou refus de manuels scolaires par l'administrateur.</p>
          </div>

          <div className="space-y-3">
            {myRequests.length === 0 ? (
              <div className="p-8 text-center border-2 border-dashed border-slate-100 text-slate-400">
                Vous n'avez pas formuler d'avis de besoins pour l'année prochaine.
              </div>
            ) : (
              myRequests.map(req => (
                <div key={req.id} className="p-4 border border-slate-105 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex gap-3">
                    <img
                      src={req.coverUrl}
                      alt={req.title}
                      referrerPolicy="no-referrer"
                      className="w-10 h-14 object-cover rounded border border-slate-100"
                    />

                    <div>
                      <span className="text-[9px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono uppercase">
                        {req.grade}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 mt-1 leading-relaxed">{req.title}</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">Date : {new Date(req.createdAt).toLocaleDateString('fr-FR')} | Effectif attendu : <strong>{req.estimatedStudents}</strong></p>
                      {req.comment && <p className="text-[11px] text-slate-500 font-sans italic mt-1 bg-slate-50 p-1.5 rounded">"{req.comment}"</p>}
                    </div>
                  </div>

                  {/* Status Indicator */}
                  <div className="flex-shrink-0">
                    {req.status === 'approved' ? (
                      <span className="px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full font-bold text-[10px] flex items-center gap-1 border border-emerald-100 uppercase font-sans">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Validé & Commandé
                      </span>
                    ) : req.status === 'rejected' ? (
                      <span className="px-3 py-1 bg-rose-50 text-rose-800 rounded-full font-bold text-[10px] flex items-center gap-1 border border-rose-100 uppercase font-sans">
                        <XCircle className="w-4 h-4 text-rose-500" />
                        Refusé
                      </span>
                    ) : (
                      <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full font-bold text-[10px] flex items-center gap-1 border border-slate-150 uppercase font-sans">
                        <Clock className="w-4 h-4 text-slate-500 animate-pulse" />
                        En cours d'étude
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ACTIVE LOANS OF STUDENTS */}
      {activeTab === 'loans-lookup' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-800">
                Aperçu des emprunts de livres de l'établissement
              </h3>
              <p className="text-slate-400 text-xs mt-0.5">
                Consultez qui possède quel manuel actuellement pour organiser les contrôles des casiers.
              </p>
            </div>

            <div className="relative max-w-xs text-xs">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Chercher élève, classe ou livre..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-205 rounded-xl text-slate-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="border border-slate-100 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                <tr>
                  <th className="p-3">Élève emprunteur</th>
                  <th className="p-3">Classe</th>
                  <th className="p-3">Ouvrage détenu</th>
                  <th className="p-3">Code Étiquette</th>
                  <th className="p-3">Date de prêt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                {filteredBorrows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-400">
                      Aucun prêt d'élève en cours ne correspond.
                    </td>
                  </tr>
                ) : (
                  filteredBorrows.map(borrow => {
                    const book = references.find(r => r.isbn === borrow.isbn);
                    return (
                      <tr key={borrow.barcode} className="hover:bg-slate-50">
                        <td className="p-3 font-semibold text-slate-900">{borrow.loanedToStudentName}</td>
                        <td className="p-3 text-indigo-600 font-medium">{borrow.loanedToStudentClass}</td>
                        <td className="p-3 truncate max-w-xs">{book ? book.title : 'Livre inconnu'}</td>
                        <td className="p-3 font-mono text-slate-500 font-semibold">{borrow.barcode}</td>
                        <td className="p-3 text-slate-400 font-mono">
                          {borrow.loanedAt ? new Date(borrow.loanedAt).toLocaleDateString('fr-FR') : '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
