// Creates a test tour guide agency (approved) with a small team and sample bookings, for trying the agency dashboard.
// Run from backend/: node scripts/seed-test-agency.js   (safe to re-run: it replaces the earlier test agency)
require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const { Client } = require('pg');

const AGENCY_EMAIL = 'agency@evolanka.test';
const AGENCY_PASSWORD = 'Agency@1234';
const TRAVELLER_EMAIL = 'agency-traveller@evolanka.test';
const TRAVELLER_PASSWORD = 'Travel@1234';

const pad = (n) => String(n).padStart(2, '0');
const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL.replace(/\?schema=.*$/, '') });
  await db.connect();
  try {
    await db.query('BEGIN');
    // Start clean: cascades remove the old agency, its team, bookings and reviews.
    await db.query('DELETE FROM "Provider" WHERE email = $1', [AGENCY_EMAIL]);
    await db.query('DELETE FROM "Tourist" WHERE email = $1', [TRAVELLER_EMAIL]);

    const [agencyHash, travellerHash] = await Promise.all([bcrypt.hash(AGENCY_PASSWORD, 10), bcrypt.hash(TRAVELLER_PASSWORD, 10)]);

    const provider = await db.query(
      `INSERT INTO "Provider"(email, name, password, "mobileNumber", country, "updatedAt")
       VALUES ($1, 'Ceylon Trails Tours', $2, '+94 81 222 3344', 'Sri Lanka', now()) RETURNING "providerId"`,
      [AGENCY_EMAIL, agencyHash],
    );
    const providerId = provider.rows[0].providerId;

    const agency = await db.query(
      `INSERT INTO "TourGuide"(
         "providerId", reference, status, "reviewedAt", "guideTypes", "accountTypes", expertise,
         "fullName", "idNumber", nationality, address, mobile, email, district,
         "sltdaRegistered", "licenseNumber", "tbRegNo", "yearsExperience", "guideLevels", languages, skills,
         "tourTypes", regions, "customToursAvailable", availability, "advanceBookingDays", "cancellationPolicy", "pricePerDay",
         "providesVehicle", "vehicleType", "vehicleCapacity", "driverIncluded", "fuelIncluded", "vehicleModel", "vehicleAvailable",
         "emergencyName", "emergencyPhone", "emergencyRelationship",
         "bankName", "bankBranch", "accountHolder", "accountNumber", "accountType", "agreementsAcceptedAt",
         headline, bio, "primaryRegion", "updatedAt")
       VALUES (
         $1, 'TG-AGENCY01', 'ACTIVE', now(), '{company-agency}', '{"Agency (Inbound)"}', '{"Culture & Heritage","Wildlife & Nature","Adventure & Outdoors"}',
         'Ceylon Trails Tours', 'PV00123456', 'Sri Lankan', '24 Temple Road, Kandy', '+94 81 222 3344', $2, 'Kandy',
         true, 'SLTDA/AG/2021/0456', 'TB-2021-0456', 12, '{"National Guide"}', '{English,Sinhala,German,French}', '{"First aid","Photography"}',
         '{"Cultural tours","Wildlife safaris","Hiking"}', '{"Kandy","Sigiriya","Ella","Galle"}', true, '{}', 1, 'Moderate', 60,
         true, 'Van', 9, true, true, 'Toyota KDH', true,
         'Nuwan Jayasekara', '+94 77 500 6000', 'Director',
         'Bank of Ceylon', 'Kandy', 'Ceylon Trails Tours (Pvt) Ltd', '8001234567', 'Current', now(),
         'Licensed guides across the Cultural Triangle and hill country',
         'Ceylon Trails Tours is a small Kandy-based agency with a team of licensed national guides. We run private cultural, wildlife and hiking tours across Sri Lanka in English, German and French.',
         'Kandy', now())
       RETURNING "tourGuideId"`,
      [providerId, AGENCY_EMAIL],
    );
    const agencyId = agency.rows[0].tourGuideId;

    const team = [
      ['Kasun Perera', '+94 77 111 2222', 'kasun@evolanka.test', 'NG-2015-1182', '{English,German,Sinhala}', 9, 'ACTIVE'],
      ['Nadeesha Silva', '+94 71 333 4444', 'nadeesha@evolanka.test', 'NG-2018-2290', '{English,French,Sinhala}', 6, 'ACTIVE'],
      ['Ruwan Bandara', '+94 76 555 6666', null, 'NG-2012-0917', '{English,Sinhala,Tamil}', 13, 'ACTIVE'],
      ['Tharindu Fernando', '+94 75 777 8888', null, null, '{English,Sinhala}', 2, 'INACTIVE'],
    ];
    const memberIds = [];
    for (const [name, phone, email, license, langs, years, status] of team) {
      const row = await db.query(
        `INSERT INTO "AgencyGuide"("tourGuideId", "fullName", phone, email, "licenseNumber", languages, "yearsExperience", status, "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now()) RETURNING "agencyGuideId"`,
        [agencyId, name, phone, email, license, langs, years, status],
      );
      memberIds.push(row.rows[0].agencyGuideId);
    }

    const traveller = await db.query(
      `INSERT INTO "Tourist"(email, name, password, "mobileNumber", country, gender, "updatedAt")
       VALUES ($1, 'Emma Schneider', $2, '+49 151 2345 6789', 'Germany', 'Female', now()) RETURNING "touristId"`,
      [TRAVELLER_EMAIL, travellerHash],
    );
    const touristId = traveller.rows[0].touristId;

    // [start offset, days, guests, status, assigned team index or null, notes]
    const bookings = [
      [5, 2, 2, 'PENDING', null, 'Contact: Emma Schneider, +49 151 2345 6789, agency-traveller@evolanka.test (Germany)\nMeeting point: Queens Hotel, Kandy\nPayment: Pay on the tour day\nNotes: Interested in the Temple of the Tooth and tea estates'],
      [8, 1, 4, 'CONFIRMED', 0, 'Contact: Emma Schneider, +49 151 2345 6789, agency-traveller@evolanka.test (Germany)\nMeeting point: Sigiriya Village Hotel\nPayment: Pay on the tour day'],
      [12, 3, 3, 'CONFIRMED', null, 'Contact: Emma Schneider, +49 151 2345 6789, agency-traveller@evolanka.test (Germany)\nMeeting point: Ella railway station\nPayment: Pay on the tour day\nNotes: Hiking Little Adam’s Peak and Ella Rock'],
      [-20, 2, 2, 'COMPLETED', 1, 'Contact: Emma Schneider, +49 151 2345 6789, agency-traveller@evolanka.test (Germany)\nPayment: Pay on the tour day'],
      [-45, 1, 2, 'COMPLETED', 2, null],
      [-10, 1, 2, 'CANCELLED', null, null],
    ];
    let index = 0;
    for (const [offset, days, guests, status, member, notes] of bookings) {
      index += 1;
      const row = await db.query(
        `INSERT INTO "GuideBooking"(reference, "tourGuideId", "touristId", "startDate", "endDate", days, guests, "totalAmount", notes, status, "assignedGuideId", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now() - interval '3 days', now()) RETURNING "bookingId"`,
        [`TR-AG${pad(index)}TS`, agencyId, touristId, day(offset), day(offset + days - 1), days, guests, 60 * days, notes, status, member === null ? null : memberIds[member]],
      );
      if (status === 'COMPLETED') {
        await db.query(
          `INSERT INTO "GuideReview"("bookingId", "tourGuideId", "touristId", rating, comment, reply, "repliedAt")
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          index === 4
            ? [row.rows[0].bookingId, agencyId, touristId, 5, 'Nadeesha was a wonderful guide — great stories at every stop and perfectly organised.', 'Thank you Emma! We hope to see you again in Sri Lanka.', new Date()]
            : [row.rows[0].bookingId, agencyId, touristId, 4, 'Very knowledgeable guide. The day was a little rushed but we loved it.', null, null],
        );
      }
    }

    await db.query('COMMIT');
    console.log(JSON.stringify({ providerId, agencyId, touristId, team: memberIds }));
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    await db.end();
  }
})();
