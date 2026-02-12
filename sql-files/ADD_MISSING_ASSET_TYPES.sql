-- ═══════════════════════════════════════════════════════════
-- ADD MISSING ASSET TYPES TO ENUM
-- Simple and safe - just adds missing values
-- ═══════════════════════════════════════════════════════════

-- Add forex
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t 
        JOIN pg_enum e ON t.oid = e.enumtypid  
        WHERE t.typname = 'asset_type' 
        AND e.enumlabel = 'forex'
    ) THEN
        ALTER TYPE asset_type ADD VALUE IF NOT EXISTS 'forex';
    END IF;
END $$;

-- Add other
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t 
        JOIN pg_enum e ON t.oid = e.enumtypid  
        WHERE t.typname = 'asset_type' 
        AND e.enumlabel = 'other'
    ) THEN
        ALTER TYPE asset_type ADD VALUE IF NOT EXISTS 'other';
    END IF;
END $$;

-- Add platinum
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t 
        JOIN pg_enum e ON t.oid = e.enumtypid  
        WHERE t.typname = 'asset_type' 
        AND e.enumlabel = 'platinum'
    ) THEN
        ALTER TYPE asset_type ADD VALUE IF NOT EXISTS 'platinum';
    END IF;
END $$;

-- Add palladium
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t 
        JOIN pg_enum e ON t.oid = e.enumtypid  
        WHERE t.typname = 'asset_type' 
        AND e.enumlabel = 'palladium'
    ) THEN
        ALTER TYPE asset_type ADD VALUE IF NOT EXISTS 'palladium';
    END IF;
END $$;

-- Verify all asset types
SELECT enumlabel as asset_type 
FROM pg_type t 
JOIN pg_enum e ON t.oid = e.enumtypid  
WHERE t.typname = 'asset_type'
ORDER BY enumlabel;

-- ═══════════════════════════════════════════════════════════
-- EXPECTED RESULT:
-- Should show: crypto, forex, gold, other, palladium, platinum, 
--              silver, stocks (and any others you had)
-- ═══════════════════════════════════════════════════════════
