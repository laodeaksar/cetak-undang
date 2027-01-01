import type { Guest } from '@/domain/project';
import type { ImportedGuest } from '@/label/importGuests';
import type { CetakUndangDb } from './db';

function newId(): string {
  return crypto.randomUUID();
}

export async function listGuests(
  database: CetakUndangDb,
  projectId: string,
): Promise<Guest[]> {
  const guests = await database.guests.where('projectId').equals(projectId).toArray();
  return guests.sort((a, b) => a.order - b.order);
}

async function nextOrder(database: CetakUndangDb, projectId: string): Promise<number> {
  const guests = await listGuests(database, projectId);
  const last = guests[guests.length - 1];
  return last ? last.order + 1 : 0;
}

export interface GuestInput {
  name: string;
  greeting: string;
  address: string;
}

export async function addGuest(
  database: CetakUndangDb,
  projectId: string,
  input: GuestInput,
): Promise<Guest> {
  const name = input.name.trim();
  if (!name) throw new Error('Nama tamu wajib diisi.');
  const guest: Guest = {
    id: newId(),
    projectId,
    name,
    greeting: input.greeting.trim(),
    address: input.address.trim(),
    order: await nextOrder(database, projectId),
    printed: false,
    linkCode: newId(),
  };
  await database.guests.add(guest);
  return guest;
}

/** Tambah banyak tamu sekaligus mengikuti urutan daftar impor. */
export async function addGuests(
  database: CetakUndangDb,
  projectId: string,
  imported: ImportedGuest[],
): Promise<Guest[]> {
  const startOrder = await nextOrder(database, projectId);
  const guests: Guest[] = imported
    .filter((item) => item.name.trim())
    .map((item, index) => ({
      id: newId(),
      projectId,
      name: item.name.trim(),
      greeting: item.greeting.trim(),
      address: item.address.trim(),
      order: startOrder + index,
      printed: false,
      linkCode: newId(),
    }));
  if (guests.length > 0) await database.guests.bulkAdd(guests);
  return guests;
}

export async function updateGuest(
  database: CetakUndangDb,
  id: string,
  input: GuestInput,
): Promise<void> {
  const name = input.name.trim();
  if (!name) throw new Error('Nama tamu wajib diisi.');
  const updated = await database.guests.update(id, {
    name,
    greeting: input.greeting.trim(),
    address: input.address.trim(),
  });
  if (!updated) throw new Error('Tamu tidak ditemukan.');
}

export async function deleteGuest(database: CetakUndangDb, id: string): Promise<void> {
  await database.guests.delete(id);
}

export async function setGuestPrinted(
  database: CetakUndangDb,
  id: string,
  printed: boolean,
): Promise<void> {
  await database.guests.update(id, { printed });
}

export async function markGuestsPrinted(
  database: CetakUndangDb,
  ids: string[],
): Promise<void> {
  await database.transaction('rw', database.guests, async () => {
    for (const id of ids) {
      await database.guests.update(id, { printed: true });
    }
  });
}

export function searchGuests(guests: Guest[], query: string): Guest[] {
  const keyword = query.trim().toLocaleLowerCase('id');
  if (!keyword) return guests;
  return guests.filter((guest) =>
    `${guest.name} ${guest.greeting} ${guest.address}`
      .toLocaleLowerCase('id')
      .includes(keyword),
  );
}
