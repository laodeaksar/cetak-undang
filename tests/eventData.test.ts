import { describe, expect, it } from 'vitest';
import {
  defaultEventData,
  fieldKeysFor,
  formatTanggalHijriah,
  formatTanggalIndonesia,
  formatWaktu,
  normalizeEventData,
  resolveFieldValue,
  type AqiqahData,
  type KhitananData,
  type WeddingData,
} from '@/domain/eventData';

describe('format tanggal dan waktu', () => {
  it('tanggal Indonesia lengkap dengan nama hari yang benar', () => {
    expect(formatTanggalIndonesia('2027-02-14')).toBe('Minggu, 14 Februari 2027');
    expect(formatTanggalIndonesia('2027-01-01')).toBe('Jumat, 1 Januari 2027');
    expect(formatTanggalIndonesia('2025-03-01')).toBe('Sabtu, 1 Maret 2025');
    expect(formatTanggalIndonesia('')).toBe('');
    expect(formatTanggalIndonesia('bukan-tanggal')).toBe('');
  });

  it('tanggal Hijriah dari kalender Intl (awal Ramadan yang dikenal)', () => {
    // 1 Ramadan 1446 H = 1 Maret 2025; 1 Ramadan 1447 H = 18 Februari 2026.
    // Hasil berasal dari Intl browser dan bisa beda sehari antar perangkat.
    expect(formatTanggalHijriah('2025-03-01')).toContain('1 Ramadan 1446');
    expect(formatTanggalHijriah('2026-02-18')).toContain('1 Ramadan 1447');
    expect(formatTanggalHijriah('')).toBe('');
  });

  it('waktu tampil dengan titik dan zona', () => {
    expect(formatWaktu('08:00', 'WITA')).toBe('Pukul 08.00 WITA');
    expect(formatWaktu('', 'WITA')).toBe('');
  });
});

describe('isian otomatis per jenis acara', () => {
  it('pernikahan: semua field terisi dari formulir', () => {
    const data: WeddingData = {
      ...(defaultEventData('pernikahan') as WeddingData),
      groomNickname: 'Andi',
      groomFullName: 'Andi Saputra, S.T.',
      groomFather: 'Bapak H. Ahmad',
      groomMother: 'Ibu Hj. Fatimah',
      brideNickname: 'Sari',
      brideFullName: 'Sari Wulandari, S.Pd.',
      brideFather: 'Bapak Budi',
      brideMother: 'Ibu Ratna',
      akadDate: '2027-02-14',
      akadTime: '08:00',
      akadPlace: 'Masjid Al-Ikhlas',
      resepsiDate: '2027-02-14',
      resepsiTime: '11:00',
      resepsiPlace: 'Gedung Serbaguna',
      address: 'Jalan Melati 12',
      showHijriah: true,
    };
    expect(resolveFieldValue('pernikahan', data, 'namaPasangan')).toBe('Andi & Sari');
    expect(resolveFieldValue('pernikahan', data, 'mempelaiPriaLengkap')).toBe('Andi Saputra, S.T.');
    expect(resolveFieldValue('pernikahan', data, 'orangTuaMempelaiPria')).toBe(
      'Putra/Putri dari Bapak H. Ahmad & Ibu Hj. Fatimah',
    );
    expect(resolveFieldValue('pernikahan', data, 'mempelaiWanitaPanggilan')).toBe('Sari');
    expect(resolveFieldValue('pernikahan', data, 'akadTanggal')).toContain('Minggu, 14 Februari 2027');
    expect(resolveFieldValue('pernikahan', data, 'akadTanggal')).toContain('Ramadan 1448');
    expect(resolveFieldValue('pernikahan', data, 'akadWaktu')).toBe('Pukul 08.00 WITA');
    expect(resolveFieldValue('pernikahan', data, 'resepsiTempat')).toBe('Gedung Serbaguna');
    expect(resolveFieldValue('pernikahan', data, 'alamat')).toBe('Jalan Melati 12');
    expect(resolveFieldValue('pernikahan', data, 'teksPembuka')).toContain('Assalamu’alaikum');
    expect(resolveFieldValue('pernikahan', data, 'kunciTidakDikenal')).toBeNull();
    for (const key of fieldKeysFor('pernikahan')) {
      expect(resolveFieldValue('pernikahan', data, key)).not.toBeNull();
    }
  });

  it('khitanan dan aqiqah: field terisi, tanggal lahir bisa disembunyikan', () => {
    const khitanan: KhitananData = {
      ...(defaultEventData('khitanan') as KhitananData),
      childName: 'Budi Santoso',
      fatherName: 'Bapak Andi',
      motherName: 'Ibu Sari',
      eventDate: '2027-01-01',
      eventTime: '09:30',
      eventPlace: 'Rumah kami',
      address: 'Jalan Kenanga 3',
    };
    expect(resolveFieldValue('khitanan', khitanan, 'namaAnak')).toBe('Budi Santoso');
    expect(resolveFieldValue('khitanan', khitanan, 'tanggalAcara')).toBe('Jumat, 1 Januari 2027');
    expect(resolveFieldValue('khitanan', khitanan, 'waktuAcara')).toBe('Pukul 09.30 WITA');

    const aqiqah: AqiqahData = {
      ...(defaultEventData('aqiqah') as AqiqahData),
      babyName: 'Nadia Putri',
      birthDate: '2026-12-20',
      showBirthDate: true,
    };
    expect(resolveFieldValue('aqiqah', aqiqah, 'namaBayi')).toBe('Nadia Putri');
    expect(resolveFieldValue('aqiqah', aqiqah, 'tanggalLahir')).toContain('Lahir Minggu, 20 Desember 2026');
    expect(
      resolveFieldValue('aqiqah', { ...aqiqah, showBirthDate: false }, 'tanggalLahir'),
    ).toBe('');
  });

  it('field kosong tampil sebagai penanda kurung siku, data lama dinormalisasi', () => {
    const data = defaultEventData('pernikahan');
    expect(resolveFieldValue('pernikahan', data, 'namaPasangan')).toBe('[Nama Pasangan]');
    const normalized = normalizeEventData('aqiqah', { babyName: 'Nadia', asing: 123 });
    expect((normalized as AqiqahData).babyName).toBe('Nadia');
    expect((normalized as AqiqahData).showBirthDate).toBe(true);
    expect(normalizeEventData('khitanan', null)).toEqual(defaultEventData('khitanan'));
  });
});
