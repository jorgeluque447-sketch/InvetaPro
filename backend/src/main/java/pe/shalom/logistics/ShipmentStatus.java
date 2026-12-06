package pe.shalom.logistics;

public enum ShipmentStatus {
    IN_WAREHOUSE, IN_TRANSIT, DELIVERED, OBSERVED;

    public void assertTransitionTo(ShipmentStatus next) {
        boolean allowed = switch (this) {
            case IN_WAREHOUSE -> next == IN_TRANSIT || next == OBSERVED;
            case IN_TRANSIT -> next == DELIVERED || next == OBSERVED;
            case OBSERVED -> next == IN_WAREHOUSE || next == IN_TRANSIT;
            case DELIVERED -> false;
        };
        if (!allowed) {
            throw new IllegalStateException("No se permite cambiar de " + this + " a " + next);
        }
    }
}
