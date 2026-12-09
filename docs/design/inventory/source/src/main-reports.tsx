import { mountBoards } from './kit/viewer';
import { reportBoards } from './boards/reports';

mountBoards({
  file: '03-reports.html',
  title: 'Backoffice › Laporan',
  widths: [
    { label: 'Desktop 1440', width: 1440, height: 960 },
    { label: 'Laptop 1280', width: 1280, height: 800 },
  ],
  boards: reportBoards,
});
