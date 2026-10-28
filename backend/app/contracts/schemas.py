from __future__ import annotations
import uuid
from datetime import datetime, date
from decimal import Decimal
from typing import Optional, List, Union
from pydantic import BaseModel, ConfigDict


class StudentContractCreate(BaseModel):
    student_id: Union[uuid.UUID, str]
    academic_year_id: Union[uuid.UUID, str]
    contract_number: Optional[str] = None
    contract_date: Optional[date] = None
    amount: Decimal
    currency: str = "TJS"
    notes: Optional[str] = None


class PaymentRecordCreate(BaseModel):
    amount: Decimal
    notes: Optional[str] = None


class StudentContractResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    student_id: Union[uuid.UUID, str]
    academic_year_id: Union[uuid.UUID, str]
    status: str
    contract_number: Optional[str] = None
    contract_date: Optional[date] = None
    amount: Optional[Decimal] = None
    paid_amount: Decimal
    balance_amount: Decimal
    currency: str
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    student_name: Optional[str] = None
