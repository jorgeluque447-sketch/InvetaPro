# Shalom Logistics

Sistema local de gestión de encomiendas, almacenes y trazabilidad.

## Arquitectura

- **Frontend:** React + TypeScript + Vite. Interfaz para ingresos, despachos/entregas, inventario e historial.
- **API:** Java 21 + Spring Boot 3.3, JDBC y Flyway. Expone reglas de negocio y registra cada cambio de estado como movimiento.
- **Base de datos:** PostgreSQL 16. Cada ingreso, despacho, entrega u observación se confirma en una transacción.
- **Mock electrónico:** FastAPI/Python simula la validación de comprobantes. La API guarda el resultado para asociarlo a la guía.
- **Ejecución:** `docker compose up --build`; la interfaz queda en `http://localhost:5173`, la API en `http://localhost:8080` y PostgreSQL en `localhost:5432`.

### Modelo de datos

- `agencies` 1:N `warehouses`; una sede puede tener varios almacenes.
- `shipments` enlaza almacén, sede de origen y sede de destino. Su `status` es el estado operativo actual.
- `inventory_movements` es el historial inmutable de transiciones (estado anterior/nuevo, cantidad, fecha y nota).
- `sunat_validations` registra las respuestas del mock y se relaciona con la encomienda.
- El inventario disponible se calcula sumando cantidades de encomiendas en estado `IN_WAREHOUSE`; no se mantiene un contador duplicado.

Estados: `IN_WAREHOUSE` → `IN_TRANSIT` → `DELIVERED`. Una encomienda puede marcarse como `OBSERVED` desde cualquier estado no entregado; al resolverla, recupera el estado operativo que tenía justo antes de la observación. Los estados de movimiento se auditan incluso cuando se observa o resuelve.

### Estructura

```text
backend/                 API Spring Boot, reglas, pruebas
  src/main/resources/db/migration/  esquema y datos iniciales
sunat-mock/              servicio FastAPI y pruebas
frontend/                aplicación React + TypeScript
.github/workflows/       CI para backend, mock y frontend
docker-compose.yml       entorno local completo
```

## Puesta en marcha

Requiere Docker con Docker Compose:

```bash
docker compose up --build
```

La API documenta sus rutas en `backend/README.md`. Para desarrollo sin Docker, ejecuta PostgreSQL en el puerto 5432, el mock con `uvicorn app:app --app-dir sunat-mock --port 8000`, la API con `cd backend && mvn spring-boot:run` y el frontend con `cd frontend && npm install && npm run dev`.

La validación SUNAT es exclusivamente simulada: no realiza consultas reales ni reemplaza la integración certificada con SUNAT.
