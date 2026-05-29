/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { DB } from './server/db.js';
import { Reference, PhysicalCopy, Student, LoanHistory, TeacherRequest, Teacher } from './src/types.js';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Body parser for larger payloads like student CSVs
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // ==========================================
  // API ROUTES
  // ==========================================

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date() });
  });

  // ==========================================
  // AUTHENTICATION & TEACHER MANAGEMENT
  // ==========================================

  // Post Login
  app.post('/api/login', (req, res) => {
    const { username, password, role } = req.body;
    if (!username || !password || !role) {
      res.status(400).json({ error: 'Champs requis manquants.' });
      return;
    }

    if (role === 'admin') {
      const storedPassword = DB.getAdminPassword();
      if (username.trim().toLowerCase() === 'admin' && password === storedPassword) {
        res.json({ success: true, user: { id: 'admin', name: 'Administrateur', role: 'admin' } });
      } else {
        res.status(401).json({ error: 'Identifiant ou mot de passe Administrateur incorrect.' });
      }
    } else if (role === 'teacher') {
      const teachers = DB.getTeachers();
      const teacher = teachers.find(t => t.id.toLowerCase() === username.trim().toLowerCase());
      if (teacher && teacher.password === password) {
        res.json({ success: true, user: { id: teacher.id, name: teacher.name, role: 'teacher' } });
      } else {
        res.status(401).json({ error: 'Identifiant ou mot de passe Enseignant incorrect.' });
      }
    } else {
      res.status(400).json({ error: 'Rôle invalide.' });
    }
  });

  // Admin update password
  app.put('/api/admin/password', (req, res) => {
    const { password } = req.body;
    if (!password || !password.trim()) {
      res.status(400).json({ error: 'Le nouveau mot de passe ne peut pas être vide.' });
      return;
    }
    DB.saveAdminPassword(password.trim());
    res.json({ success: true });
  });

  // Get all teachers list for admin config / select lists
  app.get('/api/teachers/list', (req, res) => {
    res.json(DB.getTeachers());
  });

  // Import teachers
  app.post('/api/teachers/import', (req, res) => {
    const { teachers } = req.body;
    if (!Array.isArray(teachers)) {
      res.status(400).json({ error: 'Les données doivent être un tableau.' });
      return;
    }
    
    const existing = DB.getTeachers();
    const existingMap = new Map(existing.map(t => [t.id.toLowerCase(), t]));
    
    let addedCount = 0;
    let updatedCount = 0;

    teachers.forEach((item: any) => {
      const id = String(item.id || '').trim();
      const name = String(item.name || id).trim(); // Fallback name to ID
      const password = String(item.password || '').trim();

      if (!id || !password) return; // Skip invalid rows

      if (existingMap.has(id.toLowerCase())) {
        const t = existingMap.get(id.toLowerCase())!;
        t.name = name;
        t.password = password;
        updatedCount++;
      } else {
        existing.push({ id, name, password });
        addedCount++;
      }
    });

    DB.saveTeachers(existing);
    res.json({ success: true, addedCount, updatedCount });
  });

  // Add individual teacher
  app.post('/api/teachers/add', (req, res) => {
    const { id, name, password } = req.body;
    if (!id || !name || !password) {
      res.status(400).json({ error: 'Tous les champs sont obligatoires.' });
      return;
    }

    const teachers = DB.getTeachers();
    if (teachers.some(t => t.id.toLowerCase() === id.trim().toLowerCase())) {
      res.status(400).json({ error: 'Cet identifiant existe déjà.' });
      return;
    }

    teachers.push({
      id: id.trim(),
      name: name.trim(),
      password: password.trim()
    });

    DB.saveTeachers(teachers);
    res.json({ success: true });
  });

  // Delete teacher
  app.delete('/api/teachers/:id', (req, res) => {
    const id = req.params.id;
    let teachers = DB.getTeachers();
    const initialLen = teachers.length;
    teachers = teachers.filter(t => t.id.toLowerCase() !== id.toLowerCase());
    
    if (teachers.length === initialLen) {
      res.status(404).json({ error: 'Enseignant introuvable.' });
      return;
    }

    DB.saveTeachers(teachers);
    res.json({ success: true });
  });

  // 1. Google Books ISBN Lookup API
  app.get('/api/isbn/:isbn', async (req, res) => {
    const isbn = req.params.isbn.trim().replace(/-/g, '');
    if (!isbn) {
      res.status(400).json({ error: 'ISBN invalide ou vide' });
      return;
    }

    try {
      console.log(`ISBN lookup requested for: ${isbn}`);
      const gBooksUrl = `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`;
      
      const response = await fetch(gBooksUrl);
      if (!response.ok) {
        throw new Error(`Google Books responsive error: ${response.status}`);
      }

      const data = await response.json() as any;
      
      if (data.items && data.items.length > 0) {
        const volumeInfo = data.items[0].volumeInfo;
        const title = volumeInfo.title || '';
        const author = volumeInfo.authors ? volumeInfo.authors.join(', ') : 'Inconnu';
        const publisher = volumeInfo.publisher || 'Éditeur inconnu';
        const publishedDate = volumeInfo.publishedDate || '';
        const coverUrl = volumeInfo.imageLinks ? 
          (volumeInfo.imageLinks.thumbnail || volumeInfo.imageLinks.smallThumbnail || '') : '';
        const publicationYear = publishedDate ? publishedDate.split('-')[0] : 'Inconnu';

        res.json({
          isbn,
          title,
          author,
          publisher,
          publicationYear,
          coverUrl,
          success: true
        });
        return;
      }

      // Fallback with OpenLibrary
      console.log(`Google Books found nothing. Trying OpenLibrary for: ${isbn}`);
      const openLibraryUrl = `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`;
      const olResponse = await fetch(openLibraryUrl);
      
      if (olResponse.ok) {
        const olData = await olResponse.json() as any;
        const key = `ISBN:${isbn}`;
        
        if (olData[key]) {
          const bookInfo = olData[key];
          const title = bookInfo.title || '';
          const author = bookInfo.authors ? bookInfo.authors.map((a: any) => a.name).join(', ') : 'Inconnu';
          const publisher = bookInfo.publishers ? bookInfo.publishers.map((p: any) => p.name).join(', ') : 'Éditeur inconnu';
          const publicationYear = bookInfo.publish_date || 'Inconnu';
          const coverUrl = bookInfo.cover ? (bookInfo.cover.large || bookInfo.cover.medium || bookInfo.cover.small || '') : '';

          res.json({
            isbn,
            title,
            author,
            publisher,
            publicationYear,
            coverUrl,
            success: true
          });
          return;
        }
      }

      // If not found in either API
      res.json({
        isbn,
        title: '',
        author: '',
        publisher: '',
        publicationYear: '',
        coverUrl: '',
        success: false,
        message: 'Ouvrage introuvable automatiquement. Veuillez saisir ses informations manuellement.'
      });

    } catch (error: any) {
      console.error('Error fetching book details by ISBN:', error);
      res.status(500).json({ error: "Erreur lors de l'intégration de l'ISBN. Veuillez entrer les données manuellement." });
    }
  });

  // 2. References (Inventaire général)
  app.get('/api/ref', (req, res) => {
    try {
      const references = DB.getReferences();
      res.json(references);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/ref', (req, res) => {
    try {
      const newRef: Reference = req.body;
      if (!newRef.isbn || !newRef.title) {
        res.status(400).json({ error: 'ISBN et Titre requis' });
        return;
      }
      const references = DB.getReferences();
      const existingIdx = references.findIndex(r => r.isbn === newRef.isbn);

      if (existingIdx >= 0) {
        // Update
        references[existingIdx] = { ...references[existingIdx], ...newRef };
      } else {
        // Insert
        references.push(newRef);
      }

      DB.saveReferences(references);
      res.json({ success: true, reference: newRef });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/ref/:isbn', (req, res) => {
    try {
      const isbn = req.params.isbn;
      let references = DB.getReferences();
      references = references.filter(r => r.isbn !== isbn);
      DB.saveReferences(references);

      // Clean up physical copies of this book
      let copies = DB.getCopies();
      copies = copies.filter(c => c.isbn !== isbn);
      DB.saveCopies(copies);

      res.json({ success: true, message: 'Référence et exemplaires supprimés.' });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // 3. Physical Copies (Exemplaires de manuels)
  app.get('/api/copies', (req, res) => {
    try {
      const isbn = req.query.isbn as string;
      const copies = DB.getCopies();
      if (isbn) {
        res.json(copies.filter(c => c.isbn === isbn));
      } else {
        res.json(copies);
      }
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Bulk generate sequential physical copies
  app.post('/api/ref/:isbn/copies', (req, res) => {
    try {
      const isbn = req.params.isbn;
      const { prefix, count, startNumber } = req.body; // e.g. prefix="FRA6-", count=10, startNumber=1

      if (!isbn || !prefix || !count) {
        res.status(400).json({ error: 'Champs manquants' });
        return;
      }

      const references = DB.getReferences();
      const ref = references.find(r => r.isbn === isbn);
      if (!ref) {
        res.status(404).json({ error: 'Référence introuvable' });
        return;
      }

      const copies = DB.getCopies();
      const newCopies: PhysicalCopy[] = [];

      for (let i = 0; i < count; i++) {
        const num = (startNumber + i).toString().padStart(4, '0');
        const barcode = `${prefix}${num}`;

        // Verify if barcode is already taken
        if (copies.some(c => c.barcode === barcode)) {
          continue; // skip duplicate barcodes
        }

        newCopies.push({
          barcode,
          isbn,
          status: 'available',
          loanedToStudentId: null,
          loanedAt: null
        });
      }

      copies.push(...newCopies);
      DB.saveCopies(copies);

      res.json({ success: true, countGenerated: newCopies.length, copies: newCopies });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Set single copy status or delete copy
  app.put('/api/copies/:barcode/status', (req, res) => {
    try {
      const barcode = req.params.barcode;
      const { status } = req.body; // 'available' | 'loaned' | 'lost' | 'damaged'
      const copies = DB.getCopies();
      const copyIdx = copies.findIndex(c => c.barcode === barcode);

      if (copyIdx < 0) {
        res.status(404).json({ error: 'Exemplaire introuvable' });
        return;
      }

      copies[copyIdx].status = status;
      if (status !== 'loaned') {
        copies[copyIdx].loanedToStudentId = null;
        copies[copyIdx].loanedToStudentName = null;
        copies[copyIdx].loanedToStudentClass = null;
        copies[copyIdx].loanedAt = null;
      }

      DB.saveCopies(copies);
      res.json({ success: true, copy: copies[copyIdx] });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/copies/:barcode', (req, res) => {
    try {
      const barcode = req.params.barcode;
      let copies = DB.getCopies();
      const originalCount = copies.length;
      copies = copies.filter(c => c.barcode !== barcode);

      if (copies.length === originalCount) {
        res.status(404).json({ error: 'Exemplaire introuvable' });
        return;
      }

      DB.saveCopies(copies);
      res.json({ success: true, message: "L'exemplaire a été supprimé" });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // 4. Students Manager
  app.get('/api/students', (req, res) => {
    try {
      const students = DB.getStudents();
      res.json(students);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/students', (req, res) => {
    try {
      const student: Student = req.body;
      if (!student.id || !student.firstName || !student.lastName || !student.className) {
        res.status(400).json({ error: 'Champs obligatoires manquants' });
        return;
      }

      const students = DB.getStudents();
      const idx = students.findIndex(s => s.id === student.id);
      if (idx >= 0) {
        students[idx] = student;
      } else {
        students.push(student);
      }

      DB.saveStudents(students);
      res.json({ success: true, student });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Bulk import students (called post CSV mapper validation)
  app.post('/api/students/import', (req, res) => {
    try {
      const importedStudents: Student[] = req.body.students;
      if (!Array.isArray(importedStudents)) {
        res.status(400).json({ error: 'Payload invalide, liste de personnes requise' });
        return;
      }

      const students = DB.getStudents();
      let addedCount = 0;
      let updatedCount = 0;

      importedStudents.forEach(item => {
        if (!item.id || !item.firstName || !item.lastName) return;
        const sIdx = students.findIndex(s => s.id === item.id);
        const resolvedStudent: Student = {
          id: item.id.trim(),
          firstName: item.firstName.trim(),
          lastName: item.lastName.trim(),
          className: (item.className || 'Non assigné').trim()
        };

        if (sIdx >= 0) {
          students[sIdx] = resolvedStudent;
          updatedCount++;
        } else {
          students.push(resolvedStudent);
          addedCount++;
        }
      });

      DB.saveStudents(students);
      res.json({ success: true, addedCount, updatedCount, total: students.length });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/students/:id', (req, res) => {
    try {
      const id = req.params.id;
      let students = DB.getStudents();
      students = students.filter(s => s.id !== id);
      DB.saveStudents(students);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // 5. LOAN & RETURN BUSINESS ENGINE
  // LOAN
  app.post('/api/loan', (req, res) => {
    try {
      const { studentId, barcode } = req.body;
      if (!studentId || !barcode) {
        res.status(400).json({ error: "Identifiant élève et code-barres requis" });
        return;
      }

      const students = DB.getStudents();
      const student = students.find(s => s.id === studentId);
      if (!student) {
        res.status(404).json({ error: "Élève introuvable dans le système. Veuillez d'abord l'enregistrer ou l'importer." });
        return;
      }

      const copies = DB.getCopies();
      const copy = copies.find(c => c.barcode === barcode);
      if (!copy) {
        res.status(404).json({ error: `Le livre avec le code-barres "${barcode}" est introuvable.` });
        return;
      }

      if (copy.status === 'loaned') {
        res.status(400).json({ error: `Ce livre est déjà prêté à ${copy.loanedToStudentName || 'un autre élève'}. Veuillez d'abord scanner son retour.` });
        return;
      }

      const references = DB.getReferences();
      const reference = references.find(r => r.isbn === copy.isbn);
      const bookTitle = reference ? reference.title : 'Manuel scolaire';

      // Update copy status
      copy.status = 'loaned';
      copy.loanedToStudentId = student.id;
      copy.loanedToStudentName = `${student.firstName} ${student.lastName}`;
      copy.loanedToStudentClass = student.className;
      copy.loanedAt = new Date().toISOString();

      // Write Log history
      const history = DB.getHistory();
      const newLog: LoanHistory = {
        id: `H-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        barcode,
        isbn: copy.isbn,
        bookTitle,
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        className: student.className,
        loanDate: copy.loanedAt,
        returnDate: null,
        status: 'loaned'
      };
      history.push(newLog);

      DB.saveCopies(copies);
      DB.saveHistory(history);

      res.json({ success: true, copy, historyRecord: newLog, student });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // RETURN
  app.post('/api/return', (req, res) => {
    try {
      const { barcode } = req.body;
      if (!barcode) {
        res.status(400).json({ error: "Code-barres requis pour le retour" });
        return;
      }

      const copies = DB.getCopies();
      const copy = copies.find(c => c.barcode === barcode);
      if (!copy) {
        res.status(404).json({ error: `Livre avec le code-barres "${barcode}" introuvable.` });
        return;
      }

      if (copy.status !== 'loaned') {
        res.status(400).json({ error: "Ce livre n'est pas répertorié comme actuellement prêté." });
        return;
      }

      const originalStudentId = copy.loanedToStudentId;
      const originalStudentName = copy.loanedToStudentName || 'Élève';

      // Reset copy
      copy.status = 'available';
      copy.loanedToStudentId = null;
      copy.loanedToStudentName = null;
      copy.loanedToStudentClass = null;
      copy.loanedAt = null;

      // Update history
      const history = DB.getHistory();
      const openHistory = history.find(h => h.barcode === barcode && h.status === 'loaned' && h.studentId === originalStudentId);

      if (openHistory) {
        openHistory.status = 'returned';
        openHistory.returnDate = new Date().toISOString();
      }

      DB.saveCopies(copies);
      DB.saveHistory(history);

      res.json({
        success: true,
        message: `Retour enregistré avec succès pour ${originalStudentName}. Livre remis en stock disponible.`,
        barcode,
        studentName: originalStudentName
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // LOANS HISTORY
  app.get('/api/loans/history', (req, res) => {
    try {
      const history = DB.getHistory();
      res.json(history);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Consumables quick distribution and refock
  app.post('/api/ref/:isbn/distribute', (req, res) => {
    try {
      const isbn = req.params.isbn;
      const { quantity } = req.body; // e.g. 1
      const qty = parseInt(quantity, 10) || 1;

      const references = DB.getReferences();
      const refIdx = references.findIndex(r => r.isbn === isbn);

      if (refIdx < 0) {
        res.status(404).json({ error: "Référence introuvable" });
        return;
      }

      const ref = references[refIdx];
      if (ref.type !== 'consumable') {
        res.status(400).json({ error: "Cette référence n'est pas un consommable." });
        return;
      }

      if (ref.stockCount < qty) {
        res.status(400).json({ error: "Stock insuffisant pour effectuer la distribution." });
        return;
      }

      ref.stockCount -= qty;
      ref.distributedCount += qty;

      DB.saveReferences(references);
      res.json({ success: true, reference: ref });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/ref/:isbn/refill', (req, res) => {
    try {
      const isbn = req.params.isbn;
      const { quantity } = req.body;
      const qty = parseInt(quantity, 10) || 0;

      const references = DB.getReferences();
      const refIdx = references.findIndex(r => r.isbn === isbn);

      if (refIdx < 0) {
        res.status(404).json({ error: "Référence introuvable" });
        return;
      }

      references[refIdx].stockCount += qty;
      DB.saveReferences(references);

      res.json({ success: true, reference: references[refIdx] });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // 6. Teacher requests
  app.get('/api/teachers/requests', (req, res) => {
    try {
      const requests = DB.getRequests();
      res.json(requests);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/teachers/requests', (req, res) => {
    try {
      const newRequest: TeacherRequest = req.body;
      if (!newRequest.teacherName || !newRequest.isbn || !newRequest.title) {
        res.status(400).json({ error: "Champs obligatoires manquants" });
        return;
      }

      const requests = DB.getRequests();
      const resolvedReq: TeacherRequest = {
        ...newRequest,
        id: `REQ-${Date.now()}`,
        status: 'pending',
        createdAt: new Date().toISOString()
      };

      requests.push(resolvedReq);
      DB.saveRequests(requests);

      res.json({ success: true, request: resolvedReq });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/teachers/requests/:id/status', (req, res) => {
    try {
      const id = req.params.id;
      const { status } = req.body; // 'approved' | 'rejected' | 'pending'
      const requests = DB.getRequests();
      const reqIdx = requests.findIndex(r => r.id === id);

      if (reqIdx < 0) {
        res.status(404).json({ error: "Demande introuvable" });
        return;
      }

      requests[reqIdx].status = status;
      DB.saveRequests(requests);

      // If approved, let's automatically add it to the inventory Reference lists if not already existing
      if (status === 'approved') {
        const references = DB.getReferences();
        const reqItem = requests[reqIdx];
        if (!references.some(r => r.isbn === reqItem.isbn)) {
          references.push({
            isbn: reqItem.isbn,
            title: reqItem.title,
            author: 'Inconnu (Demande enseignant)',
            publisher: reqItem.publisher || 'Inconnu',
            publicationYear: '2026',
            coverUrl: reqItem.coverUrl || 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=200',
            type: reqItem.type,
            grade: reqItem.grade,
            subject: 'Autre',
            stockCount: reqItem.type === 'consumable' ? reqItem.estimatedStudents : 0,
            distributedCount: 0
          });
          DB.saveReferences(references);
        }
      }

      res.json({ success: true, request: requests[reqIdx] });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ==========================================
  // VITE GATEWAY & PRODUCTION SERVING
  // ==========================================

  // Resolve safe project root directory (crucial for Passenger on hosting platforms)
  let projectRoot = process.cwd();
  if (typeof __dirname !== 'undefined') {
    if (__dirname.endsWith('dist') || __dirname.includes('dist')) {
      projectRoot = path.join(__dirname, '..');
    } else {
      projectRoot = __dirname;
    }
  }

  // Force production mode if executing from the compiled dist folder, fallback to env variable
  const isProduction = process.env.NODE_ENV === 'production' || (typeof __dirname !== 'undefined' && (__dirname.endsWith('dist') || __dirname.includes('dist')));

  // Vite middleware for development
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(projectRoot, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
