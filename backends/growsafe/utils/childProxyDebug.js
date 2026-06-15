/** Dev-oriented logs when GrowSafe proxies to a child's on-device HTTP API. */
function logChildProxyStart(action, { idenf, childIp, url }) {
  console.log('[child-proxy] start', {
    action,
    idenf,
    childIp: childIp || '(missing)',
    url: url || '(not built — missing IP)',
  });
}

function logChildProxySuccess(action, { idenf, childIp, url, ms, extra }) {
  console.log('[child-proxy] ok', {
    action,
    idenf,
    childIp,
    url,
    ms,
    ...extra,
  });
}

function logChildProxyFailure(action, { idenf, childIp, url, ms, error }) {
  const payload = {
    action,
    idenf,
    childIp: childIp || '(missing)',
    url: url || '(not built — missing IP)',
    ms,
    errorCode: error?.code,
    errorMessage: error?.message,
    httpStatus: error?.response?.status,
  };

  if (error?.response?.data != null) {
    const raw =
      typeof error.response.data === 'string'
        ? error.response.data
        : JSON.stringify(error.response.data);
    payload.responsePreview = raw.slice(0, 200);
  }

  if (error?.request && !error?.response) {
    payload.hint =
      'No HTTP response from child device — app offline, wrong IP, firewall, or not on same LAN.';
  } else if (error?.response?.status === 404) {
    payload.hint =
      'Child device answered but route missing — verify child app local server ports/endpoints.';
  }

  console.error('[child-proxy] fail', payload);
}

module.exports = {
  logChildProxyStart,
  logChildProxySuccess,
  logChildProxyFailure,
};
