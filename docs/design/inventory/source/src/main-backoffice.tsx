import { mountBoards } from './kit/viewer';
import { catalogBoards } from './boards/bo-catalog';
import { stockBoards } from './boards/bo-stock';
import { opsBoards } from './boards/bo-ops';

mountBoards({
  file: '01-backoffice.html',
  title: 'Backoffice › Persediaan',
  widths: [
    { label: 'Desktop 1440', width: 1440, height: 960 },
    { label: 'Laptop 1280', width: 1280, height: 800 },
  ],
  boards: [...catalogBoards, ...stockBoards, ...opsBoards],
});
