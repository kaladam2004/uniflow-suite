from __future__ import annotations
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional, List, Dict, Any
from sqlalchemy import select, and_, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException, BadRequestError
from app.contracts.models import StudentContract, ContractStatusHistory
from app.contracts.schemas import StudentContractCreate, PaymentRecordCreate


class ContractService:
    @staticmethod
    async def list_contracts(
        db: AsyncSession,
        student_id: Optional[uuid.UUID] = None,
        status: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        where_clauses = ["c.deleted_at IS NULL"]
        params: Dict[str, Any] = {}
        if student_id:
            where_clauses.append("c.student_id = :stid")
            params["stid"] = student_id
        if status:
            where_clauses.append("c.status = :status")
            params["status"] = status

        where_sql = " AND ".join(where_clauses)
        q = text(f"""
            SELECT c.id, c.student_id, c.academic_year_id, c.status, c.contract_number,
                   c.contract_date, c.amount, c.paid_amount, c.balance_amount, c.currency,
                   c.notes, c.created_at, c.updated_at,
                   TRIM(CONCAT(p.last_name, ' ', p.first_name, ' ', COALESCE(p.middle_name, ''))) AS student_name
            FROM student_contracts c
            JOIN students st ON st.id = c.student_id
            JOIN profiles p ON p.user_id = st.user_id
            WHERE {where_sql}
            ORDER BY c.created_at DESC
        """)
        res = await db.execute(q, params)
        return [dict(r) for r in res.mappings().all()]

    @staticmethod
    async def create_contract(
        db: AsyncSession, payload: StudentContractCreate
    ) -> StudentContract:
        st_id = uuid.UUID(str(payload.student_id))
        ay_id = uuid.UUID(str(payload.academic_year_id))
        contract = StudentContract(
            id=uuid.uuid4(),
            student_id=st_id,
            academic_year_id=ay_id,
            status="active",
            contract_number=payload.contract_number,
            contract_date=payload.contract_date,
            amount=payload.amount,
            paid_amount=Decimal("0.0"),
            balance_amount=payload.amount,
            currency=payload.currency,
            notes=payload.notes,
        )
        db.add(contract)
        await db.commit()
        await db.refresh(contract)
        return contract

    @staticmethod
    async def record_payment(
        db: AsyncSession,
        contract_id: uuid.UUID,
        payload: PaymentRecordCreate,
        actor_id: uuid.UUID,
    ) -> StudentContract:
        stmt = select(StudentContract).where(StudentContract.id == contract_id, StudentContract.deleted_at.is_(None))
        contract = (await db.execute(stmt)).scalars().first()
        if not contract:
            raise NotFoundException("Шартнома ёфт нашуд")

        contract.paid_amount += payload.amount
        contract.balance_amount = max(Decimal("0.0"), (contract.amount or Decimal("0.0")) - contract.paid_amount)
        if contract.balance_amount == Decimal("0.0"):
            contract.status = "fulfilled"

        await db.commit()
        await db.refresh(contract)
        return contract
