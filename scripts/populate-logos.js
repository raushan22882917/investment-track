const { createClient } = require('@supabase/supabase-js');

// Sample logo data for common stocks
const sampleLogos = [
  { Symbol: "AAPL", company_name: "Apple Inc.", domain: "apple.com", LogoURL: "https://logo.clearbit.com/apple.com" },
  { Symbol: "GOOGL", company_name: "Alphabet Inc.", domain: "google.com", LogoURL: "https://logo.clearbit.com/google.com" },
  { Symbol: "MSFT", company_name: "Microsoft Corporation", domain: "microsoft.com", LogoURL: "https://logo.clearbit.com/microsoft.com" },
  { Symbol: "AMZN", company_name: "Amazon.com Inc.", domain: "amazon.com", LogoURL: "https://logo.clearbit.com/amazon.com" },
  { Symbol: "TSLA", company_name: "Tesla Inc.", domain: "tesla.com", LogoURL: "https://logo.clearbit.com/tesla.com" },
  { Symbol: "META", company_name: "Meta Platforms Inc.", domain: "meta.com", LogoURL: "https://logo.clearbit.com/meta.com" },
  { Symbol: "NVDA", company_name: "NVIDIA Corporation", domain: "nvidia.com", LogoURL: "https://logo.clearbit.com/nvidia.com" },
  { Symbol: "JPM", company_name: "JPMorgan Chase & Co.", domain: "jpmorgan.com", LogoURL: "https://logo.clearbit.com/jpmorgan.com" },
  { Symbol: "V", company_name: "Visa Inc.", domain: "visa.com", LogoURL: "https://logo.clearbit.com/visa.com" },
  { Symbol: "JNJ", company_name: "Johnson & Johnson", domain: "jnj.com", LogoURL: "https://logo.clearbit.com/jnj.com" },
  { Symbol: "WMT", company_name: "Walmart Inc.", domain: "walmart.com", LogoURL: "https://logo.clearbit.com/walmart.com" },
  { Symbol: "PG", company_name: "Procter & Gamble Co.", domain: "pg.com", LogoURL: "https://logo.clearbit.com/pg.com" },
  { Symbol: "MA", company_name: "Mastercard Inc.", domain: "mastercard.com", LogoURL: "https://logo.clearbit.com/mastercard.com" },
  { Symbol: "UNH", company_name: "UnitedHealth Group Inc.", domain: "uhg.com", LogoURL: "https://logo.clearbit.com/uhg.com" },
  { Symbol: "HD", company_name: "Home Depot Inc.", domain: "homedepot.com", LogoURL: "https://logo.clearbit.com/homedepot.com" },
];

async function populateLogos() {
  // Replace with your Supabase URL and anon key
  const supabaseUrl = process.env.SUPABASE_URL || 'YOUR_SUPABASE_URL';
  const supabaseKey = process.env.SUPABASE_ANON_KEY || 'YOUR_SUPABASE_ANON_KEY';
  
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    console.log('Populating logos table...');

    for (const logo of sampleLogos) {
      const { data, error } = await supabase
        .from('logos')
        .upsert(logo, { onConflict: 'Symbol' })
        .select();

      if (error) {
        console.error(`Error inserting ${logo.Symbol}:`, error);
      } else {
        console.log(`✅ Inserted ${logo.Symbol} - ${logo.company_name}`);
      }
    }

    console.log('✅ Logo population completed!');
  } catch (error) {
    console.error('Error populating logos:', error);
  }
}

// Run the function
populateLogos();
