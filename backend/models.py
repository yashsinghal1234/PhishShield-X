from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from datetime import datetime, timezone
from database import Base

class DetectionHistory(Base):
    __tablename__ = "detection_history"

    id = Column(Integer, primary_key=True, index=True)
    scan_type = Column(String, index=True) # url, email, qr
    input_data = Column(Text) # the url, email snippet, or qr decoded content
    prediction = Column(String, index=True) # Safe or Phishing
    confidence = Column(Float)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    details = Column(Text, nullable=True) # for XAI explanations later


class GlobalScanCounter(Base):
    __tablename__ = "global_scan_counter"

    id = Column(Integer, primary_key=True, index=True)
    total_scans = Column(Integer, default=0, nullable=False)
    phishing_detected = Column(Integer, default=0, nullable=False)
    suspicious_detected = Column(Integer, default=0, nullable=False)
    safe_detected = Column(Integer, default=0, nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)


class ContactMessage(Base):
    __tablename__ = "contact_messages"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=True)
    email = Column(String, index=True)
    message = Column(Text)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    status = Column(String, default="received")

