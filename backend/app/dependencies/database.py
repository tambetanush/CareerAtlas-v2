import httpx
from supabase import create_client, Client
from supabase.lib.client_options import SyncClientOptions
from app.config import settings

# Initialize Supabase client
# Using the service key for backend operations (bypassing RLS)
url = settings.supabase_url.strip().rstrip("/")
# Prefer new-style sb_secret_* key; fall back to legacy service_role JWT.
key = settings.supabase_secret_key or settings.supabase_service_key

if "placeholder" in url or not key:
    print("\n⚠️  WARNING: SUPABASE_URL or SUPABASE_SERVICE_KEY is not configured. Database operations will fail.")

# HTTP/1.1, not postgrest's default HTTP/2. This one client is shared by every
# worker thread (sync endpoints, asyncio.to_thread, gather). Over HTTP/2 all of
# those requests are multiplexed onto a single connection, and when Supabase
# closes it (GOAWAY after enough streams) every request in flight on it fails
# with RemoteProtocolError -> unhandled 500 (seen on /api/parse-resume/latest).
# With HTTP/1.1 each concurrent request has its own pooled connection.
_http = httpx.Client(
    http2=False,
    timeout=httpx.Timeout(120.0, connect=10.0),
    follow_redirects=True,
    limits=httpx.Limits(max_connections=50, max_keepalive_connections=20, keepalive_expiry=30.0),
)

# We create the client here as a singleton
db_client: Client = create_client(url, key, options=SyncClientOptions(httpx_client=_http))
