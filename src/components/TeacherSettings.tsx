/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Users, Key, Upload, UserPlus, Trash2, CheckCircle2, 
  AlertTriangle, Eye, EyeOff, Save, KeyRound, RefreshCw, Clipboard
} from 'lucide-react';
import { Teacher } from '../types.js';

export default function TeacherSettings() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [delimiter, setDelimiter] = useState<';' | ',' | '\t'>(';');
  const [importStep, setImportStep] = useState<'inactive' | 'paste' | 'map' | 'preview'>('inactive');
  
  // Column Mapping
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState({
    idCol: '',
    nameCol: '',
    passwordCol: ''
  });
  const [parsedTeachers, setParsedTeachers] = useState<Teacher[]>([]);

  // Manual Add Form
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Admin section
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasswordConfirm, setAdminPasswordConfirm] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminSuccess, setAdminSuccess] = useState(false);

  // Visibility toggling for passwords
  const [visiblePasswords, setVisiblePasswords] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    fetchTeachers();
  }, []);

  const fetchTeachers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/teachers/list');
      if (res.ok) {
        const data = await res.json();
        setTeachers(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const togglePasswordVisibility = (id: string) => {
    setVisiblePasswords(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const id = newId.trim();
    const name = newName.trim();
    const password = newPassword.trim();

    if (!id || !name || !password) {
      setFormError("Tous les champs sont obligatoires.");
      return;
    }

    try {
      const res = await fetch('/api/teachers/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name, password })
      });

      const data = await res.json();
      if (res.ok) {
        setNewId('');
        setNewName('');
        setNewPassword('');
        fetchTeachers();
      } else {
        setFormError(data.error || "Une erreur est survenue.");
      }
    } catch (e) {
      setFormError("Échec de connexion au serveur.");
    }
  };

  const handleDeleteTeacher = async (id: string) => {
    if (!confirm(`Voulez-vous vraiment supprimer le compte de cet enseignant ?`)) return;

    try {
      const res = await fetch(`/api/teachers/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchTeachers();
      } else {
        alert("Impossible de supprimer cet enseignant.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);
    setAdminSuccess(false);

    if (!adminPassword || !adminPassword.trim()) {
      setAdminError("Le mot de passe ne peut pas être vide.");
      return;
    }

    if (adminPassword !== adminPasswordConfirm) {
      setAdminError("Les mots de passe ne correspondent pas.");
      return;
    }

    try {
      const res = await fetch('/api/admin/password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword })
      });

      if (res.ok) {
        setAdminSuccess(true);
        setAdminPassword('');
        setAdminPasswordConfirm('');
      } else {
        const data = await res.json();
        setAdminError(data.error || "Erreur lors de la modification de mot de passe.");
      }
    } catch (e) {
      setAdminError("Échec de connexion au serveur.");
    }
  };

  // CSV Parsing
  const handleLoadCSV = (text: string) => {
    if (!text.trim()) return;

    // Detect separator
    let sep: ';' | ',' | '\t' = ';';
    const firstLine = text.split('\n')[0];
    if (firstLine.includes('\t')) sep = '\t';
    else if (firstLine.includes(';')) sep = ';';
    else if (firstLine.includes(',')) sep = ',';
    setDelimiter(sep);

    const allLines = text.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);

    if (allLines.length < 2) {
      alert("Le document doit contenir des en-têtes et au moins une ligne de données.");
      return;
    }

    // Parse CSV row considering quotes
    const parseRow = (line: string, separator: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes;
        } else if (char === separator && !inQuotes) {
          result.push(current.trim().replace(/^['"]|['"]$/g, ''));
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim().replace(/^['"]|['"]$/g, ''));
      return result;
    };

    const csvHeaders = parseRow(allLines[0], sep);
    const csvRows = allLines.slice(1).map(line => parseRow(line, sep));

    setHeaders(csvHeaders);
    setRows(csvRows);
    setCsvText(text);

    // Auto-guess columns
    const idIdx = csvHeaders.findIndex(h => 
      ['identifiant', 'username', 'user', 'id', 'login', 'code'].some(term => h.toLowerCase().includes(term))
    );
    const nameIdx = csvHeaders.findIndex(h => 
      ['nom', 'name', 'fullname', 'enseignant', 'prof', 'professeur'].some(term => h.toLowerCase().includes(term))
    );
    const passIdx = csvHeaders.findIndex(h => 
      ['mot de passe', 'password', 'pass', 'mdp', 'motdepasse', 'clé', 'cle'].some(term => h.toLowerCase().includes(term))
    );

    setMapping({
      idCol: idIdx >= 0 ? csvHeaders[idIdx] : '',
      nameCol: nameIdx >= 0 ? csvHeaders[nameIdx] : '',
      passwordCol: passIdx >= 0 ? csvHeaders[passIdx] : ''
    });

    setImportStep('map');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      handleLoadCSV(text);
    };
    reader.readAsText(file);
  };

  const executeMapping = () => {
    const { idCol, nameCol, passwordCol } = mapping;
    if (!idCol || !passwordCol) {
      alert("Veuillez au moins associer les colonnes de l'Identifiant et du Mot de passe.");
      return;
    }

    const idIdx = headers.indexOf(idCol);
    const nameIdx = headers.indexOf(nameCol);
    const passIdx = headers.indexOf(passwordCol);

    const list: Teacher[] = rows.map((row, index) => {
      const id = row[idIdx] || `T-${100 + index}`;
      const name = nameIdx >= 0 ? (row[nameIdx] || id) : id;
      const password = row[passIdx] || '123456';
      return { id, name, password };
    });

    setParsedTeachers(list);
    setImportStep('preview');
  };

  const handleImportSubmit = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/teachers/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teachers: parsedTeachers })
      });

      if (res.ok) {
        setImportStep('inactive');
        setCsvText('');
        fetchTeachers();
      } else {
        alert("Erreur lors de l'import des enseignants.");
      }
    } catch (e) {
      alert("Échec de connexion réseau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Upper Grid: Single Manual Add + Admin Password settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Box 1: Admin Password Change */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
            <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Sécurité Administrateur</h3>
              <p className="text-slate-400 text-[10px]">Modifiez le mot de passe général de l'administrateur scolaire.</p>
            </div>
          </div>

          <form onSubmit={handleUpdateAdminPassword} className="space-y-4">
            {adminError && (
              <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                {adminError}
              </div>
            )}
            
            {adminSuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-700 text-xs rounded-xl flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Le mot de passe Administrateur a été modifié avec succès !
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nouveau Mot de passe</label>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Saisissez un mot de passe fort"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-600 text-slate-800 transition-all font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Confirmer le Mot de passe</label>
                <input
                  type="password"
                  value={adminPasswordConfirm}
                  onChange={(e) => setAdminPasswordConfirm(e.target.value)}
                  placeholder="Confirmez-le à nouveau"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-600 text-slate-800 transition-all font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="flex items-center gap-2 px-4 py-2 bg-indigo-650 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer select-none"
              >
                <Save className="w-4 h-4" />
                Enregistrer
              </button>
            </div>
          </form>
        </div>

        {/* Box 2: Manual Teacher Account Addition */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
            <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Créer un compte Enseignant</h3>
              <p className="text-slate-400 text-[10px]">Ajoutez un compte de professeur manuellement à la base de données.</p>
            </div>
          </div>

          <form onSubmit={handleManualAdd} className="space-y-4">
            {formError && (
              <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Identifiant (login)</label>
                <input
                  type="text"
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  placeholder="ex: p.martineau"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-600 text-slate-800 transition-all font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nom Complet</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="ex: M. Martineau"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-600 text-slate-800 transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Mot de passe</label>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mot de passe"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/15 focus:border-indigo-600 text-slate-800 transition-all font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="flex items-center gap-2 px-4 py-2 bg-indigo-650 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer select-none"
              >
                <UserPlus className="w-4 h-4" />
                Créer l'Enseignant
              </button>
            </div>
          </form>
        </div>

      </div>

      {/* Box 3: Teachers list & CSV Importer wizard */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        
        {/* Header of section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 mb-4 gap-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Base des Enseignants ({teachers.length})</h3>
              <p className="text-slate-400 text-[10px]">Consultez, modifiez ou chargez en masse les enseignants de votre établissement.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {importStep === 'inactive' ? (
              <button
                onClick={() => setImportStep('paste')}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-lg shadow-xs transition-all cursor-pointer select-none"
              >
                <Upload className="w-4 h-4 text-slate-400" />
                Importer CSV Enseignants
              </button>
            ) : (
              <button
                onClick={() => {
                  setImportStep('inactive');
                  setCsvText('');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-lg transition-all"
              >
                Annuler l'Import
              </button>
            )}
            
            <button
              onClick={fetchTeachers}
              disabled={loading}
              className="p-2 border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800 rounded-lg transition-all shadow-xs"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Dynamic CSV Importer Steps content */}
        {importStep !== 'inactive' && (
          <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100/60 mb-6 space-y-4 animate-fade-in text-xs text-slate-700">
            
            {/* Step indicators bar */}
            <div className="flex items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-indigo-100/40 pb-3">
              <span className={importStep === 'paste' ? 'text-indigo-700 font-extrabold border-b-2 border-indigo-600 pb-1' : ''}>1. Fichier / Copier-Coller</span>
              <span className="text-slate-300">&rarr;</span>
              <span className={importStep === 'map' ? 'text-indigo-700 font-extrabold border-b-2 border-indigo-600 pb-1' : ''}>2. Association de colonnes</span>
              <span className="text-slate-300">&rarr;</span>
              <span className={importStep === 'preview' ? 'text-indigo-700 font-extrabold border-b-2 border-indigo-600 pb-1' : ''}>3. Aperçu &amp; Validation</span>
            </div>

            {/* STEP 1: Paste CSV */}
            {importStep === 'paste' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="font-bold text-slate-800">Option A : Charger un fichier CSV (.csv)</p>
                    <p className="text-slate-400 text-[10px] leading-relaxed">
                      Sélectionnez un fichier texte CSV encodé en UTF-8 comportant une colonne pour l'identifiant unique (login) et une colonne pour le mot de passe.
                    </p>
                    <div className="pt-2">
                      <input
                        type="file"
                        accept=".csv,.txt"
                        onChange={handleFileUpload}
                        className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-indigo-600 file:text-white file:cursor-pointer hover:file:bg-indigo-700 transition-all font-sans"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="font-bold text-slate-800">Option B : Copier-Coller du texte brut</p>
                    <p className="text-slate-400 text-[10px] leading-relaxed">
                      Collez directement les lignes du classeur excel contenant les profs (avec en-tête en 1ère ligne). Un séparateur ; ou , sera détecté.
                    </p>
                    <textarea
                      rows={4}
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                      placeholder="Identifiant;Nom;Mot de passe&#10;p.dupont;M. Dupont;AzeRt123&#10;clara.m;Clara Maaloy;secRet2026"
                      className="w-full mt-2 p-2.5 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-550 focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-indigo-100/40">
                  <button
                    onClick={() => handleLoadCSV(csvText)}
                    disabled={!csvText.trim()}
                    className="flex items-center gap-1.5 px-4 py-2 bg-indigo-650 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer select-none"
                  >
                    Suivant
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Map Columns */}
            {importStep === 'map' && (
              <div className="space-y-4">
                <div className="p-3 bg-indigo-100/20 text-indigo-800 rounded-lg max-w-2xl leading-relaxed">
                  <p className="font-bold">Détection du document effectuée ! Separateur détecté : <span className="font-mono bg-yellow-150 px-1 py-0.5 rounded text-indigo-700">{delimiter === '\t' ? 'TAB' : delimiter}</span></p>
                  <p className="text-[10px] text-slate-500">Veuillez associer vos colonnes physiques aux champs attendus par l'application.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">1. Identifiant unique (login)</label>
                    <select
                      value={mapping.idCol}
                      onChange={(e) => setMapping(prev => ({ ...prev, idCol: e.target.value }))}
                      className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none"
                    >
                      <option value="">-- Choisir la colonne --</option>
                      {headers.map((h, i) => <option key={i} value={h}>{h}</option>)}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">2. Nom enseignant (affichage)</label>
                    <select
                      value={mapping.nameCol}
                      onChange={(e) => setMapping(prev => ({ ...prev, nameCol: e.target.value }))}
                      className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none"
                    >
                      <option value="">-- Choisir la colonne (ou identique ID) --</option>
                      {headers.map((h, i) => <option key={i} value={h}>{h}</option>)}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">3. Mot de passe</label>
                    <select
                      value={mapping.passwordCol}
                      onChange={(e) => setMapping(prev => ({ ...prev, passwordCol: e.target.value }))}
                      className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none"
                    >
                      <option value="">-- Choisir la colonne --</option>
                      {headers.map((h, i) => <option key={i} value={h}>{h}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t border-indigo-100/40">
                  <button
                    onClick={() => setImportStep('paste')}
                    className="px-3.5 py-2 text-slate-500 hover:text-slate-800 text-xs font-semibold rounded-lg"
                  >
                    Retour
                  </button>
                  <button
                    onClick={executeMapping}
                    className="flex items-center gap-1.5 px-4 py-2 bg-indigo-650 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-all"
                  >
                    Suivant (Créer l'aperçu)
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Preview list before saving */}
            {importStep === 'preview' && (
              <div className="space-y-4">
                <div className="p-3 bg-emerald-50 text-emerald-850 rounded-lg max-w-2xl font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  Prêt à insérer {parsedTeachers.length} enseignants. Veuillez valider les données de validation ci-dessous.
                </div>

                <div className="border border-indigo-100 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
                  <table className="w-full text-left bg-white text-xs text-slate-700">
                    <thead className="bg-indigo-50/50 sticky top-0 font-bold border-b border-indigo-100">
                      <tr>
                        <th className="p-2">Identifiant (login)</th>
                        <th className="p-2">Nom Enseignant</th>
                        <th className="p-2 font-mono">Mot de passe de départ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedTeachers.map((t, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-2 font-mono text-indigo-750 font-bold">{t.id}</td>
                          <td className="p-2 font-semibold text-slate-800">{t.name}</td>
                          <td className="p-2 font-mono text-slate-550">{t.password}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t border-indigo-100/40">
                  <button
                    onClick={() => setImportStep('map')}
                    className="px-3.5 py-2 text-slate-500 hover:text-slate-850 text-xs font-semibold rounded-lg"
                  >
                    Retour
                  </button>
                  <button
                    onClick={handleImportSubmit}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white rounded-lg text-xs font-black shadow-sm"
                  >
                    {loading ? "Calcul de fusion..." : "Valider et Sauvegarder"}
                  </button>
                </div>
              </div>
            )}

          </div>
        )}

        {/* The main accounts Table list */}
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
          <table className="w-full text-left text-xs bg-white text-slate-700">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="p-3 text-[10px] uppercase tracking-wider">Identifiant (Login unique)</th>
                <th className="p-3 text-[10px] uppercase tracking-wider">Nom complet (Enseignant)</th>
                <th className="p-3 text-[10px] uppercase tracking-wider">Mot de passe d'accès</th>
                <th className="p-3 text-right text-[10px] uppercase tracking-wider no-print">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150">
              {teachers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-400 italic">
                    Aucun compte enseignant actif dans la base de données de l'établissement.<br/>
                    Utilisez le bouton "Importer CSV Enseignants" ci-dessus pour importer les comptes professeurs.
                  </td>
                </tr>
              ) : (
                teachers.map(t => (
                  <tr key={t.id} className="hover:bg-slate-50/40 transition-colors">
                    <td className="p-3 font-mono text-indigo-805 font-bold">{t.id}</td>
                    <td className="p-3 font-semibold text-slate-800">{t.name}</td>
                    <td className="p-3 font-mono">
                      <div className="flex items-center gap-2">
                        <span>{visiblePasswords[t.id] ? t.password : '••••••••'}</span>
                        <button
                          onClick={() => togglePasswordVisibility(t.id)}
                          className="p-1 hover:bg-slate-100 text-slate-400 hover:text-slate-650 rounded"
                          title="Afficher / Masquer"
                        >
                          {visiblePasswords[t.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                    <td className="p-3 text-right no-print">
                      <button
                        onClick={() => handleDeleteTeacher(t.id)}
                        className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-all"
                        title="Supprimer le compte"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>

    </div>
  );
}
