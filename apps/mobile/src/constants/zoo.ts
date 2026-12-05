// Constantes geográficas y de mapa del Zoológico Municipal Nicolás Bravo, Tulancingo.
// Calibración provisional para SVG canónico 1600x1200 (spec 017). Ajustar con medición real.

/** Dimensiones del SVG canónico (viewBox="0 0 1600 1200"). */
export const SVG_WIDTH = 1600;
export const SVG_HEIGHT = 1200;

/**
 * Bounding-box geográfico provisional del zoológico.
 * Derivado del levantamiento DBR-019; requiere validación en campo.
 */
export const ZOO_BOUNDS = {
  latMin: 20.0799,
  latMax: 20.0813,
  lonMin: -98.3624,
  lonMax: -98.3611,
};

/**
 * Posición de la entrada principal en coordenadas SVG canónicas.
 * Centro del elemento id="Inicio" en el SVG canónico.
 */
export const ZOO_ENTRANCE_SVG = { svgX: 523, svgY: 828 };

export const FOOD_SERVICE_MAP_ID = 'food-court';
export const FOOD_SERVICE_MAP_ANCHOR = {
  svgId: 'establecimientos_comida',
  mapX: 599 / SVG_WIDTH,
  mapY: 551 / SVG_HEIGHT,
};

/**
 * Coordenadas GPS de la entrada principal (Inicio, DBR-019).
 */
export const ZOO_ENTRANCE_GPS = {
  lat: 20.0808334,
  lon: -98.3614225,
};

/** Radio en metros para detectar llegada a un recinto destino (CA-12 / V2.1). */
export const ARRIVAL_RADIUS_METERS = 8;

/** Precisión GPS mínima aceptable en metros. */
export const GPS_ACCURACY_THRESHOLD_METERS = 60;

/** Intervalo mínimo de movimiento en metros para emitir nueva posición GPS. */
export const GPS_DISTANCE_INTERVAL_METERS = 3;

export const ROUTE_LINE_DASH = '8, 6';
export const ROUTE_LINE_WIDTH = 3;

/**
 * Parámetros de zoom, desplazamiento y centrado del visor del mapa.
 */
export const MIN_ZOOM_SCALE = 1.0;
export const MAX_ZOOM_SCALE = 4;
export const INITIAL_MAP_ZOOM = 2.2;
export const ZOOM_STEP = 0.5;
export const CENTER_LOCATION_ZOOM = 2.0;

// Borde exterior continuo de la capa contorno. Los trazos dobles del muro
// no forman un polígono de pertenencia para los marcadores.
const ZOO_CONTOUR_VERTICES: Array<[number, number]> = [
  [943.9, 0.9], [948.7, 9.2], [992.3, 103.4], [1025.5, 171.9],
  [1062.6, 249.6], [1119.3, 366.1], [1150.7, 424.2], [1154.2, 463],
  [1153.4, 492.2], [1154.7, 590.9], [1155.1, 706.9], [1156.9, 952.2],
  [794.2, 994.1], [780.3, 832.6], [720.9, 827.4], [616.2, 837],
  [519.3, 853.6], [431.6, 860.5], [426.8, 781.1], [390.6, 664.2],
  [429.4, 625.8], [490.1, 536.8], [454.3, 516.7], [538.5, 447.7],
  [580.4, 406.3], [564.2, 358.7], [604.4, 321.6], [527.6, 151],
  [693.4, 96], [700, 106.5],
];

export const ZOO_CONTOUR_SEGMENTS: Array<[number, number, number, number]> = ZOO_CONTOUR_VERTICES.map(
  ([x, y], index) => {
    const [nextX, nextY] = ZOO_CONTOUR_VERTICES[(index + 1) % ZOO_CONTOUR_VERTICES.length];
    return [x, y, nextX, nextY];
  },
);

export function isPointInSvgContour(
  svgX: number,
  svgY: number,
  segments: Array<[number, number, number, number]> = ZOO_CONTOUR_SEGMENTS,
): boolean {
  let inside = false;
  for (let i = 0; i < segments.length; i++) {
    const [x1, y1, x2, y2] = segments[i];
    const intersects = y1 > svgY !== y2 > svgY && svgX < ((x2 - x1) * (svgY - y1)) / ((y2 - y1) || 1e-9) + x1;
    if (intersects) inside = !inside;
  }
  return inside;
}
