// Draw once at build time. The offline files need no gallery assets.
export function printEdition() {
  const canvas = document.createElement('canvas');
  const width = (canvas.width = 960),
    height = (canvas.height = 720);
  const ctx = canvas.getContext('2d');
  const { PI, sin, cos } = Math;
  const inks = [
    [
      'Dusk',
      'An ivory moon rising over violet peaks',
      '#171245',
      '#a290ff',
      '#ffc4a5',
      '#fff4dd',
      '#5143bf',
      '#120d32',
    ],
    [
      'Amber',
      'Ochre and rust contours spiraling around a dark core',
      '#ffedae',
      '#ffb13d',
      '#ff5124',
      '#ffcf6d',
      '#911803',
      '#271210',
    ],
    [
      'Lilac',
      'Bands of pink and lilac silk crossing a black field',
      '#110e1f',
      '#211038',
      '#130c28',
      '#ffdad8',
      '#a796ff',
      '#ff3c67',
    ],
    [
      'Lagoon',
      'A tide of teal lines under a pale blue sun',
      '#002f43',
      '#05aec6',
      '#caf3c6',
      '#faffd3',
      '#006c87',
      '#001325',
    ],
    [
      'Night',
      'A glacier of cobalt lines folding into midnight',
      '#05091d',
      '#00041d',
      '#002369',
      '#9fffe7',
      '#0060ff',
      '#d7faff',
    ],
    [
      'Ember',
      'A golden sun above ridges of vermilion and black',
      '#8b0021',
      '#ff4121',
      '#ffb342',
      '#fff6be',
      '#e93513',
      '#160b20',
    ],
  ];
  function wash(x, y, u, v, ...stops) {
    const paint = ctx.createLinearGradient(x, y, u, v);
    stops.forEach((color, i) => paint.addColorStop(i / (stops.length - 1), color));
    return paint;
  }
  const small = document.createElement('canvas');
  small.width = 360;
  small.height = 270;
  return inks.map(([title, alt, sky, air, light, sun, mid, deep], i) => {
    let seed = 712 + i;
    function noise() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    ctx.fillStyle = wash(0, 0, 0, 540, sky, air, light);
    ctx.fillRect(0, 0, width, height);
    if (i === 1) {
      ctx.save();
      ctx.translate(478, 360);
      for (let k = 0; k < 158; k++) {
        ctx.rotate(0.041);
        ctx.beginPath();
        ctx.ellipse(30 + 74 * cos(k * 0.04), 0, 644 - k * 3.7, 306 - k * 1.8, 0, 0, PI * 2);
        ctx.fillStyle = wash(-350, 0, 350, 0, light, mid, deep);
        ctx.fill();
        ctx.strokeStyle = wash(-320, 0, 260, 0, deep, light, sun);
        ctx.lineWidth = 2.7;
        ctx.stroke();
      }
      ctx.restore();
    } else if (i === 4) {
      ctx.save();
      ctx.translate(462, 343);
      for (let k = 0; k < 165; k++) {
        ctx.rotate(0.019);
        ctx.beginPath();
        ctx.ellipse(36 * sin(0.13 * k), 0, 444 - 1.75 * k, 100 + 56 * cos(0.09 * k), 0.6, 0, 2 * PI);
        ctx.strokeStyle = wash(0, -340, 0, 330, sun, mid, sky, mid, deep);
        ctx.lineWidth = 2.8;
        ctx.stroke();
      }
      ctx.restore();
    } else if (i === 2) {
      for (let j = 0; j < 3; j++) {
        ctx.strokeStyle = wash(50, 0, 860, 0, mid, sun, deep, mid);
        ctx.lineWidth = 1.9;
        for (let k = 0; k < 120; k++) {
          const t = k / 119;
          ctx.beginPath();
          ctx.moveTo(-10, 40 + j * 340 + 270 * t);
          ctx.bezierCurveTo(
            390,
            -480 + 900 * t + 280 * j,
            470 + 320 * sin(PI * t),
            1250 - 1140 * t - 190 * j,
            990,
            250 + 310 * cos(PI * t + i) + 190 * j,
          );
          ctx.stroke();
        }
      }
    } else {
      const sea = i === 3,
        x = sea ? 365 : 536,
        y = sea ? 224 : 275;
      const halo = ctx.createRadialGradient(x, y, 98, x, y, 530);
      halo.addColorStop(0, light);
      halo.addColorStop(1, light + '00');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = wash(0, y - 140, 0, y + 150, sun, sun, light);
      ctx.beginPath();
      ctx.arc(x, y, sea ? 103 : 146, 0, 2 * PI);
      ctx.fill();
      for (let n = 0; n < 12; n++) {
        const ridge = Array.from({ length: 481 }, (_, k) => {
          const f = k / 480;
          return (
            308 +
            n * 34 +
            (sea ? 14 : 57) * sin(f * 6 + n * 1.5 + i) +
            (sea ? 5 : 22) * cos(f * 17 - n * 0.7) +
            (sea ? 2 : 9) * sin(f * 34 + n) +
            4 * sin(f * 69 + n * 7) +
            noise() * 4
          );
        });
        const base = 250 + 34 * n;
        ctx.beginPath();
        ctx.moveTo(0, height);
        ridge.forEach((yy, k) => ctx.lineTo(k * 2, yy));
        ctx.lineTo(width, height);
        ctx.fillStyle = wash(0, base, 0, base + 178, n > 6 ? deep : mid, deep);
        ctx.fill();
        ctx.lineWidth = 1.4;
        for (let l = 0; l < 19; l++) {
          ctx.beginPath();
          ctx.globalAlpha = (sea ? 0.68 : 0.48) * (1 - l / 20) * (1 - n / 14);
          ctx.strokeStyle = wash(0, 0, width, 0, mid, sun, mid);
          ridge.forEach((yy, k) => ctx.lineTo(k * 2, yy + l * 5 + sin(k * 0.025) * l * 1.2));
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    const pixels = ctx.getImageData(0, 0, width, height);
    for (let n = 0; n < pixels.data.length; n += 4) {
      const grain = (noise() - 0.5) * 20;
      for (let c = 0; c < 3; c++) pixels.data[n + c] += grain;
    }
    ctx.putImageData(pixels, 0, 0);
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    return {
      title,
      alt,
      width,
      height,
      src: canvas.toDataURL('image/webp', 0.74),
      thumb: small.toDataURL('image/webp', 0.76),
    };
  });
}
