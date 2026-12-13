import StatsBand, { type BandStat } from './stats-band';

const stats: BandStat[] = [
  {
    value: '25',
    label: 'Districts covered',
    note: 'From Jaffna to Hambantota',
  },
  {
    value: '100+',
    label: 'Curated destinations',
    note: 'Verified by locals',
  },
  {
    value: '24/7',
    label: 'Local support',
    note: 'Real people, any hour',
  },
  {
    value: '100k+',
    label: 'Community members',
    note: 'Travelers and providers',
  },
];

const districts = [
  'Colombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Kilinochchi',
  'Mannar',
  'Vavuniya',
  'Mullaitivu',
  'Batticaloa',
  'Ampara',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Monaragala',
  'Ratnapura',
  'Kegalle',
];

// Island-wide numbers that count up on arrival, followed by an endless ribbon of all 25 districts.
export default function TrustRibbon() {
  return <StatsBand stats={stats} ribbon={districts} label="EVOLANKA in numbers" />;
}
