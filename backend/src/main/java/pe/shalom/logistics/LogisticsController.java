package pe.shalom.logistics;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class LogisticsController {
    private final LogisticsService service;
    private final JdbcTemplate jdbc;

    public LogisticsController(LogisticsService service, JdbcTemplate jdbc) {
        this.service = service;
        this.jdbc = jdbc;
    }

    @GetMapping("/agencies")
    List<AgencyView> agencies() {
        return jdbc.query("SELECT id, code, name, city FROM agencies ORDER BY name",
                (rs, row) -> new AgencyView(rs.getLong("id"), rs.getString("code"),
                        rs.getString("name"), rs.getString("city")));
    }

    @GetMapping("/warehouses")
    List<WarehouseView> warehouses() {
        return jdbc.query("""
                SELECT w.id, w.agency_id, a.name AS agency_name, w.code, w.name
                FROM warehouses w JOIN agencies a ON a.id = w.agency_id
                WHERE w.active = true ORDER BY a.name, w.name
                """, (rs, row) -> new WarehouseView(rs.getLong("id"), rs.getLong("agency_id"),
                rs.getString("agency_name"), rs.getString("code"), rs.getString("name")));
    }

    @GetMapping("/shipments")
    List<ShipmentView> shipments(@RequestParam(required = false) Long agencyId) {
        return service.shipments(agencyId);
    }

    @PostMapping("/shipments")
    ShipmentView receive(@Valid @RequestBody ReceiveRequest request) {
        return service.receive(request);
    }

    @PostMapping("/shipments/{id}/dispatch")
    ShipmentView dispatch(@PathVariable long id) {
        return service.changeStatus(id, ShipmentStatus.IN_TRANSIT, "Despacho registrado");
    }

    @PostMapping("/shipments/{id}/deliver")
    ShipmentView deliver(@PathVariable long id, @RequestBody(required = false) NoteRequest request) {
        return service.changeStatus(id, ShipmentStatus.DELIVERED,
                request == null ? "Entrega confirmada" : request.note());
    }

    @PostMapping("/shipments/{id}/observe")
    ShipmentView observe(@PathVariable long id, @Valid @RequestBody NoteRequest request) {
        return service.changeStatus(id, ShipmentStatus.OBSERVED, request.note());
    }

    @PostMapping("/shipments/{id}/resolve")
    ShipmentView resolve(@PathVariable long id) {
        return service.resolveObservation(id);
    }

    @GetMapping("/shipments/{id}/history")
    List<MovementView> history(@PathVariable long id) {
        return service.history(id);
    }

    @GetMapping("/inventory")
    List<InventoryView> inventory(@RequestParam(required = false) Long agencyId) {
        return service.inventory(agencyId);
    }

    @PostMapping("/sunat/validate")
    SunatValidationView validate(@Valid @RequestBody SunatRequest request) {
        return service.validate(request);
    }

    record AgencyView(long id, String code, String name, String city) {}
    record WarehouseView(long id, long agencyId, String agencyName, String code, String name) {}
    record ShipmentView(long id, String trackingCode, long originAgencyId, String originAgency,
                        long destinationAgencyId, String destinationAgency, long warehouseId,
                        String warehouse, String senderName, String recipientName, String description,
                        int quantity, ShipmentStatus status, OffsetDateTime createdAt) {}
    record MovementView(long id, ShipmentStatus fromStatus, ShipmentStatus toStatus,
                        int quantity, String note, OffsetDateTime createdAt) {}
    record InventoryView(long warehouseId, String warehouse, long agencyId, String agency,
                         int packages, int units) {}
    record SunatValidationView(Long id, Long shipmentId, String taxId, String documentType,
                               String documentNumber, boolean accepted, String message,
                               OffsetDateTime createdAt) {}

    record ReceiveRequest(@NotBlank @Size(max = 40) String trackingCode,
                          @NotNull @Min(1) Long originAgencyId,
                          @NotNull @Min(1) Long destinationAgencyId,
                          @NotNull @Min(1) Long warehouseId,
                          @NotBlank @Size(max = 120) String senderName,
                          @NotBlank @Size(max = 120) String recipientName,
                          @NotBlank @Size(max = 300) String description,
                          @Min(1) int quantity) {}
    record NoteRequest(@NotBlank @Size(max = 300) String note) {}
    record SunatRequest(@NotBlank @Pattern(regexp = "\\d{11}") String taxId,
                        @NotBlank @Size(max = 20) String documentType,
                        @NotBlank @Size(max = 40) String documentNumber,
                        Long shipmentId) {}
}
