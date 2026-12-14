import { supabaseAdmin } from '../lib/supabase';

export async function createLead({ email, phone, source, toolData }) {
  const { error } = await supabaseAdmin.from("leads").insert({
    email,
    phone,
    source,
    tool_data: toolData,
    status: "new",
  });

  if (error) {
    throw new Error(error.message);
  }

  return { ok: true };
}

export async function listLeads() {
  const { data, error } = await supabaseAdmin
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function updateLead(id, { status, notes }) {
  const payload = {};
  if (status) payload.status = status;
  if (notes !== undefined) payload.notes = notes;

  const { error } = await supabaseAdmin
    .from("leads")
    .update(payload)
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  return { ok: true };
}

export async function getLeadById(id) {
  const { data, error } = await supabaseAdmin
    .from("leads")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}