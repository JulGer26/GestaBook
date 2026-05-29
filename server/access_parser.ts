/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { Reference, PhysicalCopy, Student, LoanHistory, BookType, CopyStatus } from '../src/types.js';

interface RawRow {
  [key: string]: string;
}

export function importUnifiedAccessData(rawText: string): {
  studentsCount: number;
  referencesCount: number;
  copiesCount: number;
  activeLoansCount: number;
} {
  // Normalize line endings and split
  const lines = rawText.split(/\r?\n/).map(l => l.trim());

  let currentContext: 'students' | 'classes' | 'disciplines' | 'levels' | 'catalog' | 'copies' | 'losses' | 'attributions' | null = null;
  let headers: string[] = [];

  const rawTables: Record<string, RawRow[]> = {
    students: [],
    classes: [],
    disciplines: [],
    levels: [],
    catalog: [],
    copies: [],
    losses: [],
    attributions: []
  };

  // Helper to split CSV row taking quotes into account
  const parseRowFields = (line: string): string[] => {
    const fields: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' || char === "'") {
        inQuotes = !inQuotes;
      } else if (char === ';' && !inQuotes) {
        fields.push(current.trim().replace(/^['"]|['"]$/g, ''));
        current = '';
      } else {
        current += char;
      }
    }
    fields.push(current.trim().replace(/^['"]|['"]$/g, ''));
    return fields;
  };

  // Main state-machine line scanner
  for (const line of lines) {
    if (!line) continue;

    // Detect section transitions based on headers
    if (line.startsWith('Id_El') && line.includes('ClClasse;')) {
      currentContext = 'students';
      headers = parseRowFields(line).map(h => h.trim().toLowerCase());
      continue;
    } else if (line.startsWith('Id_Classe;Code_Classe;')) {
      currentContext = 'classes';
      headers = parseRowFields(line).map(h => h.trim().toLowerCase());
      continue;
    } else if (line.startsWith('Id_Disc;Libell')) {
      currentContext = 'disciplines';
      headers = parseRowFields(line).map(h => h.trim().toLowerCase());
      continue;
    } else if (line.startsWith('Id_Niveau;Libell')) {
      currentContext = 'levels';
      headers = parseRowFields(line).map(h => h.trim().toLowerCase());
      continue;
    } else if (line.startsWith('Id_Catalogue;Cl_Type_Mat') || line.startsWith('Id_Catalogue;Clé_Type_Mat')) {
      currentContext = 'catalog';
      headers = parseRowFields(line).map(h => h.trim().toLowerCase());
      continue;
    } else if (line.startsWith('Id_Inventaire_Materiel;Cle_Catalogue_Materiel') || line.startsWith('Id_Inventaire_Materiel;Clé_Catalogue_Materiel')) {
      currentContext = 'copies';
      headers = parseRowFields(line).map(h => h.trim().toLowerCase());
      continue;
    } else if (line.startsWith('ID;Date_perte_materiel')) {
      currentContext = 'losses';
      headers = parseRowFields(line).map(h => h.trim().toLowerCase());
      continue;
    } else if (line.startsWith('Id_Attribution_Materiel_Prof;')) {
      currentContext = 'attributions';
      headers = parseRowFields(line).map(h => h.trim().toLowerCase());
      continue;
    } else if (line.startsWith('Id_Filire;Nom_Filire') || line.startsWith('Id_Srie;') || line.startsWith('NomAcadmie;') || line.startsWith('IdAcademie;') || line.startsWith('Id_Type_Mat;')) {
      // Ignored tables
      currentContext = null;
      headers = [];
      continue;
    }

    // Parse row under active context
    if (currentContext && headers.length > 0) {
      const fields = parseRowFields(line);
      const row: RawRow = {};
      headers.forEach((h, i) => {
        row[h] = fields[i] || '';
      });
      rawTables[currentContext].push(row);
    }
  }

  console.log(`Parsed Access sections: 
    - Students: ${rawTables.students.length} raw rows
    - Classes: ${rawTables.classes.length} rows
    - Catalog: ${rawTables.catalog.length} rows
    - Copies: ${rawTables.copies.length} rows
    - Losses: ${rawTables.losses.length} rows
    - Loans: ${rawTables.attributions.length} rows`);

  // Transform Class mappings
  // Lookup of CléClasse ID (string) to human formatted class (e.g. "3 A" -> "3ème A")
  const classMap: Record<string, string> = {};
  rawTables.classes.forEach(r => {
    const id = r['id_classe'];
    const code = r['code_classe'] || r['lib_classe'];
    if (id && code && code !== '.') {
      let prettyClass = code.trim();
      if (/^[6543]\s*[A-Z]/i.test(prettyClass)) {
        prettyClass = `${prettyClass[0]}ème ${prettyClass.substring(1).trim()}`;
      }
      classMap[id] = prettyClass;
    }
  });

  // Transform Subjects mappings
  const subjectMap: Record<string, string> = {
    '2': 'Allemand',
    '3': 'Anglais',
    '8': 'Espagnol',
    '10': 'Italien',
    '11': 'Français',
    '12': 'Mathématiques',
    '15': 'Physique Chimie',
    '19': 'SVT',
    '22': 'Sciences',
    '25': 'Histoire-Géographie',
    '29': 'Latin',
    '31': 'Allemand'
  };
  rawTables.disciplines.forEach(r => {
    const id = r['id_disc'];
    const lib = r['libelle_disc'] || r['abr_disc'];
    if (id && lib) {
      let prettySub = lib.replace(/ LV\d+/i, '').trim();
      // Capitalize first letter
      prettySub = prettySub.charAt(0).toUpperCase() + prettySub.slice(1).toLowerCase();
      if (prettySub === 'Lettres') prettySub = 'Français';
      else if (prettySub === 'Hist-geo') prettySub = 'Histoire-Géographie';
      else if (prettySub === 'Sc.vie & terre' || prettySub === 'Svt') prettySub = 'SVT';
      else if (prettySub === 'Physique chimie' || prettySub === 'Pch') prettySub = 'Physique-Chimie';
      subjectMap[id] = prettySub;
    }
  });

  // Transform Levels mappings
  const gradeMap: Record<string, string> = {
    '4': '6ème',
    '5': '5ème',
    '6': '4ème',
    '7': '3ème'
  };
  rawTables.levels.forEach(r => {
    const id = r['id_niveau'];
    const lib = r['abrege_niveau'] || r['libelle_niveau'];
    if (id && lib) {
      gradeMap[id] = lib.trim().toUpperCase();
    }
  });

  // 1. Transform Students
  // Active classes are 141 to 151 (grades 6e through 3e in the collage)
  const activeClassIds = new Set(['141', '142', '143', '144', '145', '146', '147', '148', '149', '150', '151']);
  const resolvedStudents: Student[] = [];

  rawTables.students.forEach(r => {
    const id = r['id_elve'] || r['num_elve_etab'];
    const classId = r['clclasse'];
    if (!id || !classId) return;

    // Filter out inactive students (classId 152 / names which contain "quitté")
    if (!activeClassIds.has(classId)) return;
    
    const lastName = (r['nom_de_famille'] || r['nom'] || 'Nom').trim();
    const firstName = (r['prnom'] || r['nomprenomelve']?.split(' ')[1] || 'Prénom').trim();
    if (lastName.toLowerCase().includes('quitt') || firstName.toLowerCase().includes('quitt')) return;

    const className = classMap[classId] || 'Autre';

    resolvedStudents.push({
      id: id.trim(),
      firstName: firstName,
      lastName: lastName,
      className: className
    });
  });

  // 2. Transform References (Books Catalog)
  const resolvedReferences: Reference[] = [];
  const catalogIdMap: Record<string, string> = {}; // Catalog ID string -> clean normalized ISBN

  rawTables.catalog.forEach(r => {
    const catId = r['id_catalogue'];
    if (!catId) return;

    let rawIsbn = r['isbn'] || `ISBN-${catId}`;
    const cleanIsbn = rawIsbn.replace(/-/g, '').trim();
    catalogIdMap[catId] = cleanIsbn;

    const title = (r['titre_dsignation_materiel'] || r['titre_designation_materiel'] || 'Titre inconnu').trim();
    const authors = (r['auteurs'] || 'Inconnu (Import Access)').trim();
    const editor = (r['editeur_marque_matriel'] || r['editeur_marque_materiel'] || 'Éditeur inconnu').trim();
    const year = (r['ann_dpt_lgal'] || r['annee_depot_legal'] || 'Inconnu').trim();

    const lvlId = r['cl_niveau'] || r['cle_niveau'];
    const discId = r['cl_disc'] || r['cle_disc'];

    const grade = gradeMap[lvlId] || 'Indéterminé';
    const subject = subjectMap[discId] || 'Autre';

    // Guess if consumable
    const titleLower = title.toLowerCase();
    const type: BookType = (titleLower.includes('cahier') || titleLower.includes('td') || titleLower.includes('exercices')) ? 'consumable' : 'manuel';

    // Avoid duplicates of the same ISBN (should update if already existing)
    const existingIdx = resolvedReferences.findIndex(ref => ref.isbn === cleanIsbn);
    const resolved: Reference = {
      isbn: cleanIsbn,
      title: title,
      author: authors,
      publisher: editor,
      publicationYear: year,
      coverUrl: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=200',
      type: type,
      grade: grade,
      subject: subject,
      stockCount: 0,
      distributedCount: 0
    };

    if (existingIdx >= 0) {
      resolvedReferences[existingIdx] = { ...resolvedReferences[existingIdx], ...resolved };
    } else {
      resolvedReferences.push(resolved);
    }
  });

  // 3. Transform Loss status
  const lostCopyIds = new Set<string>();
  rawTables.losses.forEach(r => {
    const id = r['id'];
    if (id) {
      lostCopyIds.add(id.trim());
    }
  });
  rawTables.copies.forEach(r => {
    if (r['perdu'] === '-1' || r['perdu'] === 'true') {
      const invId = r['id_inventaire_materiel'];
      if (invId) lostCopyIds.add(invId.trim());
    }
  });

  // 4. Transform Copies (Physical stock units)
  const resolvedCopies: PhysicalCopy[] = [];
  const copyBarcodeMap = new Map<string, PhysicalCopy>(); // Map copy inventory ID to Copy object reference

  rawTables.copies.forEach(r => {
    const invId = r['id_inventaire_materiel'];
    const catId = r['cle_catalogue_materiel'] || r['cl_catalogue_materiel'];
    if (!invId || !catId) return;

    const isbn = catalogIdMap[catId];
    if (!isbn) return; // Must have an associated book reference

    const barcode = invId.trim();
    const isLost = lostCopyIds.has(barcode);
    const status: CopyStatus = isLost ? 'lost' : 'available';

    const copy: PhysicalCopy = {
      barcode,
      isbn,
      status,
      loanedToStudentId: null,
      loanedToStudentName: null,
      loanedToStudentClass: null,
      loanedAt: null
    };

    resolvedCopies.push(copy);
    copyBarcodeMap.set(barcode, copy);
  });

  // 5. Transform Active Loans (Attributions)
  const resolvedHistory: LoanHistory[] = [];
  let loansCount = 0;

  // Student list helper for fast O(1) query
  const studentMap = new Map<string, Student>();
  resolvedStudents.forEach(s => studentMap.set(s.id, s));

  // Catalog item title query helper
  const refMap = new Map<string, Reference>();
  resolvedReferences.forEach(r => refMap.set(r.isbn, r));

  rawTables.attributions.forEach(r => {
    const invId = r['cle_inventaire_materiel'] || r['cl_inventaire_materiel'];
    const studentId = r['cl_elve'] || r['cl_eleve'];
    if (!invId || !studentId) return;

    const copy = copyBarcodeMap.get(invId.trim());
    if (!copy) return; // Copy must exist

    const returnedDate = r['date_heure_retour_materiel'];
    const isReturned = !!(returnedDate && returnedDate.trim().length > 0);

    const rawLoanDate = r['date_heure_pret_materiel'] || new Date().toISOString();
    // Reformat DD/MM/YYYY to ISO standard safely
    let loanDateISO = rawLoanDate;
    if (rawLoanDate.includes('/')) {
      const parts = rawLoanDate.split(' ')[0].split('/');
      if (parts.length === 3) {
        loanDateISO = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T08:00:00.000Z`;
      }
    }

    const student = studentMap.get(studentId.trim());
    const sName = student ? `${student.firstName} ${student.lastName}` : `Élève n°${studentId}`;
    const sClass = student ? student.className : "Non spécifiée";
    const ref = refMap.get(copy.isbn);
    const title = ref ? ref.title : `Livre manuel (${copy.isbn})`;

    if (!isReturned) {
      // Current active loan: update Copy status
      copy.status = 'loaned';
      copy.loanedToStudentId = studentId.trim();
      copy.loanedToStudentName = sName;
      copy.loanedToStudentClass = sClass;
      copy.loanedAt = loanDateISO;
      loansCount++;
    }

    // Push into overall general Loan history ledger
    resolvedHistory.push({
      id: `H-ACC-${r['id_attribution_materiel_prof'] || Math.random().toString(36).substr(2, 6)}`,
      barcode: copy.barcode,
      isbn: copy.isbn,
      bookTitle: title,
      studentId: studentId.trim(),
      studentName: sName,
      className: sClass,
      loanDate: loanDateISO,
      returnDate: isReturned ? returnedDate : null,
      status: isReturned ? 'returned' : 'loaned'
    });
  });

  // Calculate and write stock counts
  resolvedReferences.forEach(ref => {
    if (ref.type === 'manuel') {
      const refCopies = resolvedCopies.filter(c => c.isbn === ref.isbn);
      ref.stockCount = refCopies.filter(c => c.status === 'available' || c.status === 'damaged').length;
      ref.distributedCount = refCopies.filter(c => c.status === 'loaned').length;
    } else {
      // Default guess for consumables, fallback levels
      ref.stockCount = ref.stockCount || 50;
      ref.distributedCount = ref.distributedCount || 0;
    }
  });

  // Save parsed structures directly to databases files!
  const dataDir = path.join(process.cwd(), 'data');

  fs.writeFileSync(path.join(dataDir, 'students.json'), JSON.stringify(resolvedStudents, null, 2), 'utf-8');
  fs.writeFileSync(path.join(dataDir, 'references.json'), JSON.stringify(resolvedReferences, null, 2), 'utf-8');
  fs.writeFileSync(path.join(dataDir, 'copies.json'), JSON.stringify(resolvedCopies, null, 2), 'utf-8');
  fs.writeFileSync(path.join(dataDir, 'history.json'), JSON.stringify(resolvedHistory, null, 2), 'utf-8');

  return {
    studentsCount: resolvedStudents.length,
    referencesCount: resolvedReferences.length,
    copiesCount: resolvedCopies.length,
    activeLoansCount: loansCount
  };
}
