import { study } from './free/prints.mjs';

export const pictures = ['High tide', 'Solstice', 'Night shift', 'Transit'].map((title, i) => ({
  title,
  name: 'Study ' + (i + 1),
  alt: 'A sun framed by rings and waves against a gradient sky.',
  width: 400,
  height: 600,
  src:
    'data:image/svg+xml,' + encodeURIComponent(study(i).replace('<svg ', '<svg width="400" height="600" ')),
}));
