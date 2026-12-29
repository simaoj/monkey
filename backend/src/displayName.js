export function displayNameFor(user) {
  const preferred = String(user.display_name || '').trim();
  if (preferred) return preferred;
  const original = String(user.name || '').trim();
  return original.replace(/^Endereço pessoal de\s+/i, '').trim() || original;
}
