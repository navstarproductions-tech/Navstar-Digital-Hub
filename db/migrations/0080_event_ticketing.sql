-- Event ticket inventory and paid ticket issuance. Existing event posts and payment records are preserved.
CREATE TABLE IF NOT EXISTS institution_event_ticket_types (
 id TEXT PRIMARY KEY,
 event_id TEXT NOT NULL REFERENCES institution_posts(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 price INTEGER NOT NULL CHECK(price>0),
 capacity INTEGER NOT NULL CHECK(capacity>0),
 sold_count INTEGER NOT NULL DEFAULT 0 CHECK(sold_count>=0),
 sales_start TEXT,
 sales_end TEXT,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_event_ticket_types_event ON institution_event_ticket_types(event_id,status);

CREATE TABLE IF NOT EXISTS institution_event_ticket_orders (
 id TEXT PRIMARY KEY,
 event_id TEXT NOT NULL REFERENCES institution_posts(id),
 ticket_type_id TEXT NOT NULL REFERENCES institution_event_ticket_types(id),
 buyer_name TEXT NOT NULL,
 buyer_email TEXT NOT NULL,
 buyer_phone TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10),
 unit_price INTEGER NOT NULL CHECK(unit_price>0),
 total_amount INTEGER NOT NULL CHECK(total_amount>0),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','failed','expired','cancelled')),
 service_request_id TEXT UNIQUE REFERENCES service_requests(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_event_ticket_orders_event ON institution_event_ticket_orders(event_id,status,created_at DESC);

CREATE TABLE IF NOT EXISTS institution_event_tickets (
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL REFERENCES institution_event_ticket_orders(id) ON DELETE CASCADE,
 event_id TEXT NOT NULL REFERENCES institution_posts(id),
 ticket_type_id TEXT NOT NULL REFERENCES institution_event_ticket_types(id),
 ticket_code TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'valid' CHECK(status IN ('valid','checked_in','cancelled')),
 checked_in_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_event_tickets_event ON institution_event_tickets(event_id,status);

INSERT OR IGNORE INTO services(id,display_ref,name,category,price_label,price_amount,status)
VALUES('NAVSTAR-EVENT-TICKET','NAVSTAR-EVENT-TICKET','Event Ticket','EVENTS','Variable event ticket',NULL,'active');
