from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import Folder, Tag, User
from app.schemas import FolderIn, FolderOut, TagIn, TagOut
from app.services.auth import get_current_user

router = APIRouter(tags=["folders", "tags"])


@router.get("/folders", response_model=list[FolderOut])
async def list_folders(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Folder).where(Folder.user_id == user.id).order_by(Folder.sort_order, Folder.name))
    return result.scalars().all()


@router.post("/folders", response_model=FolderOut, status_code=201)
async def create_folder(body: FolderIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    folder = Folder(user_id=user.id, name=body.name, color=body.color, parent_id=body.parent_id)
    db.add(folder)
    await db.commit()
    return folder


@router.delete("/folders/{folder_id}", status_code=204)
async def delete_folder(folder_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    folder = await db.get(Folder, folder_id)
    if not folder or folder.user_id != user.id:
        raise HTTPException(404, "Ordner nicht gefunden.")
    await db.delete(folder)
    await db.commit()


@router.get("/tags", response_model=list[TagOut])
async def list_tags(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Tag).where(Tag.user_id == user.id).order_by(Tag.name))
    return result.scalars().all()


@router.post("/tags", response_model=TagOut, status_code=201)
async def create_tag(body: TagIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    exists = await db.execute(select(Tag).where(Tag.user_id == user.id, Tag.name == body.name))
    if exists.scalar_one_or_none():
        raise HTTPException(409, "Tag existiert bereits.")
    tag = Tag(user_id=user.id, name=body.name, color=body.color)
    db.add(tag)
    await db.commit()
    return tag


@router.delete("/tags/{tag_id}", status_code=204)
async def delete_tag(tag_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    tag = await db.get(Tag, tag_id)
    if not tag or tag.user_id != user.id:
        raise HTTPException(404, "Tag nicht gefunden.")
    await db.delete(tag)
    await db.commit()
