# FPCT Church Management System Setup

## First setup for each church

Each church installation has its own database. The first-run form asks for the pastor's name, phone number, and a private six-digit PIN. These are entered by the church using that installation; none are built into the source code. The bootstrap secret is a one-time installation safeguard configured by the host before setup.

After the first pastor account is created, sign-in uses the person's role, phone number, and six-digit PIN. The pastor can create secretary and treasurer accounts with each person's own phone number and PIN. A phone number can belong to only one staff account in a single church database.

## Database migration

For an existing database, apply `database/0002_user_phone.sql` once before deploying the phone-based login code. It adds a nullable phone column and a unique index without deleting existing records. Any existing staff account must be assigned its phone number before it can use the new login form.

For a new database, apply `database/schema.sql` instead of the migration.
