-- Add phone-based sign-in without deleting existing accounts.
ALTER TABLE users ADD COLUMN phone TEXT;
CREATE UNIQUE INDEX users_phone_unique_idx ON users(phone) WHERE phone IS NOT NULL;
