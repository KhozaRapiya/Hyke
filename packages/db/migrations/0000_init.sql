-- Hyke — initial schema migration
-- Run once against a fresh Postgres database.

CREATE TABLE IF NOT EXISTS trip_requests (
  id                   TEXT         PRIMARY KEY,
  rider_id             TEXT         NOT NULL,
  origin_city          TEXT         NOT NULL,
  destination_city     TEXT         NOT NULL,
  departure_at         TIMESTAMPTZ  NOT NULL,
  seats_wanted         INTEGER      NOT NULL CHECK (seats_wanted BETWEEN 1 AND 4),
  offer_per_seat_cents BIGINT       NOT NULL CHECK (offer_per_seat_cents >= 5000),
  currency             TEXT         NOT NULL DEFAULT 'ZAR',
  status               TEXT         NOT NULL DEFAULT 'open',
  expires_at           TIMESTAMPTZ  NOT NULL,
  created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS driver_offers (
  id                   TEXT         PRIMARY KEY,
  trip_request_id      TEXT         NOT NULL REFERENCES trip_requests(id),
  driver_id            TEXT         NOT NULL,
  price_per_seat_cents BIGINT       NOT NULL CHECK (price_per_seat_cents >= 5000),
  currency             TEXT         NOT NULL DEFAULT 'ZAR',
  seats_offered        INTEGER      NOT NULL CHECK (seats_offered >= 1),
  is_counter           BOOLEAN      NOT NULL,
  status               TEXT         NOT NULL DEFAULT 'pending',
  expires_at           TIMESTAMPTZ  NOT NULL,
  created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
  id                         TEXT         PRIMARY KEY,
  trip_request_id            TEXT         NOT NULL REFERENCES trip_requests(id),
  driver_offer_id            TEXT         NOT NULL REFERENCES driver_offers(id),
  rider_id                   TEXT         NOT NULL,
  driver_id                  TEXT         NOT NULL,
  origin_city                TEXT         NOT NULL,
  destination_city           TEXT         NOT NULL,
  departure_at               TIMESTAMPTZ  NOT NULL,
  seats_booked               INTEGER      NOT NULL CHECK (seats_booked >= 1),
  agreed_price_per_seat_cents BIGINT      NOT NULL,
  currency                   TEXT         NOT NULL DEFAULT 'ZAR',
  payment_method             TEXT         NOT NULL,
  status                     TEXT         NOT NULL DEFAULT 'hold_pending',
  created_at                 TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_trip_requests_status    ON trip_requests(status);
CREATE INDEX IF NOT EXISTS idx_trip_requests_rider     ON trip_requests(rider_id);
CREATE INDEX IF NOT EXISTS idx_driver_offers_trip      ON driver_offers(trip_request_id);
CREATE INDEX IF NOT EXISTS idx_driver_offers_driver    ON driver_offers(driver_id);
CREATE INDEX IF NOT EXISTS idx_bookings_rider          ON bookings(rider_id);
CREATE INDEX IF NOT EXISTS idx_bookings_driver         ON bookings(driver_id);
