import { nanoid } from 'nanoid';
import { supabase } from './supabaseClient.js';

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function throwIfError(error, fallback) {
  if (error) {
    throw new Error(error.message || fallback);
  }
}

/**
 * Creates a new trip room with just the trip name and the signed-in creator.
 * Anyone else who opens the link auto-joins via joinTrip().
 * @param {{ name: string, currency?: string, creator?: { id: string, name: string, avatarUrl?: string } }} input
 * @returns {Promise<object>} created trip
 */
export async function createTrip({ name, currency = 'INR', creator }) {
  const cleanName = cleanText(name);
  if (!cleanName) {
    throw new Error('Trip name is required.');
  }

  const creatorName = cleanText(creator?.name) || 'Creator';
  const creatorId = cleanText(creator?.id) || nanoid(8);

  const members = [
    {
      id: creatorId,
      name: creatorName,
      avatarUrl: cleanText(creator?.avatarUrl),
    },
  ];

  const { data, error } = await supabase.rpc('create_trip', {
    p_id: nanoid(12),
    p_name: cleanName,
    p_currency: currency,
    p_members: members,
  });

  throwIfError(error, 'Could not create trip.');
  return data;
}

/**
 * Fetches a single trip by exact ID.
 * Returns null if not found; throws on network/server errors.
 * @param {string} tripId
 * @returns {Promise<object | null>}
 */
export async function getTrip(tripId) {
  const cleanId = cleanText(tripId);
  if (!cleanId) return null;

  const { data, error } = await supabase.rpc('get_trip', {
    p_trip_id: cleanId,
  });

  throwIfError(error, 'Could not load trip.');
  return data ?? null;
}

/**
 * Auto-joins the currently signed-in Google user into a trip room.
 * Deduplicated by auth.uid() on the backend.
 * @param {string} tripId
 * @param {{ name: string, avatarUrl?: string }} profile
 * @returns {Promise<object>} updated trip
 */
export async function joinTrip(tripId, { name, avatarUrl = '' } = {}) {
  const cleanId = cleanText(tripId);
  if (!cleanId) {
    throw new Error('Trip ID is required.');
  }

  const { data, error } = await supabase.rpc('join_trip', {
    p_trip_id: cleanId,
    p_name: cleanText(name) || 'Member',
    p_avatar_url: cleanText(avatarUrl),
  });

  throwIfError(error, 'Could not join trip.');
  return data;
}

/**
 * Adds a new expense row to a trip.
 * @param {string} tripId
 * @param {{ title: string, amountPaise: number, paidBy: string, participants: string[] }} input
 * @returns {Promise<object>} updated trip
 */
export async function addExpense(tripId, { title, amountPaise, paidBy, participants }) {
  const cleanTitle = cleanText(title);
  if (!cleanTitle) {
    throw new Error('Expense title is required.');
  }
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    throw new Error('Expense amountPaise must be a positive integer.');
  }

  const uniqueParticipants = [...new Set(Array.isArray(participants) ? participants : [])];
  if (uniqueParticipants.length === 0) {
    throw new Error('Select at least one valid participant.');
  }

  const { data, error } = await supabase.rpc('add_expense', {
    p_trip_id: tripId,
    p_id: nanoid(10),
    p_title: cleanTitle,
    p_amount_paise: amountPaise,
    p_paid_by: paidBy,
    p_participants: uniqueParticipants,
  });

  throwIfError(error, 'Could not add expense.');
  return data;
}

/**
 * Updates an existing expense row in a trip (bill creator or room creator only).
 * @param {string} tripId
 * @param {string} expenseId
 * @param {{ title: string, amountPaise: number, paidBy: string, participants: string[] }} input
 * @returns {Promise<object>} updated trip
 */
export async function updateExpense(tripId, expenseId, { title, amountPaise, paidBy, participants }) {
  const cleanTitle = cleanText(title);
  if (!cleanTitle) {
    throw new Error('Expense title is required.');
  }
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    throw new Error('Expense amountPaise must be a positive integer.');
  }

  const uniqueParticipants = [...new Set(Array.isArray(participants) ? participants : [])];
  if (uniqueParticipants.length === 0) {
    throw new Error('Select at least one valid participant.');
  }

  const { data, error } = await supabase.rpc('update_expense', {
    p_trip_id: tripId,
    p_expense_id: expenseId,
    p_title: cleanTitle,
    p_amount_paise: amountPaise,
    p_paid_by: paidBy,
    p_participants: uniqueParticipants,
  });

  throwIfError(error, 'Could not update expense.');
  return data;
}

/**
 * Deletes an expense row from a trip by expense ID.
 * @param {string} tripId
 * @param {string} expenseId
 * @returns {Promise<object>} updated trip
 */
export async function deleteExpense(tripId, expenseId) {
  const { data, error } = await supabase.rpc('delete_expense', {
    p_trip_id: tripId,
    p_expense_id: expenseId,
  });

  throwIfError(error, 'Could not delete expense.');
  return data;
}

/**
 * Fetches all settlement confirmation statuses for a trip as a map:
 * { [transferKey]: { status: 'pending' | 'confirmed', utr: string, updatedAt: number } }
 * @param {string} tripId
 * @returns {Promise<Record<string, { status: string, utr: string, updatedAt: number }>>}
 */
export async function getSettlements(tripId) {
  const cleanId = cleanText(tripId);
  if (!cleanId) return {};

  const { data, error } = await supabase.rpc('get_settlements', {
    p_trip_id: cleanId,
  });

  throwIfError(error, 'Could not load settlement statuses.');
  return data ?? {};
}

/**
 * Saves or updates a transfer's settlement status ('pending' or 'confirmed').
 * @param {string} tripId
 * @param {string} transferKey
 * @param {'pending' | 'confirmed'} status
 * @param {string} [utr]
 * @returns {Promise<Record<string, { status: string, utr: string, updatedAt: number }>>}
 */
export async function upsertSettlement(tripId, transferKey, status, utr = '') {
  const { data, error } = await supabase.rpc('upsert_settlement', {
    p_trip_id: cleanText(tripId),
    p_transfer_key: cleanText(transferKey),
    p_status: status,
    p_utr: cleanText(utr),
  });

  throwIfError(error, 'Could not update settlement status.');
  return data ?? {};
}

/**
 * Resets a transfer back to unpaid (deletes its settlement row).
 * @param {string} tripId
 * @param {string} transferKey
 * @returns {Promise<Record<string, { status: string, utr: string, updatedAt: number }>>}
 */
export async function deleteSettlement(tripId, transferKey) {
  const { data, error } = await supabase.rpc('delete_settlement', {
    p_trip_id: cleanText(tripId),
    p_transfer_key: cleanText(transferKey),
  });

  throwIfError(error, 'Could not reset settlement status.');
  return data ?? {};
}

/**
 * Fetches claimed member links for a trip: { [memberId]: userId }
 * @param {string} tripId
 * @returns {Promise<Record<string, string>>}
 */
export async function getMemberLinks(tripId) {
  const cleanId = cleanText(tripId);
  if (!cleanId) return {};

  const { data, error } = await supabase.rpc('get_member_links', {
    p_trip_id: cleanId,
  });

  throwIfError(error, 'Could not load member links.');
  return data ?? {};
}

/**
 * Permanently links the signed-in Google user to one member in this trip.
 * @param {string} tripId
 * @param {string} memberId
 * @returns {Promise<Record<string, string>>}
 */
export async function claimMember(tripId, memberId) {
  const { data, error } = await supabase.rpc('claim_member', {
    p_trip_id: cleanText(tripId),
    p_member_id: cleanText(memberId),
  });

  throwIfError(error, 'Could not claim member.');
  return data ?? {};
}

/**
 * Gets the signed-in user's permanent UPI ID (shared across all rooms).
 * @returns {Promise<string>}
 */
export async function getMyUpi() {
  const { data, error } = await supabase.rpc('get_my_upi');
  throwIfError(error, 'Could not load your saved UPI ID.');
  return cleanText(data);
}

/**
 * Saves or updates the signed-in user's permanent UPI ID globally (applies to every room).
 * @param {string} upiId
 * @returns {Promise<string>} saved UPI ID
 */
export async function saveMyUpi(upiId) {
  const cleanUpi = cleanText(upiId);
  if (!cleanUpi.includes('@') || cleanUpi.length < 5) {
    throw new Error('Enter a valid UPI ID (must include @).');
  }

  const { data, error } = await supabase.rpc('save_my_upi', {
    p_upi_id: cleanUpi,
  });

  throwIfError(error, 'Could not save UPI ID.');
  return cleanText(data) || cleanUpi;
}

/**
 * Saves or updates a member's UPI ID for this trip (legacy per-trip helper).
 * @param {string} tripId
 * @param {string} memberId
 * @param {string} upiId
 * @returns {Promise<object>}
 */
export async function updateMemberUpi(tripId, memberId, upiId) {
  const cleanUpi = cleanText(upiId);
  if (!cleanUpi.includes('@') || cleanUpi.length < 5) {
    throw new Error('Enter a valid UPI ID (must include @).');
  }

  const { data, error } = await supabase.rpc('update_member_upi', {
    p_trip_id: cleanText(tripId),
    p_member_id: cleanText(memberId),
    p_upi_id: cleanUpi,
  });

  throwIfError(error, 'Could not save UPI ID.');
  return data;
}

/**
 * Marks whether a member has confirmed the expense list and is ready to settle.
 * @param {string} tripId
 * @param {string} memberId
 * @param {boolean} isReady
 * @returns {Promise<object>}
 */
export async function setMemberReady(tripId, memberId, isReady) {
  const { data, error } = await supabase.rpc('set_member_ready', {
    p_trip_id: cleanText(tripId),
    p_member_id: cleanText(memberId),
    p_is_ready: Boolean(isReady),
  });

  throwIfError(error, 'Could not update confirmation status.');
  return data;
}

/**
 * Permanently locks a trip (Host only) so expenses become read-only and UPI settlement opens.
 * @param {string} tripId
 * @returns {Promise<object>} updated trip
 */
export async function lockTrip(tripId) {
  const { data, error } = await supabase.rpc('lock_trip', {
    p_trip_id: cleanText(tripId),
  });

  throwIfError(error, 'Could not lock trip.');
  return data;
}

/**
 * Permanently deletes a trip room (Host only) and all its expenses/settlements.
 * Global user UPI IDs in profiles remain untouched.
 * @param {string} tripId
 * @returns {Promise<boolean>}
 */
export async function deleteTrip(tripId) {
  const { data, error } = await supabase.rpc('delete_trip', {
    p_trip_id: cleanText(tripId),
  });

  throwIfError(error, 'Could not delete trip.');
  return Boolean(data);
}

/**
 * Fetches a lightweight summary list of all trips the signed-in user created or joined,
 * ordered newest first.
 * @returns {Promise<Array<{
 *   id: string,
 *   name: string,
 *   status: 'open' | 'locked',
 *   currency: string,
 *   createdAt: string,
 *   lockedAt: string | null,
 *   memberCount: number,
 *   totalPaise: number,
 *   isHost: boolean
 * }>>}
 */
export async function getMyTrips() {
  const { data, error } = await supabase.rpc('get_my_trips');
  throwIfError(error, 'Could not load your trips.');
  return Array.isArray(data) ? data : [];
}
