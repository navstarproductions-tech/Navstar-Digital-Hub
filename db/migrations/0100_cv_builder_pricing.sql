-- Public CV Builder base price, editable by administrators from Services.
INSERT INTO system_state (key, value)
VALUES ('cv-builder-price-kes', '50')
ON CONFLICT(key) DO NOTHING;
