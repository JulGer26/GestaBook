/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { importUnifiedAccessData } from './access_parser.js';

try {
  const importFilePath = path.join(process.cwd(), 'server', 'import.txt');
  if (!fs.existsSync(importFilePath)) {
    console.error("Fichier /server/import.txt absent. Créez-le d'abord avec le contenu MS Access.");
    process.exit(1);
  }
  
  const rawText = fs.readFileSync(importFilePath, 'utf-8');
  console.log("Fichier import.txt lu avec succès. Lancement de l'intégration directe...");
  const stats = importUnifiedAccessData(rawText);
  
  console.log("\n==========================================");
  console.log("🎉 MIGRATION COMPLÉTÉE AVEC SUCCÈS !");
  console.log("==========================================");
  console.log(`👤 Élèves importés (6e - 3e)      : ${stats.studentsCount}`);
  console.log(`📚 Références de livres (ISBN)     : ${stats.referencesCount}`);
  console.log(`🏷️ Exemplaires physiques en stock   : ${stats.copiesCount}`);
  console.log(`✍️ Prêts actifs recouvrés           : ${stats.activeLoansCount}`);
  console.log("==========================================\n");
} catch (e: any) {
  console.error("🔴 Erreur fatale lors de l'intégration :", e.message);
  process.exit(1);
}
