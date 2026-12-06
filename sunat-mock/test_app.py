from fastapi.testclient import TestClient

from app import app

client = TestClient(app)


def test_accepts_valid_simulated_document():
    response = client.post(
        "/api/validate",
        json={"tax_id": "20123456789", "document_type": "FACTURA", "document_number": "F001-123"},
    )
    assert response.status_code == 200
    assert response.json()["accepted"] is True


def test_rejects_nonexistent_document():
    response = client.post(
        "/api/validate",
        json={"tax_id": "20123456789", "document_type": "BOLETA", "document_number": "INVALID-1"},
    )
    assert response.status_code == 200
    assert response.json()["accepted"] is False
