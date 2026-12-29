// Le passage des trains, contrôlé dans le monde 3D complet (réparti sur trois fichiers pour aller plus vite).
import test from 'node:test';
import assert from 'node:assert/strict';
import { controler } from './monde.js';

controler(test, assert, ['eurosat', 'arthur', 'euro-mir', 'batavia']);
