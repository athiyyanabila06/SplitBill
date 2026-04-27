import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// ─── SQL SCHEMA (run this in Supabase SQL Editor) ────────────────────────────
//
// CREATE TABLE bills (
//   id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
//   name TEXT NOT NULL,
//   date DATE NOT NULL,
//   total_amount NUMERIC NOT NULL,
//   paid_by TEXT NOT NULL,
//   tax NUMERIC DEFAULT 0,
//   service NUMERIC DEFAULT 0,
//   source TEXT DEFAULT 'manual',  -- 'manual' or 'scan'
//   settled BOOLEAN DEFAULT FALSE,
//   settled_at TIMESTAMPTZ,
//   created_at TIMESTAMPTZ DEFAULT NOW()
// );
//
// CREATE TABLE bill_items (
//   id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
//   bill_id UUID REFERENCES bills(id) ON DELETE CASCADE,
//   person TEXT NOT NULL,
//   amount NUMERIC NOT NULL,
//   description TEXT,
//   created_at TIMESTAMPTZ DEFAULT NOW()
// );
//
// CREATE TABLE settlement_history (
//   id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
//   settled_at TIMESTAMPTZ DEFAULT NOW(),
//   summary JSONB
// );
//
// -- Enable RLS (Row Level Security) - allow public read, restrict writes via API
// ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
// ALTER TABLE bill_items ENABLE ROW LEVEL SECURITY;
// ALTER TABLE settlement_history ENABLE ROW LEVEL SECURITY;
//
// -- Allow anyone to read
// CREATE POLICY "Public read bills" ON bills FOR SELECT USING (true);
// CREATE POLICY "Public read items" ON bill_items FOR SELECT USING (true);
// CREATE POLICY "Public read history" ON settlement_history FOR SELECT USING (true);
//
// -- Allow anyone to write (admin protection is handled at the app level via password)
// CREATE POLICY "Allow insert bills" ON bills FOR INSERT WITH CHECK (true);
// CREATE POLICY "Allow update bills" ON bills FOR UPDATE USING (true);
// CREATE POLICY "Allow delete bills" ON bills FOR DELETE USING (true);
// CREATE POLICY "Allow insert items" ON bill_items FOR INSERT WITH CHECK (true);
// CREATE POLICY "Allow update items" ON bill_items FOR UPDATE USING (true);
// CREATE POLICY "Allow delete items" ON bill_items FOR DELETE USING (true);
// CREATE POLICY "Allow insert history" ON settlement_history FOR INSERT WITH CHECK (true);
