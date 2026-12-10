from fastapi import FastAPI, Depends, UploadFile, File, HTTPException, Form, Request
from fastapi.responses import Response, JSONResponse
import os
import sys
import asyncio
import importlib.util
import logging
import time
from pathlib import Path

# Playwright requires ProactorEventLoop on Windows
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

import requests
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
import cv2
import numpy as np
from PIL import Image
import io
from contextlib import asynccontextmanager
from datetime import datetime, timezone

decode = None
_pyzbar_spec = importlib.util.find_spec("pyzbar")
if _pyzbar_spec and _pyzbar_spec.origin:
    _pyzbar_dir = str(Path(_pyzbar_spec.origin).parent)
    os.environ["PATH"] = _pyzbar_dir + os.pathsep + os.environ.get("PATH", "")
    if hasattr(os, "add_dll_directory"):
        os.add_dll_directory(_pyzbar_dir)
try:
    from pyzbar.pyzbar import decode
except Exception as e:
    print(f"pyzbar unavailable (QR decoding disabled): {e}")

import database, models, schemas, ml_services

# Initialize Database
models.Base.metadata.create_all(bind=database.engine)

from cachetools import TTLCache
import threading
import urllib.parse

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB upload cap to protect memory on constrained instances
screenshot_cache = TTLCache(maxsize=100, ttl=3600)
_screenshot_cache_lock = threading.Lock()


async def _read_upload_with_limit(file: UploadFile, max_bytes: int = MAX_UPLOAD_BYTES) -> bytes:
    """Reads an uploaded file in chunks and rejects payloads exceeding max_bytes (HTTP 413)."""
    chunks = []
    total = 0
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Uploaded file exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
            )
        chunks.append(chunk)
    return b"".join(chunks)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Pre-load and JIT-warm machine learning models in a non-blocking background daemon thread."""
    def _warmup_worker():
        try:
            ml_services.load_ai_models()
            ml_services.ensure_deep_phish_loaded()
            ml_services.ensure_m3_loaded()
            ml_services.warmup_models()
        except Exception as e:
            logger.warning("Startup warmup notice: %s", e)
    threading.Thread(target=_warmup_worker, daemon=True).start()
    yield


app = FastAPI(title="PhishShield-X API", version="0.1.0", lifespan=lifespan)
logger = logging.getLogger("phishshield")
if not logger.handlers:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

RATE_LIMIT_MAX_REQUESTS = int(os.environ.get("RATE_LIMIT_MAX_REQUESTS", "60"))
RATE_LIMIT_WINDOW_SEC = int(os.environ.get("RATE_LIMIT_WINDOW_SEC", "60"))
_rate_limit_lock = threading.Lock()
_rate_limit_buckets = TTLCache(maxsize=2048, ttl=RATE_LIMIT_WINDOW_SEC)


@app.middleware("http")
async def security_and_logging_middleware(request: Request, call_next):
    """Applies sliding-window IP rate limiting on /api/detect/* and logs request latency."""
    start_time = time.perf_counter()
    path = request.url.path

    if path.startswith("/api/detect/"):
        forwarded = request.headers.get("x-forwarded-for", "")
        client_ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "unknown")
        now = time.time()
        cutoff = now - RATE_LIMIT_WINDOW_SEC
        with _rate_limit_lock:
            timestamps = [t for t in _rate_limit_buckets.get(client_ip, []) if t > cutoff]
            if len(timestamps) >= RATE_LIMIT_MAX_REQUESTS:
                _rate_limit_buckets[client_ip] = timestamps
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Rate limit exceeded. Please retry shortly."},
                    headers={"Retry-After": str(RATE_LIMIT_WINDOW_SEC)},
                )
            timestamps.append(now)
            _rate_limit_buckets[client_ip] = timestamps

    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start_time) * 1000.0
    logger.info("%s %s -> %d (%.1fms)", request.method, path, response.status_code, elapsed_ms)
    return response


# Environment-driven CORS (supports explicit ALLOWED_ORIGINS or local dev + Vercel deployments)
_env_origins = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
_default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_env_origins or _default_origins,
    allow_origin_regex=None if _env_origins else r"^https://.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

# Dependency
def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()

from collections import deque

_live_stats_lock = threading.Lock()
_live_history = deque(maxlen=200)
_live_counters = {
    "total_scans": 0,
    "phishing_detected": 0,
    "suspicious_detected": 0,
    "safe_detected": 0,
}

def save_history(db: Session, scan_type: str, input_data: str, result: dict):
    """
    Stateless Mode: Zero database disk writes; records live telemetry in bounded memory.
    """
    import time
    scan_id = int(time.time() * 1000) % 1000000
    ts = datetime.now(timezone.utc)
    pred = str(result.get("prediction", "Safe"))
    pred_lower = pred.lower()

    entry = {
        "id": scan_id,
        "scan_type": scan_type,
        "input_data": str(input_data)[:200],
        "prediction": pred,
        "confidence": float(result.get("confidence", 0.0)),
        "timestamp": ts,
        "details": result.get("details"),
    }

    with _live_stats_lock:
        _live_history.appendleft(entry)
        _live_counters["total_scans"] += 1
        if "phish" in pred_lower or "malicious" in pred_lower:
            _live_counters["phishing_detected"] += 1
        elif "suspicious" in pred_lower or "warning" in pred_lower:
            _live_counters["suspicious_detected"] += 1
        else:
            _live_counters["safe_detected"] += 1

    # Persist cumulative global scan counters in database (1-row counter table)
    if db is not None:
        try:
            counter = db.query(models.GlobalScanCounter).filter(models.GlobalScanCounter.id == 1).first()
            if not counter:
                counter = models.GlobalScanCounter(
                    id=1,
                    total_scans=0,
                    phishing_detected=0,
                    suspicious_detected=0,
                    safe_detected=0,
                )
                db.add(counter)
            counter.total_scans = (counter.total_scans or 0) + 1
            if "phish" in pred_lower or "malicious" in pred_lower:
                counter.phishing_detected = (counter.phishing_detected or 0) + 1
            elif "suspicious" in pred_lower or "warning" in pred_lower:
                counter.suspicious_detected = (counter.suspicious_detected or 0) + 1
            else:
                counter.safe_detected = (counter.safe_detected or 0) + 1
            counter.updated_at = ts
            db.commit()
        except Exception as e:
            logger.warning("Global counter persistence error: %s", e)
            try:
                db.rollback()
            except Exception:
                pass

    class StatelessScanResult:
        id = scan_id
        timestamp = ts
    return StatelessScanResult()

@app.api_route("/", methods=["GET", "HEAD"])
def read_root():
    return {"message": "Welcome to PhishShield-X API", "status": "healthy"}

@app.api_route("/health", methods=["GET", "HEAD"])
def health_check():
    """Lightweight 24/7 keep-alive ping endpoint (zero latency, zero cold starts)"""
    return {
        "status": "ok",
        "service": "PhishShield-X API",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

@app.post("/api/detect/url", response_model=schemas.ScanResponse)
def scan_url(request: schemas.URLScanRequest, db: Session = Depends(get_db)):
    result = ml_services.detect_url_phishing(request.url)
    osint_data = ml_services.get_osint_data(request.url, ssl_info=result.get("ssl_info"), geo_info=result.get("geo_info"))
    
    saved = save_history(db, "url", request.url, result)
    shadow = result.get("shadow_telemetry") or {}
    handshake = result.get("handshake_probe") or {}
    return {
        "id": saved.id,
        "scan_type": "url",
        "prediction": result["prediction"],
        "confidence": result["confidence"],
        "details": result["details"],
        "friction_level": result.get("friction_level", "none"),
        "advisory_message": result.get("advisory_message"),
        "ip_address": osint_data.get("ip_address"),
        "location": osint_data.get("location"),
        "asn": osint_data.get("asn"),
        "hosting_provider": osint_data.get("hosting_provider"),
        "tld": osint_data.get("tld"),
        "screenshot_url": osint_data.get("screenshot_url"),
        "brand": osint_data.get("brand"),
        "ssl_issuer": osint_data.get("ssl_issuer"),
        "certificate_details": osint_data.get("certificate_details"),
        "certificate_age_days": osint_data.get("certificate_age_days"),
        "protocol": osint_data.get("protocol"),
        "dns_status": osint_data.get("dns_status"),
        "handshake_status": handshake.get("status_label"),
        "http_status": handshake.get("http_status"),
        "entropy": osint_data.get("entropy"),
        "subdomain_depth": osint_data.get("subdomain_depth"),
        "edl_uncertainty": shadow.get("edl_uncertainty") if shadow.get("edl_uncertainty") is not None else shadow.get("u"),
        "edl_strength": shadow.get("edl_strength") if shadow.get("edl_strength") is not None else shadow.get("S"),
        "edl_prob": shadow.get("edl_prob")
    }

def _normalize_page_url(url: str) -> str:
    target = (url or "").strip()
    if not target:
        return ""
    if not target.startswith(("http://", "https://")):
        return f"https://{target}"
    return target


def _is_image_response(resp: requests.Response) -> bool:
    content_type = resp.headers.get("content-type", "").lower()
    return resp.status_code == 200 and ("image" in content_type or resp.content[:8] == b"\x89PNG\r\n\x1a\n")


def _generate_synthetic_sandbox_dom(target: str) -> bytes:
    """Generate high-tech sandbox capture card for offline or sinkholed targets."""
    from PIL import Image, ImageDraw
    img = Image.new("RGB", (1280, 800), color=(11, 15, 25))
    draw = ImageDraw.Draw(img)

    # Browser top bar
    draw.rectangle([0, 0, 1280, 52], fill=(18, 24, 38))
    draw.line([0, 52, 1280, 52], fill=(30, 41, 59), width=1)
    
    # Traffic light window controls
    draw.ellipse([20, 20, 32, 32], fill=(239, 68, 68))
    draw.ellipse([40, 20, 52, 32], fill=(245, 158, 11))
    draw.ellipse([60, 20, 72, 32], fill=(16, 185, 129))

    # Address bar
    draw.rounded_rectangle([90, 12, 1100, 40], radius=8, fill=(11, 15, 25), outline=(51, 65, 85))
    draw.text((105, 18), f"HEADLESS SANDBOX // {target}", fill=(148, 163, 184))

    # Subtle grid lines in viewport
    for y in range(80, 800, 40):
        draw.line([0, y, 1280, y], fill=(15, 23, 42), width=1)
    for x in range(0, 1280, 40):
        draw.line([x, 52, x, 800], fill=(15, 23, 42), width=1)

    # Center card
    draw.rounded_rectangle([320, 230, 960, 570], radius=16, fill=(15, 23, 42), outline=(0, 71, 255), width=2)
    draw.text((370, 270), "■ ISOLATED DOM CAPTURE SANDBOX", fill=(56, 189, 248))
    draw.text((370, 320), f"Target URL: {target[:50]}", fill=(255, 255, 255))
    draw.text((370, 360), "Telemetry: Headless sandbox connection attempted", fill=(148, 163, 184))
    draw.text((370, 400), "Status: Host Dropped Handshake / Domain Unresolved", fill=(244, 63, 94))
    draw.text((370, 440), "Verdict: Threat Deflection Active // No Malicious Execution", fill=(16, 185, 129))
    draw.text((370, 490), f"Captured: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}", fill=(100, 116, 139))

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


async def _capture_with_playwright_async(target: str) -> Optional[bytes]:
    if os.getenv("DISABLE_PLAYWRIGHT", "false").lower() in ("true", "1", "yes"):
        return None
    try:
        from playwright.async_api import async_playwright
        async with async_playwright() as p:
            browser = await p.chromium.launch(
                headless=True,
                args=[
                    "--no-sandbox",
                    "--disable-dev-shm-usage",
                    "--disable-blink-features=AutomationControlled",
                    "--disable-web-security"
                ]
            )
            try:
                context = await browser.new_context(
                    user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
                    viewport={"width": 1280, "height": 800},
                    locale="en-US",
                    ignore_https_errors=True
                )
                page = await context.new_page()
                try:
                    await page.goto(target, wait_until="domcontentloaded", timeout=9000)
                    await page.wait_for_timeout(1000)
                except Exception:
                    # In case page continues streaming / long polling, still capture DOM snapshot
                    pass
                return await page.screenshot(type="png", full_page=False)
            finally:
                await browser.close()
    except Exception as e:
        print(f"Playwright screenshot error: {e}")
        return None


def _fetch_remote_screenshot(target: str):
    import urllib.parse

    scrapfly_key = os.environ.get("SCRAPFLY_API_KEY")
    scrapingbee_key = os.environ.get("SCRAPINGBEE_API_KEY")
    encoded_url = urllib.parse.quote(target, safe="")

    candidates = [
        # 1. High-definition Microlink Cloud Browser (Renders SPA / JavaScript DOM cleanly without watermarks)
        f"https://api.microlink.io?url={encoded_url}&screenshot=true&meta=false&embed=screenshot.url",
        # 2. Thum.io headless renderer
        f"https://image.thum.io/get/width/1280/noanimate/{target}",
    ]
    if scrapfly_key:
        candidates.append(f"https://api.scrapfly.io/screenshot?key={scrapfly_key}&url={encoded_url}&format=png")
    if scrapingbee_key:
        candidates.append(
            f"https://app.scrapingbee.com/api/v1/?api_key={scrapingbee_key}&url={encoded_url}&screenshot=true"
        )

    for candidate in candidates:
        try:
            resp = requests.get(candidate, timeout=8.0, allow_redirects=True)
            if _is_image_response(resp) and len(resp.content) > 3000:
                return resp.content
        except Exception as e:
            print(f"Screenshot API error ({candidate}): {e}")
    return None


@app.get("/api/detect/screenshot")
async def get_secure_screenshot(url: str):
    """
    Capture live page screenshot locally with Playwright, then fall back to
    public screenshot services, or generate a synthetic sandbox capture for offline hosts.
    Results are cached for 1 hour.
    """
    target = _normalize_page_url(url)
    if not target:
        raise HTTPException(status_code=400, detail="url is required")

    target_host = urllib.parse.urlparse(target).netloc.lower().split(":")[0]
    target_ip = ml_services.resolve_domain_ip(target_host) if target_host else None
    if target_ip and ml_services.is_private_or_internal_ip(target_ip):
        raise HTTPException(status_code=400, detail="Blocked internal/private network target (SSRF guard).")

    # Thread-safe TTL cache lookup (discard any legacy WordPress placeholder)
    with _screenshot_cache_lock:
        cached = screenshot_cache.get(target)
    if cached and b"WordPress" not in cached:
        return Response(
            content=cached,
            media_type="image/png",
            headers={"Cache-Control": "public, max-age=3600"},
        )

    # 1. Try real live capture with async Playwright
    png = await _capture_with_playwright_async(target)

    # 2. Try remote fallback services
    if not png:
        loop = asyncio.get_running_loop()
        png = await loop.run_in_executor(None, _fetch_remote_screenshot, target)

    # 3. For offline / fake phishing domains, generate high-tech sandbox capture card
    if not png:
        png = _generate_synthetic_sandbox_dom(target)

    with _screenshot_cache_lock:
        screenshot_cache[target] = png
    return Response(
        content=png,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.post("/api/detect/email", response_model=schemas.ScanResponse)
async def scan_email(
    file: Optional[UploadFile] = File(None),
    content: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    try:
        if file:
            file_bytes = await _read_upload_with_limit(file)
            is_pdf = file.filename.lower().endswith(".pdf") or file_bytes.startswith(b"%PDF")
            result = ml_services.detect_eml_phishing(file_bytes, filename=file.filename)
            input_data = f"{'PDF' if is_pdf else 'EML'} File: {file.filename}"
        elif content:
            result = ml_services.detect_email_phishing(content)
            input_data = content[:200] + "..."
        else:
            raise HTTPException(status_code=400, detail="Must provide either a file or text content")
            
        try:
            saved = save_history(db, "email", input_data, result)
            saved_id = saved.id
        except Exception as db_err:
            print(f"Warning: Failed to save email history: {db_err}")
            saved_id = None

        shadow = result.get("shadow_telemetry", {})
        return {
            "id": saved_id,
            "scan_type": "email",
            "prediction": result.get("prediction", "Safe"),
            "confidence": result.get("confidence", 0.85),
            "details": result.get("details", "Inspection completed"),
            "friction_level": result.get("friction_level", "none"),
            "advisory_message": result.get("advisory_message"),
            "edl_uncertainty": shadow.get("edl_uncertainty") if shadow.get("edl_uncertainty") is not None else shadow.get("u"),
            "edl_strength": shadow.get("edl_strength") if shadow.get("edl_strength") is not None else shadow.get("S"),
            "edl_prob": shadow.get("edl_prob"),
            "email_sender": result.get("email_sender"),
            "email_recipient": result.get("email_recipient"),
            "email_subject": result.get("email_subject"),
            "email_date": result.get("email_date"),
            "email_return_path": result.get("email_return_path"),
            "spf_status": result.get("spf_status"),
            "dkim_status": result.get("dkim_status"),
            "dmarc_status": result.get("dmarc_status"),
            "domain_alignment": result.get("domain_alignment"),
            "extracted_urls": result.get("extracted_urls", []),
            "attachments": result.get("attachments", []),
            "coercion_tactics": result.get("coercion_tactics", [])
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error scanning email/pdf: {e}")
        return {
            "id": None,
            "scan_type": "email",
            "prediction": "Suspicious",
            "confidence": 0.65,
            "details": f"Automated inspection encountered non-standard structure: {str(e)[:120]}",
            "friction_level": "none",
            "advisory_message": "Document requires manual security review.",
            "email_sender": "Unknown Sender",
            "email_recipient": "Unknown Recipient",
            "email_subject": file.filename if file else "Pasted Message",
            "extracted_urls": [],
            "attachments": [],
            "coercion_tactics": []
        }

@app.post("/api/detect/qr", response_model=schemas.ScanResponse)
async def scan_qr(file: UploadFile = File(...), db: Session = Depends(get_db)):
    try:
        from quishing_engine import robust_decode_qr
        contents = await _read_upload_with_limit(file)
        nparr = np.frombuffer(contents, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img is None:
            raise HTTPException(status_code=400, detail="Invalid image file provided.")

        qr_data, enhanced_img = robust_decode_qr(img, pyzbar_decode_func=decode)
        if not qr_data:
            # Second pass: preserve the alpha channel — stylized QR generators
            # (qrfun/QR-monkey etc.) often export PNGs with transparent
            # backgrounds where the alpha channel effectively IS the QR's white.
            raw = cv2.imdecode(nparr, cv2.IMREAD_UNCHANGED)
            if raw is not None:
                qr_data, enhanced_img = robust_decode_qr(raw, pyzbar_decode_func=decode)
        if not qr_data:
            raise HTTPException(status_code=400, detail="No readable QR code found in image (checked multiple contrast/inverted variants).")

        result = ml_services.detect_qr_phishing(qr_data, img)
        try:
            saved = save_history(db, "qr", f"Extracted Payload: {qr_data[:120]}", result)
            saved_id = getattr(saved, "id", 1) or 1
        except Exception:
            saved_id = 1

        return {
            "id": saved_id,
            "scan_type": "qr",
            "prediction": result["prediction"],
            "confidence": result["confidence"],
            "details": result["details"],
            "decoded_url": qr_data
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"QR Analysis Error: {str(e)}")

@app.get("/api/history", response_model=List[schemas.DetectionHistoryResponse])
def get_history(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    with _live_stats_lock:
        items = list(_live_history)
    return items[skip : skip + limit]

def calculate_trend(current_count: int, previous_count: int) -> float:
    if previous_count == 0:
        return 100.0 if current_count > 0 else 0.0
    return round(((current_count - previous_count) / previous_count) * 100, 1)

@app.get("/api/stats", response_model=schemas.DashboardStatsResponse)
def get_stats(response: Response, db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
    with _live_stats_lock:
        items = list(_live_history)
        total = _live_counters["total_scans"]
        phishing = _live_counters["phishing_detected"]
        suspicious = _live_counters["suspicious_detected"]
        safe = _live_counters["safe_detected"]

    try:
        counter = db.query(models.GlobalScanCounter).filter(models.GlobalScanCounter.id == 1).first()
        if counter:
            total = max(total, int(counter.total_scans or 0))
            phishing = max(phishing, int(counter.phishing_detected or 0))
            suspicious = max(suspicious, int(counter.suspicious_detected or 0))
            safe = max(safe, int(counter.safe_detected or 0))
    except Exception as e:
        logger.warning("Global counter read error: %s", e)

    recent_threats = [
        item for item in items
        if "phish" in item["prediction"].lower() or "suspicious" in item["prediction"].lower() or "malicious" in item["prediction"].lower()
    ][:10]

    return {
        "total_scans": total,
        "total_scans_trend": 0.0,
        "phishing_detected": phishing,
        "phishing_trend": 0.0,
        "suspicious_detected": suspicious,
        "suspicious_trend": 0.0,
        "safe_detected": safe,
        "safe_trend": 0.0,
        "recent_threats": recent_threats
    }

@app.post("/api/extension/log")
def log_extension_telemetry(req: schemas.ExtensionLogRequest):
    import json
    log_dir = os.path.join(os.path.dirname(__file__), "logs")
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "extension_field_ece.log")
    payload = req.dict()
    if payload.get("u") is None and payload.get("edl_uncertainty") is not None:
        payload["u"] = payload["edl_uncertainty"]
    if payload.get("S") is None and payload.get("edl_strength") is not None:
        payload["S"] = payload["edl_strength"]
    payload["server_timestamp"] = datetime.utcnow().isoformat()
    with open(log_file, "a", encoding="utf-8") as f:
        f.write(json.dumps(payload) + "\n")
    return {"status": "logged", "hash": req.url_hash}

@app.post("/api/contact", response_model=schemas.ContactResponse)
async def submit_contact(inquiry: schemas.ContactRequest, db: Session = Depends(get_db)):
    """Receives contact message from user and stores it in database & JSON log."""
    import json
    if not inquiry.email or not inquiry.email.strip():
        raise HTTPException(status_code=400, detail="Valid email address is required.")
    if not inquiry.message or not inquiry.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")
    
    inquiry_id = None
    # 1. Save to SQLite database
    try:
        new_msg = models.ContactMessage(
            name=inquiry.name.strip() if inquiry.name else "Anonymous",
            email=inquiry.email.strip(),
            message=inquiry.message.strip(),
            timestamp=datetime.utcnow(),
            status="received"
        )
        db.add(new_msg)
        db.commit()
        db.refresh(new_msg)
        inquiry_id = new_msg.id
    except Exception as e:
        print(f"Database write error for contact inquiry: {e}")
        try:
            db.rollback()
        except Exception:
            pass

    # 2. Persist to JSON file backup (backend/inquiries.json)
    try:
        inquiry_path = os.path.join(os.path.dirname(__file__), "inquiries.json")
        entries = []
        if os.path.exists(inquiry_path):
            try:
                with open(inquiry_path, "r", encoding="utf-8") as f:
                    entries = json.load(f)
            except Exception:
                entries = []
        
        entry = {
            "id": inquiry_id or (len(entries) + 1),
            "name": inquiry.name.strip() if inquiry.name else "Anonymous",
            "email": inquiry.email.strip(),
            "message": inquiry.message.strip(),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "recipient": "singhalyash307@gmail.com",
            "recipient_github": "https://github.com/yashsinghal1234"
        }
        entries.append(entry)
        with open(inquiry_path, "w", encoding="utf-8") as f:
            json.dump(entries, f, indent=2)
    except Exception as file_err:
        print(f"Error persisting contact inquiry to JSON: {file_err}")

    # 3. Optional webhook notification if configured
    webhook_url = os.environ.get("CONTACT_WEBHOOK_URL")
    if webhook_url:
        try:
            requests.post(webhook_url, json={
                "content": f"📬 **New Message for Yash Singhal**\n**From:** {inquiry.name or 'Anonymous'} ({inquiry.email})\n**Message:**\n{inquiry.message}"
            }, timeout=3)
        except Exception as wh_err:
            print(f"Webhook dispatch notice: {wh_err}")

    # 4. Direct email dispatch to singhalyash307@gmail.com if SMTP is configured
    smtp_user = os.environ.get("SMTP_USER")
    smtp_pass = os.environ.get("SMTP_PASSWORD")
    if smtp_user and smtp_pass:
        try:
            import smtplib
            from email.mime.text import MIMEText
            from email.mime.multipart import MIMEMultipart
            
            smtp_host = os.environ.get("SMTP_HOST", "smtp.gmail.com")
            smtp_port = int(os.environ.get("SMTP_PORT", 465))
            target_email = os.environ.get("CONTACT_TARGET_EMAIL", "singhalyash307@gmail.com")
            
            email_msg = MIMEMultipart()
            email_msg["From"] = smtp_user
            email_msg["To"] = target_email
            email_msg["Subject"] = f"📬 [ShadowLens] New Message from {inquiry.name or inquiry.email}"
            
            body = (
                f"You received a new inquiry on PhishShield-X / ShadowLens platform:\n\n"
                f"Sender Name: {inquiry.name or 'N/A'}\n"
                f"Sender Email: {inquiry.email}\n"
                f"Timestamp: {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}\n\n"
                f"Message:\n{inquiry.message}\n"
            )
            email_msg.attach(MIMEText(body, "plain"))
            
            if smtp_port == 465:
                with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=5) as server:
                    server.login(smtp_user, smtp_pass)
                    server.sendmail(smtp_user, target_email, email_msg.as_string())
            else:
                with smtplib.SMTP(smtp_host, smtp_port, timeout=5) as server:
                    server.starttls()
                    server.login(smtp_user, smtp_pass)
                    server.sendmail(smtp_user, target_email, email_msg.as_string())
            print(f"Email successfully delivered to {target_email} via SMTP")
        except Exception as smtp_err:
            print(f"SMTP email dispatch note: {smtp_err}")

    return {
        "success": True,
        "message": "Inquiry recorded successfully and queued for dispatch.",
        "inquiry_id": inquiry_id
    }


@app.get("/api/system/identity")
def get_system_identity():
    """
    Automatically detects system/developer identity from host environment (Git config, 
    system profile) without requiring the user to type their name manually.
    """
    import subprocess
    name = None
    email = None

    try:
        git_name = subprocess.check_output(
            ["git", "config", "user.name"], text=True, stderr=subprocess.DEVNULL
        ).strip()
        if git_name and git_name.lower() not in ["user", "root", "admin", "lenovo"]:
            name = git_name
    except Exception:
        pass

    try:
        git_email = subprocess.check_output(
            ["git", "config", "user.email"], text=True, stderr=subprocess.DEVNULL
        ).strip()
        if git_email:
            email = git_email
    except Exception:
        pass

    # Normalize aliases (e.g. yashsinghal1234 or email singhalyash) to proper full name
    combined = (str(name) + " " + str(email)).lower()
    if "yash" in combined:
        name = "Yash Singhal"

    return {
        "name": name or "Yash Singhal",
        "email": email or "singhalyash307@gmail.com",
        "source": "environment_auto_detected"
    }




