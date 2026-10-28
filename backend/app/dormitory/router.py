from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.auth.models import AuthUser
from app.dormitory.service import DormitoryService
from app.dormitory.schemas import (
    DormitoryResponse, DormRoomResponse, DormApplicationCreate,
    DormApplicationResponse, DormPriorityScoreRequest, DormPriorityScoreResponse,
    DormAllocationCreate
)

router = APIRouter(prefix="/dormitory", tags=["Dormitory"])


@router.get("/dormitories", response_model=List[DormitoryResponse])
async def list_dormitories(
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    dorms = await DormitoryService.list_dormitories(db)
    return dorms


@router.get("/rooms", response_model=List[DormRoomResponse])
async def list_rooms(
    dormitory_id: uuid.UUID = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    rooms = await DormitoryService.list_rooms(db, dormitory_id)
    return rooms


@router.get("/applications")
async def list_applications(
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["dormitory_manager", "super_admin", "rector"])),
):
    apps = await DormitoryService.list_applications(db, status=status)
    return apps


@router.post("/applications", status_code=status.HTTP_201_CREATED)
async def create_application(
    payload: DormApplicationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    app = await DormitoryService.create_application(db, payload)
    return app


@router.post("/priority-score", response_model=DormPriorityScoreResponse)
async def run_priority_engine(
    payload: DormPriorityScoreRequest,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["dormitory_manager", "super_admin", "rector"])),
):
    res = await DormitoryService.run_priority_engine(db, payload, current_user.id)
    return res


@router.post("/allocations", status_code=status.HTTP_201_CREATED)
async def create_allocation(
    payload: DormAllocationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["dormitory_manager", "super_admin", "rector"])),
):
    alloc = await DormitoryService.create_allocation(db, payload)
    return alloc
