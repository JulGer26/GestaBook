/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type BookType = 'manuel' | 'consumable';

export interface Reference {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  publicationYear: string;
  coverUrl: string;
  type: BookType;
  grade: string;   // e.g. "6ème", "5ème", "4ème", "3ème", "Lycée", etc.
  subject: string; // e.g. "Mathématiques", "Français", etc.
  // For consumables: simple direct inventory
  stockCount: number;      // current in stock
  distributedCount: number; // total given away
}

export type CopyStatus = 'available' | 'loaned' | 'lost' | 'damaged';

export interface PhysicalCopy {
  barcode: string;      // Unique barcode (e.g. "MAN-123456")
  isbn: string;         // Link to Reference.isbn
  status: CopyStatus;
  loanedToStudentId: string | null;
  loanedToStudentName?: string | null; // Cached for quick view
  loanedToStudentClass?: string | null;  // Cached for quick view
  loanedAt: string | null;
}

export interface Student {
  id: string;        // ID unique or barcode (e.g. from Charlemagne)
  firstName: string;
  lastName: string;
  className: string;
}

export interface LoanHistory {
  id: string;
  barcode: string;
  isbn: string;
  bookTitle: string;
  studentId: string;
  studentName: string;
  className: string;
  loanDate: string;
  returnDate: string | null;
  status: 'loaned' | 'returned' | 'lost';
}

export type RequestStatus = 'pending' | 'approved' | 'rejected';

export interface TeacherRequest {
  id: string;
  teacherName: string;
  isbn: string;
  title: string;
  publisher: string;
  coverUrl: string;
  estimatedStudents: number;
  grade: string;
  type: BookType;
  comment: string;
  status: RequestStatus;
  createdAt: string;
}

export interface ColumnMapping {
  idCol: string;
  firstNameCol: string;
  lastNameCol: string;
  classCol: string;
}

export interface Teacher {
  id: string;        // Identifiant unique
  name: string;      // Nom complet
  password: string;  // Mot de passe
}

