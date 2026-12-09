# BloodLink – وصلة حياة

## Status
- [x] Backend (Node/Express/PostgreSQL/JWT/bcrypt) – complete API, schema, seed data
- [ ] Frontend (React + Tailwind) – next step

## Run the backend
1. Install Node 18+ and PostgreSQL; create a database: `createdb bloodlink`
2. `cd backend && cp .env.example .env` and edit DATABASE_URL / JWT_SECRET
3. `npm install`
4. `npm run db:init` (creates tables) then `npm run seed` (demo data)
5. `npm start` → http://localhost:5000/api/stats

Demo accounts (password `Demo@1234`): admin@bloodlink.test, ahmed@bloodlink.test (donor), youssef@bloodlink.test (recipient)

## Safety rules implemented
- Donor search returns first name, blood type, city only (no email/phone).
- Donor phone is revealed only after the donor accepts a contact request AND enabled phone sharing.
- New blood requests are unverified until an admin verifies them; any user can report a request; admins can hide it.
- Matching responses carry a disclaimer: eligibility/compatibility is decided by the blood transfusion center.