import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = (__ENV.BASE_URL || "http://127.0.0.1:5173").replace(/\/$/, "");
const CITIZEN_VUS = Number(__ENV.CITIZEN_VUS || 18);
const STAFF_VUS = Number(__ENV.STAFF_VUS || 2);
const HOLD = __ENV.HOLD || "2m";
const RAMP = __ENV.RAMP || "30s";

const CITIZENS = [
  { email: "ciudadano@ciudadano.com", password: "ciudadano123" },
  { email: "maria.garcia@ciudadano.com", password: "ciudadano123" },
  { email: "juan.perez@ciudadano.com", password: "ciudadano123" },
  { email: "ana.martinez@ciudadano.com", password: "ciudadano123" },
  { email: "carlos.lopez@ciudadano.com", password: "ciudadano123" },
  { email: "lucia.fernandez@ciudadano.com", password: "ciudadano123" },
];

const TECHNICIAN = { email: "tecnico@tecnico.com", password: "tecnico123" };
const TECH_LEAD = { email: "jefe@jefe.com", password: "jefe123" };

export const options = {
  scenarios: {
    citizens: {
      executor: "ramping-vus",
      exec: "citizenSession",
      startVUs: 0,
      gracefulRampDown: "10s",
      stages: [
        { duration: RAMP, target: CITIZEN_VUS },
        { duration: HOLD, target: CITIZEN_VUS },
        { duration: "30s", target: 0 },
      ],
    },
    staff: {
      executor: "ramping-vus",
      exec: "staffSession",
      startVUs: 0,
      gracefulRampDown: "10s",
      stages: [
        { duration: RAMP, target: STAFF_VUS },
        { duration: HOLD, target: STAFF_VUS },
        { duration: "30s", target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{role:citizen}": ["p(95)<500"],
    "http_req_duration{role:staff}": ["p(95)<800"],
  },
};

let sessionToken = "";
let sampleIncidentId = "";
let staffIsLead = false;

function jsonHeaders(token, tags) {
  return {
    headers: {
      Accept: "application/json",
      Cookie: `mailbox_token=${token}`,
    },
    tags,
  };
}

function tokenFromResponse(res) {
  const fromJar = res.cookies.mailbox_token;
  if (fromJar && fromJar.length > 0 && fromJar[0].value) {
    return fromJar[0].value;
  }

  const header = res.headers["Set-Cookie"] || res.headers["set-cookie"];
  const parts = Array.isArray(header) ? header : header ? [header] : [];
  for (const part of parts) {
    const match = String(part).match(/mailbox_token=([^;]+)/);
    if (match) {
      return match[1];
    }
  }
  return "";
}

function login(account) {
  const res = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: account.email, password: account.password }),
    {
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      tags: { name: "login", role: "auth" },
    },
  );

  const ok = check(res, {
    "login 200": (r) => r.status === 200,
  });
  const token = tokenFromResponse(res);
  check(res, {
    "login cookie": () => Boolean(token),
  });
  if (!ok || !token) {
    return "";
  }
  return token;
}

function firstIncidentId(res) {
  try {
    const body = res.json();
    if (body && Array.isArray(body.items) && body.items.length > 0) {
      return body.items[0].id;
    }
  } catch {
    // ignore malformed payloads; the status check already failed
  }
  return "";
}

function get(path, role, name) {
  return http.get(`${BASE_URL}${path}`, jsonHeaders(sessionToken, { role, name }));
}

function think(minSeconds, maxSeconds) {
  sleep(minSeconds + Math.random() * (maxSeconds - minSeconds));
}

export function citizenSession() {
  if (!sessionToken) {
    const account = CITIZENS[(__VU - 1) % CITIZENS.length];
    sessionToken = login(account);
  }
  if (!sessionToken) {
    think(8, 15);
    return;
  }

  const list = get("/api/incidents?pageSize=100", "citizen", "list_home");
  check(list, { "citizen list 200": (r) => r.status === 200 });
  if (!sampleIncidentId) {
    sampleIncidentId = firstIncidentId(list);
  }

  const notifications = get("/api/notifications", "citizen", "notifications");
  check(notifications, { "citizen notifications 200": (r) => r.status === 200 });

  if (sampleIncidentId && Math.random() < 0.4) {
    const detail = get(
      `/api/incidents/${sampleIncidentId}`,
      "citizen",
      "incident_detail",
    );
    check(detail, {
      "citizen detail ok": (r) => r.status === 200 || r.status === 403,
    });
  }

  think(8, 15);
}

export function staffSession() {
  if (!sessionToken) {
    staffIsLead = __VU % 2 === 1;
    const account = staffIsLead ? TECH_LEAD : TECHNICIAN;
    sessionToken = login(account);
  }
  if (!sessionToken) {
    think(4, 8);
    return;
  }

  const home = get("/api/incidents?pageSize=100", "staff", "list_home");
  check(home, { "staff home list 200": (r) => r.status === 200 });
  if (!sampleIncidentId) {
    sampleIncidentId = firstIncidentId(home);
  }

  const table = get(
    "/api/incidents?page=1&pageSize=10",
    "staff",
    "list_table",
  );
  check(table, { "staff table 200": (r) => r.status === 200 });

  const categories = get("/api/categories", "staff", "categories");
  check(categories, { "staff categories 200": (r) => r.status === 200 });

  const notifications = get("/api/notifications", "staff", "notifications");
  check(notifications, { "staff notifications 200": (r) => r.status === 200 });

  if (staffIsLead) {
    const assignees = get("/api/incidents/assignees", "staff", "assignees");
    check(assignees, { "staff assignees 200": (r) => r.status === 200 });

    const clusters = get("/api/clusters", "staff", "clusters");
    check(clusters, { "staff clusters 200": (r) => r.status === 200 });
  }

  if (sampleIncidentId) {
    const detail = get(
      `/api/incidents/${sampleIncidentId}`,
      "staff",
      "incident_detail",
    );
    check(detail, { "staff detail 200": (r) => r.status === 200 });
  }

  think(4, 8);
}
