// Four original prints. The SVG remains editable in the downloaded file.
export function study(i) {
  const [sky, horizon, sun, ink] = [
    ['#38208b', '#fe7e67', '#fff2b3', '#191033'],
    ['#ff4d1c', '#ffba64', '#fef1bb', '#39091b'],
    ['#063a40', '#a5f5bc', '#edffd2', '#05191e'],
    ['#181837', '#9c94ff', '#ffcfe4', '#0d0c21'],
  ][i];
  const repeat = (n, draw) => Array.from({ length: n }, (_, k) => draw(k)).join('');
  const mark =
    i % 2 === 0
      ? repeat(
          44,
          (n) =>
            `<ellipse cx="200" cy="250" rx="176" ry="94" transform="rotate(${n * 4.1} 200 250)" stroke="${ink}" stroke-width="1.4" fill="none"/>`,
        )
      : repeat(
          28,
          (n) =>
            `<circle cx="${198 + Math.sin(n / 8) * n * 2}" cy="${269 - n * 1.8}" r="${190 - n * 6}" stroke="${ink}" stroke-width="${1 + n / 10}" fill="none"/>`,
        );
  return `<svg aria-hidden="true" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="sky${i}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".7" stop-color="${horizon}"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs>
    <path fill="url(#sky${i})" d="M0 0h400v600H0z"/>
    <circle fill="${sun}" cx="${[194, 127, 265, 240][i]}" cy="250" r="${[121, 93, 86, 128][i]}"/>
    ${mark}
    ${repeat(32, (n) => `<path d="M-20 ${382 + n * 6} Q ${76 + i * 73} ${290 + n * 12} 420 ${430 + n * 4}" fill="none" stroke="${ink}" stroke-width="${1 + n * 0.28}"/>`)}
    <path fill="${ink}" d="M0 568H400V600H0z"/>
  </svg>`;
}
