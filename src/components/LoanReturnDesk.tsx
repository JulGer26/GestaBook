/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Student, PhysicalCopy, LoanHistory } from '../types.js';
import { 
  Scan, ArrowRightLeft, UserCheck, BookOpen, Clock, CheckCircle2, 
  AlertCircle, ChevronRight, X, Sparkles, RefreshCw, Smartphone
} from 'lucide-react';
import BarcodeScannerModal from './BarcodeScannerModal.tsx';

interface LoanReturnDeskProps {
  students: Student[];
  onRefreshAll: () => void;
}

export default function LoanReturnDesk({ students, onRefreshAll }: LoanReturnDeskProps) {
  const [activeMode, setActiveMode] = useState<'loan' | 'return'>('loan');
  
  // Selection status
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  
  // Modals status
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerPurpose, setScannerPurpose] = useState<'student-card' | 'book-copy-loan' | 'book-copy-return'>('student-card');

  // Logs stream
  const [loanLogs, setLoanLogs] = useState<LoanHistory[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Success / Error alerts feedback
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    bookTitle?: string;
    studentName?: string;
  } | null>(null);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setLogsLoading(true);
    try {
      const res = await fetch('/api/loans/history');
      if (res.ok) {
        const data = await res.json();
        const chronologic = data.reverse(); // Latest first
        setLoanLogs(chronologic);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLogsLoading(false);
    }
  };

  const triggerFeedback = (type: 'success' | 'error', message: string, bookTitle?: string, studentName?: string) => {
    setFeedback({ type, message, bookTitle, studentName });
    // Keep it on screen for 5 seconds for visual convenience
    setTimeout(() => {
      setFeedback(prev => prev?.message === message ? null : prev);
    }, 6000);
  };

  // Process loan scan logic
  const handleProcessLoan = async (barcode: string) => {
    if (!selectedStudent) {
      triggerFeedback('error', "Veuillez sélectionner un élève avant de scanner l'ouvrage.");
      return;
    }

    try {
      const res = await fetch('/api/loan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: selectedStudent.id,
          barcode: barcode
        })
      });

      const data = await res.json();
      if (res.ok) {
        triggerFeedback('success', `Livre "${data.copy.barcode}" prêté avec succès !`, data.historyRecord.bookTitle, selectedStudent.firstName + ' ' + selectedStudent.lastName);
        fetchLogs();
        onRefreshAll();
      } else {
        triggerFeedback('error', data.error || "Une erreur est survenue lors du prêt.");
      }
    } catch (e) {
      triggerFeedback('error', "Échec de connexion au serveur.");
    }
  };

  // Process return scan logic
  const handleProcessReturn = async (barcode: string) => {
    try {
      const res = await fetch('/api/return', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ barcode: barcode })
      });

      const data = await res.json();
      if (res.ok) {
        triggerFeedback('success', `Retour validé pour l'exemplaire ${data.barcode} !`, "Remis en rayon disponible", data.studentName);
        fetchLogs();
        onRefreshAll();
      } else {
        triggerFeedback('error', data.error || "Erreur de validation du retour.");
      }
    } catch (e) {
      triggerFeedback('error', "Échec de connexion au serveur.");
    }
  };

  // General entry callback when scanner yields a barcode
  const handleBarcodeScanned = (code: string) => {
    if (scannerPurpose === 'student-card') {
      // Find student with matching ID
      const student = students.find(s => s.id.toLowerCase() === code.toLowerCase());
      if (student) {
        setSelectedStudent(student);
        setStudentSearchQuery('');
      } else {
        triggerFeedback('error', `Aucun élève trouvé avec la carte ID / code-barres "${code}".`);
      }
    } else if (scannerPurpose === 'book-copy-loan') {
      handleProcessLoan(code);
    } else if (scannerPurpose === 'book-copy-return') {
      handleProcessReturn(code);
    }
  };

  const handleOpenScanner = (purpose: 'student-card' | 'book-copy-loan' | 'book-copy-return') => {
    setScannerPurpose(purpose);
    setIsScannerOpen(true);
  };

  const filteredStudents = students.filter(s => {
    const query = studentSearchQuery.toLowerCase();
    return s.lastName.toLowerCase().includes(query) || 
           s.firstName.toLowerCase().includes(query) || 
           s.id.toLowerCase().includes(query) ||
           s.className.toLowerCase().includes(query);
  });

  return (
    <div className="space-y-6">
      
      {/* Upper Mode Toggle */}
      <div className="grid grid-cols-2 p-1 bg-slate-150 rounded-2xl max-w-md mx-auto text-xs no-print">
        <button
          onClick={() => {
            setActiveMode('loan');
            setFeedback(null);
          }}
          className={`py-3 text-center font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            activeMode === 'loan' ? 'bg-slate-800 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Enregistrer un PRÊT
        </button>
        <button
          onClick={() => {
            setActiveMode('return');
            setFeedback(null);
          }}
          className={`py-3 text-center font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            activeMode === 'return' ? 'bg-slate-800 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <ArrowRightLeft className="w-4 h-4" />
          Enregistrer un RETOUR
        </button>
      </div>

      {/* Main interactive panel */}
      <div className="max-w-xl mx-auto bg-white p-5 rounded-2xl border border-slate-105 shadow-md space-y-5 no-print">
        
        {/* Step Indicator and mode header */}
        <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
              <Smartphone className="w-5 h-5 text-indigo-500 animate-pulse" />
              Guichet Rapide Mobile-First
            </h3>
            <p className="text-slate-400 text-xs mt-0.5">
              Optimisé pour un enregistrement fluide sur smartphone.
            </p>
          </div>

          <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-bold uppercase">
            {activeMode === 'loan' ? 'Rentrée Scolaire' : 'Fin de cycle'}
          </span>
        </div>

        {/* FEEDBACK STATE */}
        {feedback && (
          <div className={`p-4 rounded-xl border flex items-start gap-3 transition-all ${
            feedback.type === 'success' 
              ? 'bg-emerald-50 border-emerald-100 text-emerald-800 animate-fade-in' 
              : 'bg-rose-50 border-rose-100 text-rose-800 animate-pulse'
          }`}>
            <span className="mt-0.5 flex-shrink-0">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-500" />
              )}
            </span>

            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold leading-relaxed">{feedback.message}</p>
              {feedback.bookTitle && (
                <p className="text-[11px] font-medium opacity-90 truncate mt-1">
                  Ouvrage : <strong>{feedback.bookTitle}</strong>
                </p>
              )}
              {feedback.studentName && (
                <p className="text-[11px] font-medium opacity-90 mt-0.5">
                  Élève : <strong>{feedback.studentName}</strong>
                </p>
              )}
            </div>

            <button 
              onClick={() => setFeedback(null)}
              className="text-slate-450 hover:text-slate-705 p-0.5 rounded-lg hover:bg-slate-50 transition-all self-start"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* LOAN MODE LOGIC */}
        {activeMode === 'loan' && (
          <div className="space-y-4">
            
            {/* Step 1: Select Student */}
            {!selectedStudent ? (
              <div className="space-y-3 p-3 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase block tracking-wider">Étape 1 : Sélectionner l'Élève</span>
                
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={studentSearchQuery}
                      onChange={(e) => setStudentSearchQuery(e.target.value)}
                      placeholder="Saisissez le Nom, Prénom ou Classe..."
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-250 rounded-lg text-slate-800 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenScanner('student-card')}
                    className="px-3.5 bg-slate-800 hover:bg-slate-900 font-semibold rounded-lg text-white text-xs flex items-center gap-1 shrink-0 transition-all cursor-pointer"
                  >
                    <Scan className="w-4 h-4" />
                    Scanner Carte
                  </button>
                </div>

                {studentSearchQuery.trim().length > 0 && (
                  <div className="border border-slate-100 rounded-lg bg-white max-h-40 overflow-y-auto divide-y divide-slate-100 shadow-sm text-xs text-slate-700">
                    {filteredStudents.length === 0 ? (
                      <p className="p-3 text-slate-500 italic text-center text-xs">Aucun élève ne correspond.</p>
                    ) : (
                      filteredStudents.slice(0, 5).map(student => (
                        <div 
                          key={student.id} 
                          onClick={() => {
                            setSelectedStudent(student);
                            setStudentSearchQuery('');
                          }}
                          className="p-2.5 hover:bg-indigo-50/40 cursor-pointer flex justify-between items-center transition-all"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">{student.lastName} {student.firstName}</span>
                            <span className="font-mono text-slate-400 text-[10px] ml-2">ID : {student.id}</span>
                          </div>
                          <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{student.className}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ) : (
              // Selected Student Coupling Coupon
              <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                    {selectedStudent.firstName[0]}{selectedStudent.lastName[0]}
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-800">
                      {selectedStudent.lastName} {selectedStudent.firstName}
                    </h4>
                    <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                      Classe : <strong className="text-indigo-600">{selectedStudent.className}</strong> | ID : {selectedStudent.id}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedStudent(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 hover:bg-white rounded-lg border border-slate-100 transition-all text-xs"
                >
                  Changer
                </button>
              </div>
            )}

            {/* Step 2: Book Scan (Available only when Student is coupled!) */}
            <div className={`p-4 bg-slate-50 rounded-xl border flex flex-col justify-center items-center text-center gap-3 ${
              selectedStudent ? 'border-dashed border-indigo-300 opacity-100' : 'border-slate-100 opacity-50 select-none pointer-events-none'
            }`}>
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wide">
                Étape 2 : Scanner le livre de cours
              </span>

              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-xs border border-slate-200">
                <BookOpen className="w-5 h-5 text-indigo-500" />
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-750">Prêt de livre à la volée</p>
                <p className="text-[10px] text-slate-400 max-w-sm leading-relaxed">
                  Scannez les codes-barres uniques collés sur les couvertures des manuels scolaires distribués à l'élève.
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleOpenScanner('book-copy-loan')}
                className="w-full px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer text-xs"
              >
                <Scan className="w-5 h-5" />
                Démarrer le Scanner Caméra
              </button>
            </div>

          </div>
        )}

        {/* RETURN MODE LOGIC */}
        {activeMode === 'return' && (
          <div className="p-6 bg-slate-50 border-2 border-dashed border-slate-250 rounded-2xl flex flex-col items-center justify-center text-center gap-4">
            <div className="w-14 h-14 bg-gradient-to-tr from-slate-800 to-indigo-900 rounded-full text-white flex items-center justify-center shadow-md">
              <Scan className="w-6 h-6 animate-pulse" />
            </div>

            <div className="space-y-1.5 max-w-sm">
              <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-widest">Retour Instantané</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Positionnez le code-barres unique de l'exemplaire restitué par l'élève devant l'objectif. Le système identifie le livre, l'élève associé, et libère instantanément l'emprunt d'un seul geste.
              </p>
            </div>

            <button
              onClick={() => handleOpenScanner('book-copy-return')}
              className="w-full py-3.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer text-xs select-none shadow-sm"
            >
              <Scan className="w-5 h-5 text-emerald-400" />
              Scanner l'étiquette unique
            </button>
          </div>
        )}

      </div>

      {/* REAL TIME LOAN ACTIVITY STREAM FEED */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs max-w-3xl mx-auto">
        <div className="flex justify-between items-center pb-3 border-b border-slate-105 mb-4">
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.2">
              <Clock className="w-4 h-4 text-indigo-500" />
              Historique récent des mouvements (Flux En Direct, Rentrées / Retours)
            </h3>
            <p className="text-[10px] text-slate-400">Liste des validations effectuées par l'administration aujourd'hui.</p>
          </div>

          <button
            onClick={fetchLogs}
            disabled={logsLoading}
            className="p-1 px-2 hover:bg-slate-50 rounded-lg border border-slate-200 text-[10px] text-slate-500 font-semibold flex items-center gap-1 transition-all"
          >
            <RefreshCw className="w-3 h-3 animate-spin" />
            Actualiser
          </button>
        </div>

        <div className="space-y-2.5 max-h-72 overflow-y-auto">
          {loanLogs.length === 0 ? (
            <p className="text-xs text-slate-450 italic text-center p-6">Aucun emprunt enregistré dans l'historique aujourd'hui.</p>
          ) : (
            loanLogs.slice(0, 15).map(log => (
              <div key={log.id} className="p-3 border border-slate-100 rounded-xl flex justify-between items-center text-xs hover:bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <div className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                    log.status === 'loaned' ? 'bg-amber-50 text-amber-800 border border-amber-100' : 'bg-emerald-50 text-emerald-800 border border-emerald-100'
                  }`}>
                    {log.status === 'loaned' ? 'Prêt' : 'Retour'}
                  </div>

                  <div>
                    <h5 className="font-bold text-slate-900">{log.studentName} ({log.className})</h5>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {log.bookTitle} | Code-barres : <strong className="font-mono text-slate-500">{log.barcode}</strong>
                    </p>
                  </div>
                </div>

                <div className="text-right text-[10px] text-slate-400 font-mono">
                  {log.returnDate ? (
                    <span>Retourné le {new Date(log.returnDate).toLocaleTimeString('fr-FR')}</span>
                  ) : (
                    <span>Prêté le {new Date(log.loanDate).toLocaleTimeString('fr-FR')}</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* SCANNING MODAL PORTAL */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleBarcodeScanned}
        title={
          scannerPurpose === 'student-card' ? "Scanner la carte identitaire de l'Élève" :
          scannerPurpose === 'book-copy-loan' ? `Emprunter un manuel pour ${selectedStudent?.firstName}` :
          "Scanner un livre de cours en retour instantané"
        }
        placeholder={
          scannerPurpose === 'student-card' ? "Entrez l'ID de carte (ex : CHR-1025)" :
          scannerPurpose === 'book-copy-loan' ? "Entrez le code-barres (ex : FRA6-0001)" :
          "Entrez le code-barres du livre"
        }
      />

    </div>
  );
}
