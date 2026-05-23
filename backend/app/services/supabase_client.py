"""
Singleton Supabase client — reused across all requests.
Uses the SERVICE_ROLE key to bypass RLS for backend operations.
"""
from supabase import create_client, Client
from app.config import SUPABASE_URL, SUPABASE_SERVICE_KEY

supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
