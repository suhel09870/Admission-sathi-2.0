import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

function createUnavailableClient() {
  const unavailableError = new Error(
    "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
  );

  function createUnavailableQuery() {
    let query;

    query = new Proxy({}, {
      get(_target, property) {
        if (property === "then") {
          return (resolve, reject) =>
            Promise.resolve({
              data: null,
              error: unavailableError,
            }).then(resolve, reject);
        }

        if (property === "single" || property === "maybeSingle") {
          return async () => ({
            data: null,
            error: unavailableError,
          });
        }

        return () => query;
      },
    });

    return query;
  }

  const unavailableAuth = async () => ({
    data: null,
    error: unavailableError,
  });

  return {
    from: () => createUnavailableQuery(),

    auth: {
      getSession: async () => ({
        data: { session: null },
        error: unavailableError,
      }),
      getUser: async () => ({
        data: { user: null },
        error: unavailableError,
      }),
      onAuthStateChange: () => ({
        data: {
          subscription: {
            unsubscribe() {},
          },
        },
      }),
      signInWithPassword: unavailableAuth,
      signUp: unavailableAuth,
      signOut: unavailableAuth,
      updateUser: unavailableAuth,
      resetPasswordForEmail: unavailableAuth,
    },

    storage: {
      from: () => new Proxy({}, {
        get() {
          return async () => ({
            data: null,
            error: unavailableError,
          });
        },
      }),
    },
  };
}

let supabase;
export let isSupabaseConfigured = false;

if (supabaseUrl?.trim() && supabaseAnonKey?.trim()) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    isSupabaseConfigured = true;
  } catch (error) {
    console.error("Supabase client initialization failed:", error);
    supabase = createUnavailableClient();
  }
} else {
  supabase = createUnavailableClient();
}

export { supabase };
