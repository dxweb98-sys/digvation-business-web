import { mountBoards } from './kit/viewer';
import { posBoards } from './boards/pos';

mountBoards({
  file: '02-pos.html',
  title: 'POS Salon (Operasional)',
  widths: [
    { label: 'Ponsel 390', width: 390, height: 844 },
    { label: 'Tablet 820', width: 820, height: 1180 },
    { label: 'Desktop 1280', width: 1280, height: 800 },
  ],
  boards: posBoards,
});
