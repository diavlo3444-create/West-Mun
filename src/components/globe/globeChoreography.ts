import * as THREE from 'three';

export type ContinentKey =
  | 'africa'
  | 'europe'
  | 'asia'
  | 'north-america'
  | 'south-america'
  | 'oceania';

export interface ContinentTarget {
  key: ContinentKey;
  label: string;
  lat: number;
  lon: number;
  coordinatesLabel: string;
}

/**
 * Centralized geographical coordinates for every continent destination.
 * Derived directly from equirectangular SphereGeometry UV mapping.
 */
export const CONTINENT_TARGETS: Record<ContinentKey, ContinentTarget> = {
  africa: {
    key: 'africa',
    label: 'AFRICA',
    lat: 0,
    lon: 20,
    coordinatesLabel: '0° N / 20° E',
  },
  europe: {
    key: 'europe',
    label: 'EUROPE',
    lat: 50,
    lon: 15,
    coordinatesLabel: '50° N / 15° E',
  },
  asia: {
    key: 'asia',
    label: 'ASIA',
    lat: 35,
    lon: 100,
    coordinatesLabel: '35° N / 100° E',
  },
  'north-america': {
    key: 'north-america',
    label: 'NORTH AMERICA',
    lat: 40,
    lon: -100,
    coordinatesLabel: '40° N / 100° W',
  },
  'south-america': {
    key: 'south-america',
    label: 'SOUTH AMERICA',
    lat: -15,
    lon: -60,
    coordinatesLabel: '15° S / 60° W',
  },
  oceania: {
    key: 'oceania',
    label: 'OCEANIA',
    lat: -25,
    lon: 135,
    coordinatesLabel: '25° S / 135° E',
  },
};

export interface GlobeDestination {
  id: string;
  sectionIds: string[];
  primarySectionId: string;
  stepNumber: string;
  totalSteps: string;
  sectionLabel: string;
  continentKey: ContinentKey;
  continentLabel: string;
  lat: number;
  lon: number;
  coordinatesLabel: string;
  cameraZDesktop: number;
  cameraZMobile: number;
  offsetXDesktop: number;
  offsetYDesktop: number;
  offsetYMobile: number;
  globeScaleDesktop: number;
  globeScaleMobile: number;
}

/**
 * Mandatory fixed 7-destination continent journey matching page sections in order:
 * 01 / 07: Home / Introduction -> Africa
 * 02 / 07: About WEST MUN -> Europe
 * 03 / 07: Conference Information -> Asia
 * 04 / 07: Committees -> North America
 * 05 / 07: Secretariat -> South America
 * 06 / 07: Delegate Experience -> Oceania
 * 07 / 07: Registration -> Africa
 */
export const GLOBE_DESTINATIONS: GlobeDestination[] = [
  {
    id: 'home-intro',
    sectionIds: ['hero', 'announcements', 'intro'],
    primarySectionId: 'hero',
    stepNumber: '01',
    totalSteps: '07',
    sectionLabel: 'Home / Introduction',
    continentKey: 'africa',
    continentLabel: CONTINENT_TARGETS.africa.label,
    lat: CONTINENT_TARGETS.africa.lat,
    lon: CONTINENT_TARGETS.africa.lon,
    coordinatesLabel: CONTINENT_TARGETS.africa.coordinatesLabel,
    cameraZDesktop: 4.45,
    cameraZMobile: 5.6,
    offsetXDesktop: 0.58,
    offsetYDesktop: -0.02,
    offsetYMobile: 0.24,
    globeScaleDesktop: 1.04,
    globeScaleMobile: 0.86,
  },
  {
    id: 'about-west-mun',
    sectionIds: ['about'],
    primarySectionId: 'about',
    stepNumber: '02',
    totalSteps: '07',
    sectionLabel: 'About WEST MUN',
    continentKey: 'europe',
    continentLabel: CONTINENT_TARGETS.europe.label,
    lat: CONTINENT_TARGETS.europe.lat,
    lon: CONTINENT_TARGETS.europe.lon,
    coordinatesLabel: CONTINENT_TARGETS.europe.coordinatesLabel,
    cameraZDesktop: 4.1,
    cameraZMobile: 5.4,
    offsetXDesktop: 0,
    offsetYDesktop: 0,
    offsetYMobile: 0.28,
    globeScaleDesktop: 1.06,
    globeScaleMobile: 0.84,
  },
  {
    id: 'conference-info',
    sectionIds: ['highlights', 'schedule'],
    primarySectionId: 'highlights',
    stepNumber: '03',
    totalSteps: '07',
    sectionLabel: 'Conference Information',
    continentKey: 'asia',
    continentLabel: CONTINENT_TARGETS.asia.label,
    lat: CONTINENT_TARGETS.asia.lat,
    lon: CONTINENT_TARGETS.asia.lon,
    coordinatesLabel: CONTINENT_TARGETS.asia.coordinatesLabel,
    cameraZDesktop: 4.2,
    cameraZMobile: 5.5,
    offsetXDesktop: 0,
    offsetYDesktop: 0,
    offsetYMobile: 0.28,
    globeScaleDesktop: 1.04,
    globeScaleMobile: 0.84,
  },
  {
    id: 'committees',
    sectionIds: ['committees'],
    primarySectionId: 'committees',
    stepNumber: '04',
    totalSteps: '07',
    sectionLabel: 'Committees',
    continentKey: 'north-america',
    continentLabel: CONTINENT_TARGETS['north-america'].label,
    lat: CONTINENT_TARGETS['north-america'].lat,
    lon: CONTINENT_TARGETS['north-america'].lon,
    coordinatesLabel: CONTINENT_TARGETS['north-america'].coordinatesLabel,
    cameraZDesktop: 4.16,
    cameraZMobile: 5.45,
    offsetXDesktop: 0,
    offsetYDesktop: 0,
    offsetYMobile: 0.28,
    globeScaleDesktop: 1.05,
    globeScaleMobile: 0.84,
  },
  {
    id: 'secretariat',
    sectionIds: ['secretariat'],
    primarySectionId: 'secretariat',
    stepNumber: '05',
    totalSteps: '07',
    sectionLabel: 'Secretariat',
    continentKey: 'south-america',
    continentLabel: CONTINENT_TARGETS['south-america'].label,
    lat: CONTINENT_TARGETS['south-america'].lat,
    lon: CONTINENT_TARGETS['south-america'].lon,
    coordinatesLabel: CONTINENT_TARGETS['south-america'].coordinatesLabel,
    cameraZDesktop: 4.12,
    cameraZMobile: 5.45,
    offsetXDesktop: 0,
    offsetYDesktop: 0,
    offsetYMobile: 0.28,
    globeScaleDesktop: 1.05,
    globeScaleMobile: 0.84,
  },
  {
    id: 'delegate-experience',
    sectionIds: ['experience'],
    primarySectionId: 'experience',
    stepNumber: '06',
    totalSteps: '07',
    sectionLabel: 'Delegate Experience',
    continentKey: 'oceania',
    continentLabel: CONTINENT_TARGETS.oceania.label,
    lat: CONTINENT_TARGETS.oceania.lat,
    lon: CONTINENT_TARGETS.oceania.lon,
    coordinatesLabel: CONTINENT_TARGETS.oceania.coordinatesLabel,
    cameraZDesktop: 4.25,
    cameraZMobile: 5.55,
    offsetXDesktop: 0,
    offsetYDesktop: 0,
    offsetYMobile: 0.28,
    globeScaleDesktop: 1.04,
    globeScaleMobile: 0.84,
  },
  {
    id: 'registration',
    sectionIds: ['documents', 'register', 'sponsors'],
    primarySectionId: 'register',
    stepNumber: '07',
    totalSteps: '07',
    sectionLabel: 'Registration',
    continentKey: 'africa',
    continentLabel: CONTINENT_TARGETS.africa.label,
    lat: CONTINENT_TARGETS.africa.lat,
    lon: CONTINENT_TARGETS.africa.lon,
    coordinatesLabel: CONTINENT_TARGETS.africa.coordinatesLabel,
    cameraZDesktop: 3.96,
    cameraZMobile: 5.25,
    offsetXDesktop: 0,
    offsetYDesktop: 0,
    offsetYMobile: 0.26,
    globeScaleDesktop: 1.08,
    globeScaleMobile: 0.86,
  },
];

export interface DiplomaticHub {
  id: string;
  name: string;
  lat: number;
  lon: number;
  isPrimary?: boolean;
}

export const DIPLOMATIC_HUBS: DiplomaticHub[] = [
  { id: 'africa', name: 'Africa', lat: CONTINENT_TARGETS.africa.lat, lon: CONTINENT_TARGETS.africa.lon, isPrimary: true },
  { id: 'europe', name: 'Europe', lat: CONTINENT_TARGETS.europe.lat, lon: CONTINENT_TARGETS.europe.lon },
  { id: 'asia', name: 'Asia', lat: CONTINENT_TARGETS.asia.lat, lon: CONTINENT_TARGETS.asia.lon },
  { id: 'north-america', name: 'North America', lat: CONTINENT_TARGETS['north-america'].lat, lon: CONTINENT_TARGETS['north-america'].lon },
  { id: 'south-america', name: 'South America', lat: CONTINENT_TARGETS['south-america'].lat, lon: CONTINENT_TARGETS['south-america'].lon },
  { id: 'oceania', name: 'Oceania', lat: CONTINENT_TARGETS.oceania.lat, lon: CONTINENT_TARGETS.oceania.lon },
  { id: 'riyadh', name: 'Riyadh', lat: 24.7136, lon: 46.6753, isPrimary: true },
];

export const DIPLOMATIC_ARCS: Array<[string, string]> = [
  ['africa', 'europe'],
  ['europe', 'asia'],
  ['asia', 'north-america'],
  ['north-america', 'south-america'],
  ['south-america', 'oceania'],
  ['oceania', 'africa'],
  ['africa', 'riyadh'],
  ['europe', 'riyadh'],
];

/**
 * Converts geographic latitude/longitude (degrees) to Three.js SphereGeometry coordinates.
 * Matches Three.js equirectangular SphereGeometry UV mapping:
 * u = (lon + 180) / 360, v = (lat + 90) / 180.
 */
export function latLonToVector3(
  lat: number,
  lon: number,
  radius: number,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  const latRad = THREE.MathUtils.degToRad(lat);
  const lonRad = THREE.MathUtils.degToRad(lon);
  const cosLat = Math.cos(latRad);

  target.set(
    radius * cosLat * Math.cos(lonRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lonRad),
  );
  return target;
}

/**
 * Computes the exact North-Up Quaternion orientation for the globe mesh so that
 * the geographic coordinate (lat, lon) faces directly toward the +Z camera axis.
 */
export function targetQuaternionForLatLon(
  lat: number,
  lon: number,
  target = new THREE.Quaternion(),
): THREE.Quaternion {
  const latRad = THREE.MathUtils.degToRad(lat);
  const lonRad = THREE.MathUtils.degToRad(lon);
  const euler = new THREE.Euler(latRad, -Math.PI / 2 - lonRad, 0, 'XYZ');
  return target.setFromEuler(euler);
}
