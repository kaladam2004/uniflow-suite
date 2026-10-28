from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.auth.models import AuthUser
from app.contracts.service import ContractService
from app.contracts.schemas import (
    StudentContractCreate, StudentContractResponse, PaymentRecordCreate
)

router = APIRouter(prefix="/contracts", tags=["Student Contracts"])


@router.get("", response_model=List[StudentContractResponse])
async def list_contracts(
    student_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    contracts = await ContractService.list_contracts(db, student_id=student_id, status=status)
    return contracts


@router.post("", response_model=StudentContractResponse, status_code=status.HTTP_201_CREATED)
async def create_contract(
    payload: StudentContractCreate,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["accountant", "super_admin", "rector", "registrar"])),
):
    contract = await ContractService.create_contract(db, payload)
    return contract


@router.post("/{contract_id}/payments", response_model=StudentContractResponse)
async def record_payment(
    contract_id: uuid.UUID,
    payload: PaymentRecordCreate,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["accountant", "super_admin"])),
):
    contract = await ContractService.record_payment(db, contract_id, payload, current_user.id)
    return contract
