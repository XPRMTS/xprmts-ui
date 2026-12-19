// Only actual scans belong in history. Future stops are labels on the route.
const stops = { packed: 1, moving: 2, late: 2, done: 3 };
const steps = [
  ['Printed', 'At the studio', 'Brooklyn, NY', 'Dec 12', '9:15 am', 'Print checked and signed'],
  ['Packed', 'Ready for pickup', 'Brooklyn, NY', 'Dec 12', '3:40 pm', 'Shipping label created'],
  ['Shipped', 'On the way', 'Newark, NJ', 'Dec 13', '6:20 pm', 'Parcel left the depot'],
  ['Delivered', 'Delivered', 'Boston, MA', 'Dec 15', '1:30 pm', 'Left at the front desk'],
];
export function parcel(status) {
  const latest = Object.hasOwn(stops, status) ? stops[status] : 2;
  const scans = steps.slice(0, latest + 1);
  if (status === 'late')
    scans[2] = ['Shipped', 'Delayed', 'Newark, NJ', 'Dec 14', '7:05 am', 'Weather delay at the depot'];
  const due =
    status === 'late' ? 'Waiting for a new date' : status === 'done' ? 'Arrived Dec 15' : 'Due Dec 15';
  return { due, scans, latest, route: steps.map(([label]) => label) };
}
