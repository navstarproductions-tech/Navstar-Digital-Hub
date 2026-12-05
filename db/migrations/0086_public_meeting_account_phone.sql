-- Public meeting accounts use only name, email, phone and password credentials.
ALTER TABLE navstar_public_hosts ADD COLUMN phone TEXT NOT NULL DEFAULT '';
