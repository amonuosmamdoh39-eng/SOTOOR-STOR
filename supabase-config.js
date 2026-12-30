
// إعدادات الاتصال بمتجر سُطور

window.SOTOOR_CONFIG = {
  SUPABASE_URL: "https://yijjjvgequnqsnhgmdms.supabase.co",

  SUPABASE_ANON_KEY: "sb_publishable_5S6SBpHaYtRQoSZUSnlYVg_6xiSQqNM"
};

// إنشاء اتصال Supabase
window.sotoorSupabase = window.supabase.createClient(
  window.SOTOOR_CONFIG.SUPABASE_URL,
  window.SOTOOR_CONFIG.SUPABASE_ANON_KEY
);

console.log("SOTOOR: Supabase connection initialized");
