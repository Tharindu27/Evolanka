// Main towns of Sri Lanka, used as journey start points and to name the towns a route passes through.
// Coordinates are town centres, accurate to about a kilometre.

export type TownKind = 'city' | 'town' | 'airport';

export type Town = {
  id: string;
  name: string;
  district: string;
  lat: number;
  lng: number;
  kind: TownKind;
  // One of the 30 towns on the trip planner's map, spread so every part of the island is covered.
  onMap: boolean;
};

const MAP_TOWNS = new Set([
  'colombo',
  'negombo',
  'bentota',
  'galle',
  'mirissa',
  'tangalle',
  'hambantota',
  'tissamaharama',
  'ratnapura',
  'kitulgala',
  'pinnawala',
  'kandy',
  'nuwara-eliya',
  'hatton',
  'ella',
  'badulla',
  'udawalawe',
  'kurunegala',
  'dambulla',
  'sigiriya',
  'polonnaruwa',
  'anuradhapura',
  'puttalam',
  'kalpitiya',
  'trincomalee',
  'batticaloa',
  'arugam-bay',
  'vavuniya',
  'mannar',
  'jaffna',
]);

const town = (
  id: string,
  name: string,
  district: string,
  lat: number,
  lng: number,
  kind: TownKind = 'town',
): Town => ({
  id,
  name,
  district,
  lat,
  lng,
  kind,
  onMap: MAP_TOWNS.has(id),
});

export const TOWNS: Town[] = [
  town(
    'bia',
    'Bandaranaike International Airport',
    'Gampaha',
    7.1808,
    79.8841,
    'airport',
  ),
  town(
    'mattala-airport',
    'Mattala Rajapaksa International Airport',
    'Hambantota',
    6.2845,
    81.124,
    'airport',
  ),

  // Western
  town('colombo', 'Colombo', 'Colombo', 6.9271, 79.8612, 'city'),
  town('colombo-fort', 'Colombo Fort', 'Colombo', 6.9344, 79.8428),
  town('moratuwa', 'Moratuwa', 'Colombo', 6.773, 79.8816),
  town('avissawella', 'Avissawella', 'Colombo', 6.9553, 80.2101),
  town('negombo', 'Negombo', 'Gampaha', 7.2083, 79.8358, 'city'),
  town('gampaha', 'Gampaha', 'Gampaha', 7.0917, 79.9997),
  town('kadawatha', 'Kadawatha', 'Gampaha', 7.0016, 79.953),
  town('panadura', 'Panadura', 'Kalutara', 6.7132, 79.9026),
  town('kalutara', 'Kalutara', 'Kalutara', 6.5854, 79.9607),
  town('horana', 'Horana', 'Kalutara', 6.7159, 80.0626),
  town('beruwala', 'Beruwala', 'Kalutara', 6.4788, 79.9828),

  // Southern
  town('bentota', 'Bentota', 'Galle', 6.421, 79.998),
  town('ambalangoda', 'Ambalangoda', 'Galle', 6.2355, 80.0538),
  town('hikkaduwa', 'Hikkaduwa', 'Galle', 6.1395, 80.1063),
  town('galle', 'Galle', 'Galle', 6.0535, 80.221, 'city'),
  town('unawatuna', 'Unawatuna', 'Galle', 6.0174, 80.2489),
  town('weligama', 'Weligama', 'Matara', 5.9746, 80.4297),
  town('mirissa', 'Mirissa', 'Matara', 5.9483, 80.4716),
  town('matara', 'Matara', 'Matara', 5.9549, 80.555, 'city'),
  town('deniyaya', 'Deniyaya', 'Matara', 6.3417, 80.5594),
  town('tangalle', 'Tangalle', 'Hambantota', 6.0243, 80.7941),
  town('hambantota', 'Hambantota', 'Hambantota', 6.1241, 81.1185),
  town('tissamaharama', 'Tissamaharama', 'Hambantota', 6.2783, 81.287),
  town('kataragama', 'Kataragama', 'Monaragala', 6.4135, 81.3346),

  // Sabaragamuwa
  town('ratnapura', 'Ratnapura', 'Ratnapura', 6.6828, 80.3992, 'city'),
  town('pelmadulla', 'Pelmadulla', 'Ratnapura', 6.62, 80.542),
  town('balangoda', 'Balangoda', 'Ratnapura', 6.6466, 80.7036),
  town('embilipitiya', 'Embilipitiya', 'Ratnapura', 6.3439, 80.8489),
  town('udawalawe', 'Udawalawe', 'Ratnapura', 6.474, 80.888),
  town('kegalle', 'Kegalle', 'Kegalle', 7.2513, 80.3464),
  town('mawanella', 'Mawanella', 'Kegalle', 7.2526, 80.4462),
  town('pinnawala', 'Pinnawala', 'Kegalle', 7.3, 80.387),
  town('kitulgala', 'Kitulgala', 'Kegalle', 6.989, 80.418),

  // Central
  town('kadugannawa', 'Kadugannawa', 'Kandy', 7.2547, 80.5243),
  town('peradeniya', 'Peradeniya', 'Kandy', 7.269, 80.596),
  town('kandy', 'Kandy', 'Kandy', 7.2906, 80.6337, 'city'),
  town('gampola', 'Gampola', 'Kandy', 7.1643, 80.5696),
  town('nawalapitiya', 'Nawalapitiya', 'Kandy', 7.0545, 80.5345),
  town('matale', 'Matale', 'Matale', 7.4675, 80.6234),
  town('dambulla', 'Dambulla', 'Matale', 7.8742, 80.6511),
  town('sigiriya', 'Sigiriya', 'Matale', 7.957, 80.7603),
  town('hatton', 'Hatton', 'Nuwara Eliya', 6.8916, 80.5955),
  town('nuwara-eliya', 'Nuwara Eliya', 'Nuwara Eliya', 6.9497, 80.7891, 'city'),

  // Uva
  town('welimada', 'Welimada', 'Badulla', 6.9, 80.9167),
  town('bandarawela', 'Bandarawela', 'Badulla', 6.829, 80.99),
  town('haputale', 'Haputale', 'Badulla', 6.7686, 80.9583),
  town('ella', 'Ella', 'Badulla', 6.8667, 81.0466),
  town('badulla', 'Badulla', 'Badulla', 6.9934, 81.055, 'city'),
  town('passara', 'Passara', 'Badulla', 6.9333, 81.15),
  town('mahiyanganaya', 'Mahiyanganaya', 'Badulla', 7.329, 81.0),
  town('wellawaya', 'Wellawaya', 'Monaragala', 6.7378, 81.1028),
  town('buttala', 'Buttala', 'Monaragala', 6.7553, 81.2497),
  town('monaragala', 'Monaragala', 'Monaragala', 6.8728, 81.3507),
  town('bibile', 'Bibile', 'Monaragala', 7.1667, 81.2167),

  // North Western
  town('kurunegala', 'Kurunegala', 'Kurunegala', 7.4863, 80.3623, 'city'),
  town('kuliyapitiya', 'Kuliyapitiya', 'Kurunegala', 7.4688, 80.0401),
  town('chilaw', 'Chilaw', 'Puttalam', 7.5758, 79.7953),
  town('puttalam', 'Puttalam', 'Puttalam', 8.0362, 79.8283),
  town('kalpitiya', 'Kalpitiya', 'Puttalam', 8.2295, 79.7594),

  // North Central
  town('habarana', 'Habarana', 'Anuradhapura', 8.042, 80.748),
  town('kekirawa', 'Kekirawa', 'Anuradhapura', 8.0375, 80.598),
  town('anuradhapura', 'Anuradhapura', 'Anuradhapura', 8.3114, 80.4037, 'city'),
  town('mihintale', 'Mihintale', 'Anuradhapura', 8.351, 80.504),
  town('medawachchiya', 'Medawachchiya', 'Anuradhapura', 8.54, 80.495),
  town('minneriya', 'Minneriya', 'Polonnaruwa', 8.0367, 80.9),
  town('polonnaruwa', 'Polonnaruwa', 'Polonnaruwa', 7.9403, 81.0188, 'city'),

  // Eastern
  town('kantale', 'Kantale', 'Trincomalee', 8.36, 81.0),
  town('trincomalee', 'Trincomalee', 'Trincomalee', 8.5874, 81.2152, 'city'),
  town('valaichchenai', 'Valaichchenai', 'Batticaloa', 7.9213, 81.531),
  town('batticaloa', 'Batticaloa', 'Batticaloa', 7.731, 81.6747, 'city'),
  town('kalmunai', 'Kalmunai', 'Ampara', 7.4094, 81.835),
  town('ampara', 'Ampara', 'Ampara', 7.2975, 81.682),
  town('akkaraipattu', 'Akkaraipattu', 'Ampara', 7.2167, 81.85),
  town('pottuvil', 'Pottuvil', 'Ampara', 6.8767, 81.8306),
  town('arugam-bay', 'Arugam Bay', 'Ampara', 6.8399, 81.8364),

  // Northern
  town('vavuniya', 'Vavuniya', 'Vavuniya', 8.7514, 80.4971, 'city'),
  town('mannar', 'Mannar', 'Mannar', 8.981, 79.9044),
  town('kilinochchi', 'Kilinochchi', 'Kilinochchi', 9.3803, 80.377),
  town('mullaitivu', 'Mullaitivu', 'Mullaitivu', 9.2671, 80.8142),
  town('jaffna', 'Jaffna', 'Jaffna', 9.6615, 80.0255, 'city'),
];

export const findTown = (id: string) => TOWNS.find((entry) => entry.id === id);
