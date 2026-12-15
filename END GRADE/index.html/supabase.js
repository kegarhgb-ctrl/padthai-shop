
const SUPABASE_URL = "https://wyydzmlbzhwkqxcighrn.supabase.co";

const SUPABASE_KEY = "sb_publishable_gxS0tumA3OcvDbOgWT4-qQ_0FdcFeFP";

const db = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("PADTHAI STORE connected to Supabase!");
