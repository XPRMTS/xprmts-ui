// Only absolute time crosses cities. Let the platform apply each local offset,
// including half-hour zones, skipped hours and repeated hours.
export function clockIn(zone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
  });
  return (instant, twelve = false) => {
    const parts = Object.fromEntries(
      formatter.formatToParts(instant).map(({ type, value }) => [type, value]),
    );
    const hour = Number(parts.hour);
    const time = (twelve ? hour % 12 || 12 : parts.hour) + ':' + parts.minute;
    return {
      time,
      suffix: twelve ? (hour >= 12 ? 'PM' : 'AM') : '',
      date: parts.weekday + ' ' + parts.day,
      month: parts.month,
      zone: parts.timeZoneName,
      hour: hour + Number(parts.minute) / 60,
    };
  };
}

export function shift(minutes) {
  if (!minutes) return 'Now';
  const whole = Math.floor(Math.abs(minutes) / 60),
    rest = Math.abs(minutes) % 60;
  return (
    (minutes < 0 ? '−' : '+') + [whole ? whole + 'h' : '', rest ? rest + 'm' : ''].filter(Boolean).join(' ')
  );
}
