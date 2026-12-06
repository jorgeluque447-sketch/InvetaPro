from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="SUNAT validation mock", version="1.0.0")


class ValidationRequest(BaseModel):
    tax_id: str = Field(min_length=1, max_length=11)
    document_type: str = Field(min_length=1, max_length=20)
    document_number: str = Field(min_length=1, max_length=40)


class ValidationResponse(BaseModel):
    accepted: bool
    message: str


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/validate", response_model=ValidationResponse)
def validate(request: ValidationRequest) -> ValidationResponse:
    if not request.tax_id.isdigit() or len(request.tax_id) != 11:
        return ValidationResponse(accepted=False, message="El RUC debe contener 11 dígitos.")
    if request.document_type.upper() not in {"FACTURA", "BOLETA", "GUIA"}:
        return ValidationResponse(accepted=False, message="Tipo de documento no reconocido.")
    if request.document_number.upper().startswith("INVALID"):
        return ValidationResponse(accepted=False, message="Documento no encontrado en el mock SUNAT.")
    return ValidationResponse(accepted=True, message="Documento electrónico válido (respuesta simulada).")
