import type { CSSProperties } from 'react';
import { loginContours, loginTraceContours } from './contourPaths';

// Motas de luz: posiciones, radios, opacidades y ritmos elegidos a mano para
// que la animación respire sin distraer del formulario. Cada mota tiene su
// propia deriva (dx/dy) para que el conjunto nunca se sienta mecánico.
const motes = [
  { x: 84, y: 178, r: 1.5, o: 0.4, duration: 15, delay: -3, dx: 7, dy: -16 },
  { x: 152, y: 96, r: 1, o: 0.24, duration: 18, delay: -9, dx: -6, dy: -13 },
  { x: 214, y: 318, r: 1.8, o: 0.3, duration: 20, delay: -12, dx: 10, dy: -18 },
  { x: 74, y: 540, r: 1.2, o: 0.26, duration: 17, delay: -5, dx: -9, dy: -10 },
  { x: 138, y: 708, r: 2, o: 0.32, duration: 22, delay: -15, dx: 12, dy: -22 },
  { x: 258, y: 836, r: 1.4, o: 0.26, duration: 14, delay: -8, dx: -7, dy: -12 },
  { x: 574, y: 250, r: 1.6, o: 0.32, duration: 19, delay: -4, dx: 8, dy: -15 },
  { x: 546, y: 430, r: 1, o: 0.22, duration: 16, delay: -10, dx: -5, dy: -9 },
  { x: 606, y: 596, r: 2.3, o: 0.3, duration: 21, delay: -7, dx: -12, dy: 9 },
  { x: 520, y: 814, r: 1.3, o: 0.28, duration: 15, delay: -11, dx: 9, dy: -17 },
  { x: 420, y: 128, r: 1.1, o: 0.2, duration: 23, delay: -2, dx: -8, dy: -11 },
  { x: 324, y: 900, r: 1.6, o: 0.26, duration: 18, delay: -6, dx: 6, dy: -14 },
  { x: 110, y: 396, r: 1, o: 0.2, duration: 25, delay: -13, dx: 11, dy: -8 },
  { x: 462, y: 330, r: 1.2, o: 0.24, duration: 17, delay: -1, dx: -7, dy: -12 },
  { x: 198, y: 596, r: 1.7, o: 0.22, duration: 19, delay: -16, dx: 8, dy: -18 },
  { x: 388, y: 706, r: 1.2, o: 0.26, duration: 16, delay: -14, dx: -6, dy: -10 },
  { x: 62, y: 236, r: 1.4, o: 0.24, duration: 21, delay: -9, dx: 9, dy: -15 },
  { x: 296, y: 112, r: 1.2, o: 0.22, duration: 24, delay: -17, dx: -7, dy: -19 },
  { x: 598, y: 442, r: 1.8, o: 0.28, duration: 19, delay: -3, dx: -11, dy: 8 },
  { x: 86, y: 918, r: 1.5, o: 0.26, duration: 23, delay: -13, dx: 10, dy: -20 },
  { x: 508, y: 582, r: 1.1, o: 0.2, duration: 17, delay: -7, dx: -6, dy: -12 },
  { x: 356, y: 728, r: 1.3, o: 0.22, duration: 20, delay: -19, dx: 7, dy: -15 },
  { x: -46, y: 284, r: 1.3, o: 0.24, duration: 19, delay: -6, dx: 8, dy: -14 },
  { x: 684, y: 194, r: 1.6, o: 0.28, duration: 22, delay: -12, dx: -9, dy: -17 },
  { x: -18, y: 672, r: 1.1, o: 0.22, duration: 16, delay: -10, dx: -7, dy: -11 },
  { x: 706, y: 512, r: 1.8, o: 0.26, duration: 24, delay: -4, dx: 10, dy: -16 },
  { x: -172, y: 840, r: 1.5, o: 0.2, duration: 21, delay: -15, dx: 12, dy: -18 },
  { x: 812, y: 846, r: 1.2, o: 0.22, duration: 18, delay: -8, dx: -8, dy: -13 },
];

// Destellos de cuatro puntas: aparecen de vez en cuando, como reflejos en el
// agua, y se apagan antes de que el ojo llegue a fijarse en ellos.
const sparklePath =
  'M0 -10 C0.8 -2.6 2.6 -0.8 10 0 C2.6 0.8 0.8 2.6 0 10 C-0.8 2.6 -2.6 0.8 -10 0 C-2.6 -0.8 -0.8 -2.6 0 -10 Z';

const sparkles = [
  { x: 96, y: 148, scale: 1, duration: 16, delay: -3 },
  { x: 212, y: 74, scale: 0.7, duration: 21, delay: -12 },
  { x: 338, y: 142, scale: 0.85, duration: 18, delay: -8 },
  { x: 570, y: 176, scale: 1.05, duration: 23, delay: -16 },
  { x: 600, y: 356, scale: 0.75, duration: 14, delay: -5 },
  { x: 112, y: 330, scale: 0.65, duration: 19, delay: -10 },
  { x: 56, y: 646, scale: 0.8, duration: 22, delay: -18 },
  { x: 606, y: 690, scale: 0.95, duration: 17, delay: -7 },
  { x: 236, y: 884, scale: 1.1, duration: 20, delay: -14 },
  { x: 474, y: 926, scale: 0.8, duration: 15, delay: -1 },
  { x: -42, y: 272, scale: 0.8, duration: 18, delay: -9 },
  { x: 676, y: 78, scale: 0.75, duration: 22, delay: -6 },
  { x: -12, y: 782, scale: 0.9, duration: 24, delay: -17 },
  { x: 708, y: 490, scale: 1, duration: 19, delay: -11 },
  { x: -158, y: 546, scale: 0.7, duration: 21, delay: -4 },
  { x: 824, y: 856, scale: 0.8, duration: 17, delay: -13 },
];

// Estrellas fugaces muy espaciadas: cruzan el panel en un par de segundos y
// permanecen ocultas el resto del ciclo. La animación abarca tres ciclos y en
// cada uno la estrella nace en un punto distinto (A, B y C), así no aparece
// siempre en el mismo sitio.
const streaks = [
  {
    x1: -48,
    y1: 96,
    x2: 66,
    y2: 210,
    duration: 27,
    delay: -6,
    dx: '220px',
    dy: '220px',
    jumpX: '52px',
    jumpY: '-38px',
    jumpX2: '-44px',
    jumpY2: '50px',
    gradient: 'login-backdrop-streak',
  },
  {
    x1: 690,
    y1: 748,
    x2: 606,
    y2: 832,
    duration: 33,
    delay: -19,
    dx: '-200px',
    dy: '200px',
    jumpX: '-48px',
    jumpY: '-42px',
    jumpX2: '54px',
    jumpY2: '36px',
    gradient: 'login-backdrop-streak-left',
  },
  {
    x1: 442,
    y1: 62,
    x2: 540,
    y2: 148,
    duration: 39,
    delay: -27,
    dx: '230px',
    dy: '190px',
    jumpX: '-58px',
    jumpY: '30px',
    jumpX2: '38px',
    jumpY2: '-48px',
    gradient: 'login-backdrop-streak',
  },
  {
    x1: 612,
    y1: 486,
    x2: 536,
    y2: 570,
    duration: 31,
    delay: -11,
    dx: '-250px',
    dy: '210px',
    jumpX: '44px',
    jumpY: '44px',
    jumpX2: '-52px',
    jumpY2: '-32px',
    gradient: 'login-backdrop-streak-left',
  },
];

// Pulsos de luz que recorren las curvas maestras. Las velocidades y sentidos
// distintos evitan que el movimiento parezca sincronizado.
const traces = [
  { d: loginTraceContours[0], duration: 26, delay: -4, dash: '0.07 0.93', reverse: false },
  { d: loginTraceContours[1], duration: 34, delay: -23, dash: '0.045 0.955', reverse: false },
  { d: loginContours[9].d, duration: 44, delay: -36, dash: '0.05 0.95', reverse: true },
  { d: loginContours[5].d, duration: 38, delay: -12, dash: '0.035 0.965', reverse: false },
  { d: loginContours[11].d, duration: 50, delay: -44, dash: '0.05 0.95', reverse: true },
];

/**
 * Fondo decorativo del panel verde del login: un mapa de curvas de nivel que
 * respira lentamente, con auroras suaves, motas de luz, destellos y estrellas
 * fugaces. Puramente estético: queda oculto a lectores de pantalla y nunca
 * captura el puntero.
 */
export default function LoginBackdrop() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="-300 0 1240 1000"
      preserveAspectRatio="xMidYMid slice"
      className="login-backdrop pointer-events-none absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id="login-backdrop-base" x1="0.08" y1="0" x2="0.78" y2="1">
          <stop offset="0" stopColor="#315743" />
          <stop offset="0.52" stopColor="#284B3D" />
          <stop offset="1" stopColor="#1D382D" />
        </linearGradient>

        <radialGradient id="login-backdrop-aurora-warm">
          <stop offset="0" stopColor="#93B79F" stopOpacity="0.32" />
          <stop offset="0.55" stopColor="#93B79F" stopOpacity="0.1" />
          <stop offset="1" stopColor="#93B79F" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="login-backdrop-aurora-cool">
          <stop offset="0" stopColor="#6FA08B" stopOpacity="0.28" />
          <stop offset="0.6" stopColor="#6FA08B" stopOpacity="0.08" />
          <stop offset="1" stopColor="#6FA08B" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="login-backdrop-aurora-deep">
          <stop offset="0" stopColor="#122B21" stopOpacity="0.5" />
          <stop offset="0.65" stopColor="#122B21" stopOpacity="0.18" />
          <stop offset="1" stopColor="#122B21" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="login-backdrop-aurora-mist">
          <stop offset="0" stopColor="#A8C4B0" stopOpacity="0.22" />
          <stop offset="0.55" stopColor="#A8C4B0" stopOpacity="0.07" />
          <stop offset="1" stopColor="#A8C4B0" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="login-backdrop-aurora-veil">
          <stop offset="0" stopColor="#517B69" stopOpacity="0.3" />
          <stop offset="0.6" stopColor="#517B69" stopOpacity="0.08" />
          <stop offset="1" stopColor="#517B69" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="login-backdrop-halo">
          <stop offset="0" stopColor="#F5F2EA" stopOpacity="0.11" />
          <stop offset="0.5" stopColor="#F5F2EA" stopOpacity="0.05" />
          <stop offset="1" stopColor="#F5F2EA" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="login-backdrop-vignette" cx="50%" cy="48%" r="72%">
          <stop offset="0.55" stopColor="#0C1F17" stopOpacity="0" />
          <stop offset="0.82" stopColor="#0C1F17" stopOpacity="0.16" />
          <stop offset="1" stopColor="#0C1F17" stopOpacity="0.42" />
        </radialGradient>

        <linearGradient id="login-backdrop-streak" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F5F2EA" stopOpacity="0" />
          <stop offset="0.7" stopColor="#F5F2EA" stopOpacity="0.25" />
          <stop offset="1" stopColor="#F5F2EA" stopOpacity="0.85" />
        </linearGradient>

        <linearGradient id="login-backdrop-streak-left" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F5F2EA" stopOpacity="0" />
          <stop offset="0.7" stopColor="#F5F2EA" stopOpacity="0.25" />
          <stop offset="1" stopColor="#F5F2EA" stopOpacity="0.85" />
        </linearGradient>

        <radialGradient
          id="login-backdrop-clear"
          gradientUnits="userSpaceOnUse"
          cx="320"
          cy="500"
          r="250"
        >
          <stop offset="0" stopColor="#000000" />
          <stop offset="0.34" stopColor="#000000" />
          <stop offset="0.9" stopColor="#FFFFFF" />
        </radialGradient>

        <mask id="login-backdrop-clear-mask" maskUnits="userSpaceOnUse" x="-300" y="0" width="1240" height="1000">
          <rect x="-300" width="1240" height="1000" fill="url(#login-backdrop-clear)" />
        </mask>
      </defs>

      <rect x="-300" width="1240" height="1000" fill="url(#login-backdrop-base)" />

      <g>
        <ellipse
          className="login-backdrop__aurora login-backdrop__aurora--warm"
          cx="110"
          cy="190"
          rx="330"
          ry="330"
          fill="url(#login-backdrop-aurora-warm)"
        />
        <ellipse
          className="login-backdrop__aurora login-backdrop__aurora--cool"
          cx="580"
          cy="770"
          rx="380"
          ry="360"
          fill="url(#login-backdrop-aurora-cool)"
        />
        <ellipse
          className="login-backdrop__aurora login-backdrop__aurora--deep"
          cx="540"
          cy="70"
          rx="320"
          ry="280"
          fill="url(#login-backdrop-aurora-deep)"
        />
        <ellipse
          className="login-backdrop__aurora login-backdrop__aurora--mist"
          cx="340"
          cy="960"
          rx="430"
          ry="300"
          fill="url(#login-backdrop-aurora-mist)"
        />
        <ellipse
          className="login-backdrop__aurora login-backdrop__aurora--veil"
          cx="-20"
          cy="520"
          rx="320"
          ry="380"
          fill="url(#login-backdrop-aurora-veil)"
        />
      </g>

      <ellipse
        className="login-backdrop__halo"
        cx="320"
        cy="500"
        rx="270"
        ry="230"
        fill="url(#login-backdrop-halo)"
      />

      <g mask="url(#login-backdrop-clear-mask)">
        <g className="login-backdrop__contours">
          <g>
            {loginContours.map((contour, index) =>
              contour.major ? null : (
                <path key={index} d={contour.d} className="login-backdrop__contour" />
              )
            )}
          </g>

          <g className="login-backdrop__majors">
            {loginContours.map((contour, index) =>
              contour.major ? (
                <path
                  key={index}
                  d={contour.d}
                  className="login-backdrop__contour login-backdrop__contour--major"
                />
              ) : null
            )}
          </g>

          {traces.map((trace, index) => (
            <path
              key={`trace-${index}`}
              d={trace.d}
              pathLength={1}
              strokeDasharray={trace.dash}
              className={
                trace.reverse
                  ? 'login-backdrop__trace login-backdrop__trace--reverse'
                  : 'login-backdrop__trace'
              }
              style={
                {
                  animationDuration: `${trace.duration}s`,
                  animationDelay: `${trace.delay}s`,
                } as CSSProperties
              }
            />
          ))}
        </g>
      </g>

      <g className="login-backdrop__pulses">
        <circle
          className="login-backdrop__pulse"
          cx="320"
          cy="500"
          r="190"
          style={{ animationDuration: '32s', animationDelay: '-3s' }}
        />
        <circle
          className="login-backdrop__pulse"
          cx="320"
          cy="500"
          r="170"
          style={{ animationDuration: '32s', animationDelay: '-19s' }}
        />
      </g>

      <rect x="-300" width="1240" height="1000" fill="url(#login-backdrop-vignette)" />

      <g>
        {motes.map((mote, index) => (
          <circle
            key={index}
            className="login-backdrop__mote"
            cx={mote.x}
            cy={mote.y}
            r={mote.r}
            fill="#F5F2EA"
            fillOpacity={mote.o}
            style={
              {
                animationDuration: `${mote.duration}s`,
                animationDelay: `${mote.delay}s`,
                '--mote-dx': `${mote.dx}px`,
                '--mote-dy': `${mote.dy}px`,
              } as CSSProperties
            }
          />
        ))}
      </g>

      <g fill="#F5F2EA" fillOpacity="0.8">
        {sparkles.map((sparkle, index) => (
          <g
            key={`sparkle-${index}`}
            transform={`translate(${sparkle.x} ${sparkle.y}) scale(${sparkle.scale})`}
          >
            <path
              d={sparklePath}
              className="login-backdrop__sparkle"
              style={
                {
                  animationDuration: `${sparkle.duration}s`,
                  animationDelay: `${sparkle.delay}s`,
                } as CSSProperties
              }
            />
          </g>
        ))}
      </g>

      <g>
        {streaks.map((streak, index) => (
          <line
            key={`streak-${index}`}
            className="login-backdrop__streak"
            x1={streak.x1}
            y1={streak.y1}
            x2={streak.x2}
            y2={streak.y2}
            stroke={`url(#${streak.gradient})`}
            strokeWidth="1.2"
            strokeLinecap="round"
            style={
              {
                // Tres ciclos por animación: uno por cada punto de partida.
                animationDuration: `${streak.duration * 3}s`,
                animationDelay: `${streak.delay}s`,
                '--streak-dx': streak.dx,
                '--streak-dy': streak.dy,
                '--streak-jump-x': streak.jumpX,
                '--streak-jump-y': streak.jumpY,
                '--streak-jump-x2': streak.jumpX2,
                '--streak-jump-y2': streak.jumpY2,
              } as CSSProperties
            }
          />
        ))}
      </g>
    </svg>
  );
}
