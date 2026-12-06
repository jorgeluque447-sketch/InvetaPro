CREATE TABLE agencies (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    city VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE warehouses (
    id BIGSERIAL PRIMARY KEY,
    agency_id BIGINT NOT NULL REFERENCES agencies(id),
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE shipments (
    id BIGSERIAL PRIMARY KEY,
    tracking_code VARCHAR(40) NOT NULL UNIQUE,
    origin_agency_id BIGINT NOT NULL REFERENCES agencies(id),
    destination_agency_id BIGINT NOT NULL REFERENCES agencies(id),
    warehouse_id BIGINT NOT NULL REFERENCES warehouses(id),
    sender_name VARCHAR(120) NOT NULL,
    recipient_name VARCHAR(120) NOT NULL,
    description VARCHAR(300) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('IN_WAREHOUSE', 'IN_TRANSIT', 'DELIVERED', 'OBSERVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE inventory_movements (
    id BIGSERIAL PRIMARY KEY,
    shipment_id BIGINT NOT NULL REFERENCES shipments(id),
    from_status VARCHAR(20),
    to_status VARCHAR(20) NOT NULL CHECK (to_status IN ('IN_WAREHOUSE', 'IN_TRANSIT', 'DELIVERED', 'OBSERVED')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    note VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_movements_shipment_created ON inventory_movements(shipment_id, created_at DESC);
CREATE INDEX idx_shipments_warehouse_status ON shipments(warehouse_id, status);
CREATE INDEX idx_shipments_tracking_code ON shipments(tracking_code);

CREATE TABLE sunat_validations (
    id BIGSERIAL PRIMARY KEY,
    shipment_id BIGINT REFERENCES shipments(id),
    tax_id VARCHAR(11) NOT NULL,
    document_type VARCHAR(20) NOT NULL,
    document_number VARCHAR(40) NOT NULL,
    accepted BOOLEAN NOT NULL,
    message VARCHAR(300) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO agencies(code, name, city) VALUES
    ('LIM', 'Agencia Lima Centro', 'Lima'),
    ('ARE', 'Agencia Arequipa', 'Arequipa'),
    ('CUS', 'Agencia Cusco', 'Cusco');
INSERT INTO warehouses(agency_id, code, name) VALUES
    ((SELECT id FROM agencies WHERE code = 'LIM'), 'LIM-01', 'Almacén Lima Centro'),
    ((SELECT id FROM agencies WHERE code = 'ARE'), 'ARE-01', 'Almacén Arequipa'),
    ((SELECT id FROM agencies WHERE code = 'CUS'), 'CUS-01', 'Almacén Cusco');
