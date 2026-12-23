/** Helper data mahasiswa penjadwalan: `mahasiswa` berupa array (Capstone dikelompokkan), objek lama tetap didukung. */
export const getMahasiswaList = (item) => {
  const raw = item?.mahasiswa ?? item?.raw?.mahasiswa;
  if (Array.isArray(raw)) return raw.filter(Boolean);
  return raw ? [raw] : [];
};

/** Anggota pertama = perwakilan baris. */
export const getPrimaryMahasiswa = (item) => getMahasiswaList(item)[0] || null;

/** Nota dinas per anggota; data lama tanpa sidangRegistrationId memakai id & notaDinasUrl baris. */
export const getNotaDinasEntries = (item) => {
  const members = getMahasiswaList(item);
  return members.map((member, index) => {
    const hasOwnId = Boolean(member?.sidangRegistrationId);
    const registrationId = hasOwnId
      ? member.sidangRegistrationId
      : (members.length === 1 ? item?.id ?? null : null);
    const notaDinasUrl = hasOwnId
      ? member.notaDinasUrl ?? null
      : (members.length === 1 ? item?.notaDinasUrl ?? null : null);
    return { member, index, registrationId, notaDinasUrl };
  });
};

/** Target modal nota dinas: `id` = id pendaftaran anggota, `rowId` = id baris tabel. */
export const buildNotaDinasTarget = (item, entry, groupSize = 1) => ({
  ...item,
  id: entry.registrationId,
  notaDinasUrl: entry.notaDinasUrl,
  mahasiswa: [entry.member],
  rowId: item?.id,
  memberIndex: entry.index,
  groupSize,
});
