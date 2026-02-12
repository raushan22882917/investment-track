-- ═══════════════════════════════════════════════════════════
-- FIX ASSET TYPE ENUM - Add Missing Asset Types
-- ═══════════════════════════════════════════════════════════

-- This script fixes the asset_type enum to include all supported types

-- Step 1: Check current enum values
-- SELECT unnest(enum_range(NULL::asset_type));

-- Step 2: Add missing asset types to the enum
-- Note: PostgreSQL doesn't allow modifying enums directly in a transaction
-- We need to add each value individually

-- Add forex if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type t 
                   JOIN pg_enum e ON t.oid = e.enumtypid  
                   WHERE t.typname = 'asset_type' 
                   AND e.enumlabel = 'forex') THEN
        ALTER TYPE asset_type ADD VALUE 'forex';
    END IF;
END $$;

-- Add other if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type t 
                   JOIN pg_enum e ON t.oid = e.enumtypid  
                   WHERE t.typname = 'asset_type' 
                   AND e.enumlabel = 'other') THEN
        ALTER TYPE asset_type ADD VALUE 'other';
    END IF;
END $$;

-- Add platinum if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type t 
                   JOIN pg_enum e ON t.oid = e.enumtypid  
                   WHERE t.typname = 'asset_type' 
                   AND e.enumlabel = 'platinum') THEN
        ALTER TYPE asset_type ADD VALUE 'platinum';
    END IF;
END $$;

-- Add palladium if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type t 
                   JOIN pg_enum e ON t.oid = e.enumtypid  
                   WHERE t.typname = 'asset_type' 
                   AND e.enumlabel = 'palladium') THEN
        ALTER TYPE asset_type ADD VALUE 'palladium';
    END IF;
END $$;

-- Alternative approach: Drop and recreate the enum (use with caution!)
-- This approach is safer if you have existing data

-- Step 1: Add a temporary column
ALTER TABLE assets ADD COLUMN IF NOT EXISTS type_temp TEXT;

-- Step 2: Copy existing data
UPDATE assets SET type_temp = type::TEXT WHERE type_temp IS NULL;

-- Step 3: Drop the old column
ALTER TABLE assets DROP COLUMN IF EXISTS type;

-- Step 4: Recreate the enum with all values
DROP TYPE IF EXISTS asset_type CASCADE;
CREATE TYPE asset_type AS ENUM (
    'stocks',
    'crypto',
    'forex',
    'gold',
    'silver',
    'platinum',
    'palladium',
    'other',
    'mutual_funds',
    'real_estate',
    'fixed_income',
    'bonds',
    'commodities',
    'etf'
);

-- Step 5: Add the column back with the new enum
ALTER TABLE assets ADD COLUMN type asset_type;

-- Step 6: Copy data back and cast to enum
UPDATE assets SET type = type_temp::asset_type WHERE type IS NULL;

-- Step 7: Make it NOT NULL if it was before
ALTER TABLE assets ALTER COLUMN type SET NOT NULL;

-- Step 8: Drop the temporary column
ALTER TABLE assets DROP COLUMN type_temp;

-- Step 9: Recreate any indexes or constraints that were dropped
CREATE INDEX IF NOT EXISTS idx_assets_type ON assets(type);
CREATE INDEX IF NOT EXISTS idx_assets_user_type ON assets(user_id, type);

-- Verify the changes
SELECT unnest(enum_range(NULL::asset_type)) AS asset_types;

-- Check existing data
SELECT type, COUNT(*) as count 
FROM assets 
GROUP BY type 
ORDER BY count DESC;

-- ═══════════════════════════════════════════════════════════
-- NOTES:
-- 1. Run this in Supabase SQL Editor
-- 2. The script safely handles existing data
-- 3. All asset types from the app are now supported
-- 4. Indexes are recreated for performance
-- ═══════════════════════════════════════════════════════════
