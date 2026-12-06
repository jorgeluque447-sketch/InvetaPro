# API

Base URL: `http://localhost:8080/api`

| Método | Ruta | Uso |
|---|---|---|
| GET | `/agencies`, `/warehouses` | Catálogos |
| GET | `/shipments?agencyId=1` | Encomiendas por sede |
| POST | `/shipments` | Registrar ingreso; crea movimiento `IN_WAREHOUSE` |
| POST | `/shipments/{id}/dispatch` | Despachar a tránsito |
| POST | `/shipments/{id}/deliver` | Confirmar entrega |
| POST | `/shipments/{id}/observe` | Registrar observación con nota |
| POST | `/shipments/{id}/resolve` | Resolver observación y restaurar el estado anterior |
| GET | `/shipments/{id}/history` | Trazabilidad cronológica inversa |
| GET | `/inventory?agencyId=1` | Stock físico en almacenes |
| POST | `/sunat/validate` | Validar mock y guardar resultado |

Ejemplo de ingreso:

```json
{
  "trackingCode": "SH-2026-001",
  "originAgencyId": 1,
  "destinationAgencyId": 2,
  "warehouseId": 1,
  "senderName": "Ana Pérez",
  "recipientName": "Luis Soto",
  "description": "Caja mediana",
  "quantity": 2
}
```

Errores de validación responden 400, recursos inexistentes 404, transiciones inválidas/duplicados 409 y fallo del mock 503.

Pruebas: `mvn test`.
