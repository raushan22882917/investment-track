-- Migration: Add missing asset types to enum
-- Created: 2024-02-11
-- Description: Adds forex, other, platinum, and palladium to asset_type enum

-- Add forex
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t 
        JOIN pg_enum e ON t.oid = e.enumtypid  
        WHERE t.typname = 'asset_type' 
        AND e.enumlabel = 'forex'
    ) THEN
        ALTER TYPE asset_type ADD VALUE 'forex';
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
        ALTER TYPE asset_type ADD VALUE 'other';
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
        ALTER TYPE asset_type ADD VALUE 'platinum';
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
        ALTER TYPE asset_type ADD VALUE 'palladium';
    END IF;
END $$;
