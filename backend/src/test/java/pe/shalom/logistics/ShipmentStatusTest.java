package pe.shalom.logistics;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

class ShipmentStatusTest {
    @Test
    void allowsExpectedOperationalTransitions() {
        assertDoesNotThrow(() -> ShipmentStatus.IN_WAREHOUSE.assertTransitionTo(ShipmentStatus.IN_TRANSIT));
        assertDoesNotThrow(() -> ShipmentStatus.IN_TRANSIT.assertTransitionTo(ShipmentStatus.DELIVERED));
        assertDoesNotThrow(() -> ShipmentStatus.IN_WAREHOUSE.assertTransitionTo(ShipmentStatus.OBSERVED));
        assertDoesNotThrow(() -> ShipmentStatus.OBSERVED.assertTransitionTo(ShipmentStatus.IN_WAREHOUSE));
    }

    @Test
    void deliveredShipmentCannotBeReopened() {
        assertThrows(IllegalStateException.class,
                () -> ShipmentStatus.DELIVERED.assertTransitionTo(ShipmentStatus.IN_TRANSIT));
        assertThrows(IllegalStateException.class,
                () -> ShipmentStatus.IN_WAREHOUSE.assertTransitionTo(ShipmentStatus.DELIVERED));
    }
}
