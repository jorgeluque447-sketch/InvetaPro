package pe.shalom.logistics;

import static pe.shalom.logistics.LogisticsController.*;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

@Service
public class LogisticsService {
    private final JdbcTemplate jdbc;
    private final RestClient sunat;

    public LogisticsService(JdbcTemplate jdbc, RestClient sunatRestClient) {
        this.jdbc = jdbc;
        this.sunat = sunatRestClient;
    }

    @Transactional
    public ShipmentView receive(ReceiveRequest request) {
        requireExists("SELECT count(*) FROM agencies WHERE id = ?", request.originAgencyId(), "No existe la sede de origen.");
        requireExists("SELECT count(*) FROM agencies WHERE id = ?", request.destinationAgencyId(), "No existe la sede de destino.");
        requireExists("SELECT count(*) FROM warehouses WHERE id = ? AND active = true AND agency_id = ?",
                request.warehouseId(), request.originAgencyId(), "El almacén no existe o no está activo.");
        Long id = jdbc.queryForObject("""
                INSERT INTO shipments(tracking_code, origin_agency_id, destination_agency_id, warehouse_id,
                    sender_name, recipient_name, description, quantity, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'IN_WAREHOUSE') RETURNING id
                """, Long.class, request.trackingCode().trim(), request.originAgencyId(),
                request.destinationAgencyId(), request.warehouseId(), request.senderName().trim(),
                request.recipientName().trim(), request.description().trim(), request.quantity());
        jdbc.update("""
                INSERT INTO inventory_movements(shipment_id, from_status, to_status, quantity, note)
                VALUES (?, NULL, 'IN_WAREHOUSE', ?, 'Ingreso de mercadería')
                """, id, request.quantity());
        return shipment(id);
    }

    @Transactional
    public ShipmentView changeStatus(long id, ShipmentStatus next, String note) {
        ShipmentView current = shipment(id);
        current.status().assertTransitionTo(next);
        int changed = jdbc.update("""
                UPDATE shipments SET status = ?, updated_at = now()
                WHERE id = ? AND status = ?
                """, next.name(), id, current.status().name());
        if (changed != 1) {
            throw new IllegalStateException("La encomienda cambió en otra operación; vuelve a consultar.");
        }
        jdbc.update("""
                INSERT INTO inventory_movements(shipment_id, from_status, to_status, quantity, note)
                VALUES (?, ?, ?, ?, ?)
                """, id, current.status().name(), next.name(), current.quantity(), note);
        return shipment(id);
    }

    @Transactional
    public ShipmentView resolveObservation(long id) {
        ShipmentView current = shipment(id);
        if (current.status() != ShipmentStatus.OBSERVED) {
            throw new IllegalStateException("Solo se pueden resolver encomiendas observadas.");
        }
        String previousStatus = jdbc.queryForObject("""
                SELECT from_status FROM inventory_movements
                WHERE shipment_id = ? AND to_status = 'OBSERVED'
                ORDER BY created_at DESC, id DESC LIMIT 1
                """, String.class, id);
        ShipmentStatus next = ShipmentStatus.valueOf(previousStatus);
        int changed = jdbc.update("""
                UPDATE shipments SET status = ?, updated_at = now()
                WHERE id = ? AND status = 'OBSERVED'
                """, next.name(), id);
        if (changed != 1) {
            throw new IllegalStateException("La encomienda cambió en otra operación; vuelve a consultar.");
        }
        jdbc.update("""
                INSERT INTO inventory_movements(shipment_id, from_status, to_status, quantity, note)
                VALUES (?, 'OBSERVED', ?, ?, 'Observación resuelta')
                """, id, next.name(), current.quantity());
        return shipment(id);
    }

    public List<ShipmentView> shipments(Long agencyId) {
        String filter = agencyId == null ? "" : "WHERE s.origin_agency_id = ? OR s.destination_agency_id = ?";
        Object[] args = agencyId == null ? new Object[]{} : new Object[]{agencyId, agencyId};
        return jdbc.query("""
                SELECT s.*, o.name AS origin_name, d.name AS destination_name, w.name AS warehouse_name
                FROM shipments s
                JOIN agencies o ON o.id = s.origin_agency_id
                JOIN agencies d ON d.id = s.destination_agency_id
                JOIN warehouses w ON w.id = s.warehouse_id
                """ + filter + " ORDER BY s.created_at DESC", shipmentMapper(), args);
    }

    public List<InventoryView> inventory(Long agencyId) {
        String condition = agencyId == null ? "" : "AND a.id = ?";
        Object[] args = agencyId == null ? new Object[]{} : new Object[]{agencyId};
        return jdbc.query("""
                SELECT w.id AS warehouse_id, w.name AS warehouse, a.id AS agency_id, a.name AS agency,
                    count(s.id)::integer AS packages, coalesce(sum(s.quantity), 0)::integer AS units
                FROM warehouses w JOIN agencies a ON a.id = w.agency_id
                LEFT JOIN shipments s ON s.warehouse_id = w.id AND s.status = 'IN_WAREHOUSE'
                WHERE w.active = true
                """ + condition + """
                GROUP BY w.id, w.name, a.id, a.name ORDER BY a.name
                """, (rs, row) -> new InventoryView(rs.getLong("warehouse_id"), rs.getString("warehouse"),
                rs.getLong("agency_id"), rs.getString("agency"), rs.getInt("packages"), rs.getInt("units")), args);
    }

    public List<MovementView> history(long id) {
        requireExists("SELECT count(*) FROM shipments WHERE id = ?", id, "No existe la encomienda.");
        return jdbc.query("""
                SELECT id, from_status, to_status, quantity, note, created_at
                FROM inventory_movements WHERE shipment_id = ? ORDER BY created_at DESC, id DESC
                """, (rs, row) -> new MovementView(rs.getLong("id"),
                status(rs.getString("from_status")), ShipmentStatus.valueOf(rs.getString("to_status")),
                rs.getInt("quantity"), rs.getString("note"), rs.getObject("created_at", java.time.OffsetDateTime.class)), id);
    }

    @Transactional
    public SunatValidationView validate(SunatRequest request) {
        if (request.shipmentId() != null) {
            requireExists("SELECT count(*) FROM shipments WHERE id = ?", request.shipmentId(), "No existe la encomienda.");
        }
        MockReply reply = sunat.post().uri("/api/validate")
                .body(new MockRequest(request.taxId(), request.documentType(), request.documentNumber()))
                .retrieve().body(MockReply.class);
        if (reply == null) {
            throw new IllegalStateException("El servicio de validación devolvió una respuesta vacía.");
        }
        Long id = jdbc.queryForObject("""
                INSERT INTO sunat_validations(shipment_id, tax_id, document_type, document_number, accepted, message)
                VALUES (?, ?, ?, ?, ?, ?) RETURNING id
                """, Long.class, request.shipmentId(), request.taxId(), request.documentType(),
                request.documentNumber(), reply.accepted(), reply.message());
        return jdbc.queryForObject("""
                SELECT * FROM sunat_validations WHERE id = ?
                """, validationMapper(), id);
    }

    private ShipmentView shipment(long id) {
        List<ShipmentView> rows = jdbc.query("""
                SELECT s.*, o.name AS origin_name, d.name AS destination_name, w.name AS warehouse_name
                FROM shipments s
                JOIN agencies o ON o.id = s.origin_agency_id
                JOIN agencies d ON d.id = s.destination_agency_id
                JOIN warehouses w ON w.id = s.warehouse_id WHERE s.id = ?
                """, shipmentMapper(), id);
        if (rows.isEmpty()) throw new IllegalArgumentException("No existe la encomienda.");
        return rows.get(0);
    }

    private void requireExists(String sql, Object first, String message) {
        Long count = jdbc.queryForObject(sql, Long.class, first);
        if (count == null || count == 0) throw new IllegalArgumentException(message);
    }

    private void requireExists(String sql, Object first, Object second, String message) {
        Long count = jdbc.queryForObject(sql, Long.class, first, second);
        if (count == null || count == 0) throw new IllegalArgumentException(message);
    }

    private static ShipmentStatus status(String value) {
        return value == null ? null : ShipmentStatus.valueOf(value);
    }

    private static RowMapper<ShipmentView> shipmentMapper() {
        return (rs, row) -> new ShipmentView(rs.getLong("id"), rs.getString("tracking_code"),
                rs.getLong("origin_agency_id"), rs.getString("origin_name"),
                rs.getLong("destination_agency_id"), rs.getString("destination_name"),
                rs.getLong("warehouse_id"), rs.getString("warehouse_name"),
                rs.getString("sender_name"), rs.getString("recipient_name"),
                rs.getString("description"), rs.getInt("quantity"),
                ShipmentStatus.valueOf(rs.getString("status")),
                rs.getObject("created_at", java.time.OffsetDateTime.class));
    }

    private static RowMapper<SunatValidationView> validationMapper() {
        return (rs, row) -> new SunatValidationView(rs.getLong("id"),
                rs.getObject("shipment_id") == null ? null : rs.getLong("shipment_id"),
                rs.getString("tax_id"), rs.getString("document_type"), rs.getString("document_number"),
                rs.getBoolean("accepted"), rs.getString("message"),
                rs.getObject("created_at", java.time.OffsetDateTime.class));
    }

    private record MockRequest(String tax_id, String document_type, String document_number) {}
    private record MockReply(boolean accepted, String message) {}
}
