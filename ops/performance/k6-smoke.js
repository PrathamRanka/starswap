import http from 'k6/http';
import { check } from 'k6';

const baseUrl = __ENV.BASE_URL;
if (!baseUrl) throw new Error('Set BASE_URL to a staging origin.');
const path = __ENV.TARGET_PATH || '/health/live';
const cookie = __ENV.SESSION_COOKIE;

export const options = {
  scenarios: {
    constant_load: {
      executor: 'constant-arrival-rate',
      rate: Number(__ENV.RATE || 5),
      timeUnit: '1s',
      duration: __ENV.DURATION || '60s',
      preAllocatedVUs: 5,
      maxVUs: 30
    }
  },
  thresholds: { http_req_failed: ['rate<0.02'], http_req_duration: ['p(95)<1000', 'p(99)<2000'] }
};

export default function () {
  const headers = cookie ? { Cookie: cookie } : {};
  const response = http.get(baseUrl.replace(/\/$/, '') + path, { headers, tags: { endpoint: path } });
  check(response, { 'response is not a server error': (res) => res.status < 500 });
};