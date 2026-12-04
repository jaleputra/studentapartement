import { RENTAL_TYPES, ROOM_STATUS, ROOM_TYPES } from '../config/constants.js';
import { createDefaultDormSettings, createDefaultHomeContent } from '../models/store.js';

export function updateDormSettings(store, payload = {}) {
  const current = store.data.dormSettings || createDefaultDormSettings();
  const rawFloorsCount = Math.max(1, Math.min(20, Number(payload.floorsCount ?? current.floorsCount) || 1));
  const fallbackPerFloor = Math.max(1, Math.min(50, Number(payload.roomsPerFloor ?? current.roomsPerFloor) || 6));

  let floorCounts;
  if (Array.isArray(payload.floorCounts) && payload.floorCounts.length > 0) {
    floorCounts = Array.from({ length: rawFloorsCount }, (_, idx) =>
      Math.max(1, Math.min(50, Number(payload.floorCounts[idx] ?? fallbackPerFloor) || 1)),
    );
  } else {
    const prevCounts = Array.isArray(current.floorCounts) ? current.floorCounts : [];
    floorCounts = Array.from({ length: rawFloorsCount }, (_, idx) =>
      Math.max(1, Math.min(50, Number(prevCounts[idx] ?? fallbackPerFloor) || 1)),
    );
  }

  const allowedRentalModes = ['harian', 'bulanan', 'campuran'];
  const prevRentalTypes = Array.isArray(current.floorRentalTypes) ? current.floorRentalTypes : [];
  const rawRentalTypes = Array.isArray(payload.floorRentalTypes) ? payload.floorRentalTypes : prevRentalTypes;
  const floorRentalTypes = Array.from({ length: rawFloorsCount }, (_, idx) => {
    const val = rawRentalTypes[idx] || (idx === 0 ? 'harian' : 'bulanan');
    return allowedRentalModes.includes(val) ? val : 'campuran';
  });

  const next = {
    ...current,
    dormName: String(payload.dormName ?? current.dormName).trim() || 'Student Apartment',
    floorsCount: rawFloorsCount,
    roomsPerFloor: floorCounts[0] || fallbackPerFloor,
    floorCounts,
    floorRentalTypes,
    dailyKipasFirstDay: Math.max(0, Number(payload.dailyKipasFirstDay ?? current.dailyKipasFirstDay) || 0),
    dailyKipasNextDay: Math.max(0, Number(payload.dailyKipasNextDay ?? current.dailyKipasNextDay) || 0),
    dailyAcFirstDay: Math.max(0, Number(payload.dailyAcFirstDay ?? current.dailyAcFirstDay) || 0),
    dailyAcNextDay: Math.max(0, Number(payload.dailyAcNextDay ?? current.dailyAcNextDay) || 0),
    monthlyKipasRate: Math.max(0, Number(payload.monthlyKipasRate ?? current.monthlyKipasRate) || 0),
    monthlyAcSingleRate: Math.max(0, Number(payload.monthlyAcSingleRate ?? current.monthlyAcSingleRate) || 0),
    monthlyAcPerPersonRate: Math.max(0, Number(payload.monthlyAcPerPersonRate ?? current.monthlyAcPerPersonRate) || 0),
    facilitiesKipas: String(payload.facilitiesKipas ?? current.facilitiesKipas ?? '').trim(),
    facilitiesAc: String(payload.facilitiesAc ?? current.facilitiesAc ?? '').trim(),
    qrisMerchantName: String(payload.qrisMerchantName ?? current.qrisMerchantName ?? 'Student Apartment QRIS').trim(),
    qrisImageUrl: String(payload.qrisImageUrl ?? current.qrisImageUrl ?? '').trim(),
    logoUrl: String(payload.logoUrl ?? current.logoUrl ?? '/images/logo-takumi.svg').trim() || '/images/logo-takumi.svg',
    heroImageUrl: String(payload.heroImageUrl ?? current.heroImageUrl ?? '/images/hero-apartment.jpg').trim() || '/images/hero-apartment.jpg',
    galleryRoomImageUrl: String(payload.galleryRoomImageUrl ?? current.galleryRoomImageUrl ?? '/images/room-ac.jpg').trim() || '/images/room-ac.jpg',
    galleryLoungeImageUrl: String(payload.galleryLoungeImageUrl ?? current.galleryLoungeImageUrl ?? '/images/lounge-study.jpg').trim() || '/images/lounge-study.jpg',
    address: String(payload.address ?? current.address ?? 'Jl. Raya Takumi No. 1, Kawasan Pendidikan & Bisnis').trim(),
    partners: Array.isArray(payload.partners) ? payload.partners : (Array.isArray(current.partners) ? current.partners : []),
    homeContent: payload.homeContent
      ? {
          ...createDefaultHomeContent(),
          ...(current.homeContent || {}),
          ...payload.homeContent,
        }
      : (current.homeContent || createDefaultHomeContent()),
  };

  store.data.dormSettings = next;

  let generatedCount = 0;
  if (payload.generateRooms) {
    const mode = payload.roomTypeMode || 'mixed'; // mixed | ac | kipas
    const existingById = new Map(store.data.rooms.map((r) => [r.id, r]));
    const targetRoomIds = new Set();

    for (let floor = 1; floor <= next.floorsCount; floor += 1) {
      const floorLetter = String.fromCharCode(64 + ((floor - 1) % 26) + 1);
      const countForFloor = floorCounts[floor - 1] || 1;
      const floorRentalMode = floorRentalTypes[floor - 1] || 'campuran';
      for (let num = 1; num <= countForFloor; num += 1) {
        const roomNumber = `${floorLetter}-${floor}${String(num).padStart(2, '0')}`;
        targetRoomIds.add(roomNumber);
        const existing = existingById.get(roomNumber);
        const type =
          mode === 'ac'
            ? ROOM_TYPES.AC
            : mode === 'kipas'
              ? ROOM_TYPES.KIPAS
              : num % 2 === 1
                ? ROOM_TYPES.AC
                : ROOM_TYPES.KIPAS;
        const facilities = type === ROOM_TYPES.AC ? next.facilitiesAc : next.facilitiesKipas;

        if (!existing) {
          store.data.rooms.push({
            id: roomNumber,
            number: roomNumber,
            floor,
            type,
            status: ROOM_STATUS.TERSEDIA,
            rentalMode: floorRentalMode,
            gender: 'campur',
            facilities,
            customDailyPrice: null,
            customDailyNextPrice: null,
            customMonthlyPrice: null,
            currentResidentId: null,
          });
          generatedCount += 1;
        } else if (existing.status !== ROOM_STATUS.TERISI) {
          existing.type = type;
          existing.rentalMode = floorRentalMode;
          if (!existing.facilities) {
            existing.facilities = facilities;
          }
        }
      }
    }

    // Hapus kamar berlebih yang tidak terisi jika jumlah kamar per lantai dikurangi
    store.data.rooms = store.data.rooms.filter(
      (r) => targetRoomIds.has(r.id) || r.status === ROOM_STATUS.TERISI,
    );

    store.logActivity('-', `Setting Asrama & Generate ${generatedCount} Kamar Baru`, 'admin');
  } else {
    store.logActivity('-', 'Update Pengaturan Harga & Fasilitas Asrama', 'admin');
  }

  return { dormSettings: next, generatedCount, totalRooms: store.data.rooms.length, rooms: store.data.rooms };
}

export function createRoom(store, payload = {}) {
  const rawNumber = String(payload.number || payload.id || '').trim().toUpperCase();
  if (!rawNumber) {
    throw new Error('Nomor kamar wajib diisi (contoh: B-205).');
  }
  if (store.data.rooms.some((r) => r.id.toUpperCase() === rawNumber || r.number.toUpperCase() === rawNumber)) {
    throw new Error(`Kamar ${rawNumber} sudah terdaftar.`);
  }

  const type = payload.type === ROOM_TYPES.AC ? ROOM_TYPES.AC : ROOM_TYPES.KIPAS;
  const allowedStatus = Object.values(ROOM_STATUS);
  const status = allowedStatus.includes(payload.status) ? payload.status : ROOM_STATUS.TERSEDIA;
  const floor = Math.max(1, Number(payload.floor) || 1);

  const defaultFacilities =
    type === ROOM_TYPES.AC
      ? store.data.dormSettings?.facilitiesAc || 'AC, Kasur, Lemari, Meja Belajar, Wi-Fi, Kamar Mandi Dalam'
      : store.data.dormSettings?.facilitiesKipas || 'Kipas Angin, Kasur Single, Lemari, Meja Belajar, Wi-Fi';

  const room = {
    id: rawNumber,
    number: rawNumber,
    floor,
    type,
    status,
    gender: ['putra', 'putri', 'campur'].includes(payload.gender) ? payload.gender : 'campur',
    facilities: String(payload.facilities ?? defaultFacilities).trim(),
    currentResidentId: null,
  };

  store.data.rooms.push(room);
  store.logActivity(room.id, 'Tambah Kamar Baru', 'admin');
  return room;
}

export function updateRoom(store, roomId, payload = {}) {
  const room = store.data.rooms.find((r) => r.id === roomId);
  if (!room) {
    throw new Error(`Kamar ${roomId} tidak ditemukan.`);
  }

  if (payload.floor !== undefined) {
    room.floor = Math.max(1, Number(payload.floor) || room.floor);
  }
  if (payload.type !== undefined) {
    if (![ROOM_TYPES.AC, ROOM_TYPES.KIPAS].includes(payload.type)) {
      throw new Error('Tipe kamar harus "ac" atau "kipas".');
    }
    room.type = payload.type;
  }
  if (payload.facilities !== undefined) {
    room.facilities = String(payload.facilities).trim();
  }
  if (payload.rentalMode !== undefined && ['harian', 'bulanan', 'campuran'].includes(payload.rentalMode)) {
    room.rentalMode = payload.rentalMode;
  }
  if (payload.gender !== undefined && ['putra', 'putri', 'campur'].includes(payload.gender)) {
    room.gender = payload.gender;
  }
  if (payload.customDailyPrice !== undefined) {
    const val = Number(payload.customDailyPrice);
    room.customDailyPrice = val > 0 ? val : null;
  }
  if (payload.customDailyNextPrice !== undefined) {
    const val = Number(payload.customDailyNextPrice);
    room.customDailyNextPrice = val > 0 ? val : null;
  }
  if (payload.customMonthlyPrice !== undefined) {
    const val = Number(payload.customMonthlyPrice);
    room.customMonthlyPrice = val > 0 ? val : null;
  }
  if (payload.status !== undefined) {
    if (!Object.values(ROOM_STATUS).includes(payload.status)) {
      throw new Error('Status kamar tidak valid.');
    }
    room.status = payload.status;
    if (payload.status === ROOM_STATUS.TERSEDIA) {
      room.currentResidentId = null;
    }
  }

  store.logActivity(room.id, `Update Kamar (${room.status})`, 'admin');
  return room;
}

export function updateFloorRooms(store, floorNumber, payload = {}) {
  const floor = Number(floorNumber);
  if (!Number.isInteger(floor) || floor < 1) {
    throw new Error('Nomor lantai tidak valid.');
  }

  const floorRooms = store.data.rooms.filter((r) => Number(r.floor) === floor);
  if (floorRooms.length === 0) {
    throw new Error(`Belum ada kamar pada Lantai ${floor}.`);
  }

  const nextRentalMode = ['harian', 'bulanan', 'campuran'].includes(payload.rentalMode)
    ? payload.rentalMode
    : null;
  const nextType = ['ac', 'kipas'].includes(payload.type) ? payload.type : null;
  const nextGender = ['putra', 'putri', 'campur'].includes(payload.gender) ? payload.gender : null;
  const nextStatus = [ROOM_STATUS.TERSEDIA, ROOM_STATUS.MAINTENANCE].includes(payload.status)
    ? payload.status
    : null;

  if (nextRentalMode && store.data.dormSettings) {
    const arr = Array.isArray(store.data.dormSettings.floorRentalTypes)
      ? [...store.data.dormSettings.floorRentalTypes]
      : [];
    while (arr.length < floor) arr.push('campuran');
    arr[floor - 1] = nextRentalMode;
    store.data.dormSettings.floorRentalTypes = arr;
  }

  floorRooms.forEach((room) => {
    if (nextType) room.type = nextType;
    if (nextRentalMode) room.rentalMode = nextRentalMode;
    if (nextGender) room.gender = nextGender;
    if (nextStatus && room.status !== ROOM_STATUS.TERISI) {
      room.status = nextStatus;
      if (nextStatus === ROOM_STATUS.TERSEDIA) room.currentResidentId = null;
    }
    if (payload.facilities !== undefined && String(payload.facilities).trim() !== '') {
      room.facilities = String(payload.facilities).trim();
    }
    if (payload.customDailyPrice !== undefined && payload.customDailyPrice !== '') {
      const val = Number(payload.customDailyPrice);
      room.customDailyPrice = val > 0 ? val : null;
    }
    if (payload.customDailyNextPrice !== undefined && payload.customDailyNextPrice !== '') {
      const val = Number(payload.customDailyNextPrice);
      room.customDailyNextPrice = val > 0 ? val : null;
    }
    if (payload.customMonthlyPrice !== undefined && payload.customMonthlyPrice !== '') {
      const val = Number(payload.customMonthlyPrice);
      room.customMonthlyPrice = val > 0 ? val : null;
    }
  });

  store.logActivity(`Lantai ${floor}`, `Update Setting Keseluruhan Lantai ${floor} (${floorRooms.length} kamar)`, 'admin');
  return { floor, updatedCount: floorRooms.length, rooms: floorRooms };
}

export function deleteRoom(store, roomId) {
  const idx = store.data.rooms.findIndex((r) => r.id === roomId);
  if (idx === -1) {
    throw new Error(`Kamar ${roomId} tidak ditemukan.`);
  }
  const room = store.data.rooms[idx];
  if (room.status === ROOM_STATUS.TERISI && room.currentResidentId) {
    throw new Error(`Kamar ${roomId} sedang terisi. Selesaikan check-out terlebih dahulu sebelum menghapus.`);
  }

  store.data.rooms.splice(idx, 1);
  // Lepaskan referensi kamar pada penghuni jika ada
  store.data.residents.forEach((res) => {
    if (res.roomId === roomId) {
      res.roomId = null;
    }
  });
  store.logActivity(roomId, 'Hapus Kamar', 'admin');
  return { deletedId: roomId };
}

export function createResident(store, payload = {}) {
  const name = String(payload.name || '').trim();
  const phone = String(payload.phone || '').trim();
  const identityNumber = String(payload.identityNumber || '').trim();
  if (!name || !phone || !identityNumber) {
    throw new Error('Nama, nomor HP, dan No KTM/NIP wajib diisi.');
  }

  const rentalType = payload.rentalType === RENTAL_TYPES.BULANAN ? RENTAL_TYPES.BULANAN : RENTAL_TYPES.HARIAN;
  const roomId = payload.roomId ? String(payload.roomId).trim() : null;

  if (roomId) {
    const room = store.data.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error(`Kamar ${roomId} tidak ditemukan.`);
  }

  const resident = {
    id: `RES-${Date.now().toString().slice(-6)}`,
    name,
    phone,
    email: String(payload.email || '').trim(),
    identityNumber,
    rentalType,
    roomId,
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
  };

  store.data.residents.push(resident);
  if (roomId && resident.isActive) {
    const room = store.data.rooms.find((r) => r.id === roomId);
    if (room && room.status === ROOM_STATUS.TERSEDIA) {
      room.status = ROOM_STATUS.TERISI;
      room.currentResidentId = resident.id;
    }
  }
  store.logActivity(roomId || '-', `Tambah Penghuni: ${resident.name}`, 'admin');
  return resident;
}

export function updateResident(store, residentId, payload = {}) {
  const resident = store.data.residents.find((r) => r.id === residentId);
  if (!resident) {
    throw new Error(`Penghuni ${residentId} tidak ditemukan.`);
  }

  if (payload.name !== undefined) {
    const name = String(payload.name).trim();
    if (!name) throw new Error('Nama penghuni tidak boleh kosong.');
    resident.name = name;
    store.data.reservations.forEach((rsv) => {
      if (rsv.residentId === residentId) rsv.residentName = name;
    });
  }
  if (payload.phone !== undefined) resident.phone = String(payload.phone).trim();
  if (payload.email !== undefined) resident.email = String(payload.email).trim();
  if (payload.identityNumber !== undefined) resident.identityNumber = String(payload.identityNumber).trim();
  if (payload.rentalType !== undefined) {
    resident.rentalType = payload.rentalType === RENTAL_TYPES.BULANAN ? RENTAL_TYPES.BULANAN : RENTAL_TYPES.HARIAN;
  }
  if (payload.isActive !== undefined) {
    resident.isActive = Boolean(payload.isActive);
  }
  if (payload.roomId !== undefined) {
    const nextRoomId = payload.roomId ? String(payload.roomId).trim() : null;
    if (resident.roomId && resident.roomId !== nextRoomId) {
      const oldRoom = store.data.rooms.find((r) => r.id === resident.roomId);
      if (oldRoom && oldRoom.currentResidentId === resident.id) {
        oldRoom.currentResidentId = null;
        if (oldRoom.status === ROOM_STATUS.TERISI) oldRoom.status = ROOM_STATUS.TERSEDIA;
      }
    }
    if (nextRoomId) {
      const newRoom = store.data.rooms.find((r) => r.id === nextRoomId);
      if (!newRoom) throw new Error(`Kamar ${nextRoomId} tidak ditemukan.`);
      if (resident.isActive) {
        newRoom.status = ROOM_STATUS.TERISI;
        newRoom.currentResidentId = resident.id;
      }
    }
    resident.roomId = nextRoomId;
  }

  store.logActivity(resident.roomId || '-', `Update Penghuni: ${resident.name}`, 'admin');
  return resident;
}

export function deleteResident(store, residentId) {
  const idx = store.data.residents.findIndex((r) => r.id === residentId);
  if (idx === -1) {
    throw new Error(`Penghuni ${residentId} tidak ditemukan.`);
  }
  const resident = store.data.residents[idx];

  // Bebaskan kamar jika masih ditempati oleh penghuni ini
  if (resident.roomId) {
    const room = store.data.rooms.find((r) => r.id === resident.roomId);
    if (room && room.currentResidentId === resident.id) {
      room.currentResidentId = null;
      room.status = ROOM_STATUS.TERSEDIA;
    }
  }

  // Hapus reservasi & pembayaran terkait agar konsisten dengan ON DELETE CASCADE
  const removedReservationIds = new Set(
    store.data.reservations.filter((r) => r.residentId === residentId).map((r) => r.id),
  );
  store.data.reservations = store.data.reservations.filter((r) => r.residentId !== residentId);
  store.data.payments = store.data.payments.filter((p) => !removedReservationIds.has(p.reservationId));
  store.data.residents.splice(idx, 1);

  store.logActivity(resident.roomId || '-', `Hapus Penghuni: ${resident.name}`, 'admin');
  return { deletedId: residentId };
}

export function createExpense(store, payload = {}) {
  const title = String(payload.title || '').trim();
  const amount = Number(payload.amount);
  const expenseDate = String(payload.expenseDate || new Date().toISOString().slice(0, 10)).trim();

  if (!title) {
    throw new Error('Keterangan / judul pengeluaran wajib diisi.');
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Nominal pengeluaran harus lebih dari 0.');
  }

  if (!Array.isArray(store.data.expenses)) {
    store.data.expenses = [];
  }

  const expense = {
    id: `EXP-${Date.now().toString().slice(-6)}`,
    title,
    category: String(payload.category || 'Operasional').trim(),
    amount,
    expenseDate,
    notes: String(payload.notes || '').trim(),
    proofName: String(payload.proofName || '').trim(),
    proofUrl: String(payload.proofUrl || '').trim(),
    createdBy: String(payload.createdBy || 'Admin').trim(),
    createdAt: new Date().toISOString(),
  };

  store.data.expenses.unshift(expense);
  store.logActivity('-', `Pengeluaran: ${expense.title}`, 'expense');
  return expense;
}

export function deleteExpense(store, expenseId) {
  if (!Array.isArray(store.data.expenses)) {
    store.data.expenses = [];
  }
  const idx = store.data.expenses.findIndex((e) => e.id === expenseId);
  if (idx === -1) {
    throw new Error(`Data pengeluaran ${expenseId} tidak ditemukan.`);
  }
  const [removed] = store.data.expenses.splice(idx, 1);
  store.logActivity('-', `Hapus Pengeluaran: ${removed.title}`, 'expense');
  return { deletedId: expenseId };
}
