import { BlockList, isIP } from "node:net";
import { lookup } from "node:dns/promises";

const blockedIpv4 = new BlockList();
blockedIpv4.addSubnet("0.0.0.0", 8, "ipv4");
blockedIpv4.addSubnet("10.0.0.0", 8, "ipv4");
blockedIpv4.addSubnet("100.64.0.0", 10, "ipv4");
blockedIpv4.addSubnet("127.0.0.0", 8, "ipv4");
blockedIpv4.addSubnet("169.254.0.0", 16, "ipv4");
blockedIpv4.addSubnet("172.16.0.0", 12, "ipv4");
blockedIpv4.addSubnet("192.0.0.0", 24, "ipv4");
blockedIpv4.addSubnet("192.0.2.0", 24, "ipv4");
blockedIpv4.addSubnet("192.88.99.0", 24, "ipv4");
blockedIpv4.addSubnet("192.168.0.0", 16, "ipv4");
blockedIpv4.addSubnet("198.18.0.0", 15, "ipv4");
blockedIpv4.addSubnet("198.51.100.0", 24, "ipv4");
blockedIpv4.addSubnet("203.0.113.0", 24, "ipv4");
blockedIpv4.addSubnet("224.0.0.0", 4, "ipv4");
blockedIpv4.addSubnet("240.0.0.0", 4, "ipv4");

const blockedIpv6 = new BlockList();
blockedIpv6.addSubnet("::", 128, "ipv6");
blockedIpv6.addSubnet("::", 96, "ipv6");
blockedIpv6.addSubnet("::ffff:0:0", 96, "ipv6");
blockedIpv6.addSubnet("64:ff9b::", 96, "ipv6");
blockedIpv6.addSubnet("100::", 64, "ipv6");
blockedIpv6.addSubnet("2001::", 32, "ipv6");
blockedIpv6.addSubnet("2001:db8::", 32, "ipv6");
blockedIpv6.addSubnet("2002::", 16, "ipv6");
blockedIpv6.addSubnet("fc00::", 7, "ipv6");
blockedIpv6.addSubnet("fe80::", 10, "ipv6");
blockedIpv6.addSubnet("ff00::", 8, "ipv6");
blockedIpv6.addSubnet("fec0::", 10, "ipv6");

const BLOCKED_HOSTS = new Set([
  "localhost",
  "metadata",
  "metadata.google.internal",
  "instance-data",
  "instance-data.ec2.internal",
]);

const BLOCKED_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".localdomain",
  ".internal",
  ".home.arpa",
  ".lan",
  ".priv",
  ".in-addr.arpa",
  ".ip6.arpa",
];

export class UnsafeDestinationError extends Error {
  constructor(message = "Unsafe destination URL") {
    super(message);
    this.name = "UnsafeDestinationError";
  }
}

function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
}

function isBlockedHostname(hostname: string): boolean {
  const host = normalizeHostname(hostname);
  if (host.length === 0) {
    return true;
  }

  if (BLOCKED_HOSTS.has(host)) {
    return true;
  }

  return BLOCKED_HOST_SUFFIXES.some(
    (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
  );
}

function isBlockedIp(address: string): boolean {
  const version = isIP(address);

  if (version === 4) {
    return blockedIpv4.check(address, "ipv4");
  }

  if (version === 6) {
    return blockedIpv6.check(address, "ipv6");
  }

  return false;
}

/**
 * Synchronously enforces the parts of the destination policy that do not require
 * DNS: HTTPS, no userinfo, no localhost/private/reserved IP literals, and no
 * local/internal hostnames. DNS resolution is applied separately.
 */
export function assertSafeDestinationUrl(raw: string): URL {
  const value = raw.trim();
  if (value.length === 0 || value.length > 2_048) {
    throw new UnsafeDestinationError("Destination URL is empty or too long");
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new UnsafeDestinationError("Destination URL is invalid");
  }

  if (url.protocol !== "https:") {
    throw new UnsafeDestinationError("Destination URL must use HTTPS");
  }

  if (url.username !== "" || url.password !== "") {
    throw new UnsafeDestinationError("Destination URL must not contain credentials");
  }

  const rawHostname = url.hostname;
  const hostname = normalizeHostname(rawHostname);

  if (isBlockedHostname(hostname) || isBlockedHostname(rawHostname)) {
    throw new UnsafeDestinationError("Destination hostname is not allowed");
  }

  if (isIP(hostname) !== 0 && isBlockedIp(hostname)) {
    throw new UnsafeDestinationError("Destination IP is not allowed");
  }

  if (isIP(rawHostname) !== 0 && isBlockedIp(rawHostname)) {
    throw new UnsafeDestinationError("Destination IP is not allowed");
  }

  return url;
}

/**
 * Resolves the destination hostname and rejects if any address is private,
 * loopback, link-local, reserved, or otherwise blocked. Resolution failures fail
 * closed. This is a write-time policy check; it does not fetch the destination.
 */
export async function assertResolvablePublicDestinationUrl(raw: string): Promise<URL> {
  const url = assertSafeDestinationUrl(raw);
  const hostname = normalizeHostname(url.hostname);

  if (isIP(hostname) !== 0) {
    return url;
  }

  let records;
  try {
    records = await lookup(hostname, { all: true });
  } catch {
    throw new UnsafeDestinationError("Destination hostname could not be resolved");
  }

  if (records.length === 0) {
    throw new UnsafeDestinationError("Destination hostname has no addresses");
  }

  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new UnsafeDestinationError("Destination resolves to a blocked address");
    }
  }

  return url;
}
