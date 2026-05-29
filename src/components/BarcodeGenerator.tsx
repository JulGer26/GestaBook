/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Reference, PhysicalCopy } from '../types.js';
import { Printer, Library, PlusCircle, LayoutGrid, CheckCircle2 } from 'lucide-react';

interface BarcodeItemProps {
  value: string;
  subValue?: string;
  bookTitle?: string;
  key?: any;
}

export function BarcodeItem({ value, subValue, bookTitle }: BarcodeItemProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (svgRef.current) {
      try {
        JsBarcode(svgRef.current, value, {
          format: "CODE128",
          width: 1.6,
          height: 48,
          displayValue: true,
          font: "JetBrains Mono",
          fontSize: 10,
          textPosition: "bottom",
          text: value,
          margin: 3
        });
      } catch (err) {
        console.error("Barcode generation failed", err);
      }
    }
  }, [value]);

  return (
    <div className="flex flex-col items-center justify-center p-3 border border-slate-200 bg-white shadow-xs rounded-xl text-center w-full max-w-[210px] break-inside-avoid">
      {bookTitle && (
        <span className="text-[10px] font-bold text-slate-700 truncate w-full px-1 mb-1">
          {bookTitle}
        </span>
      )}
      <svg ref={svgRef} className="w-full max-h-[70px]"></svg>
      {subValue && (
        <span className="text-[8px] text-slate-400 font-mono tracking-wide mt-1">
          {subValue}
        </span>
      )}
    </div>
  );
}

interface BarcodeGeneratorProps {
  references: Reference[];
  onGenerationComplete: () => void;
}

export default function BarcodeGenerator({ references, onGenerationComplete }: BarcodeGeneratorProps) {
  const [selectedIsbn, setSelectedIsbn] = useState('');
  const [prefix, setPrefix] = useState('');
  const [count, setCount] = useState(10);
  const [startNumber, setStartNumber] = useState(1);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Avery labels simulation list
  const [previewCopies, setPreviewCopies] = useState<PhysicalCopy[]>([]);
  const [activeTab, setActiveTab] = useState<'create' | 'reprint'>('create');
  
  // For reprint action
  const [copiesList, setCopiesList] = useState<PhysicalCopy[]>([]);
  const [reprintSearch, setReprintSearch] = useState('');

  // Fetch references and physical copies lists
  useEffect(() => {
    fetchCopies();
  }, [selectedIsbn]);

  const fetchCopies = async () => {
    try {
      const url = selectedIsbn ? `/api/copies?isbn=${selectedIsbn}` : '/api/copies';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setCopiesList(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Suggest automatic logical prefix from reference book title
  const handleSelectReference = (isbn: string) => {
    setSelectedIsbn(isbn);
    const book = references.find(r => r.isbn === isbn);
    if (book) {
      const abbrev = book.title
        .replace(/[^a-zA-Z]/g, '')
        .substring(0, 4)
        .toUpperCase();
      const gradeDigit = book.grade.match(/\d/)?.[0] || 'X';
      setPrefix(`${abbrev}${gradeDigit}-`);
    } else {
      setPrefix('');
    }
  };

  const generatePreview = () => {
    if (!selectedIsbn || !prefix) return;
    const temp: PhysicalCopy[] = [];
    for (let i = 0; i < count; i++) {
      const num = (startNumber + i).toString().padStart(4, '0');
      temp.push({
        barcode: `${prefix}${num}`,
        isbn: selectedIsbn,
        status: 'available',
        loanedToStudentId: null,
        loanedAt: null
      });
    }
    setPreviewCopies(temp);
  };

  useEffect(() => {
    generatePreview();
  }, [prefix, count, startNumber, selectedIsbn]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIsbn || !prefix || count <= 0) return;

    setLoading(true);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/ref/${selectedIsbn}/copies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix, count, startNumber })
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erreur de requete");
      }

      const data = await res.json();
      setSuccessMsg(`Félicitations! ${data.countGenerated} exemplaires physiques créés avec succès.`);
      setPreviewCopies([]);
      fetchCopies();
      onGenerationComplete();
    } catch (error: any) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const triggerPrint = () => {
    window.print();
  };

  const selectedBook = references.find(r => r.isbn === (selectedIsbn || previewCopies[0]?.isbn));

  // Filter copies list for reprinting single cards
  const filteredCopies = copiesList.filter(c => {
    const book = references.find(r => r.isbn === c.isbn);
    const query = reprintSearch.toLowerCase();
    return c.barcode.toLowerCase().includes(query) || (book && book.title.toLowerCase().includes(query));
  });

  return (
    <div className="space-y-6">
      {/* Action panel */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs no-print">
        <div className="flex flex-col md:flex-row items-start justify-between gap-4 mb-6 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Printer className="w-5 h-5 text-indigo-500" />
              Génération & Impression d'Étiquettes
            </h2>
            <p className="text-slate-500 text-xs mt-0.5">
              Générez de nouveaux codes-barres uniques au format standard Code 128 prêts à l'impression Avery.
            </p>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-xl w-full md:w-auto text-xs">
            <button
              onClick={() => setActiveTab('create')}
              className={`px-4 py-2 font-semibold rounded-lg transition-all ${
                activeTab === 'create' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'
              }`}
            >
              Génération en masse
            </button>
            <button
              onClick={() => setActiveTab('reprint')}
              className={`px-4 py-2 font-semibold rounded-lg transition-all ${
                activeTab === 'reprint' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'
              }`}
            >
              Réimprimer un exemplaire
            </button>
          </div>
        </div>

        {activeTab === 'create' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Sélectionner l'ouvrage</label>
                <select
                  value={selectedIsbn}
                  onChange={(e) => handleSelectReference(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800"
                >
                  <option value="">-- Choisir un manuel scolaire --</option>
                  {references.filter(r => r.type === 'manuel').map(r => (
                    <option key={r.isbn} value={r.isbn}>
                      [{r.grade}] {r.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Préfixe code-barres</label>
                <input
                  type="text"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                  placeholder="Ex: FRA6-"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Numéro de départ</label>
                <input
                  type="number"
                  min="1"
                  value={startNumber}
                  onChange={(e) => setStartNumber(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Nombre d'exemplaires à créer</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={count}
                  onChange={(e) => setCount(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 font-mono"
                />
              </div>
            </div>

            {successMsg && (
              <div className="flex items-center gap-2 p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100 text-xs">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <p>{successMsg}</p>
              </div>
            )}

            <div className="flex justify-between items-center text-xs pt-2">
              <span className="text-slate-400 font-medium">
                {selectedIsbn ? `Prévisualisation : ${count} étiquettes prêtes.` : "Veuillez sélectionner un manuel scolaire."}
              </span>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={generatePreview}
                  disabled={!selectedIsbn}
                  className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl disabled:opacity-50 select-none cursor-pointer"
                >
                  Rafraîchir
                </button>
                <button
                  type="submit"
                  disabled={loading || !selectedIsbn || !prefix}
                  className="px-5 py-2 font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-xl disabled:bg-slate-200 disabled:text-slate-400 shadow-xs cursor-pointer select-none transition-all"
                >
                  {loading ? 'Création...' : 'Créer et stocker'}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="max-w-md space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Rechercher un exemplaire existant</label>
              <input
                type="text"
                value={reprintSearch}
                onChange={(e) => setReprintSearch(e.target.value)}
                placeholder="Scanner l'ISBN, le code-barres ou chercher le titre..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800"
              />
            </div>

            <div className="border border-slate-100 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                  <tr>
                    <th className="p-3">Code-barres</th>
                    <th className="p-3">Ouvrage associé</th>
                    <th className="p-3">État actuel</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredCopies.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-slate-400">
                        Aucun exemplaire ne correspond à votre recherche.
                      </td>
                    </tr>
                  ) : (
                    filteredCopies.map(copy => {
                      const book = references.find(r => r.isbn === copy.isbn);
                      return (
                        <tr key={copy.barcode} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-medium text-slate-900">{copy.barcode}</td>
                          <td className="p-3 font-medium">{book ? book.title : 'Inconnu'}</td>
                          <td className="p-3 uppercase font-semibold text-[10px]">
                            <span className={`px-2 py-0.5 rounded-full ${
                              copy.status === 'available' ? 'bg-emerald-50 text-emerald-700' :
                              copy.status === 'loaned' ? 'bg-amber-50 text-amber-700' :
                              'bg-rose-50 text-rose-700'
                            }`}>
                              {copy.status}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => {
                                setPreviewCopies([copy]);
                                setSuccessMsg(null);
                              }}
                              className="px-3 py-1 bg-slate-800 text-white font-medium hover:bg-slate-900 rounded-lg transition-all"
                            >
                              Épingler pour imprimer
                            </button>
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

      {/* Preview Sheet Area */}
      {previewCopies.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between no-print">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
              <LayoutGrid className="w-4 h-4 text-slate-400" />
              Planche d'Impression (Format Avery Standard)
            </h3>
            <button
              onClick={triggerPrint}
              className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-semibold rounded-xl flex items-center gap-2 shadow-xs transition-all cursor-pointer select-none text-xs"
            >
              <Printer className="w-4 h-4" />
              Lancer l'Impression [Ctrl+P]
            </button>
          </div>

          {/* Avery Grid printable-area */}
          <div className="printable-area bg-white p-6 border border-slate-100 rounded-2xl shadow-xs">
            {/* Custom school note at the header of Avery page */}
            <div className="border-b border-dashed border-slate-300 pb-2 mb-6 hidden print:flex justify-between items-center text-xs text-slate-500 font-semibold font-mono">
              <span>Établissement Scolaire - Bibliothèque</span>
              <span>Généré le {new Date().toLocaleDateString('fr-FR')}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {previewCopies.map((copy) => {
                const book = references.find(r => r.isbn === copy.isbn);
                return (
                  <BarcodeItem
                    key={copy.barcode}
                    value={copy.barcode}
                    subValue={book ? `${book.grade} - ISBN ${book.isbn}` : undefined}
                    bookTitle={book ? book.title : undefined}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
