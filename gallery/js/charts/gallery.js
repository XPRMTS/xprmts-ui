export const sample = {
  labels: Array.from({ length: 12 }, (_, i) => 'Week ' + (i + 1)),
  unit: 'prints',
  series: [
    { name: 'Small', values: [14, 21, 12, 27, 17, 15, 23, 39, 32, 14, 22, 37] },
    { name: 'Medium', values: [8, 13, 21, 12, 14, 9, 16, 21, 15, 17, 27, 19] },
    { name: 'Large', values: [4, 12, 6, 18, 8, 7, 12, 11, 9, 7, 15, 24] },
  ],
};
