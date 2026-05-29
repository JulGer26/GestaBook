/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Reference, PhysicalCopy, BookType } from '../types.js';
import { 
  Building, BookOpen, AlertCircle, PlusCircle, Search, Trash2, 
  RefreshCw, CheckCircle2, ChevronRight, Eye, Package, HelpCircle, 
  ArrowUpRight, MinusCircle, FileDown, ShieldAlert, Library
} from 'lucide-react';

interface InventoryViewProps {
  references: Reference[];
  onRefresh: () => void;
  onSelectTab: (tab: 'scanner' | 'labels' | 'importer') => void;
}

export default function InventoryView({ references, onRefresh, onSelectTab }: InventoryViewProps) {
  const [selectedBook, setSelectedBook] = useState<Reference | null>(null);
  const [copies, setCopies] = useState<PhysicalCopy[]>([]);
  const [copiesLoading, setCopiesLoading] = useState(false);
  const [isbnInput, setIsbnInput] = useState('');
  const [isbnLoading, setIsbnLoading] = useState(false);
  const [isbnError, setIsbnError] = useState<string | null>(null);

  // Filter and search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | BookType>('all');

  // Form states for new reference
  const [formIsbn, setFormIsbn] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formAuthor, setFormAuthor] = useState('');
  const [formPublisher, setFormPublisher] = useState('');
  const [formYear, setFormYear] = useState('');
  const [formCover, setFormCover] = useState('');
  const [formType, setFormType] = useState<BookType>('manuel');
  const [formGrade, setFormGrade] = useState('6ème');
  const [formSubject, setFormSubject] = useState('Général');
  const [formStock, setFormStock] = useState(0); // for consumable
  
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Copy generation inside detail view
  const [bulkPrefix, setBulkPrefix] = useState('');
  const [bulkCount, setBulkCount] = useState(10);
  const [bulkStart, setBulkStart] = useState(1);
  const [isGeneratingCopies, setIsGeneratingCopies] = useState(false);

  // Consumable quick adjust modals/states
  const [adjustBook, setAdjustBook] = useState<Reference | null>(null);
  const [adjustQty, setAdjustQty] = useState(1);
  const [adjustType, setAdjustType] = useState<'distribute' | 'refill'>('distribute');

  useEffect(() => {
    if (selectedBook) {
      fetchCopiesForSelected(selectedBook.isbn);
    }
  }, [selectedBook]);

  const fetchCopiesForSelected = async (isbn: string) => {
    setCopiesLoading(true);
    try {
      const res = await fetch(`/api/copies?isbn=${isbn}`);
      if (res.ok) {
        const data = await res.json();
        setCopies(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setCopiesLoading(false);
    }
  };

  const handleIsbnAutofill = async () => {
    const rawIsbn = isbnInput.trim().replace(/-/g, '');
    if (!rawIsbn) {
      setIsbnError("Veuillez saisir un code ISBN valide");
      return;
    }
    setIsbnLoading(true);
    setIsbnError(null);
    try {
      const res = await fetch(`/api/isbn/${rawIsbn}`);
      if (!res.ok) throw new Error("Erreur serveur lors de la requête ISBN");
      const data = await res.json();
      
      if (data.success) {
        setFormIsbn(data.isbn);
        setFormTitle(data.title);
        setFormAuthor(data.author);
        setFormPublisher(data.publisher);
        setFormYear(data.publicationYear);
        setFormCover(data.coverUrl || 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=200');
        setSubmitSuccess(true);
        setTimeout(() => setSubmitSuccess(false), 3000);
      } else {
        setIsbnError(data.message || "ISBN introuvable. Vous pouvez saisir les champs manuellement ci-dessous.");
        setFormIsbn(rawIsbn);
      }
    } catch (error: any) {
      setIsbnError("L'appel API ISBN a échoué. Veuillez remplir la fiche manuellement.");
      setFormIsbn(rawIsbn);
    } finally {
      setIsbnLoading(false);
    }
  };

  const handleCreateReference = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle || !formIsbn) return;

    try {
      const res = await fetch('/api/ref', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isbn: formIsbn.trim(),
          title: formTitle,
          author: formAuthor || 'Inconnu',
          publisher: formPublisher || 'Inconnu',
          publicationYear: formYear || '2026',
          coverUrl: formCover || 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&q=80&w=200',
          type: formType,
          grade: formGrade,
          subject: formSubject,
          stockCount: formType === 'consumable' ? Number(formStock) : 0,
          distributedCount: 0
        })
      });

      if (res.ok) {
        setIsAddingNew(false);
        resetForm();
        onRefresh();
      }
    } catch (e) {
      console.error(e);
      alert("Erreur lors de la création de l'ouvrage.");
    }
  };

  const handleDeleteReference = async (isbn: string) => {
    if (!confirm("Voulez-vous vraiment supprimer cet ouvrage ? Tous les exemplaires physiques et données de prêts liés seront définitivement supprimés de la base de données.")) return;
    try {
      const res = await fetch(`/api/ref/${isbn}`, { method: 'DELETE' });
      if (res.ok) {
        setSelectedBook(null);
        onRefresh();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleGeneratePhysicalCopies = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBook || !bulkPrefix || bulkCount <= 0) return;
    setIsGeneratingCopies(true);
    try {
      const res = await fetch(`/api/ref/${selectedBook.isbn}/copies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prefix: bulkPrefix,
          count: bulkCount,
          startNumber: bulkStart
        })
      });

      if (res.ok) {
        fetchCopiesForSelected(selectedBook.isbn);
        setBulkStart(prev => prev + bulkCount);
        alert(`${bulkCount} exemplaires physiques créés de manière séquentielle.`);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsGeneratingCopies(false);
    }
  };

  const handleDeleteSingleCopy = async (barcode: string) => {
    if (!confirm(`Supprimer l'exemplaire ${barcode} ?`)) return;
    try {
      const res = await fetch(`/api/copies/${barcode}`, { method: 'DELETE' });
      if (res.ok) {
        if (selectedBook) fetchCopiesForSelected(selectedBook.isbn);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleCopyStatus = async (barcode: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'available' ? 'damaged' : currentStatus === 'damaged' ? 'lost' : 'available';
    try {
      const res = await fetch(`/api/copies/${barcode}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (res.ok) {
        if (selectedBook) fetchCopiesForSelected(selectedBook.isbn);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAdjustConsumable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustBook) return;

    try {
      const endpoint = adjustType === 'distribute' ? 'distribute' : 'refill';
      const res = await fetch(`/api/ref/${adjustBook.isbn}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: adjustQty })
      });

      if (res.ok) {
        setAdjustBook(null);
        onRefresh();
      } else {
        const errorData = await res.json();
        alert(errorData.error || "Opération impossible.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Client side CSV exporter
  const handleExportCSV = () => {
    // Generate text content
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Type;ISBN;Titre;Editeur;Annee;Niveau;Matiere;Stock/Exemplaires;Distribues/Pretes\n";

    references.forEach(ref => {
      const bookType = ref.type === 'manuel' ? "Manuel (Retours)" : "Consommable (Definitif)";
      const stockText = ref.type === 'manuel' ? "Exemplaires suivis" : ref.stockCount;
      const distText = ref.type === 'manuel' ? "Voir historiques" : ref.distributedCount;
      csvContent += `"${bookType}";"${ref.isbn}";"${ref.title.replace(/"/g, '""')}";"${ref.publisher.replace(/"/g, '""')}";"${ref.publicationYear}";"${ref.grade}";"${ref.subject}";"${stockText}";"${distText}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `inventaire_scolaire_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetForm = () => {
    setFormIsbn('');
    setFormTitle('');
    setFormAuthor('');
    setFormPublisher('');
    setFormYear('');
    setFormCover('');
    setFormType('manuel');
    setFormGrade('6ème');
    setFormSubject('Français');
    setFormStock(0);
    setIsbnInput('');
    setIsbnError(null);
  };

  // Filter book references
  const filteredReferences = references.filter(ref => {
    const matchesSearch = ref.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          ref.isbn.includes(searchQuery) ||
                          ref.subject.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGrade = selectedGrade ? ref.grade === selectedGrade : true;
    const matchesType = selectedType === 'all' ? true : ref.type === selectedType;
    return matchesSearch && matchesGrade && matchesType;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 no-print">
      
      {/* LEFT & CENTER PANEL: Main Inventory Lists */}
      <div className="lg:col-span-2 space-y-6">
        
        {/* Action Header & Filtering */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Building className="w-5 h-5 text-indigo-500" />
                Inventaire Général de l'Établissement
              </h2>
              <p className="text-slate-500 text-xs mt-0.5">
                Consultez, filtrez et gérez les manuels d'étude scolaires et les cahiers consommables.
              </p>
            </div>

            <div className="flex gap-2 text-xs font-semibold">
              <button
                onClick={handleExportCSV}
                className="px-3.5 py-2 border border-slate-200 hover:border-slate-300 text-slate-600 bg-white hover:bg-slate-50 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                Exporter CSV
              </button>
              <button
                onClick={() => {
                  resetForm();
                  setIsAddingNew(!isAddingNew);
                }}
                className="px-4 py-2 text-white bg-slate-800 hover:bg-slate-900 rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer select-none"
              >
                <PlusCircle className="w-4 h-4" />
                Nouvel Ouvrage
              </button>
            </div>
          </div>

          {/* Search & Filter tools */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher par Titre ou ISBN..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800 transition-all text-slate-700"
              />
            </div>

            <div>
              <select
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800 text-slate-600 font-medium"
              >
                <option value="">Filtre Niveau (Tous)</option>
                <option value="6ème">6ème</option>
                <option value="5ème">5ème</option>
                <option value="4ème">4ème</option>
                <option value="3ème">3ème</option>
                <option value="Lycée">Lycée</option>
              </select>
            </div>

            <div>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as any)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-800 text-slate-600 font-medium"
              >
                <option value="all">Filtre Catégorie (Tous)</option>
                <option value="manuel">Manuels scolaires (Prêt / Retour)</option>
                <option value="consumable">Activités / TD (Consommables)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Form to Add New Reference (Visible on state click) */}
        {isAddingNew && (
          <div className="bg-indigo-50/50 border border-indigo-100 p-5 rounded-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-indigo-900 uppercase tracking-widest">
                Fiche de création de livre
              </h3>
              <button 
                onClick={() => setIsAddingNew(false)}
                className="text-xs text-indigo-700 font-semibold hover:underline"
              >
                Masquer
              </button>
            </div>

            {/* Quick ISBN scanner/input */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-100 flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Scanner / Saisir ISBN d'abord</label>
                <input
                  type="text"
                  value={isbnInput}
                  onChange={(e) => setIsbnInput(e.target.value)}
                  placeholder="Ex: 9782013953108"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-250 rounded-lg text-slate-800 font-mono focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleIsbnAutofill}
                disabled={isbnLoading}
                className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 rounded-lg transition-all"
              >
                {isbnLoading ? 'Recherche API...' : 'Pré-remplir fiche'}
              </button>
            </div>

            {isbnError && (
              <div className="text-xs text-rose-700 flex items-center gap-1.5 px-1 bg-rose-50 p-2.5 rounded-lg border border-rose-100">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
                <span>{isbnError}</span>
              </div>
            )}

            {submitSuccess && (
              <div className="text-xs text-emerald-800 flex items-center gap-1.5 px-1 bg-emerald-50 p-2.5 rounded-lg">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Informations de l'ouvrage récupérées avec succès (Google Books/OpenLibrary) !</span>
              </div>
            )}

            {/* Complete Form */}
            <form onSubmit={handleCreateReference} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Code ISBN / EAN</label>
                <input
                  type="text"
                  required
                  value={formIsbn}
                  onChange={(e) => setFormIsbn(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-850 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Titre du livre scolaire</label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-850 font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Auteur(s) / Collectif</label>
                <input
                  type="text"
                  value={formAuthor}
                  onChange={(e) => setFormAuthor(e.target.value)}
                  placeholder="Ex: Hachette Équipe"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Éditeur d'édition</label>
                <input
                  type="text"
                  value={formPublisher}
                  onChange={(e) => setFormPublisher(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Année parution</label>
                  <input
                    type="text"
                    value={formYear}
                    onChange={(e) => setFormYear(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Niveau classe</label>
                  <select
                    value={formGrade}
                    onChange={(e) => setFormGrade(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="6ème">6ème</option>
                    <option value="5ème">5ème</option>
                    <option value="4ème">4ème</option>
                    <option value="3ème">3ème</option>
                    <option value="Lycée">Lycée</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Type d'ouvrage</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as BookType)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-semibold"
                  >
                    <option value="manuel">Manuel scolaire (Prêt/Retour)</option>
                    <option value="consumable">Cahier TD (Consommable)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Matière</label>
                  <input
                    type="text"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    placeholder="Ex: Mathématiques"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Lien image de couverture</label>
                <input
                  type="text"
                  value={formCover}
                  onChange={(e) => setFormCover(e.target.value)}
                  placeholder="Ex: https://image.jpg"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-mono text-xs"
                />
              </div>

              {formType === 'consumable' && (
                <div className="space-y-1 bg-yellow-50 p-2 rounded border border-yellow-100">
                  <label className="text-[10px] font-bold text-amber-800 uppercase">Quantité de départ reçue</label>
                  <input
                    type="number"
                    min="0"
                    value={formStock}
                    onChange={(e) => setFormStock(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-250 rounded-lg font-mono"
                  />
                </div>
              )}

              <div className="md:col-span-2 flex justify-end gap-3 pt-2 text-xs">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 font-medium text-slate-500 hover:bg-slate-100 rounded-xl"
                >
                  Vider les champs
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs cursor-pointer select-none"
                >
                  Enregistrer l'ouvrage
                </button>
              </div>
            </form>
          </div>
        )}

        {/* References list grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredReferences.length === 0 ? (
            <div className="md:col-span-2 bg-white p-12 text-center border border-slate-100 rounded-2xl space-y-2">
              <Library className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-slate-500 text-xs font-semibold">Aucun ouvrage scolaire dans cette sélection.</p>
              <p className="text-slate-400 text-[10px]">Utilisez le bouton "Nouvel Ouvrage" pour enregistrer un livre de cours.</p>
            </div>
          ) : (
            filteredReferences.map(book => {
              const isSelected = selectedBook?.isbn === book.isbn;
              return (
                <div 
                  key={book.isbn}
                  className={`bg-white p-4 rounded-xl border transition-all flex gap-3 cursor-pointer ${
                    isSelected ? 'border-2 border-indigo-500 ring-2 ring-indigo-50/50 shadow-sm' : 'border-slate-150 hover:border-indigo-200'
                  }`}
                  onClick={() => setSelectedBook(book)}
                >
                  <img
                    src={book.coverUrl || 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=200'}
                    alt={book.title}
                    referrerPolicy="no-referrer"
                    className="w-14 h-18 object-cover rounded-md bg-slate-100 border border-slate-100 self-start"
                  />
                  
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-bold px-1.5 py-0.5 bg-slate-105 text-slate-700 rounded-full font-mono uppercase">
                          {book.grade}
                        </span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase ${
                          book.type === 'manuel' ? 'bg-indigo-50 text-indigo-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {book.type === 'manuel' ? 'Manuel' : 'Cahier TD'}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 mt-1.5 line-clamp-2 leading-relaxed">
                        {book.title}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-mono truncate">
                        ISBN : {book.isbn}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-50">
                      <span className="text-[10px] font-medium text-slate-400">
                        {book.subject}
                      </span>

                      {book.type === 'consumable' ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-slate-600">
                            Stock: <strong className="text-slate-900">{book.stockCount}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAdjustBook(book);
                              setAdjustQty(1);
                              setAdjustType('distribute');
                            }}
                            className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-all"
                            title="Distribuer ou réapprovisionner"
                          >
                            <Package className="w-3.5 h-3.5 text-amber-600" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="text-[10px] font-bold text-indigo-600 flex items-center gap-0.5 hover:underline"
                        >
                          Gérer exemplaires
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT SIDE PANEL: Detailed selection panel */}
      <div className="space-y-6">
        
        {/* Quick actions explanation summary */}
        <div className="bg-gradient-to-br from-slate-800 to-indigo-950 text-white p-5 rounded-2xl border border-slate-700/50 shadow-md">
          <h3 className="text-xs font-bold uppercase tracking-widest text-indigo-200">
            Aide-Mémoire Administrateur
          </h3>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">
            Pour lancer la distribution de la rentrée scolaire de vos élèves :
          </p>
          <ul className="text-xs text-slate-300 space-y-2.5 mt-3">
            <li className="flex items-start gap-1.5">
              <span className="w-4 h-4 bg-indigo-500 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0 mt-0.5">1</span>
              <div>
                <strong>Import Charlemagne :</strong> Téléversez le listing élèves pour configurer les classes.
                <button onClick={() => onSelectTab('importer')} className="block text-[10px] text-indigo-300 hover:underline text-left mt-0.5 font-semibold">Aller à l'import &rarr;</button>
              </div>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="w-4 h-4 bg-indigo-500 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0 mt-0.5">2</span>
              <div>
                <strong>Impression de Codes :</strong> Générez puis imprimez les étiquettes Avery et collez-les.
                <button onClick={() => onSelectTab('labels')} className="block text-[10px] text-indigo-300 hover:underline text-left mt-0.5 font-semibold font-sans">Aller aux étiquettes &rarr;</button>
              </div>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="w-4 h-4 bg-indigo-500 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0 mt-0.5">3</span>
              <div>
                <strong>Prêts et Retours :</strong> Ouvrez le bureau mobile sur votre smartphone, scannez la carte élève puis le livre.
                <button onClick={() => onSelectTab('scanner')} className="block text-[10px] text-indigo-300 hover:underline text-left mt-0.5 font-semibold">Ouvrir le lecteur photo &rarr;</button>
              </div>
            </li>
          </ul>
        </div>

        {/* Selected Book Copy Details/Consumable control */}
        {selectedBook ? (
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-5">
            <div className="flex gap-3 border-b border-slate-105 pb-4">
              <img
                src={selectedBook.coverUrl}
                alt={selectedBook.title}
                referrerPolicy="no-referrer"
                className="w-12 h-16 object-cover rounded-md border border-slate-100 bg-slate-50 flex-shrink-0"
              />
              <div className="min-w-0">
                <span className="text-[9px] font-bold px-1.5 py-0.5 bg-slate-100 rounded text-slate-700 uppercase">
                  {selectedBook.grade}
                </span>
                <h3 className="text-xs font-bold text-slate-900 mt-1 line-clamp-2">
                  {selectedBook.title}
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Éditeur : {selectedBook.publisher}
                </p>
              </div>
            </div>

            {selectedBook.type === 'manuel' ? (
              // TEXTBOOK DETAIL (PHYSICAL COPIES LISTING)
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-750 uppercase tracking-widest flex items-center gap-1.3">
                    <BookOpen className="w-4 h-4 text-indigo-500" />
                    Exemplaires physiques ({copies.length})
                  </h4>

                  <button
                    onClick={() => handleDeleteReference(selectedBook.isbn)}
                    className="p-1 px-2 border border-rose-100 hover:bg-rose-50 rounded-xl text-[10px] text-rose-600 font-semibold flex items-center gap-1 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Supprimer l'ouvrage
                  </button>
                </div>

                {/* Generate copies inside detail panel */}
                <form onSubmit={handleGeneratePhysicalCopies} className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Génération rapide d'exemplaires</span>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-slate-400 font-medium">Préfixe</span>
                      <input 
                        type="text" 
                        required 
                        value={bulkPrefix} 
                        onChange={(e) => setBulkPrefix(e.target.value.toUpperCase())}
                        placeholder="Ex: FRA6-"
                        className="w-full px-2 py-1 text-xs bg-white border border-slate-205 rounded text-center font-mono"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-slate-400 font-medium">Départ</span>
                      <input 
                        type="number" 
                        min="1" 
                        required 
                        value={bulkStart} 
                        onChange={(e) => setBulkStart(parseInt(e.target.value, 10) || 1)}
                        className="w-full px-2 py-1 text-xs bg-white border border-slate-205 rounded text-center font-mono"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[9px] text-slate-400 font-medium">Quantité</span>
                      <input 
                        type="number" 
                        min="1" 
                        max="100" 
                        required 
                        value={bulkCount} 
                        onChange={(e) => setBulkCount(parseInt(e.target.value, 10) || 1)}
                        className="w-full px-2 py-1 text-xs bg-white border border-slate-205 rounded text-center font-mono"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isGeneratingCopies || !bulkPrefix}
                    className="w-full py-1.5 text-white bg-slate-800 hover:bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg text-xs font-semibold select-none cursor-pointer text-center"
                  >
                    {isGeneratingCopies ? 'Génération...' : "Créer les exemplaires physiques"}
                  </button>
                </form>

                {/* Virtual list scroll */}
                <div className="border border-slate-100 rounded-xl overflow-hidden max-h-56 overflow-y-auto bg-slate-50/30">
                  <table className="w-full text-left text-[11px] text-slate-700">
                    <thead className="bg-slate-100 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="p-2">Code</th>
                        <th className="p-2">Statut / Élève</th>
                        <th className="p-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {copiesLoading ? (
                        <tr>
                          <td colSpan={3} className="p-3 text-center text-slate-400">
                            Mise à jour de la liste...
                          </td>
                        </tr>
                      ) : copies.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="p-4 text-center text-slate-400">
                            Aucun exemplaire physique généré pour ce manuel scolaire.
                          </td>
                        </tr>
                      ) : (
                        copies.map(copy => (
                          <tr key={copy.barcode} className="hover:bg-slate-50">
                            <td className="p-2 font-mono font-medium text-slate-900">{copy.barcode}</td>
                            <td className="p-2">
                              {copy.status === 'loaned' ? (
                                <div className="text-[10px]">
                                  <span className="px-1.5 py-0.5 bg-amber-50 text-amber-800 rounded font-bold font-sans uppercase">Prêté</span>
                                  <span className="block text-slate-500 truncate max-w-[100px] mt-0.5 font-medium">{copy.loanedToStudentName} ({copy.loanedToStudentClass})</span>
                                </div>
                              ) : copy.status === 'damaged' ? (
                                <span className="px-1.5 py-0.5 bg-rose-50 text-rose-700 rounded font-bold font-sans uppercase text-[9px] flex items-center gap-0.5">
                                  <ShieldAlert className="w-3 h-3 text-rose-500" />
                                  Abîmé
                                </span>
                              ) : copy.status === 'lost' ? (
                                <span className="px-1.5 py-0.5 bg-rose-90 text-rose-800 rounded font-bold font-sans uppercase text-[9px]">Perdu</span>
                              ) : (
                                <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-800 rounded font-bold font-sans uppercase text-[9px]">Dispo</span>
                              )}
                            </td>
                            <td className="p-2 text-right">
                              <div className="flex justify-end gap-1">
                                <button
                                  onClick={() => handleToggleCopyStatus(copy.barcode, copy.status)}
                                  className="p-1 border border-slate-200 hover:bg-slate-50 rounded text-slate-500"
                                  title="Changer statut"
                                  disabled={copy.status === 'loaned'}
                                >
                                  <RefreshCw className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => handleDeleteSingleCopy(copy.barcode)}
                                  className="p-1 border border-rose-100 hover:bg-rose-50 text-rose-500 rounded"
                                  title="Supprimer exemplaire"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              // CONSUMABLE DETAILS (TD / WORKBOOKS STATS)
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-750 uppercase tracking-widest flex items-center gap-1">
                    <Package className="w-4 h-4 text-amber-500" />
                    Statut du stock Consommable
                  </h4>

                  <button
                    onClick={() => handleDeleteReference(selectedBook.isbn)}
                    className="p-0.5 px-2 border border-rose-100 hover:bg-rose-50 rounded-xl text-[10px] text-rose-600 font-semibold flex items-center gap-0.5 transition-all"
                  >
                    <Trash2 className="w-3 h-3" />
                    Supprimer
                  </button>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 grid grid-cols-2 gap-3 text-center">
                  <div className="bg-white p-2.5 rounded-lg border border-slate-150">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Restants en Stock</span>
                    <strong className="block text-xl text-slate-800 font-mono mt-1">{selectedBook.stockCount}</strong>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-150">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Distribués aux élèves</span>
                    <strong className="block text-xl text-amber-600 font-mono mt-1">{selectedBook.distributedCount}</strong>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setAdjustBook(selectedBook);
                      setAdjustQty(1);
                      setAdjustType('distribute');
                    }}
                    className="flex-1 py-2 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-all flex items-center justify-center gap-1 select-none cursor-pointer"
                  >
                    <Package className="w-4 h-4" />
                    Distribuer un lot
                  </button>
                  <button
                    onClick={() => {
                      setAdjustBook(selectedBook);
                      setAdjustQty(10);
                      setAdjustType('refill');
                    }}
                    className="flex-1 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all flex items-center justify-center gap-1 select-none cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Livraison Stock
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white p-6 text-center border border-slate-100 rounded-2xl text-slate-400 space-y-2.5">
            <Library className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-[11px] font-semibold text-slate-500">Aucune sélection</p>
            <p className="text-[10px] leading-relaxed">Cliquez sur un ouvrage scolaire à gauche pour afficher ses exemplaires, régulariser son stock ou générer de nouveaux codes-barres.</p>
          </div>
        )}
      </div>

      {/* QUICK QUANTITY MODAL (For TD consumables distribution/refill) */}
      {adjustBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white p-5 rounded-2xl shadow-xl w-full max-w-sm border border-slate-100 space-y-4">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">
                {adjustType === 'distribute' ? 'Distribution de cahiers TD d\'exercices' : 'Réapprovisionner le stock de fournitures'}
              </h3>
              <p className="text-slate-500 text-[11px] mt-0.5 truncate leading-relaxed">
                Ouvrage : {adjustBook.title}
              </p>
            </div>

            <form onSubmit={handleAdjustConsumable} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">Quantité à appliquer</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-mono text-center"
                />
              </div>

              <div className="flex justify-end gap-3 text-xs pt-1">
                <button
                  type="button"
                  onClick={() => setAdjustBook(null)}
                  className="px-4 py-2 font-medium text-slate-500 hover:bg-slate-50 rounded-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg"
                >
                  Valider
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
