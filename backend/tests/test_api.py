import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
import ml_services  # noqa: E402

client = TestClient(main.app)


def test_health_endpoints():
    r1 = client.get("/health")
    assert r1.status_code == 200
    assert r1.json()["status"] == "ok"

    r2 = client.get("/")
    assert r2.status_code == 200
    assert r2.json()["status"] == "healthy"


def test_handshake_ssrf_and_invalid_host():
    for private_ip in ("127.0.0.1", "169.254.169.254", "10.0.0.1", "192.168.1.1"):
        res = ml_services.probe_url_handshake(f"http://{private_ip}/admin", domain_ip=private_ip)
        assert res["ssrf_blocked"] is True
        assert res["tcp_connected"] is False
        assert res["status_label"] == "BLOCKED (SSRF_PRIVATE_IP)"

    nx = ml_services.probe_url_handshake("https://nonexistent-phishshield-test-12345.invalid")
    assert nx["live"] is False
    assert nx["error_reason"] == "DNS_NXDOMAIN"


def test_screenshot_ssrf_blocked():
    resp = client.get("/api/detect/screenshot?url=http://127.0.0.1/admin")
    assert resp.status_code == 400
    assert "SSRF" in resp.json()["detail"]


def test_scrape_ssrf_blocked():
    res = ml_services.scrape_for_phishing("http://127.0.0.1/test")
    assert "SSRF" in (res.get("error") or "")


def test_url_scan_unreachable_domain():
    resp = client.post(
        "/api/detect/url",
        json={"url": "https://nonexistent-phishshield-test-12345.invalid"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["scan_type"] == "url"
    assert data["prediction"] == "Suspicious"
    assert "handshake_status" in data


def test_upload_size_limit_rejected():
    oversized = b"A" * (main.MAX_UPLOAD_BYTES + 1024)
    resp = client.post(
        "/api/detect/qr",
        files={"file": ("big.png", oversized, "image/png")},
    )
    assert resp.status_code == 413


def test_email_raw_header_spoofing_and_anchor_mismatch():
    spoofed = (
        "From: PayPal Security <alert@random-evil-domain.xyz>\n"
        "Reply-To: collector@other-evil.xyz\n"
        "Subject: Urgent: Verify your account immediately\n"
        "Authentication-Results: mx.google.com; spf=fail; dkim=fail; dmarc=fail\n"
        "\n"
        'Click <a href="https://nonexistent-phishshield-test-12345.invalid/login">https://www.paypal.com/verify</a> now.'
    )
    resp = client.post("/api/detect/email", data={"content": spoofed})
    assert resp.status_code == 200
    data = resp.json()
    assert data["prediction"] == "Phishing"
    assert data["domain_alignment"] == "MISMATCH"
    assert data["spf_status"] == "FAIL"
    assert "Header Spoofing" in data["details"] or "Display-Name Spoofing" in data["details"]


def test_global_scan_counter_persists_across_scans():
    before = client.get("/api/stats").json()["total_scans"]
    resp = client.post(
        "/api/detect/url",
        json={"url": "https://nonexistent-phishshield-test-12345.invalid"},
    )
    assert resp.status_code == 200
    after = client.get("/api/stats").json()["total_scans"]
    assert after == before + 1


def test_url_scan_live_non_whitelisted_domain(monkeypatch):
    monkeypatch.setattr(ml_services, "resolve_domain_ip", lambda d: "93.184.216.34")
    monkeypatch.setattr(
        ml_services,
        "probe_url_handshake",
        lambda u, domain_ip=None: {
            "live": True,
            "tcp_connected": True,
            "tls_handshake": True,
            "http_status": 200,
            "redirect_location": None,
            "ssrf_blocked": False,
            "error_reason": None,
            "status_label": "LIVE (TCP OK, TLS OK, HTTP 200)",
        },
    )
    resp = client.post("/api/detect/url", json={"url": "https://live-non-whitelisted-sample.org"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["handshake_status"] == "LIVE (TCP OK, TLS OK, HTTP 200)"
    assert data["http_status"] == 200
