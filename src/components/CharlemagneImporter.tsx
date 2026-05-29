/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Upload, HelpCircle, Columns, Table, ArrowRight, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { Student } from '../types.js';

interface CharlemagneImporterProps {
  onImportComplete: () => void;
}

export default function CharlemagneImporter({ onImportComplete }: CharlemagneImporterProps) {
  const [csvText, setCsvText] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Paste/Upload, 2: Map, 3: Preview & Confirm
  const [delimiter, setDelimiter] = useState<';' | ',' | '\t'>(';');
  
  // Mapping state: value is the CSV header index
  const [mapping, setMapping] = useState({
    idCol: '',
    firstNameCol: '',
    lastNameCol: '',
    classCol: ''
  });

  const [parsedStudents, setParsedStudents] = useState<Student[]>([]);
  const [importResult, setImportResult] = useState<{
    addedCount: number;
    updatedCount: number;
    success: boolean;
  } | null>(null);

  const [loading, setLoading] = useState(false);

  // Parse first step CSV lines and auto-guess maps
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
      alert("Le fichier contient trop peu d'informations.");
      return;
    }

    // Helper to parse CSV row correctly considering potential double-quotes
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

    // Auto guess maps
    const idIdx = csvHeaders.findIndex(h => 
      ['id', 'internalid', 'eleve_id', 'id_unique', 'reference', 'code', 'matricule', 'id_interne'].some(term => h.toLowerCase().includes(term))
    );
    const fnameIdx = csvHeaders.findIndex(h => 
      ['prenom', 'prénom', 'firstname', 'first_name', 'pnom'].some(term => h.toLowerCase().includes(term))
    );
    const lnameIdx = csvHeaders.findIndex(h => 
      ['nom', 'lastname', 'last_name', 'nom_eleve', 'nom_élève', 'patronyme'].some(term => h.toLowerCase().includes(term))
    );
    const classIdx = csvHeaders.findIndex(h => 
      ['classe', 'division', 'classe_libelle', 'classname', 'niveau', 'groupe'].some(term => h.toLowerCase().includes(term))
    );

    setMapping({
      idCol: idIdx >= 0 ? csvHeaders[idIdx] : '',
      firstNameCol: fnameIdx >= 0 ? csvHeaders[fnameIdx] : '',
      lastNameCol: lnameIdx >= 0 ? csvHeaders[lnameIdx] : '',
      classCol: classIdx >= 0 ? csvHeaders[classIdx] : ''
    });

    setStep(2);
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

  const generateResults = () => {
    const { idCol, firstNameCol, lastNameCol, classCol } = mapping;
    if (!idCol || !firstNameCol || !lastNameCol) {
      alert("Veuillez mapper au minimum l'Identifiant, le Prénom et le Nom.");
      return;
    }

    const idIdx = headers.indexOf(idCol);
    const fnameIdx = headers.indexOf(firstNameCol);
    const lnameIdx = headers.indexOf(lastNameCol);
    const classIdx = headers.indexOf(classCol);

    const list: Student[] = rows.map((row, index) => {
      // Handle fallback values nicely
      const id = row[idIdx] || `ELE-${1000 + index}`;
      const firstName = row[fnameIdx] || `Élève`;
      const lastName = row[lnameIdx] || `${index + 1}`;
      const className = classIdx >= 0 ? (row[classIdx] || 'Non assigné') : 'Non assigné';

      return { id, firstName, lastName, className };
    });

    setParsedStudents(list);
    setStep(3);
  };

  const handleImportSubmit = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/students/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: parsedStudents })
      });

      if (res.ok) {
        const data = await res.json();
        setImportResult({
          addedCount: data.addedCount,
          updatedCount: data.updatedCount,
          success: true
        });
        onImportComplete();
      } else {
        alert("Une erreur est survenue lors de l'import des élèves.");
      }
    } catch (e) {
      console.error(e);
      alert("Erreur réseau");
    } finally {
      setLoading(false);
    }
  };

  const resetImporter = () => {
    setCsvText('');
    setHeaders([]);
    setRows([]);
    setStep(1);
    setParsedStudents([]);
    setImportResult(null);
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs no-print">
      
      {/* Title */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-5">
        <div>
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Upload className="w-5 h-5 text-emerald-500" />
            Import d'Élèves Charlemagne
          </h2>
          <p className="text-slate-500 text-xs mt-0.5">
            Module de chargement et de synchronisation des élèves avec mapping dynamique des colonnes de votre fichier d'export.
          </p>
        </div>

        {step > 1 && (
          <button
            onClick={resetImporter}
            className="text-xs font-semibold px-3.5 py-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-lg transition-all"
          >
            Réinitialiser l'import
          </button>
        )}
      </div>

      {/* Progress Line */}
      <div className="flex items-center gap-4 text-xs font-medium text-slate-400 mb-6 px-1">
        <div className={`flex items-center gap-1 ${step === 1 ? 'text-slate-800 font-bold' : ''}`}>
          <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[10px] ${step === 1 ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-600'}`}>1</span>
          Téléversement
        </div>
        <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
        <div className={`flex items-center gap-1 ${step === 2 ? 'text-slate-800 font-bold' : ''}`}>
          <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[10px] ${step === 2 ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-600'}`}>2</span>
          Correspondance (Mapping)
        </div>
        <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
        <div className={`flex items-center gap-1 ${step === 3 ? 'text-slate-800 font-bold' : ''}`}>
          <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[10px] ${step === 3 ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-600'}`}>3</span>
          Validation & Sauvegarde
        </div>
      </div>

      {/* STEP 1: IMPORT RAW */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="border-2 border-dashed border-slate-200 hover:border-slate-400 bg-slate-50/50 p-8 rounded-2xl flex flex-col items-center justify-center text-center transition-all relative">
            <Upload className="w-10 h-10 text-slate-400 mb-3" />
            <span className="text-sm font-semibold text-slate-800">Sélectionner le fichier CSV / TXT de Charlemagne</span>
            <span className="text-xs text-slate-400 mt-1">Glissez-déposez le fichier ici ou</span>
            <label className="mt-3.5 cursor-pointer px-4.5 py-2 inline-block text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-xl shadow-xs transition-all">
              Parcourir l'ordinateur
              <input 
                type="file" 
                accept=".csv,.txt" 
                onChange={handleFileUpload} 
                className="hidden" 
              />
            </label>
          </div>

          <div className="space-y-1.5 pt-2">
            <span className="text-xs font-semibold text-slate-700 flex items-center gap-1">
              <Table className="w-4 h-4 text-slate-500" />
              Ou coller directement le contenu brut du fichier CSV sous format texte :
            </span>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Exemple :&#10;ID_Unique_Eleve;Nom_Eleve;Prenom_Eleve;Classe_Libelle&#10;CHR-1025;Dubois;Chloé;6ème A"
              className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800"
            />
          </div>

          <div className="flex justify-end pt-2 text-xs">
            <button
              onClick={() => handleLoadCSV(csvText)}
              disabled={!csvText.trim()}
              className="px-5 py-2.5 font-semibold text-white bg-slate-800 hover:bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 rounded-xl shadow-xs select-none cursor-pointer transition-all"
            >
              Étape suivante : Configurer l'importation
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: COLUMN MAPPING */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
            <Columns className="w-5 h-5 text-amber-500 flex-shrink-0" />
            <div>
              <p className="font-semibold">Fichier chargé : {rows.length} lignes d'élèves d'école identifiées.</p>
              <p className="mt-0.5 opacity-90">Associez les colonnes de votre fichier Charlemagne aux champs requis pour le système de gestion d'inventaire.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
            <div className="space-y-3.5">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Attribut de l'application</h4>
              
              <div className="space-y-4">
                {/* 1. ID_UNIQUE */}
                <div className="grid grid-cols-2 items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">ID Unique (ex: Matricule) *</span>
                  <select
                    value={mapping.idCol}
                    onChange={(e) => setMapping({ ...mapping, idCol: e.target.value })}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-800"
                  >
                    <option value="">-- Choisir --</option>
                    {headers.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>

                {/* 2. NOM */}
                <div className="grid grid-cols-2 items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Nom de l'élève *</span>
                  <select
                    value={mapping.lastNameCol}
                    onChange={(e) => setMapping({ ...mapping, lastNameCol: e.target.value })}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-800"
                  >
                    <option value="">-- Choisir --</option>
                    {headers.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>

                {/* 3. PRENOM */}
                <div className="grid grid-cols-2 items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Prénom de l'élève *</span>
                  <select
                    value={mapping.firstNameCol}
                    onChange={(e) => setMapping({ ...mapping, firstNameCol: e.target.value })}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-800"
                  >
                    <option value="">-- Choisir --</option>
                    {headers.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>

                {/* 4. CLASSE */}
                <div className="grid grid-cols-2 items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Classe / Division</span>
                  <select
                    value={mapping.classCol}
                    onChange={(e) => setMapping({ ...mapping, classCol: e.target.value })}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-800"
                  >
                    <option value="">-- Choisir (Optionnel) --</option>
                    {headers.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Aperçu premières lignes brutes</h4>
              <div className="bg-white border border-slate-150 rounded-lg p-3 max-h-56 overflow-y-auto">
                <span className="text-[10px] font-bold text-slate-400 uppercase">En-têtes détectés :</span>
                <p className="text-[10px] font-mono text-indigo-700 mb-2 truncate bg-indigo-50/50 p-1 rounded">
                  {headers.join(' | ')}
                </p>

                <span className="text-[10px] font-bold text-slate-400 uppercase">Données initiales :</span>
                <div className="space-y-1 font-mono text-[10px] text-slate-600 mt-1">
                  {rows.slice(0, 4).map((row, i) => (
                    <p key={i} className="truncate select-none">{row.join(' | ')}</p>
                  ))}
                  {rows.length > 4 && <p className="text-[9px] text-slate-400 italic">... et {rows.length - 4} autres lignes d'élèves.</p>}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 text-xs pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2.5 font-medium text-slate-500 hover:bg-slate-50 rounded-xl"
            >
              Retour au chargement
            </button>
            <button
              onClick={generateResults}
              disabled={!mapping.idCol || !mapping.firstNameCol || !mapping.lastNameCol}
              className="px-5 py-2.5 font-semibold text-white bg-slate-800 hover:bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 rounded-xl shadow-xs cursor-pointer select-none transition-all"
            >
              Prévisualiser la liste filtrée
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: PREVIEW & SAVE */}
      {step === 3 && (
        <div className="space-y-4">
          {!importResult ? (
            <>
              <div className="p-3.5 bg-emerald-50 border border-emerald-100 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <p className="font-semibold">{parsedStudents.length} élèves prêts à être importés définitivement (fusion/création).</p>
              </div>

              <div className="border border-slate-100 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                    <tr>
                      <th className="p-3">ID Élève</th>
                      <th className="p-3">Nom</th>
                      <th className="p-3">Prénom</th>
                      <th className="p-3">Classe assignée</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                    {parsedStudents.slice(0, 10).map((student, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="p-3 font-mono text-slate-500">{student.id}</td>
                        <td className="p-3 font-semibold text-slate-900">{student.lastName}</td>
                        <td className="p-3">{student.firstName}</td>
                        <td className="p-3 font-medium text-indigo-600">{student.className}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {parsedStudents.length > 10 && (
                <p className="text-[11px] text-slate-400 italic text-center">
                  Visuels de prévisualisation limités aux 10 premières fiches sur un total de {parsedStudents.length} élèves d'établissement.
                </p>
              )}

              <div className="flex justify-between items-center text-xs pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 font-medium text-slate-500 hover:bg-slate-50 rounded-xl"
                >
                  Modifier la correspondance
                </button>

                <button
                  onClick={handleImportSubmit}
                  disabled={loading}
                  className="px-5 py-2.5 font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-xl flex items-center gap-2 shadow-xs transition-all cursor-pointer"
                >
                  {loading && <RefreshCw className="w-4 h-4 animate-spin" />}
                  {loading ? 'Intégration en cours...' : "Lancer l'importation de mass-data"}
                </button>
              </div>
            </>
          ) : (
            <div className="p-6 text-center max-w-sm mx-auto space-y-4">
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800">Données importées avec succès !</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  L'intégration de la base Charlemagne a été finalisée. 
                  <br />
                  <strong className="text-slate-700">{importResult.addedCount}</strong> nouvelles fiches d'élèves créées, et{' '}
                  <strong className="text-slate-700">{importResult.updatedCount}</strong> fiches existantes mises à jour.
                </p>
              </div>
              <button
                onClick={resetImporter}
                className="w-full py-2.5 text-xs text-slate-700 font-semibold bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
              >
                Importer un nouveau fichier
              </button>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
