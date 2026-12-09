import math
import gc
import time
import hashlib
import joblib
import os
import whois
import urllib.parse
import requests
from bs4 import BeautifulSoup
import pickle
from datetime import datetime
import base64
from dotenv import load_dotenv
import numpy as np
import ssl
import socket
import difflib
from cachetools import TTLCache, cached
import tldextract
import threading
import ipaddress
import concurrent.futures

# Set global socket timeout to prevent network calls (whois, ssl) from hanging indefinitely
socket.setdefaulttimeout(1.5)

# Thread-safe cache lock & shared bounded OSINT executor (prevents per-request thread leaks)
_cache_lock = threading.RLock()
_osint_executor = concurrent.futures.ThreadPoolExecutor(max_workers=14, thread_name_prefix="osint")

# TTL-aware in-memory caches to prevent stale caching vulnerabilities (e.g. watering-hole compromises)
# Expirations: 5 minutes (300s) for dynamic resolution & threat feeds; 1 hour (3600s) for WHOIS domain age & GeoIP
# Reduced maxsize to limit memory footprint on constrained cloud instances
dns_cache = TTLCache(maxsize=500, ttl=300)
whois_cache = TTLCache(maxsize=500, ttl=3600)
vt_cache = TTLCache(maxsize=200, ttl=300)
gsb_cache = TTLCache(maxsize=200, ttl=300)
ssl_cache = TTLCache(maxsize=200, ttl=300)
scrape_cache = TTLCache(maxsize=200, ttl=300)
geo_cache = TTLCache(maxsize=500, ttl=3600)
url_scan_cache = TTLCache(maxsize=500, ttl=300)

load_dotenv()

# Global model state
email_model = None
url_model = None
deep_phish_model = None
_compiled_deep_predict = None
_compiled_m3_predict = None
tokenizer = None
m3_early_fusion_model = None
url_edl_shadow_model = None
url_edl_shadow_scaler = None
email_edl_shadow_model = None
email_edl_shadow_scaler = None
top_domains = set()

_models_loaded = False
_model_lock = threading.Lock()

# Load whitelist fast at import (<0.005s)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
_top_domains_path = os.path.join(BASE_DIR, "data", "top_domains.txt")
if os.path.exists(_top_domains_path):
    try:
        with open(_top_domains_path, "r", encoding="utf-8") as f:
            for line in f:
                top_domains.add(line.strip().lower())
    except Exception as e:
        print(f"Error reading top_domains whitelist: {e}")

def load_ai_models():
    """Background or lazy loader for heavy ML and Deep Learning models."""
    global email_model, url_model, deep_phish_model, tokenizer, m3_early_fusion_model
    global url_edl_shadow_model, url_edl_shadow_scaler, email_edl_shadow_model, email_edl_shadow_scaler, _models_loaded
    with _model_lock:
        if _models_loaded:
            return
        
        # 1. URL Random Forest Model (84MB)
        url_model_path = os.path.join(BASE_DIR, "url_model.pkl")
        if os.path.exists(url_model_path) and url_model is None:
            try:
                from features import URLFeatureExtractor
                url_model = joblib.load(url_model_path)
            except Exception as e:
                print(f"Error loading url_model.pkl: {e}")

        # 2. Email Logistic Regression Model
        email_model_path = os.path.join(BASE_DIR, "email_model.pkl")
        if os.path.exists(email_model_path) and email_model is None:
            try:
                email_model = joblib.load(email_model_path)
            except Exception as e:
                print(f"Error loading email_model.pkl: {e}")

        # 3. URL Character Tokenizer (prefer pure-Python JSON config to avoid importing TensorFlow)
        tokenizer_json_path = os.path.join(BASE_DIR, "tokenizer_config.json")
        tokenizer_path = os.path.join(BASE_DIR, "tokenizer.pkl")
        if os.path.exists(tokenizer_json_path) and tokenizer is None:
            try:
                from tflite_helpers import SimpleCharTokenizer
                tokenizer = SimpleCharTokenizer.from_json(tokenizer_json_path)
            except Exception as e:
                print(f"Error loading tokenizer_config.json: {e}")
        if os.path.exists(tokenizer_path) and tokenizer is None:
            try:
                with open(tokenizer_path, "rb") as handle:
                    tokenizer = pickle.load(handle)
            except Exception as e:
                print(f"Error loading tokenizer.pkl: {e}")

        # 4. Deep PhishNet Model — loaded lazily on first use to reduce peak startup memory
        # (see ensure_deep_phish_loaded() below)

        # 5. M3 Multimodal Early Fusion Model — loaded lazily on first use
        # (see ensure_m3_loaded() below)

        # 6. URL-EDL Shadow Evaluation Model (Behind Flag)
        ENABLE_URL_EDL_SHADOW = os.getenv("ENABLE_URL_EDL_SHADOW", "false").lower() in ("true", "1", "yes")
        url_edl_weights_path = os.path.join(BASE_DIR, "url_edl_weights.weights.h5")
        if ENABLE_URL_EDL_SHADOW and os.path.exists(url_edl_weights_path) and url_edl_shadow_model is None:
            try:
                from url_edl import build_url_edl_model
                url_edl_shadow_model = build_url_edl_model(head_type='cosine')
                url_edl_shadow_model.load_weights(url_edl_weights_path)
                
                cache_path = os.path.join(BASE_DIR, "url_data_cache_6000.npz")
                if os.path.exists(cache_path):
                    from sklearn.preprocessing import StandardScaler
                    data = np.load(cache_path, allow_pickle=True)
                    scaler = StandardScaler()
                    scaler.fit(data["X_tab"])
                    url_edl_shadow_scaler = scaler
                print("Loaded URL-EDL Shadow Evaluation Model successfully!")
            except Exception as e:
                print(f"Error loading URL-EDL Shadow model: {e}")

        # 7. Email-EDL Shadow Evaluation Model (Behind Flag)
        ENABLE_EMAIL_EDL_SHADOW = os.getenv("ENABLE_EMAIL_EDL_SHADOW", "false").lower() in ("true", "1", "yes")
        email_edl_weights_path = os.path.join(BASE_DIR, "email_edl_weights.weights.h5")
        if ENABLE_EMAIL_EDL_SHADOW and os.path.exists(email_edl_weights_path) and email_edl_shadow_model is None:
            try:
                from email_edl import build_email_models
                _, _, _, _, m_e6 = build_email_models(epoch_var=None, total_epochs=8)
                m_e6.load_weights(email_edl_weights_path)
                email_edl_shadow_model = m_e6
                
                cache_path = os.path.join(BASE_DIR, "email_features_10000.npz")
                if os.path.exists(cache_path):
                    from sklearn.preprocessing import StandardScaler
                    data = np.load(cache_path, allow_pickle=True)
                    scaler = StandardScaler()
                    scaler.fit(data["X_tab"])
                    email_edl_shadow_scaler = scaler
                print("Loaded Email-EDL Shadow Evaluation Model successfully!")
            except Exception as e:
                print(f"Error loading Email-EDL Shadow model: {e}")

        gc.collect()
        _models_loaded = True

def ensure_models_loaded():
    """Ensure heavy AI models are loaded before running detection inference."""
    if not _models_loaded:
        load_ai_models()

def get_compiled_deep_predict():
    """Returns an XLA/oneDNN JIT-compiled predict function for Keras, or None for LiteRT/TFLite."""
    global _compiled_deep_predict
    if getattr(deep_phish_model, "is_tflite", False):
        return None
    if _compiled_deep_predict is None and deep_phish_model is not None:
        try:
            import tensorflow as tf
            @tf.function(reduce_retracing=True)
            def _fast_predict(tensor_x):
                return deep_phish_model(tensor_x, training=False)
            _compiled_deep_predict = _fast_predict
        except Exception as e:
            print(f"tf.function compilation notice: {e}")
    return _compiled_deep_predict

def get_compiled_m3_predict():
    """Returns an XLA/oneDNN JIT-compiled predict function for Keras, or None for LiteRT/TFLite."""
    global _compiled_m3_predict
    if getattr(m3_early_fusion_model, "is_tflite", False):
        return None
    if _compiled_m3_predict is None and m3_early_fusion_model is not None:
        try:
            import tensorflow as tf
            @tf.function(reduce_retracing=True)
            def _fast_m3(tensor_v, tensor_l):
                return m3_early_fusion_model([tensor_v, tensor_l], training=False)
            _compiled_m3_predict = _fast_m3
        except Exception as e:
            print(f"tf.function M3 compilation notice: {e}")
    return _compiled_m3_predict

def warmup_models():
    """Triggers one-time JIT compilation and graph warmup during boot so live user requests are instant."""
    try:
        from tflite_helpers import pad_sequences_np
        ensure_models_loaded()
        if url_model:
            url_model.predict_proba(["https://google.com"])
        ensure_deep_phish_loaded()
        if deep_phish_model and tokenizer:
            seq = tokenizer.texts_to_sequences(["https://google.com"])
            X = pad_sequences_np(seq, maxlen=180)
            fn = get_compiled_deep_predict()
            if fn is not None:
                import tensorflow as tf
                fn(tf.constant(X, dtype=tf.int32))
            else:
                deep_phish_model(X, training=False)
        ensure_m3_loaded()
        if m3_early_fusion_model and tokenizer:
            v_dummy = np.zeros((1, 64, 64, 1), dtype=np.float32)
            l_dummy = np.zeros((1, 180), dtype=np.int32)
            fn_m3 = get_compiled_m3_predict()
            if fn_m3 is not None:
                import tensorflow as tf
                fn_m3(tf.constant(v_dummy, dtype=tf.float32), tf.constant(l_dummy, dtype=tf.int32))
            else:
                m3_early_fusion_model([v_dummy, l_dummy], training=False)
        print("AI Detection Models warmed up and compiled for ultra-fast serving!")
    except Exception as e:
        print(f"Model warmup notice: {e}")

def ensure_deep_phish_loaded():
    """Lazily load Deep PhishNet model on first use (prefers lightweight LiteRT/TFLite)."""
    global deep_phish_model
    if deep_phish_model is not None:
        return
    ENABLE_DEEP_PHISH = os.getenv("ENABLE_DEEP_PHISH", "true").lower() in ("true", "1", "yes")
    if not ENABLE_DEEP_PHISH:
        return
    tflite_path = os.path.join(BASE_DIR, "deep_phish_model.tflite")
    if os.path.exists(tflite_path):
        try:
            from tflite_helpers import TFLiteDeepPhishWrapper
            deep_phish_model = TFLiteDeepPhishWrapper(tflite_path)
            print("Loaded Deep PhishNet TFLite model (lazy) successfully!")
            gc.collect()
            return
        except Exception as e:
            print(f"TFLite Deep PhishNet load notice (falling back to Keras): {e}")
    deep_path = os.path.join(BASE_DIR, "deep_phish_model.h5")
    if not os.path.exists(deep_path):
        return
    try:
        import tensorflow as tf
        deep_phish_model = tf.keras.models.load_model(deep_path)
        get_compiled_deep_predict()
        print("Loaded Deep PhishNet model (lazy) successfully!")
        gc.collect()
    except Exception as e:
        print(f"Error loading deep_phish_model.h5: {e}")

def ensure_m3_loaded():
    """Lazily load M3 Early Fusion model on first use (prefers lightweight LiteRT/TFLite)."""
    global m3_early_fusion_model
    if m3_early_fusion_model is not None:
        return
    ENABLE_M3_FUSION = os.getenv("ENABLE_M3_FUSION", "true").lower() in ("true", "1", "yes")
    if not ENABLE_M3_FUSION:
        return
    tflite_path = os.path.join(BASE_DIR, "m3_early_fusion_model.tflite")
    if os.path.exists(tflite_path):
        try:
            from tflite_helpers import TFLiteM3Wrapper
            m3_early_fusion_model = TFLiteM3Wrapper(tflite_path)
            print("Loaded M3 Early Fusion TFLite model (lazy) successfully!")
            gc.collect()
            return
        except Exception as e:
            print(f"TFLite M3 load notice (falling back to Keras): {e}")
    m3_weights_path = os.path.join(BASE_DIR, "m3_early_fusion_weights.weights.h5")
    if not os.path.exists(m3_weights_path):
        return
    try:
        from quishing_engine import build_m3_early_fusion_model
        m3_early_fusion_model = build_m3_early_fusion_model()
        m3_early_fusion_model.load_weights(m3_weights_path)
        get_compiled_m3_predict()
        print("Loaded M3 (Multimodal Early Fusion + Softmax) Production Neural Weights (lazy) successfully!")
        gc.collect()
    except Exception as e:
        print(f"Error loading M3 Early Fusion model: {e}")

def extract_etld_plus_one(domain_str: str) -> str:
    """
    Extracts the effective Top-Level Domain + 1 (eTLD+1 / registered domain)
    using the Mozilla Public Suffix List via tldextract.
    Correctly handles multi-part suffixes like .co.uk, .com.au, .gov.uk.
    """
    try:
        ext = tldextract.extract(domain_str)
        if ext.domain and ext.suffix:
            return f"{ext.domain}.{ext.suffix}".lower()
        return domain_str.lower()
    except Exception:
        return domain_str.lower()

@cached(cache=dns_cache, lock=_cache_lock)
def resolve_domain_ip(domain: str):
    try:
        return socket.gethostbyname(domain)
    except Exception:
        return None


def is_private_or_internal_ip(ip_str: str) -> bool:
    """Returns True if the IP is private, loopback, link-local, reserved, or multicast (SSRF guard)."""
    if not ip_str:
        return False
    try:
        ip_obj = ipaddress.ip_address(ip_str)
        return (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_reserved
            or ip_obj.is_multicast
        )
    except ValueError:
        return False


@cached(cache=dns_cache, lock=_cache_lock)
def check_port_connectivity(ip: str, port: int = 443, timeout: float = 1.0) -> bool:
    """
    Checks if a given IP is actually reachable on a specific port via TCP connect.
    More reliable than ICMP ping (often blocked by firewalls/cloud providers).
    Returns True if the port is open and accepting connections.
    """
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.settimeout(timeout)
            result = sock.connect_ex((ip, port))
            return result == 0
    except Exception:
        return False


def check_ports_reachable(ip: str, ports=(443, 80), timeout: float = 0.8) -> bool:
    """
    Checks in parallel if a given IP is reachable on port 443 or 80.
    Uses concurrent socket probes with a tight timeout to eliminate sequential blocking.
    """
    if not ip:
        return False
    from concurrent.futures import ThreadPoolExecutor, as_completed

    def _test(port):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
                sock.settimeout(timeout)
                return sock.connect_ex((ip, port)) == 0
        except Exception:
            return False

    with ThreadPoolExecutor(max_workers=len(ports)) as executor:
        futures = [executor.submit(_test, p) for p in ports]
        for f in as_completed(futures):
            if f.result():
                return True
    return False


def _safe_whois(target: str, timeout_sec: float = 1.0):
    """
    Executes WHOIS query in a dedicated daemon thread so unresponsive
    regional WHOIS servers (port 43) never freeze or deadlock user requests.
    """
    import threading
    res = [None]
    def _worker():
        try:
            res[0] = whois.whois(target)
        except Exception:
            pass
    t = threading.Thread(target=_worker, daemon=True)
    t.start()
    t.join(timeout=timeout_sec)
    return res[0]


@cached(cache=whois_cache, lock=_cache_lock)
def check_domain_age(url: str) -> dict:
    try:
        domain = urllib.parse.urlparse(url).netloc
        if not domain:
            domain = url.split('/')[0]
        domain = domain.split(':')[0]

        # Query root registered domain (eTLD+1) first so WHOIS does not fail on cloud subdomains (e.g. *.vercel.app)
        target = extract_etld_plus_one(domain) or domain
        w = _safe_whois(target, timeout_sec=1.0)

        if w:
            creation_date = w.creation_date
            if type(creation_date) is list:
                creation_date = creation_date[0]
                
            if creation_date:
                if isinstance(creation_date, str):
                    from dateutil import parser
                    try:
                        creation_date = parser.parse(creation_date)
                    except:
                        pass
                if hasattr(creation_date, 'tzinfo') and creation_date.tzinfo is not None:
                    creation_date = creation_date.replace(tzinfo=None)
                
                age_days = (datetime.now() - creation_date).days
                return {"age_days": age_days, "error": None}
        return {"age_days": None, "error": "Creation date not found"}
    except Exception as e:
        return {"age_days": None, "error": str(e)}

@cached(cache=scrape_cache, lock=_cache_lock)
def scrape_for_phishing(url: str) -> dict:
    # A heuristic web scraper with structural DOM inspection
    try:
        domain = urllib.parse.urlparse(url if url.startswith('http') else 'http://' + url).netloc.split(':')[0]
        domain_ip = resolve_domain_ip(domain)
        if not domain_ip:
            return {"score": 0, "has_password_field": False, "has_hidden_iframe": False, "error": "Domain does not resolve"}
        if is_private_or_internal_ip(domain_ip):
            return {"score": 0, "has_password_field": False, "has_hidden_iframe": False, "error": "Blocked internal/private IP (SSRF guard)"}

        if not url.startswith('http'):
            url = 'http://' + url
            
        headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        with requests.get(url, headers=headers, timeout=1.0, stream=True, allow_redirects=False) as response:
            chunk = next(response.iter_content(65536), b'')
            content = chunk.decode('utf-8', errors='ignore')
        soup = BeautifulSoup(content, 'html.parser')
        
        # Heuristics:
        # 1. Asking for password
        has_password_field = len(soup.find_all('input', type='password')) > 0

        # 2. Hidden iframes (often used in credential harvesting clickjacking)
        TRUSTED_IFRAME_HOSTS = (
            "googletagmanager.com", "google-analytics.com", "doubleclick.net",
            "challenges.cloudflare.com", "recaptcha.net", "gstatic.com",
            "youtube.com", "youtube-nocookie.com", "player.vimeo.com",
            "www.google.com", "accounts.google.com",
            "login.microsoftonline.com", "login.live.com",
            "facebook.com", "twitter.com", "platform.twitter.com", "x.com",
        )
        hidden_iframe_count = 0
        for fr in soup.find_all('iframe'):
            style = (fr.get('style') or '').replace(' ', '').lower()
            is_hidden = 'display:none' in style or 'visibility:hidden' in style
            if not is_hidden:
                continue
            src = (fr.get('src') or '').strip()
            src_host = urllib.parse.urlparse(src).netloc.split(':')[0].lower()
            same_origin = src_host == domain
            trusted_embed = any(
                src_host == h or src_host.endswith('.' + h)
                for h in TRUSTED_IFRAME_HOSTS
            )
            if not same_origin and not trusted_embed:
                hidden_iframe_count += 1
        has_hidden_iframe = hidden_iframe_count > 0
        
        score = 0
        if has_password_field: score += 1
        if has_hidden_iframe: score += 1
        
        return {
            "score": score,
            "has_password_field": has_password_field,
            "has_hidden_iframe": has_hidden_iframe,
            "error": None
        }
    except Exception as e:
        return {"score": 0, "has_password_field": False, "has_hidden_iframe": False, "error": str(e)}

@cached(cache=vt_cache, lock=_cache_lock)
def check_virustotal(url: str) -> dict:
    VT_API_KEY = os.getenv("VT_API_KEY")
    if not VT_API_KEY:
        return {"malicious": 0, "error": "No API Key"}
    try:
        url_id = base64.urlsafe_b64encode(url.encode()).decode().strip("=")
        headers = {
            "accept": "application/json",
            "x-apikey": VT_API_KEY
        }
        response = requests.get(f"https://www.virustotal.com/api/v3/urls/{url_id}", headers=headers, timeout=1.0)
        
        if response.status_code == 200:
            data = response.json()
            stats = data['data']['attributes']['last_analysis_stats']
            return {"malicious": stats.get('malicious', 0), "status": "Safe", "error": None}
        elif response.status_code == 404:
            return {"malicious": 0, "status": "Unrated", "error": None}
        else:
            return {"malicious": 0, "error": f"API Error {response.status_code}"}
    except Exception as e:
        return {"malicious": 0, "error": str(e)}

@cached(cache=gsb_cache, lock=_cache_lock)
def check_google_safe_browsing(url: str) -> dict:
    GSB_API_KEY = os.getenv("GSB_API_KEY")
    if not GSB_API_KEY:
        return {"malicious": False, "error": "No API Key"}
    try:
        api_url = f"https://safebrowsing.googleapis.com/v4/threatMatches:find?key={GSB_API_KEY}"
        payload = {
            "client": {
                "clientId": "phishshield-x",
                "clientVersion": "1.0.0"
            },
            "threatInfo": {
                "threatTypes": ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
                "platformTypes": ["ANY_PLATFORM"],
                "threatEntryTypes": ["URL"],
                "threatEntries": [
                    {"url": url}
                ]
            }
        }
        response = requests.post(api_url, json=payload, timeout=1.0)
        if response.status_code == 200:
            data = response.json()
            if "matches" in data and len(data["matches"]) > 0:
                return {"malicious": True, "error": None}
            return {"malicious": False, "error": None}
        return {"malicious": False, "error": f"API Error {response.status_code}"}
    except Exception as e:
        return {"malicious": False, "error": str(e)}

@cached(cache=ssl_cache, lock=_cache_lock)
def check_ssl_certificate(url: str) -> dict:
    try:
        domain = urllib.parse.urlparse(url if url.startswith('http') else 'http://' + url).netloc.split(':')[0]
        if not domain or not resolve_domain_ip(domain):
            return {"is_free_ca": False, "age_days": None, "ssl_issuer": None, "certificate_details": None, "error": "Domain does not resolve"}
            
        context = ssl.create_default_context()
        with socket.create_connection((domain, 443), timeout=1.0) as sock:
            with context.wrap_socket(sock, server_hostname=domain) as ssock:
                cert = ssock.getpeercert()
                issuer = dict(x[0] for x in cert.get('issuer', []))
                issuer_org = issuer.get('organizationName', '--')
                
                is_free_ca = any(ca in issuer_org for ca in ["Let's Encrypt", "ZeroSSL", "cPanel"])
                
                not_before = datetime.strptime(cert['notBefore'], '%b %d %H:%M:%S %Y %Z')
                age_days = (datetime.now() - not_before).days
                
                san_list = [v for k, v in cert.get('subjectAltName', [])]
                cert_details = f"Issued to '{', '.join(san_list[:3])}' by {issuer_org}" if san_list else f"Issued by {issuer_org}"
                tls_ver = ssock.version() or "TLS"
                cipher_tuple = ssock.cipher()
                cipher_name = cipher_tuple[0] if cipher_tuple else None
                
                return {
                    "is_free_ca": is_free_ca,
                    "age_days": age_days,
                    "ssl_issuer": issuer_org if issuer_org != "--" else None,
                    "certificate_details": cert_details,
                    "tls_version": tls_ver.replace("TLSv", "TLS "),
                    "cipher": cipher_name,
                    "error": None
                }
    except Exception as e:
        return {"is_free_ca": False, "age_days": None, "ssl_issuer": None, "certificate_details": None, "error": str(e)}


def probe_url_handshake(target_url: str, domain_ip: str = None) -> dict:
    """
    SSRF-safe active network handshake probe:
    1. Resolves IP (if not provided) and blocks private/loopback/link-local IPs.
    2. Verifies L4 TCP 3-way handshake on target port (443/80).
    3. Verifies L5/L6 TLS handshake when HTTPS/443 is used.
    4. Runs a lightweight HTTP HEAD (no redirects, 1.5s timeout) to inspect live status.
    """
    import ipaddress

    parsed = urllib.parse.urlparse(target_url if target_url.startswith("http") else f"https://{target_url}")
    domain = parsed.netloc.lower().split(":")[0]
    scheme = (parsed.scheme or "https").lower()

    if not domain:
        return {
            "live": False,
            "tcp_connected": False,
            "tls_handshake": None,
            "http_status": None,
            "redirect_location": None,
            "ssrf_blocked": False,
            "error_reason": "INVALID_HOST",
            "status_label": "FAILED (INVALID_HOST)",
        }

    ip = domain_ip or resolve_domain_ip(domain)
    if not ip:
        return {
            "live": False,
            "tcp_connected": False,
            "tls_handshake": None,
            "http_status": None,
            "redirect_location": None,
            "ssrf_blocked": False,
            "error_reason": "DNS_NXDOMAIN",
            "status_label": "FAILED (DNS_NXDOMAIN)",
        }

    if is_private_or_internal_ip(ip):
        return {
            "live": False,
            "tcp_connected": False,
            "tls_handshake": None,
            "http_status": None,
            "redirect_location": None,
            "ssrf_blocked": True,
            "error_reason": "SSRF_PRIVATE_IP",
            "status_label": "BLOCKED (SSRF_PRIVATE_IP)",
        }

    primary_port = parsed.port or (443 if scheme == "https" else 80)
    ports_to_try = [primary_port] + ([80] if primary_port != 80 else [443])

    tcp_connected = False
    connected_port = None
    for port in ports_to_try:
        try:
            with socket.create_connection((ip, port), timeout=1.5):
                tcp_connected = True
                connected_port = port
                break
        except Exception:
            continue

    if not tcp_connected:
        return {
            "live": False,
            "tcp_connected": False,
            "tls_handshake": None,
            "http_status": None,
            "redirect_location": None,
            "ssrf_blocked": False,
            "error_reason": "TCP_UNREACHABLE",
            "status_label": "FAILED (TCP_UNREACHABLE)",
        }

    tls_handshake = None
    tls_error = None
    if connected_port == 443 or scheme == "https":
        try:
            try:
                import certifi
                ctx = ssl.create_default_context(cafile=certifi.where())
            except Exception:
                ctx = ssl.create_default_context()
            with socket.create_connection((ip, 443), timeout=1.5) as raw_sock:
                with ctx.wrap_socket(raw_sock, server_hostname=domain):
                    tls_handshake = True
        except Exception as e:
            tls_handshake = False
            tls_error = str(e)

    http_status = None
    redirect_location = None
    try:
        head_resp = requests.head(
            target_url,
            allow_redirects=False,
            timeout=1.5,
            headers={"User-Agent": "PhishShieldX-Probe/1.0"},
        )
        http_status = head_resp.status_code
        redirect_location = head_resp.headers.get("Location")
    except Exception:
        pass

    parts = ["TCP OK"]
    if tls_handshake is True:
        parts.append("TLS OK")
    elif tls_handshake is False:
        parts.append("TLS FAIL")
    if http_status is not None:
        parts.append(f"HTTP {http_status}")

    return {
        "live": True,
        "tcp_connected": True,
        "tls_handshake": tls_handshake,
        "tls_error": tls_error,
        "http_status": http_status,
        "redirect_location": redirect_location,
        "ssrf_blocked": False,
        "error_reason": None,
        "status_label": f"LIVE ({', '.join(parts)})",
    }


@cached(cache=geo_cache, lock=_cache_lock)
def get_ip_geolocation(ip: str) -> dict:
    if not ip:
        return {}
    try:
        geo_resp = requests.get(f"http://ip-api.com/json/{ip}", timeout=1.0)
        if geo_resp.status_code == 200:
            return geo_resp.json()
    except Exception:
        pass
    return {}

@cached(cache=url_scan_cache, lock=_cache_lock)
def detect_url_phishing(url: str) -> dict:
    from visual_brand_engine import check_infrastructure_risk, AUTHORIZED_BRAND_DOMAINS
    from features import detect_target_brand, HIGH_RISK_TLDS, SUSPICIOUS_KEYWORDS
    import re

    # Scheme Normalization & Evasion / Typosquat Detection (e.g. htttps://, htttp://, hxxp://)
    raw_url = url.strip()
    scheme_anomaly = None
    scheme_match = re.match(r'^([a-zA-Z0-9_\-]+)://(.*)$', raw_url)
    if scheme_match:
        raw_scheme = scheme_match.group(1).lower()
        raw_body = scheme_match.group(2)
        if raw_scheme in ('http', 'https'):
            normalized_url = raw_url
        else:
            scheme_anomaly = f"Protocol Syntax Anomaly: Malformed scheme '{raw_scheme}://' (typosquat or evasion technique)"
            norm_proto = 'http' if raw_scheme in ('htp', 'htpp', 'hxxp') else 'https'
            normalized_url = f"{norm_proto}://{raw_body}"
    else:
        normalized_url = f"https://{raw_url}"

    parsed_url = urllib.parse.urlparse(normalized_url)
    domain_netloc = parsed_url.netloc.lower().split(':')[0]
    domain_etld1 = extract_etld_plus_one(domain_netloc)
    
    # 0. Check Whitelist & Authorized Brand Root Domains First
    if domain_netloc in top_domains or domain_netloc.replace("www.", "") in top_domains or domain_etld1 in top_domains:
        if scheme_anomaly:
            return {
                "prediction": "Suspicious",
                "confidence": 0.65,
                "details": f"{scheme_anomaly} | Evaluated host: '{domain_netloc}'",
                "friction_level": "soft",
                "advisory_message": "Malformed URI protocol detected. While the root host is recognized, the link syntax is irregular."
            }
        return {
            "prediction": "Safe",
            "confidence": 1.0,
            "details": f"The domain '{domain_netloc}' (root domain: '{domain_etld1}') is verified in the Top 100,000 Global Whitelist. (100% SAFE)",
            "friction_level": "none",
            "advisory_message": None
        }

    # 0.2 Check if domain is an official subdomain/host of an authorized brand
    # NOTE: AUTHORIZED_BRAND_DOMAINS provides curated blueprint matching for high-value targets (Microsoft, Apple, Google, etc.).
    # It is an enumerated reference list and not an exhaustive global resolver for every arbitrary third-party affiliate.
    detected_brand = detect_target_brand(domain_netloc)
    is_authorized_brand = False
    if detected_brand:
        brand_key = detected_brand.lower()
        auth_list = AUTHORIZED_BRAND_DOMAINS.get(brand_key, [f"{brand_key}.com"])
        is_authorized_brand = any(
            domain_netloc == auth or domain_netloc.endswith("." + auth) or domain_etld1 == auth
            for auth in auth_list
        )
        if is_authorized_brand:
            return {
                "prediction": "Safe",
                "confidence": 0.99,
                "details": f"The domain '{domain_netloc}' is an authorized first-party host/subdomain for '{detected_brand}'. (100% SAFE)",
                "friction_level": "none",
                "advisory_message": None
            }

    # 0.5. Check Typosquatting against High-Value Targeted Brands
    # Uses curated TARGET_BRANDS list rather than iterating over subdomains in top_domains to avoid false positives
    ext_base = tldextract.extract(domain_netloc)
    stem_base = ext_base.domain.lower() if ext_base.domain else ""
    
    if len(stem_base) >= 4:
        from features import TARGET_BRANDS
        for target_brand in TARGET_BRANDS:
            if stem_base == target_brand:
                continue
            if abs(len(stem_base) - len(target_brand)) <= 2 and len(target_brand) >= 4:
                sim = difflib.SequenceMatcher(None, stem_base, target_brand).ratio()
                if sim >= 0.85:
                    auth_list = AUTHORIZED_BRAND_DOMAINS.get(target_brand, [f"{target_brand}.com"])
                    if not any(domain_netloc == a or domain_netloc.endswith("." + a) or domain_etld1 == a for a in auth_list):
                        return {
                            "prediction": "Phishing",
                            "confidence": 0.95,
                            "details": f"Typosquatting detected! Domain '{domain_netloc}' impersonates high-value brand '{target_brand}' (HIGH RISK)",
                            "friction_level": "block",
                            "advisory_message": f"Tier 1 Automated Block: Typosquatting impersonation attack targeting '{target_brand}'."
                        }

    # 0.7. Explicit domain existence check — if the domain cannot be resolved
    # via DNS, it does not exist on the public internet. Do not default such
    # randomly generated / zero-day domains to Safe.
    domain_ip = resolve_domain_ip(domain_netloc)
    if not domain_ip:
        return {
            "prediction": "Suspicious",
            "confidence": 0.50,
            "details": f"URL does not exist: the domain '{domain_netloc}' could not be resolved via DNS. No website is hosted at this address — it is likely a randomly generated or disposable domain. Treat as untrusted.",
            "friction_level": "quarantine",
            "advisory_message": "URL does not exist: Domain cannot be resolved via DNS. No website is hosted at this address.",
            "handshake_probe": {
                "live": False,
                "tcp_connected": False,
                "tls_handshake": None,
                "http_status": None,
                "status_label": "FAILED (DNS_NXDOMAIN)",
            },
        }

    # 0.8. Active TCP/TLS Handshake Probe (verifies the endpoint actually completes a handshake)
    handshake = probe_url_handshake(normalized_url, domain_ip=domain_ip)
    if handshake.get("ssrf_blocked"):
        return {
            "prediction": "Suspicious",
            "confidence": 0.90,
            "details": f"SSRF Guard Blocked: '{domain_netloc}' resolved to private/internal IP '{domain_ip}'.",
            "friction_level": "block",
            "advisory_message": "Blocked internal/private network target.",
            "handshake_probe": handshake,
        }
    if not handshake.get("tcp_connected"):
        return {
            "prediction": "Suspicious",
            "confidence": 0.55,
            "details": f"Handshake Failed: Host '{domain_netloc}' ({domain_ip}) did not complete a TCP handshake on ports 443/80 ({handshake.get('error_reason')}). Endpoint is unreachable or inactive.",
            "friction_level": "quarantine",
            "advisory_message": "Handshake failed: target server did not respond on ports 443/80.",
            "handshake_probe": handshake,
        }

    # 1. Parallel OSINT Launch: Submit remote threat intelligence, scraping, WHOIS,
    # SSL queries, and GeoIP concurrently to the shared bounded ThreadPoolExecutor!
    f_infra = _osint_executor.submit(check_infrastructure_risk, normalized_url)
    f_age = _osint_executor.submit(check_domain_age, normalized_url)
    f_scrape = _osint_executor.submit(scrape_for_phishing, normalized_url)
    f_vt = _osint_executor.submit(check_virustotal, normalized_url)
    f_gsb = _osint_executor.submit(check_google_safe_browsing, normalized_url)
    f_ssl = _osint_executor.submit(check_ssl_certificate, normalized_url)
    f_geo = _osint_executor.submit(get_ip_geolocation, domain_ip)

    # 1.1 In parallel, execute local ML Ensemble Prediction on main CPU thread (takes ~30ms)
    ensure_models_loaded()
    deep_prob = None
    rf_prob = None

    ensure_deep_phish_loaded()
    if deep_phish_model and tokenizer:
        try:
            from tflite_helpers import pad_sequences_np
            sequences = tokenizer.texts_to_sequences([normalized_url])
            input_len = deep_phish_model.input_shape[1] if (hasattr(deep_phish_model, 'input_shape') and deep_phish_model.input_shape[1]) else 180
            X_seq = pad_sequences_np(sequences, maxlen=input_len)
            fast_fn = get_compiled_deep_predict()
            if fast_fn is not None:
                import tensorflow as tf
                deep_prob = float(fast_fn(tf.constant(X_seq, dtype=tf.int32)).numpy()[0][0])
            else:
                deep_prob = float(deep_phish_model(X_seq, training=False).numpy()[0][0])
        except Exception as e:
            print(f"Deep learning inference error: {e}")

    if url_model:
        try:
            rf_prob = float(url_model.predict_proba([normalized_url])[0][1])
        except Exception as e:
            print(f"Tabular model inference error: {e}")

    # Weighted Ensemble
    if deep_prob is not None and rf_prob is not None:
        combined_prob = (0.60 * deep_prob) + (0.40 * rf_prob)
    elif deep_prob is not None:
        combined_prob = deep_prob
    elif rf_prob is not None:
        combined_prob = rf_prob
    else:
        combined_prob = 0.5

    ml_is_phish = combined_prob > 0.5
    ml_confidence = combined_prob if ml_is_phish else (1.0 - combined_prob)
    risk_score = combined_prob  # Base probability of phishing (0.0 to 1.0)

    # --- Shadow Serving Evaluation: URL-EDL (Telemetry & Field Study) ---
    shadow_telemetry = None
    if url_edl_shadow_model is not None and tokenizer is not None:
        try:
            import time
            import hashlib
            t0 = time.perf_counter()
            
            # 1. Lexical sequence
            seq = tokenizer.texts_to_sequences([url])
            from tensorflow.keras.preprocessing.sequence import pad_sequences
            X_seq_edl = pad_sequences(seq, maxlen=180)
            
            # 2. 34-D tabular features
            from features import URLFeatureExtractor
            raw_tab = URLFeatureExtractor().transform([url])
            if url_edl_shadow_scaler is not None:
                X_tab_edl = url_edl_shadow_scaler.transform(raw_tab)
            else:
                X_tab_edl = raw_tab
                
            # 3. Model forward pass
            alpha_pred = url_edl_shadow_model([X_seq_edl, X_tab_edl], training=False).numpy()[0]
            S = float(np.sum(alpha_pred))
            u = float(2.0 / S) if S > 0 else 1.0
            p_edl = float(alpha_pred[1] / S) if S > 0 else 0.5
            lat_ms = (time.perf_counter() - t0) * 1000.0
            
            url_hash = hashlib.sha256(url.encode('utf-8')).hexdigest()[:12]
            shadow_telemetry = {
                "url_hash": url_hash,
                "rf_prob": round(rf_prob, 4) if rf_prob is not None else None,
                "deep_prob": round(deep_prob, 4) if deep_prob is not None else None,
                "combined_prob": round(combined_prob, 4),
                "edl_prob": round(p_edl, 4),
                "edl_uncertainty": round(u, 4),
                "edl_strength": round(S, 4),
                "u": round(u, 4),
                "S": round(S, 4),
                "latency_ms": round(lat_ms, 2)
            }
            
            # Non-blocking file logging for field ECE audit
            log_dir = os.path.join(BASE_DIR, "logs")
            os.makedirs(log_dir, exist_ok=True)
            log_file = os.path.join(log_dir, "shadow_url_edl.log")
            with open(log_file, "a", encoding="utf-8") as f_log:
                rf_str = f"{rf_prob:.4f}" if rf_prob is not None else "None"
                deep_str = f"{deep_prob:.4f}" if deep_prob is not None else "None"
                f_log.write(f"{datetime.utcnow().isoformat()},{url_hash},{rf_str},{deep_str},{p_edl:.4f},{u:.4f},{S:.4f},{lat_ms:.2f}\n")
        except Exception as e:
            # Shadow evaluation must never block live serving
            pass

    # Await parallel OSINT & threat intelligence results with a 2.5s parallel budget
    futures_map = {
        f_infra: "infra",
        f_age: "age",
        f_scrape: "scrape",
        f_vt: "vt",
        f_gsb: "gsb",
        f_ssl: "ssl",
        f_geo: "geo"
    }
    done, not_done = concurrent.futures.wait(futures_map.keys(), timeout=2.5)

    def _safe_get(fut, default_val):
        if fut in done:
            try:
                return fut.result()
            except Exception:
                return default_val
        return default_val

    infra_info = _safe_get(f_infra, {"risk_score": 0.0, "is_tunnel_ddns": False, "is_known_hosting": False})
    age_info = _safe_get(f_age, {"age_days": None, "error": "Query budget expired"})
    scrape_info = _safe_get(f_scrape, {"score": 0, "has_password_field": False, "has_hidden_iframe": False, "error": "Query budget expired"})
    vt_info = _safe_get(f_vt, {"malicious": 0, "error": "Query budget expired"})
    gsb_info = _safe_get(f_gsb, {"malicious": False, "error": "Query budget expired"})
    ssl_info = _safe_get(f_ssl, {"is_free_ca": False, "age_days": None, "ssl_issuer": None, "certificate_details": None, "error": "Query budget expired"})
    geo_info = _safe_get(f_geo, {})

    details = []

    # 2.1 State 3: Confirmed Malicious Blacklist Override (Absolute Block)
    if gsb_info.get("malicious"):
        return {
            "prediction": "Phishing",
            "confidence": 0.99,
            "details": "Google Safe Browsing flagged this URL as Malicious! (100% BLOCKED)",
            "friction_level": "block",
            "advisory_message": "Tier 1 Automated Block: Flagged as confirmed malware/phishing by Google Safe Browsing.",
            "ssl_info": ssl_info,
            "geo_info": geo_info
        }

    if vt_info.get("malicious", 0) >= 3:
        return {
            "prediction": "Phishing",
            "confidence": 0.99,
            "details": f"VirusTotal flagged as Malicious by {vt_info['malicious']} security vendors. (100% BLOCKED)",
            "friction_level": "block",
            "advisory_message": f"Tier 1 Automated Block: Flagged as malicious by {vt_info['malicious']} VirusTotal security vendors.",
            "ssl_info": ssl_info,
            "geo_info": geo_info
        }

    if ml_is_phish:
        details.append(f"ML Model flagged URL ({ml_confidence*100:.1f}%)")
    else:
        details.append(f"ML Model marked Safe ({(1-ml_confidence)*100:.1f}%)")

    # 2.2 Brand Impersonation Threat Tiering
    is_unauthorized_brand_lure = False
    is_brand_adjacent_ambiguity = False

    tld = domain_netloc.split(".")[-1] if "." in domain_netloc else ""
    url_lower = url.lower()
    has_scam_keyword = any(kw in url_lower for kw in SUSPICIOUS_KEYWORDS)
    has_high_risk_tld = tld in HIGH_RISK_TLDS
    has_harvesting_forms = scrape_info.get("score", 0) > 0

    if detected_brand and not is_authorized_brand:
        # Tier 1 Auto-Block: Requires affirmative deceptive weaponization (scam keywords, abusive TLD, or harvesting forms)
        if has_scam_keyword or has_high_risk_tld or has_harvesting_forms:
            is_unauthorized_brand_lure = True
            risk_score = max(risk_score, 0.96)
            reasons = []
            if has_scam_keyword: reasons.append("credential/security keywords")
            if has_high_risk_tld: reasons.append(f"high-abuse .{tld} TLD")
            if has_harvesting_forms: reasons.append("credential harvesting forms")
            details.append(f"Brand Impersonation Threat (Tier 1): Claims '{detected_brand}' identity with {' + '.join(reasons)} on rogue domain ({domain_netloc}) - HIGH RISK")
        else:
            # Tier 2 Quarantine: Brand-adjacent / fan / affiliate / fair-use domain without active deceptive lures
            is_brand_adjacent_ambiguity = True
            risk_score = round(max(0.45, min(0.68, 0.45 + 0.22 * combined_prob)), 4)
            details.append(f"Brand-Adjacent Domain (Tier 2): References '{detected_brand}' on non-official host without active lure indicators ({domain_netloc}) - Quarantined for Review")

    # 2.3 High-Risk Abuse TLD Penalty
    if tld in HIGH_RISK_TLDS:
        risk_score = min(0.99, risk_score + 0.25)
        details.append(f"Suspicious Infrastructure: Hosted on high-abuse top-level domain (.{tld})")

    # 2.4 Ephemeral Tunnels & DDNS
    if infra_info.get("is_tunnel_ddns"):
        risk_score = min(0.99, risk_score + infra_info["risk_boost"])
        details.append(f"Infrastructure Risk: Hosted on ephemeral tunnel/DDNS ({infra_info.get('matched_service')}) - HIGH RISK")

    # 2.5 Continuous Domain Age & Trust-Decay Curve (Logarithmic Saturation Model)
    # Replaces binary age thresholds with a smooth, continuous trust discount:
    # T(d) = max_discount * (ln(1 + d) / ln(1 + D_mature))
    is_confirmed_reputable = False
    age_trust_discount = 0.0
    domain_age_days = age_info.get("age_days")

    if domain_age_days is not None:
        days = max(0, domain_age_days)
        # Saturated logarithmic trust curve (maturity baseline = 365 days, max discount = 0.45)
        maturity_ratio = min(1.0, math.log(1.0 + days) / math.log(366.0))
        age_trust_discount = 0.45 * maturity_ratio

        if days < 30:
            if is_unauthorized_brand_lure:
                freshness_penalty = 0.35 * (1.0 - days / 30.0)
                risk_score = min(0.99, risk_score + freshness_penalty)
                details.append(f"Domain is newly registered ({days}d, +{freshness_penalty:.2f} freshness penalty) - HIGH RISK")
            elif is_brand_adjacent_ambiguity:
                freshness_penalty = 0.10 * (1.0 - days / 30.0)
                risk_score = min(0.65, risk_score + freshness_penalty)
                details.append(f"Domain is newly registered ({days}d) - Quarantined for Review")
            else:
                details.append(f"Domain is newly registered ({days}d, continuous trust discount: -{age_trust_discount:.2f}) - Clean Advisory")
        else:
            if days >= 180 and not is_unauthorized_brand_lure:
                is_confirmed_reputable = True
            risk_score = max(0.01, risk_score - age_trust_discount)
            details.append(f"Domain age ({days}d, continuous trust discount: -{age_trust_discount:.2f})")
    else:
        # State 2: Unverifiable / Zero-Day WHOIS (Neutral, NEVER Exculpatory)
        details.append("Domain age unverifiable (Zero-Day / Privacy Protected - Neutral)")

    # 2.6 SSL Certificate Issuance Timing & Joint Infrastructure Signal
    cert_age_days = ssl_info.get("age_days")
    if ssl_info.get("error") is None:
        if ssl_info.get("is_free_ca"):
            # Joint temporal check: cert provisioned within 3 days on brand-adjacent or abusive TLD
            if (cert_age_days is not None and cert_age_days <= 3) and (is_unauthorized_brand_lure or is_brand_adjacent_ambiguity or has_high_risk_tld):
                risk_score = min(0.99, risk_score + 0.15)
                details.append("Ephemeral SSL Issuance: Automated free CA certificate provisioned immediately upon registration (<3d)")
            elif is_unauthorized_brand_lure or is_brand_adjacent_ambiguity:
                risk_score = min(0.99, risk_score + 0.10)
                details.append("Uses a short-lived/free SSL certificate on unestablished domain")

    if scrape_info.get("has_hidden_iframe"):
        risk_score = min(0.99, risk_score + 0.35)
        details.append("Scraper detected hidden iframe (Suspicious credential trapping)")
    elif is_unauthorized_brand_lure and scrape_info.get("has_password_field"):
        risk_score = min(0.99, risk_score + 0.30)
        details.append("Scraper found credential harvesting password input on unauthorized brand domain (HIGH RISK)")
    elif scrape_info.get("has_password_field") and (has_high_risk_tld or infra_info.get("is_tunnel_ddns")):
        risk_score = min(0.99, risk_score + 0.25)
        details.append("Scraper found credential inputs on suspicious/high-abuse infrastructure")

    # 2.7 Multi-Source Consensus Adjudication
    # State 1: Confirmed Clean Override — ONLY if domain is verified reputable (>180d) AND clean across all feeds AND not impersonating
    if is_confirmed_reputable and vt_info.get("malicious", -1) == 0 and not gsb_info.get("malicious") and not is_unauthorized_brand_lure:
        if not scrape_info.get("has_hidden_iframe"):
            risk_score = max(0.01, risk_score - 0.50)
            details.append("Reputation Consensus Override: Well-established domain (>180d) and clean multi-source history overruled ML suspicion (Safe)")
        elif domain_age_days is not None and domain_age_days >= 365:
            # Structural-anomaly downgrade: a genuine DOM anomaly (hidden iframe
            # with external payload) cannot ESCALATE a long-established domain
            # with clean blacklist consensus past Tier-2 quarantine. Hard block
            # is reserved for blacklist matches, brand weaponization or
            # typosquatting — never for heuristics disagreeing with reputation.
            risk_score = min(risk_score, 0.52)
            details.append("Reputation Consensus Override (Downgraded): well-established domain with clean multi-source reputation; anomalous DOM structure gated to Tier-2 Quarantine")
    elif not is_confirmed_reputable and vt_info.get("malicious", -1) == 0 and not gsb_info.get("malicious"):
        # State 2: Unrated / Zero-Day Domain
        if is_unauthorized_brand_lure:
            risk_score = max(risk_score, 0.99)
            details.append("Zero-Day / Unrated Domain: Clean blacklist feeds are uncorroborated on unestablished domain; upholding brand phishing detection (Phishing/Blocked)")
        elif is_brand_adjacent_ambiguity:
            details.append("Brand-Adjacent Domain: Unrated domain referencing brand name without scam indicators; routed to Tier 2 Quarantine")
        elif not detected_brand and tld not in HIGH_RISK_TLDS and not infra_info.get("is_tunnel_ddns"):
            # Predatory financial/phishing lure keywords
            PREDATORY_LURE_KEYWORDS = {
                "free", "bonus", "reward", "wallet", "recover", "unlock",
                "urgent", "suspended", "prize", "lottery", "crypto", "airdrop", "claim"
            }
            has_predatory_keyword = any(kw in url_lower for kw in PREDATORY_LURE_KEYWORDS)

            REPUTABLE_PAAS_PROVIDERS = {
                "vercel.app", "netlify.app", "github.io", "pages.dev", "web.app",
                "firebaseapp.com", "onrender.com", "render.com", "herokuapp.com", "gitlab.io"
            }
            is_reputable_paas = domain_etld1 in REPUTABLE_PAAS_PROVIDERS

            if not has_predatory_keyword:
                if not scrape_info.get("has_hidden_iframe"):
                    if is_reputable_paas:
                        # Authentic student / developer / SaaS project application on verified cloud host (e.g. Vercel, Netlify)
                        risk_score = round(max(0.02, min(0.14, 0.03 + 0.10 * combined_prob)), 4)
                        details.append(f"Brand-Neutral Application: Verified cloud developer platform ({domain_etld1}); clean threat intelligence with zero brand impersonation (Safe {(1 - risk_score)*100:.1f}%)")
                    elif scrape_info.get("score", 0) == 0:
                        # Parked / empty domain guard: resolves via DNS but has no
                        # reachable web server on port 80/443, no SSL certificate,
                        # no scrapeable content, and unverifiable age — likely a
                        # randomly generated or parked domain.
                        resolved_ip = resolve_domain_ip(domain_netloc)
                        ip_reachable = False
                        if resolved_ip:
                            ip_reachable = check_ports_reachable(resolved_ip, ports=(443, 80), timeout=1.0)

                        ssl_has_error = ssl_info.get("error") is not None
                        scrape_has_error = scrape_info.get("error") is not None
                        domain_unverifiable = domain_age_days is None
                        if not ip_reachable and not is_reputable_paas:
                            risk_score = round(max(0.42, min(0.70, 0.42 + 0.26 * combined_prob)), 4)
                            details.append("Parked / Empty Domain: Domain resolves via DNS but no web server is reachable on port 80/443; likely a randomly generated or parked domain with no website. Treated as Suspicious.")
                        elif ssl_has_error and (scrape_has_error or domain_unverifiable) and not is_reputable_paas:
                            risk_score = round(max(0.42, min(0.70, 0.42 + 0.26 * combined_prob)), 4)
                            details.append("Parked / Empty Domain: Domain resolves via DNS but has no SSL certificate, no scrapeable content, and unverifiable age; likely a randomly generated or parked domain. Treated as Suspicious.")
                        else:
                            ssl_bonus = 0.03 if not ssl_has_error else 0.0
                            risk_score = round(max(0.02, min(0.22, 0.04 + 0.16 * combined_prob - ssl_bonus)), 4)
                            details.append(f"Brand-Neutral Domain: Clean multi-source threat feeds, zero brand lures, and clean DOM; ML suspicion resolved to Safe ({(1 - risk_score)*100:.1f}%)")
                    else:
                        # Brand-neutral domain with a standard login form
                        risk_score = round(max(0.05, min(0.28, 0.08 + 0.18 * combined_prob)), 4)
                        details.append(f"Brand-Neutral Application: Standard authentication portal with zero brand lures and clean threat feeds (Safe {(1 - risk_score)*100:.1f}%)")
                else:
                    # Deceptive DOM structural anomaly (hidden iframe)
                    risk_score = round(max(0.48, min(0.72, 0.48 + 0.24 * combined_prob)), 4)
                    details.append("Brand-Neutral Domain: Deceptive DOM structural elements (hidden iframe); routed to Tier 2 Quarantine")
            else:
                # Unrated domain with predatory financial lure keywords
                risk_score = round(max(0.52, min(0.73, 0.52 + 0.21 * combined_prob)), 4)
                details.append("Brand-Neutral Domain: Unrated domain with predatory lure keywords; routed to Tier 2 Quarantine")

    # 2.8 Graduated Friction Response Tiers
    if risk_score > 0.74:
        final_prediction = "Phishing"
        reported_confidence = risk_score
        friction_level = "block"
        advisory_message = "Tier 1 Automated Block: Weaponized phishing infrastructure or deceptive lures detected."
    elif risk_score > 0.40:
        final_prediction = "Suspicious"
        reported_confidence = risk_score
        friction_level = "quarantine"
        advisory_message = "Tier 2 Human-in-the-Loop Quarantine: Domain exhibits ambiguous signals (brand-adjacent reference or anomalous structure). Routed to review queue."
    else:
        final_prediction = "Safe"
        reported_confidence = 1.0 - risk_score
        if domain_age_days is not None and domain_age_days < 30:
            friction_level = "advisory"
            advisory_message = f"Newly Registered Domain Advisory: Domain was registered recently ({domain_age_days} days ago). No malicious indicators were detected, but exercise standard caution."
        elif domain_age_days is None and not (domain_netloc in top_domains or domain_etld1 in top_domains):
            friction_level = "advisory"
            advisory_message = "Unverified Domain Advisory: Domain age is unrated / zero-day. No threat indicators detected; proceed with normal caution."
        else:
            friction_level = "none"
            advisory_message = None

    if vt_info.get("malicious", 0) > 0:
        details.append(f"VirusTotal found {vt_info['malicious']} vendor flags (Warning)")
    elif vt_info.get("error"):
        details.append(f"VirusTotal: {vt_info['error']}")
    else:
        details.append(f"VirusTotal: {vt_info.get('status', 'Safe/Unrated')}")

    if gsb_info.get("error"):
        details.append(f"Google Safe Browsing: {gsb_info['error']}")
    else:
        details.append("Google Safe Browsing: Safe")

    if scheme_anomaly:
        details.insert(0, scheme_anomaly)
    details.append(f"Handshake: {handshake.get('status_label')}")

    response = {
        "prediction": final_prediction,
        "confidence": reported_confidence,
        "details": " | ".join(details),
        "friction_level": friction_level,
        "advisory_message": advisory_message,
        "ssl_info": ssl_info,
        "geo_info": geo_info,
        "handshake_probe": handshake,
    }
    if shadow_telemetry is not None:
        response["shadow_telemetry"] = shadow_telemetry
    return response

def _extract_email_domain(addr: str) -> str:
    import re
    m = re.search(r'@([a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})', addr or '')
    return m.group(1).lower() if m else ''


def _parse_raw_email_headers(content: str) -> dict:
    """Extracts common SMTP headers when raw email/headers are pasted."""
    import re
    headers = {}
    for line in (content or "").splitlines()[:60]:
        if not line.strip():
            break
        m = re.match(r'^([A-Za-z\-]+):\s*(.+)$', line)
        if m:
            headers[m.group(1).lower()] = m.group(2).strip()
    auth_res = headers.get("authentication-results", "").lower()
    spf = "FAIL" if "spf=fail" in auth_res or "spf=softfail" in auth_res else ("PASS" if "spf=pass" in auth_res else "NONE")
    dkim = "FAIL" if "dkim=fail" in auth_res else ("PASS" if "dkim=pass" in auth_res else "NONE")
    dmarc = "FAIL" if "dmarc=fail" in auth_res else ("PASS" if "dmarc=pass" in auth_res else "NONE")
    return {
        "from": headers.get("from", ""),
        "to": headers.get("to", ""),
        "subject": headers.get("subject", ""),
        "reply_to": headers.get("reply-to", ""),
        "return_path": headers.get("return-path", ""),
        "spf": spf,
        "dkim": dkim,
        "dmarc": dmarc,
    }


def detect_email_phishing(content: str, subject: str = "", sender: str = "") -> dict:
    import re
    from features import detect_target_brand
    from visual_brand_engine import AUTHORIZED_BRAND_DOMAINS

    ensure_models_loaded()
    parsed_hdr = _parse_raw_email_headers(content)
    eff_sender = sender or parsed_hdr["from"]
    eff_subject = subject or parsed_hdr["subject"]
    combined_text = f"{eff_subject}\n{content}".strip() if eff_subject else content

    reasons = []
    legacy_prob = None
    if email_model:
        try:
            legacy_prob = float(email_model.predict_proba([combined_text])[0][1])
            risk_score = legacy_prob
            reasons.append(f"NLP Classifier base score: {legacy_prob * 100:.1f}%")
        except Exception as e:
            return {"prediction": "Error", "confidence": 0, "details": str(e)}
    else:
        suspicious_keywords = ["urgent", "account suspended", "click here", "password", "invoice", "verify", "unauthorized"]
        lower_content = combined_text.lower()
        hits = sum(1 for kw in suspicious_keywords if kw in lower_content)
        risk_score = min(0.85, 0.15 + 0.14 * hits) if hits > 0 else 0.15
        legacy_prob = risk_score
        if hits > 0:
            reasons.append(f"Urgency / credential harvesting keyword patterns matched ({hits}/{len(suspicious_keywords)})")

    # 1. Header Alignment & Display-Name Brand Spoofing Checks
    from_dom = _extract_email_domain(eff_sender)
    reply_dom = _extract_email_domain(parsed_hdr["reply_to"])
    ret_dom = _extract_email_domain(parsed_hdr["return_path"])

    domain_alignment = "NOT APPLICABLE"
    if from_dom and (reply_dom or ret_dom):
        mismatch = (reply_dom and reply_dom != from_dom) or (ret_dom and ret_dom != from_dom)
        domain_alignment = "MISMATCH" if mismatch else "ALIGNED"
        if mismatch:
            risk_score = min(0.99, risk_score + 0.22)
            reasons.append(f"Header Spoofing: Sender domain '{from_dom}' mismatches Reply-To/Return-Path ('{reply_dom or ret_dom}')")

    if "FAIL" in (parsed_hdr["spf"], parsed_hdr["dkim"], parsed_hdr["dmarc"]):
        risk_score = min(0.99, risk_score + 0.22)
        reasons.append(f"Auth Failure: SPF={parsed_hdr['spf']}, DKIM={parsed_hdr['dkim']}, DMARC={parsed_hdr['dmarc']}")

    if eff_sender and from_dom:
        display_part = eff_sender.split("<")[0].strip()
        spoof_brand = detect_target_brand(display_part)
        if spoof_brand:
            auth_list = AUTHORIZED_BRAND_DOMAINS.get(spoof_brand.lower(), [f"{spoof_brand.lower()}.com"])
            if not any(from_dom == a or from_dom.endswith("." + a) for a in auth_list):
                risk_score = min(0.99, risk_score + 0.35)
                reasons.append(f"Display-Name Spoofing: Claims '{spoof_brand}' from unauthorized domain '{from_dom}'")

    # 2. Embedded URLs & HTML Anchor Mismatch Inspection
    text_urls = list(dict.fromkeys(re.findall(r'https?://[^\s<>"\'\)]+', content)))[:8]
    anchor_matches = re.findall(r'<a[^>]+href=["\'](https?://[^"\']+)["\'][^>]*>(.*?)</a>', content, flags=re.IGNORECASE | re.DOTALL)
    for href_url, anchor_txt in anchor_matches[:6]:
        visible_urls = re.findall(r'https?://[^\s<>"\']+', anchor_txt)
        if visible_urls:
            href_host = urllib.parse.urlparse(href_url).netloc.lower().split(":")[0]
            vis_host = urllib.parse.urlparse(visible_urls[0]).netloc.lower().split(":")[0]
            if href_host and vis_host and href_host != vis_host:
                risk_score = min(0.99, risk_score + 0.32)
                reasons.append(f"Deceptive Anchor Link: Displays '{vis_host}' but routes to '{href_host}'")
                break

    for emb_url in text_urls[:2]:
        try:
            u_res = detect_url_phishing(emb_url)
            u_pred = u_res.get("prediction", "Safe")
            u_conf = float(u_res.get("confidence", 0.5))
            if u_pred == "Phishing":
                risk_score = max(risk_score, min(0.99, u_conf))
                reasons.append(f"Malicious Embedded URL ({emb_url}): {u_res.get('details', '')[:120]}")
            elif u_pred == "Suspicious":
                risk_score = max(risk_score, min(0.68, max(risk_score + 0.15, u_conf)))
                reasons.append(f"Suspicious Embedded URL ({emb_url}): {u_res.get('details', '')[:120]}")
        except Exception:
            pass

    # 3. Coercion Tactics & 3-Tier Graduated Verdict
    text_tactics = detect_coercion_tactics(content, subject=eff_subject or "")
    if text_tactics:
        risk_score = min(0.99, risk_score + 0.08 * min(3, len(text_tactics)))
        reasons.append(f"Social Engineering Tactics: {', '.join(text_tactics)}")

    if risk_score > 0.72:
        prediction = "Phishing"
        confidence = round(risk_score, 4)
        friction_level = "block"
        advisory_message = "High-risk phishing indicators detected in email headers, coercion patterns, or embedded links."
    elif risk_score > 0.40:
        prediction = "Suspicious"
        confidence = round(risk_score, 4)
        friction_level = "quarantine"
        advisory_message = "Email exhibits ambiguous spoofing, urgency, or unverified link signals. Routed to review queue."
    else:
        prediction = "Safe"
        confidence = round(1.0 - risk_score, 4)
        friction_level = "none"
        advisory_message = None

    # 4. Email-EDL Shadow Evaluation (Non-blocking, Behind Flag)
    shadow_telemetry = None
    ENABLE_EMAIL_EDL_SHADOW = os.getenv("ENABLE_EMAIL_EDL_SHADOW", "false").lower() in ("true", "1", "yes")
    if ENABLE_EMAIL_EDL_SHADOW and email_edl_shadow_model is not None:
        try:
            t0 = time.perf_counter()
            from email_edl import extract_email_tabular_features, tokenize_email_body
            raw_tab = extract_email_tabular_features([eff_subject], [content], [eff_sender])
            if email_edl_shadow_scaler is not None:
                X_tab_edl = email_edl_shadow_scaler.transform(raw_tab)
            else:
                X_tab_edl = raw_tab
            X_seq_edl = tokenize_email_body([content], max_len=256)
            
            alpha_pred = email_edl_shadow_model([X_seq_edl, X_tab_edl], training=False).numpy()[0]
            S = float(np.sum(alpha_pred))
            u = float(2.0 / S) if S > 0 else 1.0
            p_edl = float(alpha_pred[1] / S) if S > 0 else 0.5
            lat_ms = (time.perf_counter() - t0) * 1000.0
            
            email_hash = hashlib.sha256(content.encode('utf-8', errors='ignore')).hexdigest()[:12]
            shadow_telemetry = {
                "email_hash": email_hash,
                "legacy_prob": round(legacy_prob, 4) if legacy_prob is not None else None,
                "edl_prob": round(p_edl, 4),
                "edl_uncertainty": round(u, 4),
                "edl_strength": round(S, 4),
                "u": round(u, 4),
                "S": round(S, 4),
                "latency_ms": round(lat_ms, 2)
            }
            
            log_dir = os.path.join(BASE_DIR, "logs")
            os.makedirs(log_dir, exist_ok=True)
            log_file = os.path.join(log_dir, "shadow_email_edl.log")
            with open(log_file, "a", encoding="utf-8") as f_log:
                leg_str = f"{legacy_prob:.4f}" if legacy_prob is not None else "None"
                f_log.write(f"{datetime.utcnow().isoformat()},{email_hash},{leg_str},{p_edl:.4f},{u:.4f},{S:.4f},{lat_ms:.2f}\n")
        except Exception:
            pass

    response = {
        "prediction": prediction,
        "confidence": confidence,
        "details": " | ".join(reasons) if reasons else "No malicious email indicators detected.",
        "friction_level": friction_level,
        "advisory_message": advisory_message,
        "email_sender": eff_sender or "Raw Text Input",
        "email_recipient": parsed_hdr["to"] or "Header unavailable (raw text)",
        "email_subject": eff_subject or (content.strip().split('\n')[0][:60] if content else "Raw Message Body"),
        "email_date": "Current Session",
        "email_return_path": parsed_hdr["return_path"] or parsed_hdr["reply_to"] or "Header unavailable (raw text)",
        "spf_status": parsed_hdr["spf"],
        "dkim_status": parsed_hdr["dkim"],
        "dmarc_status": parsed_hdr["dmarc"],
        "domain_alignment": domain_alignment,
        "extracted_urls": text_urls,
        "attachments": [],
        "coercion_tactics": text_tactics
    }
    if shadow_telemetry is not None:
        response["shadow_telemetry"] = shadow_telemetry
    return response

def detect_coercion_tactics(text: str, subject: str = "") -> list:
    combined = f"{subject} {text}".lower()
    tactics = []
    if any(w in combined for w in ['urgent', 'immediately', 'within 24 hours', 'immediate action', 'hours left', 'action required', 'expir', 'deadline', 'suspend']):
        tactics.append("Urgent Action Pressure")
    if any(w in combined for w in ['payroll', 'invoice', 'salary', 'transaction', 'banking', 'payment declined', 'tax discrepancy', 'wire transfer', 'crypto', 'wallet', 'refund']):
        tactics.append("Financial / Payment Coercion")
    if any(w in combined for w in ['it support', 'helpdesk', 'administrator', 'security alert', 'microsoft team', 'google security', 'apple support', 'cloud portal']):
        tactics.append("Authority & IT Impersonation")
    if any(w in combined for w in ['re-authenticate', 'verify your identity', 'password reset', 'confirm credentials', 'login below', 'click to keep access', 'update account', 're-verify']):
        tactics.append("Credential Harvesting Lure")
    if any(w in combined for w in ['internship', 'job offer', 'hiring', 'interview invitation', 'remote job', 'earn $']):
        tactics.append("Fake Job / Recruitment Trap")
    if any(w in combined for w in ['unauthorized login', 'breach detected', 'law enforcement', 'legal action', 'subpoena', 'penalties']):
        tactics.append("Fear & Disciplinary Intimidation")
    return tactics

def detect_pdf_phishing(file_bytes: bytes, filename: str = "document.pdf") -> dict:
    import io
    import re
    try:
        import pypdf
        has_pypdf = True
    except ImportError:
        pypdf = None
        has_pypdf = False
    
    details = []
    anomaly_score = 0.0
    extracted_urls = []
    body_text = ""
    attachments = []
    
    # 1. Raw PDF Stream Analysis (JavaScript, Launch, Embedded Files)
    raw_str = file_bytes.decode('latin-1', errors='ignore')
    
    has_js = bool(re.search(r'/(?:JavaScript|JS)\b', raw_str, re.IGNORECASE))
    has_launch = bool(re.search(r'/(?:Launch|OpenAction)\b', raw_str, re.IGNORECASE))
    has_embedded = bool(re.search(r'/(?:EmbeddedFiles|RichMedia)\b', raw_str, re.IGNORECASE))
    
    if has_js:
        anomaly_score += 0.55
        details.append("PDF Exploit Vector: Contains active embedded JavaScript (/JS /JavaScript action)")
    if has_launch:
        anomaly_score += 0.50
        details.append("PDF Exploit Vector: Contains automatic execution launch triggers (/OpenAction /Launch)")
    if has_embedded:
        anomaly_score += 0.35
        details.append("PDF Structural Anomaly: Contains embedded binary payload objects (/EmbeddedFiles)")
        attachments.append({"filename": "embedded_payload.bin", "content_type": "application/octet-stream", "is_risky": True})
        
    # 2. PyPDF Extraction (Text, Annotations, Metadata)
    pdf_author = "Unknown Author"
    pdf_title = filename
    pdf_date = "N/A"
    
    if has_pypdf:
        try:
            reader = pypdf.PdfReader(io.BytesIO(file_bytes))
            if reader.metadata:
                meta = reader.metadata
                pdf_author = str(meta.author or meta.creator or "Unknown Creator")
                pdf_title = str(meta.title or filename)
                if meta.creation_date:
                    pdf_date = str(meta.creation_date)
                    
            for p_idx, page in enumerate(reader.pages):
                try:
                    page_text = page.extract_text() or ""
                    body_text += f"\n--- Page {p_idx+1} ---\n" + page_text
                except Exception:
                    pass
                    
                if "/Annots" in page:
                    try:
                        annots = page["/Annots"]
                        for annot_ref in annots:
                            annot = annot_ref.get_object() if hasattr(annot_ref, 'get_object') else annot_ref
                            if annot and isinstance(annot, dict) and "/A" in annot:
                                action = annot["/A"]
                                if hasattr(action, 'get_object'): action = action.get_object()
                                if action and isinstance(action, dict) and action.get("/S") == "/URI":
                                    uri = str(action.get("/URI", "")).strip()
                                    if uri.startswith(('http://', 'https://')):
                                        extracted_urls.append(uri)
                    except Exception:
                        pass
        except Exception as e:
            details.append(f"PDF Parsing Notice: {str(e)[:100]}")
    else:
        # Graceful stream fallback when pypdf is not installed
        text_matches = re.findall(r'\(([^\)\\]{3,})\)', raw_str)
        if text_matches:
            body_text = " ".join(text_matches[:300])
        author_match = re.search(r'/Author\s*\(([^)]+)\)', raw_str)
        if author_match:
            pdf_author = author_match.group(1).strip()
        title_match = re.search(r'/Title\s*\(([^)]+)\)', raw_str)
        if title_match:
            pdf_title = title_match.group(1).strip()
        
    regex_urls = re.findall(r'https?://[^\s<>"\'\)]+', body_text + " " + raw_str)
    all_urls = list(dict.fromkeys(extracted_urls + regex_urls))[:12]
    
    suspicious_pdf_keywords = [
        "invoice", "wire transfer", "payment receipt", "cryptocurrency", "bitcoin", "metamask", 
        "account suspended", "verify your identity", "order confirmation", "geek squad", "norton", 
        "mcafee", "renew your subscription", "unauthorized charge", "call support"
    ]
    detected_kw = [kw for kw in suspicious_pdf_keywords if kw in (body_text.lower() + " " + raw_str.lower())]
    if detected_kw:
        anomaly_score += min(0.4, len(detected_kw) * 0.1)
        details.append(f"Scam Lures in PDF: Identified financial/urgency keywords ({', '.join(detected_kw[:4])})")
        
    if all_urls and not has_js and not has_launch and not detected_kw:
        details.append(f"PDF Analysis: {len(all_urls)} hyperlinks extracted and indexed for scanning.")
        
    coercion_tactics = detect_coercion_tactics(body_text, subject=pdf_title)
    if coercion_tactics:
        anomaly_score += min(0.3, len(coercion_tactics) * 0.1)
        
    ml_result = detect_email_phishing(body_text[:2000] if body_text.strip() else pdf_title, subject=pdf_title, sender=pdf_author)
    if ml_result["prediction"] == "Safe":
        base_ml_confidence = 1.0 - ml_result["confidence"]
    else:
        base_ml_confidence = ml_result["confidence"]
        
    final_confidence = min(0.99, base_ml_confidence + anomaly_score)
    if final_confidence > 0.74 or has_js or has_launch:
        final_prediction = "Phishing"
    elif final_confidence > 0.40:
        final_prediction = "Suspicious"
    else:
        final_prediction = "Safe"
        
    details.append(f"PDF Document Scanned ({len(file_bytes)/1024:.1f} KB)")
    
    response = {
        "prediction": final_prediction,
        "confidence": final_confidence if final_prediction != "Safe" else 1.0 - final_confidence,
        "details": " | ".join(details),
        "email_sender": f"PDF Author: {pdf_author}",
        "email_recipient": "Document Target / Viewer",
        "email_subject": pdf_title or filename,
        "email_date": pdf_date or "Embedded in PDF metadata",
        "email_return_path": "N/A (Portable Document File)",
        "spf_status": "N/A",
        "dkim_status": "N/A",
        "dmarc_status": "N/A",
        "domain_alignment": "PDF Direct File Ingestion",
        "extracted_urls": all_urls,
        "attachments": attachments,
        "coercion_tactics": coercion_tactics
    }
    if "shadow_telemetry" in ml_result:
        response["shadow_telemetry"] = ml_result["shadow_telemetry"]
    return response

def detect_eml_phishing(file_bytes: bytes, filename: str = "") -> dict:
    import email
    from email import policy
    import re
    
    # Check if uploaded file is a PDF
    if file_bytes.startswith(b'%PDF') or (filename and filename.lower().endswith('.pdf')):
        return detect_pdf_phishing(file_bytes, filename=filename or "document.pdf")
    
    try:
        msg = email.message_from_bytes(file_bytes, policy=policy.default)
        
        details = []
        anomaly_score = 0.0
        
        sender = str(msg.get('From', '')).strip()
        recipient = str(msg.get('To', '')).strip()
        subj = str(msg.get('Subject', '')).strip()
        date_str = str(msg.get('Date', '')).strip()
        return_path = str(msg.get('Return-Path', '')).strip()
        
        # 1. Header Authentication Analysis
        auth_results = (str(msg.get('Authentication-Results', '')) + ' ' + str(msg.get('ARC-Authentication-Results', ''))).lower()
        received_spf = str(msg.get('Received-SPF', '')).lower()
        
        if 'spf=pass' in auth_results or 'pass' in received_spf:
            spf_status = "PASS"
        elif 'spf=fail' in auth_results or 'fail' in received_spf:
            spf_status = "FAIL"
            anomaly_score += 0.4
            details.append("Header Anomaly: SPF Authentication Failed (Sender IP not authorized)")
        elif 'spf=softfail' in auth_results or 'softfail' in received_spf:
            spf_status = "SOFTFAIL"
            anomaly_score += 0.3
            details.append("Header Anomaly: SPF Softfail (Sender IP not explicitly designated)")
        else:
            spf_status = "NONE"
            
        if 'dkim=pass' in auth_results:
            dkim_status = "PASS"
        elif 'dkim=fail' in auth_results:
            dkim_status = "FAIL"
            anomaly_score += 0.4
            details.append("Header Anomaly: DKIM Signature Failed (Email altered or signature invalid)")
        elif msg.get('DKIM-Signature'):
            dkim_status = "PRESENT"
        else:
            dkim_status = "NONE"
            
        if 'dmarc=pass' in auth_results:
            dmarc_status = "PASS"
        elif 'dmarc=fail' in auth_results:
            dmarc_status = "FAIL"
            anomaly_score += 0.5
            details.append("Header Anomaly: DMARC Policy Failed (High probability of spoofing)")
        else:
            dmarc_status = "NONE"
            
        # 2. Envelope Mismatch Analysis
        def extract_domain(addr):
            if '@' in addr:
                return addr.split('@')[-1].strip('<> \t\r\n')
            return ''
            
        from_domain = extract_domain(sender)
        return_domain = extract_domain(return_path)
        
        if from_domain and return_domain:
            if from_domain.lower() == return_domain.lower():
                domain_alignment = f"ALIGNED ({from_domain})"
            else:
                domain_alignment = f"MISMATCH: {from_domain} != {return_domain}"
                anomaly_score += 0.5
                details.append(f"Header Anomaly: 'From' domain ({from_domain}) does not match 'Return-Path' ({return_domain}). Classic spoofing tactic.")
        elif from_domain:
            domain_alignment = f"UNALIGNED ({from_domain})"
        else:
            domain_alignment = "NOT EVALUATED"
            
        # 3. Robust Multipart / Body & Payload Extraction
        body_parts = []
        extracted_urls = []
        attachments = []
        
        def decode_payload_bytes(payload_raw, charset=None) -> str:
            if not payload_raw:
                return ""
            if isinstance(payload_raw, str):
                return payload_raw
            encodings = [charset] if charset else []
            encodings.extend(['utf-8', 'latin-1', 'windows-1252', 'ascii'])
            for enc in encodings:
                if not enc:
                    continue
                try:
                    return payload_raw.decode(enc, errors='strict')
                except (UnicodeDecodeError, LookupError):
                    continue
            return payload_raw.decode('utf-8', errors='replace')

        if msg.is_multipart():
            for part in msg.walk():
                ctype = part.get_content_type().lower()
                c_disp = str(part.get('Content-Disposition', '')).lower()
                fname = part.get_filename() or ''
                
                # Check for attachments
                if fname or 'attachment' in c_disp:
                    fname_clean = fname or "unnamed_attachment"
                    is_risky = any(fname_clean.lower().endswith(ext) for ext in ['.exe', '.scr', '.vbs', '.js', '.bat', '.iso', '.htm', '.html', '.zip', '.rar', '.docm', '.xlsm'])
                    attachments.append({
                        "filename": fname_clean,
                        "content_type": ctype,
                        "is_risky": is_risky
                    })
                    if is_risky:
                        details.append(f"Attachment Anomaly: Suspicious executable/script attachment detected ({fname_clean})")
                        anomaly_score += 0.45
                
                if 'attachment' in c_disp and not ctype.startswith('text/'):
                    continue
                    
                if ctype == 'text/plain':
                    raw_bytes = part.get_payload(decode=True)
                    text = decode_payload_bytes(raw_bytes, part.get_content_charset())
                    if text.strip():
                        body_parts.append(text.strip())
                elif ctype == 'text/html':
                    raw_bytes = part.get_payload(decode=True)
                    html_text = decode_payload_bytes(raw_bytes, part.get_content_charset())
                    if html_text.strip():
                        try:
                            soup = BeautifulSoup(html_text, 'html.parser')
                            for a_tag in soup.find_all('a', href=True):
                                href = a_tag['href'].strip()
                                if href.startswith(('http://', 'https://')):
                                    extracted_urls.append(href)
                            clean_text = soup.get_text(separator=' ', strip=True)
                            body_parts.append(clean_text)
                        except Exception:
                            body_parts.append(html_text.strip())
        else:
            ctype = msg.get_content_type().lower()
            raw_bytes = msg.get_payload(decode=True)
            text = decode_payload_bytes(raw_bytes, msg.get_content_charset())
            if ctype == 'text/html':
                try:
                    soup = BeautifulSoup(text, 'html.parser')
                    for a_tag in soup.find_all('a', href=True):
                        href = a_tag['href'].strip()
                        if href.startswith(('http://', 'https://')):
                            extracted_urls.append(href)
                    text = soup.get_text(separator=' ', strip=True)
                except Exception:
                    pass
            if text.strip():
                body_parts.append(text.strip())

        body_content = "\n\n".join(body_parts).strip()
        if not body_content:
            body_content = subj

        # Also extract raw URLs from body text
        regex_urls = re.findall(r'https?://[^\s<>"\'\)]+', body_content)
        all_urls = list(dict.fromkeys(extracted_urls + regex_urls))[:12]
            
        # 3.5 Fake Job/Internship Detection
        job_keywords = ["internship", "job offer", "hiring", "salary", "work from home", "remote job", "interview", "recruitment"]
        is_job_email = any(kw in body_content.lower() for kw in job_keywords)
        
        if is_job_email and from_domain:
            free_email_providers = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "aol.com"]
            if from_domain.lower() in free_email_providers:
                anomaly_score += 0.3
                details.append("Job Scam Heuristic: Job offer sent from a free personal email provider (High Risk)")
            else:
                age_info = check_domain_age(from_domain)
                if age_info["age_days"] is not None and age_info["age_days"] < 180:
                    anomaly_score += 0.4
                    details.append(f"Job Scam Heuristic: Job offer from a newly registered corporate domain ({age_info['age_days']} days old)")

        # 3.6 Coercion Tactics
        coercion_tactics = detect_coercion_tactics(body_content, subject=subj)
        if len(coercion_tactics) >= 2:
            anomaly_score += 0.25
            details.append(f"Psychological Coercion: Multiple pressure tactics detected ({', '.join(coercion_tactics[:2])})")
                    
        # 4. Base ML Analysis & Evidential Shadow Evaluation
        ml_result = detect_email_phishing(body_content, subject=subj, sender=sender)
        
        if ml_result["prediction"] == "Safe":
            base_ml_confidence = 1.0 - ml_result["confidence"]
        else:
            base_ml_confidence = ml_result["confidence"]
            
        final_confidence = min(0.99, base_ml_confidence + anomaly_score)
        
        if final_confidence > 0.74:
            final_prediction = "Phishing"
        elif final_confidence > 0.40:
            final_prediction = "Suspicious"
        else:
            final_prediction = "Safe"
            
        details.append(ml_result['details'])
        
        response = {
            "prediction": final_prediction,
            "confidence": final_confidence if final_prediction != "Safe" else 1.0 - final_confidence,
            "details": " | ".join(details),
            "email_sender": sender or "Unknown Sender",
            "email_recipient": recipient or "Unknown Recipient",
            "email_subject": subj or "No Subject",
            "email_date": date_str or "Date Unknown",
            "email_return_path": return_path or "None",
            "spf_status": spf_status,
            "dkim_status": dkim_status,
            "dmarc_status": dmarc_status,
            "domain_alignment": domain_alignment,
            "extracted_urls": all_urls,
            "attachments": attachments,
            "coercion_tactics": coercion_tactics
        }
        if "shadow_telemetry" in ml_result:
            response["shadow_telemetry"] = ml_result["shadow_telemetry"]
        return response
        
    except Exception as e:
        return {"prediction": "Error", "confidence": 0, "details": f"Failed to parse EML file: {str(e)}"}

def detect_qr_phishing(decoded_payload: str, img=None) -> dict:
    """
    Multimodal Defense-in-Depth QR Phishing (Quishing) Engine.
    Combines Computer Vision structural analysis, protocol risk profiling,
    recursive multi-hop URL unrolling, and M3 (Multimodal Early Fusion + Softmax) calibrated neural evaluation.
    """
    from quishing_engine import (
        analyze_qr_visual_structure,
        analyze_payload_protocol,
        analyze_canonical_payload,
        recursively_unroll_url,
        evaluate_m3_early_fusion
    )

    details = []
    quishing_anomaly_score = 0.0

    # 0. Ensure neural weights & models are loaded
    ensure_models_loaded()

    # 1. Deterministic Canonicalization & Evasion Normalization
    canonical_res = analyze_canonical_payload(decoded_payload)
    quishing_anomaly_score += canonical_res["canonical_risk"]
    if canonical_res["anomalies"]:
        details.extend(canonical_res["anomalies"])
    effective_payload = canonical_res.get("unwrapped_url", decoded_payload)

    # 2. M3 Multimodal Early Fusion (Vision + Lexical -> Softmax, Calibrated ECE 0.0236)
    ensure_m3_loaded()
    m3_res = evaluate_m3_early_fusion(img, effective_payload, model=m3_early_fusion_model, tokenizer=tokenizer)
    m3_prob = None
    if m3_res.get("available"):
        m3_prob = m3_res["prob_phishing"]
        details.append(f"M3 Multimodal Neural Analysis: {m3_prob*100:.1f}% Phishing Probability (Calibrated ECE 0.0236)")

    # 3. Payload & Protocol Analysis
    proto_info = analyze_payload_protocol(effective_payload)
    quishing_anomaly_score += proto_info["protocol_risk"]
    if proto_info["anomalies"]:
        details.extend(proto_info["anomalies"])

    # 3. Visual Structural Integrity Analysis (OpenCV)
    if img is not None:
        visual_info = analyze_qr_visual_structure(img)
        quishing_anomaly_score += visual_info["visual_risk_score"]
        if visual_info["anomalies"]:
            details.extend(visual_info["anomalies"])

    # 4. Recursive URL Unrolling & Destination Analysis
    if proto_info["target_url"]:
        initial_parsed = urllib.parse.urlparse(proto_info["target_url"])
        initial_domain = initial_parsed.netloc.lower().split(":")[0]

        final_url, redirect_chain, redirect_risk = recursively_unroll_url(proto_info["target_url"])
        final_domain = urllib.parse.urlparse(final_url).netloc.lower().split(":")[0]

        quishing_anomaly_score += redirect_risk
        if redirect_risk > 0 or (len(redirect_chain) > 1 and initial_domain != final_domain):
            details.append(f"Cloaking Detected: QR shortener redirected through {len(redirect_chain)-1} hops from {initial_domain} to destination: {final_domain}")

        # 5. Layered URL Security Inference (Multi-Source OSINT Consensus)
        url_eval = detect_url_phishing(final_url)
        details.append(url_eval["details"])

        # 6. Multimodal Decision Fusion with Layered Consensus Override
        if url_eval["prediction"] == "Phishing":
            # Destination URL is independently confirmed malicious (GSB, VT >= 3, or Typosquat)
            final_prediction = "Phishing"
            final_confidence = max(url_eval["confidence"], m3_prob if m3_prob is not None else 0.85)
        elif url_eval["prediction"] == "Safe":
            # Destination is confirmed SAFE by multi-source consensus (Whitelist / Domain Age > 365d / Clean VT & GSB)
            if quishing_anomaly_score > 0.40:
                # Discrepancy between clean destination and high-risk exploit protocol/shortener cloaking
                final_prediction = "Suspicious"
                final_confidence = round(max(0.45, min(0.72, 0.40 + 0.30 * quishing_anomaly_score + 0.15 * (m3_prob if m3_prob is not None else 0.5))), 4)
                details.append("Quarantine (Tier 2): Clean destination domain but anomalous QR transport protocol/cloaking detected")
            else:
                final_prediction = "Safe"
                # Inherit the calibrated consensus confidence from the OSINT verification layer
                final_confidence = url_eval["confidence"]
        else:  # "Suspicious"
            # Intermediate destination risk: blend M3 probability with URL suspicion
            if m3_prob is not None and m3_prob > 0.74:
                final_prediction = "Suspicious"
                final_confidence = min(0.70, 0.50 * m3_prob + 0.50 * url_eval["confidence"])
            else:
                final_prediction = "Suspicious"
                final_confidence = url_eval["confidence"]
    else:
        # Non-URL payload (e.g. WiFi, SMS, Payment)
        if proto_info["protocol_risk"] > 0.40:
            final_prediction = "Suspicious" if proto_info["protocol_risk"] < 0.60 else "Phishing"
            final_confidence = proto_info["protocol_risk"]
        elif m3_prob is not None:
            if m3_prob > 0.74:
                final_prediction = "Phishing"
                final_confidence = m3_prob
            elif m3_prob > 0.40:
                final_prediction = "Suspicious"
                final_confidence = m3_prob
            else:
                final_prediction = "Safe"
                final_confidence = 1.0 - m3_prob
        else:
            final_prediction = "Safe"
            final_confidence = round(max(0.55, 1.0 - proto_info["protocol_risk"] - 0.15), 4)

    return {
        "prediction": final_prediction,
        "confidence": final_confidence,
        "details": " | ".join(details),
        "neural_metrics": m3_res if m3_res.get("available") else None
    }

def get_osint_data(url: str, ssl_info: dict = None, geo_info: dict = None) -> dict:
    import re
    raw_url = url.strip()
    scheme_match = re.match(r'^([a-zA-Z0-9_\-]+)://(.*)$', raw_url)
    if scheme_match:
        raw_scheme = scheme_match.group(1).lower()
        raw_body = scheme_match.group(2)
        if raw_scheme in ('http', 'https'):
            clean_url = raw_url
            protocol_str = "HTTPS (Encrypted)" if raw_scheme == 'https' else "HTTP (Unencrypted / Cleartext)"
        else:
            norm_proto = 'https' if 's' in raw_scheme else 'http'
            clean_url = f"{norm_proto}://{raw_body}"
            protocol_str = f"Malformed Scheme: {raw_scheme}://"
    else:
        clean_url = f"https://{raw_url}"
        protocol_str = "HTTPS (Default Scheme)"

    parsed = urllib.parse.urlparse(clean_url)
    domain = parsed.netloc.split(':')[0]
    
    parts = domain.split('.')
    tld = parts[-1] if len(parts) > 1 else ""
    
    screenshot_path = f"/api/detect/screenshot?url={urllib.parse.quote(clean_url, safe='')}"

    # Target brand detection via homoglyph / Levenshtein distance against high-risk target brands,
    # falling back to the registered eTLD+1 domain label when no high-risk brand match is found.
    detected_brand = None
    entropy_val = None
    try:
        from features import detect_target_brand, calculate_entropy
        detected_brand = detect_target_brand(domain)
        if not detected_brand and domain:
            ext = tldextract.extract(domain)
            if ext.domain and not re.match(r'^\d+\.\d+\.\d+\.\d+$', domain):
                detected_brand = ext.domain.replace('-', ' ').replace('_', ' ').title()
        entropy_val = round(float(calculate_entropy(domain)), 2)
    except Exception as e:
        print(f"Brand/entropy detection error: {e}")

    subdomain_depth = max(0, domain.count('.') - 1) if domain else 0

    osint = {
        "ip_address": None,
        "location": None,
        "asn": None,
        "hosting_provider": None,
        "tld": tld,
        "screenshot_url": screenshot_path,
        "brand": detected_brand if detected_brand else "None (Generic Domain)",
        "ssl_issuer": None,
        "certificate_details": None,
        "certificate_age_days": None,
        "protocol": "Offline / Host Unresolved" if not domain else protocol_str,
        "dns_status": "Unresolved / Offline Host",
        "entropy": entropy_val,
        "subdomain_depth": subdomain_depth
    }
    
    # Resolve domain IP (cached via dns_cache)
    ip = resolve_domain_ip(domain)
    if ip:
        osint["ip_address"] = ip
        osint["dns_status"] = "Active IPv4 (DNS Verified)"
        
        # 1. Reuse SSL details from parallel check if available, or fetch from cached check_ssl_certificate
        if ssl_info is None or ssl_info.get("error") == "Query budget expired":
            ssl_info = check_ssl_certificate(clean_url)
            
        if ssl_info and not ssl_info.get("error"):
            osint["ssl_issuer"] = ssl_info.get("ssl_issuer")
            osint["certificate_details"] = ssl_info.get("certificate_details")
            osint["certificate_age_days"] = ssl_info.get("age_days")
            tls_label = ssl_info.get("tls_version") or "TLS 1.3"
            cipher_name = ssl_info.get("cipher")
            osint["protocol"] = f"{tls_label} ({cipher_name})" if cipher_name else f"{tls_label} / HTTPS (Encrypted)"
        elif ssl_info and ssl_info.get("error"):
            osint["protocol"] = f"SSL Error: {ssl_info.get('error')[:30]}"

        # 2. Reuse Geolocation from parallel check if available, or fetch from cached get_ip_geolocation
        try:
            geo_data = geo_info if (geo_info and geo_info.get("status") == "success") else get_ip_geolocation(ip)
            if geo_data and geo_data.get("status") == "success":
                osint["location"] = f"{geo_data.get('city', '')}, {geo_data.get('country', '')}".strip(", ")
                org = geo_data.get('org', '').strip()
                isp = geo_data.get('isp', '').strip()
                osint["hosting_provider"] = org if org else (isp if isp else None)
                
                as_info = geo_data.get("as", "").strip()
                osint["asn"] = as_info if as_info else None
        except Exception as e:
            print(f"OSINT error: {e}")
    else:
        osint["protocol"] = "Offline / Host Unresolved"
            
    return osint

