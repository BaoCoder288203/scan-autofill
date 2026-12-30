import { File, Paths } from 'expo-file-system';

// An empty file is a crash barrier, never a copy of the user's review or cookies.
function receipt(account: string, hotel: string) {
  return new File(
    Paths.document,
    `pending-${encodeURIComponent(account)}-${hotel.replace(':', '-')}.flag`
  );
}

export function unresolved(account: string, hotel: string) {
  try {
    return receipt(account, hotel).exists;
  } catch {
    return true;
  }
}

export function reserve(account: string, hotel: string) {
  try {
    const file = receipt(account, hotel);
    if (file.exists) return false;
    file.create({ overwrite: false });
    return true;
  } catch {
    return false;
  }
}

export function resolveReceipt(account: string, hotel: string) {
  try {
    const file = receipt(account, hotel);
    if (file.exists) file.delete();
    return true;
  } catch {
    return false;
  }
}
