import http from 'k6/http';
import { check } from 'k6';

const base = __ENV.BASE_URL;
const scenario = __ENV.SCENARIO;
const runId = __ENV.RUN_ID;
const governorateId = Number(__ENV.GOVERNORATE_ID);
if (!base || !['read', 'write'].includes(scenario)) {
  throw new Error('Set BASE_URL and SCENARIO (read or write)');
}
if (
  scenario === 'write' &&
  (!runId || !governorateId || !__ENV.LOAD_EMAIL || !__ENV.LOAD_PASSWORD)
) {
  throw new Error(
    'Set RUN_ID, GOVERNORATE_ID, LOAD_EMAIL and LOAD_PASSWORD for writes to a disposable database',
  );
}

export const options = {
  scenarios: {
    villages: {
      executor: 'shared-iterations',
      vus: 4,
      iterations: 80,
      maxDuration: '45s',
    },
  },
  summaryTrendStats: ['avg', 'p(95)'],
  thresholds: { checks: ['rate==1'], http_req_failed: ['rate==0'] },
};

export function setup() {
  if (scenario === 'read') return {};
  const response = http.post(
    `${base}/api/v1/auth/login`,
    JSON.stringify({
      email: __ENV.LOAD_EMAIL,
      password: __ENV.LOAD_PASSWORD,
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (response.status !== 200 || !response.json('accessToken'))
    throw new Error('Load account login failed');
  return { token: response.json('accessToken') };
}

export default function ({ token }) {
  const endpoint = `${base}/api/v1/villages`;
  if (scenario === 'read') {
    const response = http.get(`${endpoint}?q=a&limit=20`);
    check(response, {
      'search returned a populated page': (res) =>
        res.status === 200 && res.json('data').length > 0,
    });
    return;
  }
  const response = http.post(
    endpoint,
    JSON.stringify({
      nameAr: `اختبار حمل ${runId} ${__VU} ${__ITER}`,
      nameEn: `Synthetic ${runId} ${__VU} ${__ITER}`,
      governorateId,
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    },
  );
  check(response, {
    'authenticated village created': (res) => res.status === 201,
  });
}

export function handleSummary(data) {
  // The write summary includes the single setup login along with its workload.
  const metrics = data.metrics;
  return {
    stdout:
      JSON.stringify(
        {
          scenario,
          requests: metrics.http_reqs.values,
          latencyMs: metrics.http_req_duration.values,
          errorRate: metrics.http_req_failed.values.rate,
          checks: metrics.checks.values,
        },
        null,
        2,
      ) + '\n',
  };
}
