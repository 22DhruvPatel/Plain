import { check, group } from "k6";
import http from "k6/http";

const supabaseUrl = __ENV.STAGING_SUPABASE_URL;
const anonKey = __ENV.STAGING_SUPABASE_ANON_KEY;
const email = __ENV.STAGING_TEST_EMAIL;
const password = __ENV.STAGING_TEST_PASSWORD;
const requestId = __ENV.STAGING_TEST_REQUEST_ID;

if (!supabaseUrl || !anonKey || !email || !password || !requestId) {
  throw new Error(
    "Set STAGING_SUPABASE_URL, STAGING_SUPABASE_ANON_KEY, STAGING_TEST_EMAIL, " +
    "STAGING_TEST_PASSWORD, and STAGING_TEST_REQUEST_ID.",
  );
}

const baseUrl = supabaseUrl.replace(/\/+$/, "");

export const options = {
  vus: 20,
  duration: "15m",
  thresholds: {
    "http_req_duration{view:request_list}": ["p(95)<500"],
    "http_req_failed{view:request_list}": ["rate<0.01"],
    "http_req_duration{view:request_status}": ["p(95)<500"],
    "http_req_failed{view:request_status}": ["rate<0.01"],
  },
};

export function setup() {
  const response = http.post(
    `${baseUrl}/auth/v1/token?grant_type=password`,
    JSON.stringify({ email, password }),
    {
      headers: {
        apikey: anonKey,
        "content-type": "application/json",
      },
      tags: { view: "auth_setup" },
    },
  );
  const validSession = check(response, {
    "staging synthetic customer can sign in": (result) =>
      result.status === 200 && Boolean(result.json("access_token")),
  });
  if (!validSession) throw new Error(`Synthetic customer sign-in failed (${response.status}).`);
  return { accessToken: response.json("access_token") };
}

export default function ({ accessToken }) {
  const headers = {
    apikey: anonKey,
    authorization: `Bearer ${accessToken}`,
    accept: "application/json",
  };

  group("request list view", () => {
    const response = http.get(
      `${baseUrl}/rest/v1/service_requests?select=id,status,created_at,service_catalog(name)&order=created_at.desc&limit=10&offset=0`,
      { headers, tags: { view: "request_list" } },
    );
    check(response, {
      "request list returns 200": (result) => result.status === 200,
      "request list returns a bounded page": (result) =>
        result.status === 200 && Array.isArray(result.json()) && result.json().length <= 10,
    });
  });

  group("request status view", () => {
    const response = http.get(
      `${baseUrl}/rest/v1/service_requests?id=eq.${encodeURIComponent(requestId)}&select=id,status,need_summary,created_at,service_catalog(name),request_status_history(previous_status,new_status,actor_type,changed_at)`,
      { headers, tags: { view: "request_status" } },
    );
    check(response, {
      "request status returns 200": (result) => result.status === 200,
      "request status returns the seeded request": (result) =>
        result.status === 200 && Array.isArray(result.json()) && result.json().length === 1,
    });
  });
}
