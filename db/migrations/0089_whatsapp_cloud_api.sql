-- WhatsApp Cloud API conversations for Navstar AI.
CREATE TABLE IF NOT EXISTS whatsapp_contacts (
  wa_id TEXT PRIMARY KEY,
  profile_name TEXT,
  ai_enabled INTEGER NOT NULL DEFAULT 1,
  last_inbound_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id TEXT PRIMARY KEY,
  wa_message_id TEXT UNIQUE,
  wa_id TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('inbound','outbound')),
  message_type TEXT NOT NULL DEFAULT 'text',
  body TEXT NOT NULL DEFAULT '',
  delivery_status TEXT NOT NULL DEFAULT 'received',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (wa_id) REFERENCES whatsapp_contacts(wa_id)
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_contact_created
  ON whatsapp_messages(wa_id, created_at);
CREATE INDEX IF NOT EXISTS idx_whatsapp_contacts_last_inbound
  ON whatsapp_contacts(last_inbound_at);
