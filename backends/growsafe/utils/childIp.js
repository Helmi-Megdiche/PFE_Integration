/** LAN IPs that must not be used for child-device proxying. */
const INVALID_CHILD_IPS = new Set([
  "",
  "0.0.0.0",
  "127.0.0.1",
  "localhost",
  "unknown",
  "::1",
]);

function normalizeChildIp(value) {
  if (value == null) {
    return "";
  }
  return String(value).trim();
}

function isUsableChildLanIp(value) {
  const ip = normalizeChildIp(value).toLowerCase();
  if (!ip || INVALID_CHILD_IPS.has(ip)) {
    return false;
  }
  // Basic IPv4 private/LAN check (10.x, 172.16-31.x, 192.168.x, or other dotted quads)
  const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/;
  return ipv4.test(ip);
}

function invalidChildIpMessage(idenf, ip) {
  return {
    error: "IP enfant invalide ou manquante",
    details:
      `L'enfant ${idenf} a l'IP "${ip || "(vide)"}". Ouvrez l'application enfant sur le téléphone (même Wi-Fi) pour enregistrer l'adresse LAN.`,
    childIp: ip || null,
    hint: "child_app_login_required",
  };
}

module.exports = {
  normalizeChildIp,
  isUsableChildLanIp,
  invalidChildIpMessage,
};
