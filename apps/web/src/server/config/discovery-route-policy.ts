// Discovery is independently gated, never an owner/admin authorization.
export function discoveryWebEnabled(){
  return process.env.SENF_WEB_AUTH_ENABLED==='true'&&process.env.SENF_WEB_DISCOVERY_ENABLED==='true';
}
