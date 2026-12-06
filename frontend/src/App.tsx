import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, ArrowDownToLine, ArrowLeftRight, Box, Building2, ClipboardList, PackageCheck, Search, Truck, X } from 'lucide-react'

type Status = 'IN_WAREHOUSE' | 'IN_TRANSIT' | 'DELIVERED' | 'OBSERVED'
type Agency = { id: number; code: string; name: string; city: string }
type Warehouse = { id: number; agencyId: number; agencyName: string; code: string; name: string }
type Shipment = {
  id: number; trackingCode: string; originAgencyId: number; originAgency: string
  destinationAgencyId: number; destinationAgency: string; warehouseId: number; warehouse: string
  senderName: string; recipientName: string; description: string; quantity: number
  status: Status; createdAt: string
}
type Inventory = { warehouseId: number; warehouse: string; agencyId: number; agency: string; packages: number; units: number }
type Movement = { id: number; fromStatus: Status | null; toStatus: Status; quantity: number; note: string; createdAt: string }
type Validation = { accepted: boolean; message: string }
type Page = 'overview' | 'receive' | 'dispatch' | 'inventory' | 'history'

const statusNames: Record<Status, string> = {
  IN_WAREHOUSE: 'En almacén', IN_TRANSIT: 'En tránsito', DELIVERED: 'Entregado', OBSERVED: 'Observado',
}
const statusClass: Record<Status, string> = {
  IN_WAREHOUSE: 'warehouse', IN_TRANSIT: 'transit', DELIVERED: 'delivered', OBSERVED: 'observed',
}
const navItems: { id: Page; label: string; icon: typeof Box }[] = [
  { id: 'overview', label: 'Resumen', icon: Activity },
  { id: 'receive', label: 'Ingreso', icon: ArrowDownToLine },
  { id: 'dispatch', label: 'Despacho / entrega', icon: Truck },
  { id: 'inventory', label: 'Inventario', icon: Box },
  { id: 'history', label: 'Trazabilidad', icon: ClipboardList },
]

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!response.ok) {
    let message = `Error ${response.status}`
    try { message = (await response.json()).error ?? message } catch { /* use HTTP status */ }
    throw new Error(message)
  }
  return response.json() as Promise<T>
}

function App() {
  const [page, setPage] = useState<Page>('overview')
  const [agencies, setAgencies] = useState<Agency[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [inventory, setInventory] = useState<Inventory[]>([])
  const [agencyFilter, setAgencyFilter] = useState('')
  const [selected, setSelected] = useState<Shipment | null>(null)
  const [history, setHistory] = useState<Movement[]>([])
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const suffix = agencyFilter ? `?agencyId=${agencyFilter}` : ''
      const [agencyData, warehouseData, shipmentData, inventoryData] = await Promise.all([
        api<Agency[]>('/agencies'), api<Warehouse[]>('/warehouses'),
        api<Shipment[]>(`/shipments${suffix}`), api<Inventory[]>(`/inventory${suffix}`),
      ])
      setAgencies(agencyData)
      setWarehouses(warehouseData)
      setShipments(shipmentData)
      setInventory(inventoryData)
      setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar la información.') }
  }, [agencyFilter])

  useEffect(() => { void refresh() }, [refresh])
  const totals = useMemo(() => ({
    packages: inventory.reduce((sum, item) => sum + item.packages, 0),
    units: inventory.reduce((sum, item) => sum + item.units, 0),
    transit: shipments.filter(s => s.status === 'IN_TRANSIT').length,
    delivered: shipments.filter(s => s.status === 'DELIVERED').length,
  }), [inventory, shipments])

  async function submit(action: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setNotice('')
    try { await action(); setNotice(success); await refresh() }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar la operación.') }
    finally { setBusy(false) }
  }

  async function showHistory(shipment: Shipment) {
    setSelected(shipment)
    try { setHistory(await api<Movement[]>(`/shipments/${shipment.id}/history`)) }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar el historial.') }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><ArrowLeftRight size={21} /></div><div><strong>shalom</strong><small>LOGÍSTICA</small></div></div>
        <div className="side-label">OPERACIÓN</div>
        <nav>{navItems.map(item => {
          const Icon = item.icon
          return <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => setPage(item.id)}><Icon size={18} /><span>{item.label}</span></button>
        })}</nav>
        <div className="sidebar-foot"><span className="live-dot" /> Sistema operativo <span className="version">v1.0</span></div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumbs">Operaciones <span>/</span> <b>{navItems.find(item => item.id === page)?.label}</b></div>
          <div className="top-right"><div className="env-pill"><span /> Entorno local</div><div className="avatar">SL</div></div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div><p className="eyebrow">GESTIÓN LOGÍSTICA · PERÚ</p><h1>{pageTitle(page)}</h1><p className="subtitle">Controla encomiendas, stock y movimientos de tus agencias.</p></div>
            <label className="filter-control"><Building2 size={16} /><select aria-label="Filtrar por sede" value={agencyFilter} onChange={e => setAgencyFilter(e.target.value)}><option value="">Todas las sedes</option>{agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          </div>
          {error && <div className="alert error"><span>{error}</span><button onClick={() => setError('')} aria-label="Cerrar"><X size={16} /></button></div>}
          {notice && <div className="alert success"><PackageCheck size={17} />{notice}<button onClick={() => setNotice('')} aria-label="Cerrar"><X size={16} /></button></div>}

          {page === 'overview' && <Overview totals={totals} shipments={shipments} inventory={inventory} onHistory={showHistory} />}
          {page === 'receive' && <ReceiveForm agencies={agencies} warehouses={warehouses} busy={busy} onSubmit={body => submit(() => api('/shipments', { method: 'POST', body: JSON.stringify(body) }), 'Ingreso registrado correctamente.')} onValidate={async (taxId, type, number) => api<Validation>('/sunat/validate', { method: 'POST', body: JSON.stringify({ taxId, documentType: type, documentNumber: number }) })} />}
          {page === 'dispatch' && <DispatchList shipments={shipments} busy={busy} onAction={(shipment, action, note) => submit(
            () => api(`/shipments/${shipment.id}/${action}`, { method: 'POST', ...(note ? { body: JSON.stringify({ note }) } : {}) }),
            action === 'dispatch' ? 'Encomienda despachada.' : action === 'deliver' ? 'Entrega confirmada.' : action === 'resolve' ? 'Observación resuelta.' : 'Observación registrada.',
          )} onHistory={showHistory} />}
          {page === 'inventory' && <InventoryView inventory={inventory} />}
          {page === 'history' && <ShipmentSearch shipments={shipments} onHistory={showHistory} />}
        </div>
      </main>
      {selected && <HistoryModal shipment={selected} history={history} onClose={() => setSelected(null)} />}
    </div>
  )
}

function pageTitle(page: Page) {
  return ({ overview: 'Centro de operaciones', receive: 'Registrar ingreso', dispatch: 'Despacho y entrega', inventory: 'Inventario por sede', history: 'Trazabilidad de envíos' })[page]
}

function Overview({ totals, shipments, inventory, onHistory }: { totals: { packages: number; units: number; transit: number; delivered: number }; shipments: Shipment[]; inventory: Inventory[]; onHistory: (s: Shipment) => void }) {
  const cards = [
    { title: 'Unidades en almacén', value: totals.units.toLocaleString('es-PE'), hint: `${totals.packages} encomiendas`, icon: Box, tone: 'blue' },
    { title: 'En tránsito', value: totals.transit, hint: 'Pendientes de entrega', icon: Truck, tone: 'orange' },
    { title: 'Entregadas', value: totals.delivered, hint: 'En el filtro actual', icon: PackageCheck, tone: 'green' },
    { title: 'Agencias activas', value: inventory.length, hint: 'Almacenes disponibles', icon: Building2, tone: 'purple' },
  ]
  return <>
    <section className="stats-grid">{cards.map(card => { const Icon = card.icon; return <article className="stat-card" key={card.title}><div className={`stat-icon ${card.tone}`}><Icon size={19} /></div><p>{card.title}</p><strong>{card.value}</strong><small>{card.hint}</small></article> })}</section>
    <section className="panel">
      <div className="panel-heading"><div><h2>Actividad reciente</h2><p>Últimas encomiendas registradas</p></div><span className="count-pill">{shipments.length} registros</span></div>
      <ShipmentTable shipments={shipments.slice(0, 6)} onHistory={onHistory} />
    </section>
  </>
}

function ReceiveForm({ agencies, warehouses, busy, onSubmit, onValidate }: { agencies: Agency[]; warehouses: Warehouse[]; busy: boolean; onSubmit: (body: object) => void; onValidate: (taxId: string, type: string, number: string) => Promise<Validation> }) {
  const [origin, setOrigin] = useState('')
  const availableWarehouses = warehouses.filter(w => !origin || w.agencyId === Number(origin))
  const [validation, setValidation] = useState<Validation | null>(null)
  const [validating, setValidating] = useState(false)
  async function validate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setValidating(true); setValidation(null)
    try { setValidation(await onValidate(String(form.get('taxId')), String(form.get('documentType')), String(form.get('documentNumber')))) }
    catch (e) { setValidation({ accepted: false, message: e instanceof Error ? e.message : 'Falló la validación.' }) }
    finally { setValidating(false) }
  }
  return <>
    <MetricCards items={[
      { title: 'Sedes habilitadas', value: agencies.length, hint: 'Agencias operativas', tone: 'blue' },
      { title: 'Almacenes disponibles', value: warehouses.length, hint: 'Puntos de ingreso', tone: 'purple' },
      { title: 'Validación electrónica', value: 'MOCK', hint: 'Comprobante de prueba', tone: 'red' },
    ]} />
    <section className="form-layout">
    <form className="panel form-panel" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); onSubmit({
      trackingCode: f.get('trackingCode'), originAgencyId: Number(f.get('originAgencyId')), destinationAgencyId: Number(f.get('destinationAgencyId')),
      warehouseId: Number(f.get('warehouseId')), senderName: f.get('senderName'), recipientName: f.get('recipientName'),
      description: f.get('description'), quantity: Number(f.get('quantity')),
    }) }}>
      <div className="panel-heading"><div><h2>Datos de la encomienda</h2><p>Ingresa la información para dar de alta el envío.</p></div><span className="step-badge">01</span></div>
      <div className="form-grid">
        <Field label="Código de guía" required><input name="trackingCode" placeholder="Ej. SH-2026-001" maxLength={40} required /></Field>
        <Field label="Cantidad de bultos" required><input name="quantity" type="number" min="1" defaultValue="1" required /></Field>
        <Field label="Sede de origen" required><select name="originAgencyId" value={origin} onChange={e => setOrigin(e.target.value)} required><option value="">Seleccionar sede</option>{agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <Field label="Almacén de ingreso" required><select name="warehouseId" required><option value="">Seleccionar almacén</option>{availableWarehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
        <Field label="Sede de destino" required><select name="destinationAgencyId" required><option value="">Seleccionar sede</option>{agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <Field label="Descripción" required><input name="description" placeholder="Contenido / tipo de carga" maxLength={300} required /></Field>
        <Field label="Remitente" required><input name="senderName" placeholder="Nombre completo" maxLength={120} required /></Field>
        <Field label="Destinatario" required><input name="recipientName" placeholder="Nombre completo" maxLength={120} required /></Field>
      </div>
      <div className="form-actions"><span>El registro comenzará en estado <b>En almacén</b>.</span><button className="primary-button" disabled={busy}><ArrowDownToLine size={16} />{busy ? 'Guardando…' : 'Registrar ingreso'}</button></div>
    </form>
    <form className="panel validation-panel" onSubmit={validate}>
      <div className="panel-heading"><div><h2>Validación electrónica</h2><p>Mock de comprobante · entorno de pruebas</p></div><div className="mock-tag">MOCK</div></div>
      <Field label="RUC del emisor" required><input name="taxId" inputMode="numeric" pattern="[0-9]{11}" placeholder="20123456789" required /></Field>
      <div className="form-grid compact">
        <Field label="Tipo" required><select name="documentType"><option>FACTURA</option><option>BOLETA</option><option>GUIA</option></select></Field>
        <Field label="Número de documento" required><input name="documentNumber" placeholder="F001-123" required /></Field>
      </div>
      <button className="secondary-button full-button" disabled={validating}><PackageCheck size={16} />{validating ? 'Validando…' : 'Validar comprobante'}</button>
      {validation && <div className={`validation-result ${validation.accepted ? 'valid' : 'invalid'}`}><span>{validation.accepted ? '✓' : '!'}</span>{validation.message}</div>}
      <p className="helper-text">La respuesta es simulada y no consulta los servicios reales de SUNAT.</p>
    </form>
  </section>
  </>
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return <label className="field"><span>{label}{required && <i> *</i>}</span>{children}</label>
}

function DispatchList({ shipments, busy, onAction, onHistory }: { shipments: Shipment[]; busy: boolean; onAction: (s: Shipment, action: string, note?: string) => void; onHistory: (s: Shipment) => void }) {
  const [query, setQuery] = useState('')
  const [observation, setObservation] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const visible = shipments.filter(s => s.status !== 'DELIVERED' && `${s.trackingCode} ${s.recipientName}`.toLowerCase().includes(query.toLowerCase()))
  const inWarehouse = shipments.filter(s => s.status === 'IN_WAREHOUSE').length
  const inTransit = shipments.filter(s => s.status === 'IN_TRANSIT').length
  const observed = shipments.filter(s => s.status === 'OBSERVED').length
  return <>
  <MetricCards items={[
    { title: 'Por despachar', value: inWarehouse, hint: 'En almacén', tone: 'blue' },
    { title: 'En tránsito', value: inTransit, hint: 'Pendientes de entrega', tone: 'purple' },
    { title: 'Observadas', value: observed, hint: 'Requieren atención', tone: 'red' },
  ]} />
  <section className="panel dispatch-panel">
    <div className="panel-heading"><div><h2>Encomiendas por gestionar</h2><p>Despacha envíos en almacén o confirma las entregas en tránsito.</p></div><SearchBox value={query} onChange={setQuery} /></div>
    {visible.length === 0 ? <EmptyState text="No hay encomiendas pendientes para este filtro." /> : <div className="operation-list">{visible.map(s => <article className="operation-row" key={s.id}>
      <div className="package-icon"><Box size={19} /></div><div className="operation-main"><strong>{s.trackingCode}</strong><span>{s.description} · {s.quantity} bulto(s)</span><small>{s.originAgency} <b>→</b> {s.destinationAgency} · {s.recipientName}</small></div>
      <StatusBadge status={s.status} />
      <div className="row-actions">
        {s.status === 'IN_WAREHOUSE' && <button className="primary-button small" disabled={busy} onClick={() => onAction(s, 'dispatch')}>Despachar</button>}
        {s.status === 'IN_TRANSIT' && <button className="primary-button small" disabled={busy} onClick={() => onAction(s, 'deliver')}>Entregar</button>}
        {s.status === 'OBSERVED' && <button className="secondary-button" disabled={busy} onClick={() => onAction(s, 'resolve')}>Resolver</button>}
        {s.status !== 'OBSERVED' && <button className="icon-button" title="Registrar observación" onClick={() => { setObservation(s.id); setNote('') }}><ClipboardList size={17} /></button>}
        <button className="icon-button" title="Ver historial" onClick={() => onHistory(s)}><Activity size={17} /></button>
      </div>
      {observation === s.id && <div className="observation-editor"><input value={note} onChange={e => setNote(e.target.value)} placeholder="Describe la observación" maxLength={300} /><button className="secondary-button" disabled={!note.trim() || busy} onClick={() => { onAction(s, 'observe', note); setObservation(null) }}>Guardar observación</button><button className="icon-button" onClick={() => setObservation(null)} aria-label="Cancelar"><X size={16} /></button></div>}
    </article>)}</div>}
  </section>
  </>
}

function InventoryView({ inventory }: { inventory: Inventory[] }) {
  const totalUnits = inventory.reduce((sum, item) => sum + item.units, 0)
  const totalPackages = inventory.reduce((sum, item) => sum + item.packages, 0)
  return <>
  <MetricCards items={[
    { title: 'Existencias disponibles', value: totalUnits.toLocaleString('es-PE'), hint: 'Unidades en almacén', tone: 'blue' },
    { title: 'Sedes activas', value: inventory.length, hint: 'Almacenes con registro', tone: 'purple' },
    { title: 'Encomiendas', value: totalPackages, hint: 'Paquetes en stock', tone: 'red' },
  ]} />
  <section className="panel inventory-panel">
    <div className="panel-heading"><div><h2>Existencias disponibles</h2><p>Solo incluye encomiendas físicamente en almacén.</p></div><div className="inventory-total"><strong>{totalUnits.toLocaleString('es-PE')}</strong><span>unidades</span></div></div>
    {inventory.length === 0 ? <EmptyState text="No hay almacenes para mostrar." /> : <div className="table-wrap"><table><thead><tr><th>Agencia</th><th>Almacén</th><th>Encomiendas</th><th>Unidades</th><th>Estado</th></tr></thead><tbody>{inventory.map(item => <tr key={item.warehouseId}><td><div className="cell-primary">{item.agency}</div><div className="cell-secondary">Sede operativa</div></td><td>{item.warehouse}</td><td>{item.packages}</td><td><strong>{item.units.toLocaleString('es-PE')}</strong></td><td><span className="stock-status"><span /> Disponible</span></td></tr>)}</tbody></table></div>}
  </section>
  </>
}

function ShipmentSearch({ shipments, onHistory }: { shipments: Shipment[]; onHistory: (s: Shipment) => void }) {
  const [query, setQuery] = useState('')
  const filtered = shipments.filter(s => `${s.trackingCode} ${s.senderName} ${s.recipientName}`.toLowerCase().includes(query.toLowerCase()))
  const delivered = shipments.filter(s => s.status === 'DELIVERED').length
  const transit = shipments.filter(s => s.status === 'IN_TRANSIT').length
  return <>
    <MetricCards items={[
      { title: 'Encomiendas registradas', value: shipments.length, hint: 'Coinciden con el filtro actual', tone: 'blue' },
      { title: 'Entregadas', value: delivered, hint: 'Entrega confirmada', tone: 'purple' },
      { title: 'En tránsito', value: transit, hint: 'En ruta a destino', tone: 'red' },
    ]} />
    <section className="panel history-panel"><div className="panel-heading"><div><h2>Buscar encomienda</h2><p>Consulta el detalle de movimientos por guía.</p></div><SearchBox value={query} onChange={setQuery} /></div><ShipmentTable shipments={filtered} onHistory={onHistory} /></section>
  </>
}

function MetricCards({ items }: { items: { title: string; value: string | number; hint: string; tone: 'blue' | 'purple' | 'red' }[] }) {
  return <section className="page-metrics" aria-label="Indicadores de la pantalla">{items.map(item => <article className={`metric-card ${item.tone}`} key={item.title}><span>{item.title}</span><strong>{item.value}</strong><small>{item.hint}</small></article>)}</section>
}

function ShipmentTable({ shipments, onHistory }: { shipments: Shipment[]; onHistory: (s: Shipment) => void }) {
  if (!shipments.length) return <EmptyState text="Todavía no hay encomiendas registradas." />
  return <div className="table-wrap"><table><thead><tr><th>Guía</th><th>Destinatario</th><th>Ruta</th><th>Ingreso</th><th>Estado</th><th></th></tr></thead><tbody>{shipments.map(s => <tr key={s.id}><td><button className="text-button" onClick={() => onHistory(s)}>{s.trackingCode}</button></td><td><div className="cell-primary">{s.recipientName}</div><div className="cell-secondary">{s.quantity} bulto(s) · {s.description}</div></td><td>{s.originAgency} <span className="route-arrow">→</span> {s.destinationAgency}</td><td>{new Date(s.createdAt).toLocaleDateString('es-PE')}</td><td><StatusBadge status={s.status} /></td><td><button className="icon-button" title="Ver trazabilidad" onClick={() => onHistory(s)}><Activity size={17} /></button></td></tr>)}</tbody></table></div>
}

function HistoryModal({ shipment, history, onClose }: { shipment: Shipment; history: Movement[]; onClose: () => void }) {
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><section className="history-modal" role="dialog" aria-modal="true" aria-labelledby="history-title">
    <div className="modal-head"><div><p className="eyebrow">GUÍA {shipment.trackingCode}</p><h2 id="history-title">Historial de movimientos</h2><span>{shipment.originAgency} <b>→</b> {shipment.destinationAgency}</span></div><button className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={19} /></button></div>
    <div className="timeline">{history.map((item, index) => <div className="timeline-item" key={item.id}><div className={`timeline-marker ${index === 0 ? 'current' : ''}`} /><div className="timeline-content"><div className="timeline-title">{statusNames[item.toStatus]} <time>{new Date(item.createdAt).toLocaleString('es-PE')}</time></div><p>{item.note || 'Movimiento registrado'} · {item.quantity} bulto(s)</p></div></div>)}</div>
    {!history.length && <EmptyState text="No hay movimientos registrados." />}
  </section></div>
}

function StatusBadge({ status }: { status: Status }) { return <span className={`status-badge ${statusClass[status]}`}><span />{statusNames[status]}</span> }
function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) { return <label className="search-box"><Search size={16} /><input placeholder="Buscar guía o destinatario" value={value} onChange={e => onChange(e.target.value)} /></label> }
function EmptyState({ text }: { text: string }) { return <div className="empty-state"><div><ClipboardList size={22} /></div><p>{text}</p></div> }

export default App
