from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime

class URLScanRequest(BaseModel):
    url: str

class EmailScanRequest(BaseModel):
    content: str

class ScanResponse(BaseModel):
    id: Optional[int] = None
    scan_type: str
    prediction: str
    confidence: float
    details: Optional[str] = None
    friction_level: Optional[str] = "none"
    advisory_message: Optional[str] = None
    edl_uncertainty: Optional[float] = None
    edl_strength: Optional[float] = None
    edl_prob: Optional[float] = None
    ip_address: Optional[str] = None
    location: Optional[str] = None
    asn: Optional[str] = None
    hosting_provider: Optional[str] = None
    tld: Optional[str] = None
    screenshot_url: Optional[str] = None
    brand: Optional[str] = None
    ssl_issuer: Optional[str] = None
    certificate_details: Optional[str] = None
    certificate_age_days: Optional[int] = None
    protocol: Optional[str] = None
    dns_status: Optional[str] = None
    handshake_status: Optional[str] = None
    http_status: Optional[int] = None
    entropy: Optional[float] = None
    subdomain_depth: Optional[int] = None
    decoded_url: Optional[str] = None
    email_sender: Optional[str] = None
    email_recipient: Optional[str] = None
    email_subject: Optional[str] = None
    email_date: Optional[str] = None
    email_return_path: Optional[str] = None
    spf_status: Optional[str] = None
    dkim_status: Optional[str] = None
    dmarc_status: Optional[str] = None
    domain_alignment: Optional[str] = None
    extracted_urls: Optional[List[str]] = None
    attachments: Optional[List[dict]] = None
    coercion_tactics: Optional[List[str]] = None

class ExtensionLogRequest(BaseModel):
    url_hash: str
    domain_hash: Optional[str] = None
    u: Optional[float] = None
    S: Optional[float] = None
    edl_uncertainty: Optional[float] = None
    edl_strength: Optional[float] = None
    latency_ms: Optional[float] = None
    prediction: Optional[str] = None
    confidence: Optional[float] = None
    action: Optional[str] = "scanned"
    user_override: bool = False
    cache_hit: bool = False
    ttl_tier: Optional[str] = None
    snoozed: bool = False
    override_reused: bool = False

class DetectionHistoryResponse(BaseModel):
    id: int
    scan_type: str
    input_data: str
    prediction: str
    confidence: float
    timestamp: datetime
    details: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class DashboardStatsResponse(BaseModel):
    total_scans: int
    total_scans_trend: float
    phishing_detected: int
    phishing_trend: float
    suspicious_detected: int
    suspicious_trend: float
    safe_detected: int
    safe_trend: float
    recent_threats: List[DetectionHistoryResponse]

class ContactRequest(BaseModel):
    name: Optional[str] = None
    email: str
    message: str

class ContactResponse(BaseModel):
    success: bool
    message: str
    inquiry_id: Optional[int] = None

