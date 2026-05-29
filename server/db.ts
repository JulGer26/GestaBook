/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { Reference, PhysicalCopy, Student, LoanHistory, TeacherRequest, Teacher } from '../src/types.js';

// Resolve safe project root directory irrespective of process.cwd() (crucial for Passenger on hosting platforms)
let projectRoot = process.cwd();
if (typeof __dirname !== 'undefined') {
  if (__dirname.endsWith('dist') || __dirname.includes('dist')) {
    projectRoot = path.join(__dirname, '..');
  } else if (__dirname.endsWith('server') || __dirname.includes('server')) {
    projectRoot = path.join(__dirname, '..');
  } else {
    projectRoot = __dirname;
  }
}

const DATA_DIR = path.join(projectRoot, 'data');

// Helper to ensure data directory exists
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// Helper to load/save JSON files securely with fallback
function loadJSON<T>(filename: string, fallback: T): T {
  ensureDataDir();
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
  try {
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data) as T;
  } catch (error) {
    console.error(`Error reading ${filename}, returning fallback:`, error);
    return fallback;
  }
}

function saveJSON<T>(filename: string, data: T): void {
  ensureDataDir();
  const filePath = path.join(DATA_DIR, filename);
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error(`Error saving ${filename}:`, error);
  }
}

// Initial Seed Data
const SEED_REFERENCES: Reference[] = [
  {
    isbn: "9782013953108",
    title: "Français 6e - Fleurs d'encre",
    author: "Chantal Bertagna, Françoise Carrier-Nayrolles",
    publisher: "Hachette Éducation",
    publicationYear: "2016",
    coverUrl: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=200",
    type: "manuel",
    grade: "6ème",
    subject: "Français",
    stockCount: 0,
    distributedCount: 0
  },
  {
    isbn: "9782011256744",
    title: "Mathématiques 5e - Phare",
    author: "Collectif",
    publisher: "Hachette Éducation",
    publicationYear: "2016",
    coverUrl: "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&q=80&w=200",
    type: "manuel",
    grade: "5ème",
    subject: "Mathématiques",
    stockCount: 0,
    distributedCount: 0
  },
  {
    isbn: "9782210111172",
    title: "Cahier d'exercices d'Anglais 4e - Piece of Cake",
    author: "Collectif",
    publisher: "Magnard",
    publicationYear: "2019",
    coverUrl: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&q=80&w=200",
    type: "consumable",
    grade: "4ème",
    subject: "Anglais",
    stockCount: 50,
    distributedCount: 12
  }
];

const SEED_COPIES: PhysicalCopy[] = [
  {
    barcode: "FRA6-0001",
    isbn: "9782013953108",
    status: "loaned",
    loanedToStudentId: "CHR-1024",
    loanedToStudentName: "Thomas Martin",
    loanedToStudentClass: "6ème A",
    loanedAt: "2026-05-10T08:30:00Z"
  },
  {
    barcode: "FRA6-0002",
    isbn: "9782013953108",
    status: "available",
    loanedToStudentId: null,
    loanedAt: null
  },
  {
    barcode: "FRA6-0003",
    isbn: "9782013953108",
    status: "available",
    loanedToStudentId: null,
    loanedAt: null
  },
  {
    barcode: "FRA6-0004",
    isbn: "9782013953108",
    status: "damaged",
    loanedToStudentId: null,
    loanedAt: null
  },
  {
    barcode: "MAT5-0001",
    isbn: "9782011256744",
    status: "available",
    loanedToStudentId: null,
    loanedAt: null
  },
  {
    barcode: "MAT5-0002",
    isbn: "9782011256744",
    status: "available",
    loanedToStudentId: null,
    loanedAt: null
  }
];

const SEED_STUDENTS: Student[] = [
  {
    id: "CHR-1024",
    firstName: "Thomas",
    lastName: "Martin",
    className: "6ème A"
  },
  {
    id: "CHR-1025",
    firstName: "Chloé",
    lastName: "Dubois",
    className: "6ème A"
  },
  {
    id: "CHR-2010",
    firstName: "Lucas",
    lastName: "Bernard",
    className: "5ème B"
  },
  {
    id: "CHR-2011",
    firstName: "Emma",
    lastName: "Petit",
    className: "5ème B"
  },
  {
    id: "CHR-3040",
    firstName: "Hugo",
    lastName: "Robert",
    className: "4ème C"
  }
];

const SEED_HISTORY: LoanHistory[] = [
  {
    id: "H-0001",
    barcode: "FRA6-0001",
    isbn: "9782013953108",
    bookTitle: "Français 6e - Fleurs d'encre",
    studentId: "CHR-1024",
    studentName: "Thomas Martin",
    className: "6ème A",
    loanDate: "2026-05-10T08:30:00Z",
    returnDate: null,
    status: "loaned"
  },
  {
    id: "H-0002",
    barcode: "FRA6-0002",
    isbn: "9782013953108",
    bookTitle: "Français 6e - Fleurs d'encre",
    studentId: "CHR-1025",
    studentName: "Chloé Dubois",
    className: "6ème A",
    loanDate: "2026-05-01T09:00:00Z",
    returnDate: "2026-05-12T14:20:00Z",
    status: "returned"
  }
];

const SEED_REQUESTS: TeacherRequest[] = [
  {
    id: "REQ-001",
    teacherName: "Mme. Laroche (Français)",
    isbn: "9782017150428",
    title: "Français 6ème - Passerelles",
    publisher: "Hachette Éducation",
    coverUrl: "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&q=80&w=200",
    estimatedStudents: 65,
    grade: "6ème",
    type: "manuel",
    comment: "Besoin de renouveler l'ancien manuel Fleurs d'Encre dont les couvertures sont très abîmées.",
    status: "pending",
    createdAt: "2026-05-15T10:00:00Z"
  },
  {
    id: "REQ-002",
    teacherName: "M. Dupuis (Mathématiques)",
    isbn: "9782210115002",
    title: "Mon cahier d'exercices d'algorithmique et programmation Scratch",
    publisher: "Magnard",
    coverUrl: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&q=80&w=200",
    estimatedStudents: 120,
    grade: "5ème",
    type: "consumable",
    comment: "Excellent cahier d'activités consommable pour la réforme du brevet informatique.",
    status: "approved",
    createdAt: "2026-05-18T14:30:00Z"
  }
];

export class DB {
  static getReferences(): Reference[] {
    return loadJSON<Reference[]>('references.json', SEED_REFERENCES);
  }

  static saveReferences(refs: Reference[]): void {
    saveJSON('references.json', refs);
  }

  static getCopies(): PhysicalCopy[] {
    return loadJSON<PhysicalCopy[]>('copies.json', SEED_COPIES);
  }

  static saveCopies(copies: PhysicalCopy[]): void {
    saveJSON('copies.json', copies);
  }

  static getStudents(): Student[] {
    return loadJSON<Student[]>('students.json', SEED_STUDENTS);
  }

  static saveStudents(students: Student[]): void {
    saveJSON('students.json', students);
  }

  static getHistory(): LoanHistory[] {
    return loadJSON<LoanHistory[]>('history.json', SEED_HISTORY);
  }

  static saveHistory(history: LoanHistory[]): void {
    saveJSON('history.json', history);
  }

  static getRequests(): TeacherRequest[] {
    return loadJSON<TeacherRequest[]>('requests.json', SEED_REQUESTS);
  }

  static saveRequests(requests: TeacherRequest[]): void {
    saveJSON('requests.json', requests);
  }

  static getTeachers(): Teacher[] {
    return loadJSON<Teacher[]>('teachers.json', []);
  }

  static saveTeachers(teachers: Teacher[]): void {
    saveJSON('teachers.json', teachers);
  }

  static getAdminPassword(): string {
    return loadJSON<{ password: string }>('admin_config.json', { password: 'admin' }).password;
  }

  static saveAdminPassword(password: string): void {
    saveJSON('admin_config.json', { password });
  }
}
