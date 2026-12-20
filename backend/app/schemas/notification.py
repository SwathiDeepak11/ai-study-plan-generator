from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    message: str
    kind: str
    link: str
    is_read: bool
    created_at: datetime


class NotificationList(BaseModel):
    unread_count: int
    items: list[NotificationOut]