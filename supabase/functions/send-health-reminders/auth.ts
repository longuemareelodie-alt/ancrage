/** Accept only the exact server-held service credential, never JWT claims. */
export function isServiceRoleCredential(presented: string, serviceKey: string): boolean {
  return presented.length > 0 && serviceKey.length > 0 && presented === serviceKey;
}
